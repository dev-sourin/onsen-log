// 湯めぐりログ：AIで温泉・施設を調べる／温泉分析書の写真を読む Supabase Edge Function
// APIキー（ANTHROPIC_API_KEY）はここだけで使い、ブラウザには渡しません。
// 一度調べた施設は facilities に保存し、次からは誰が調べてもAIを使わずに返します。
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { jsonrepair } from "npm:jsonrepair@3.13.1";

const MODEL = Deno.env.get("AI_MODEL") || "claude-haiku-5-5";
// AIの回数は「ポイント」1つにまとめる。Web検索はAI代が高いので重くする（キャッシュから返した分・何も取れなかった分は0）
const envN = (k: string, d: number) => { const v = parseInt(Deno.env.get(k) || ""); return Number.isFinite(v) && v >= 0 ? v : d; };
const COST: Record<string, number> = { web: Math.max(1, envN("WEB_PT", 3)), scan: Math.max(1, envN("SCAN_PT", 1)) };
// 1か月あたりのポイント
const LIMITS: Record<string, number> = { free: envN("FREE_PT", 30), plus: envN("PLUS_PT", 200) };
// 何も取れなかった回を「数えない」のは月この回数まで（同じ写真を何度も送るなどでAI代がかさむのを防ぐ）
const FAIL_FREE = envN("FAIL_FREE", 20);
const SP = ["単純温泉", "塩化物泉", "炭酸水素塩泉", "硫酸塩泉", "二酸化炭素泉", "含鉄泉", "酸性泉", "含よう素泉", "硫黄泉", "放射能泉"];
// 温泉分析書から取りたい詳しい値（同じ1回の呼び出しで一緒に返してもらう）
const ANA = `"analysis":{"location":"湧出地","date":"分析年月日","airTemp":"気温（数字のみ）","flow":"湧出量（L/分の数字のみ。自噴・動力などは flowNote へ）","flowNote":"自噴/動力揚湯など","color":"色","clarity":"清濁（透明・微濁など）","taste":"味","smell":"臭い","tsm":"溶存物質総量（mg/kgの数字のみ。ガス性のものを除く）","osmotic":"浸透圧（低張性/等張性/高張性）","liquid":"液性（酸性/弱酸性/中性/弱アルカリ性/アルカリ性）","tclass":"温度区分（冷鉱泉/低温泉/温泉/高温泉）","radon":"ラドン（数字と単位）","cations":[{"n":"ナトリウムイオン","mg":"数字"}],"anions":[{"n":"塩化物イオン","mg":"数字"}],"free":[{"n":"メタケイ酸","mg":"数字"}]}`;
const ANA_NOTE = "analysis の陽イオン・陰イオン・遊離成分は試料1kg中のmgが多い順に最大6つずつ。書かれていない項目は空文字か空配列にし、推測しないこと。";
const CLS = `springsは次の10分類の語だけを使う（泉質名から該当するものをすべて）: ${SP.join("、")}。`;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const norm = (s: string) => (s || "").normalize("NFKC").replace(/\s+/g, "").replace(/温泉郷?$/, "").toLowerCase();
const str = (v: unknown) => (v == null ? "" : String(v).trim()).slice(0, 300);
const num = (v: unknown) => str(v).replace(/[^\d.〜~\-約]/g, "").replace(/~/g, "〜").slice(0, 20);

function pickJson(text: string) {
  text = text.replace(/```(?:json)?/g, "");
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b < a) throw new Error("no json");
  const raw = text.slice(a, b + 1);
  try { return JSON.parse(raw); } catch { return JSON.parse(jsonrepair(raw)); } // カンマ抜けなどの崩れを直して読む
}
const ions = (a: unknown) => (Array.isArray(a) ? a : []).slice(0, 8).map((x: any) => ({ n: str(x?.n).slice(0, 30), mg: num(x?.mg) })).filter((x) => x.n);
function cleanAna(a: any) {
  if (!a || typeof a !== "object") return {};
  const o: Record<string, unknown> = {};
  for (const k of ["location", "date", "flowNote", "color", "clarity", "taste", "smell", "osmotic", "liquid", "tclass", "radon"]) { const v = str(a[k]).slice(0, 60); if (v) o[k] = v; }
  for (const k of ["airTemp", "flow", "tsm"]) { const v = num(a[k]); if (v) o[k] = v; }
  for (const k of ["cations", "anions", "free"]) { const v = ions(a[k]); if (v.length) o[k] = v; }
  return o;
}
function clean(r: any) {
  const lat = parseFloat(r.lat), lng = parseFloat(r.lng);
  const ok = isFinite(lat) && isFinite(lng) && !(lat === 35.123 && lng === 139.123) && lat > 20 && lat < 46 && lng > 122 && lng < 154;
  return {
    onsen: str(r.name), facility: str(r.facility), pref: str(r.pref).replace(/[県府都]$/, ""),
    code: "",  // 略号はAIに決めさせず、台帳（onsen_codes）から付ける
    yomi: str(r.yomi),
    spring_name: str(r.springName), springs: (Array.isArray(r.springs) ? r.springs : []).map(String).filter((s: string) => SP.includes(s)),
    temp: num(r.temp), ph: num(r.ph), source: str(r.source), address: str(r.address),
    lat: ok ? lat : null, lng: ok ? lng : null, note: str(r.note).slice(0, 80), analysis: cleanAna(r.analysis),
    sources: (Array.isArray(r.sources) ? r.sources : []).filter((x: any) => /^https:\/\//.test(x?.url || "")).slice(0, 3).map((x: any) => ({ title: str(x.title), url: str(x.url) })),
    others: cleanOthers(r.others),
  };
}
// 同じ施設のほかの源泉（2本目以降）。値が何もないものは捨てる
// 住所から位置を出す（国土地理院の住所検索）。AIの緯度経度は推測でずれるので、住所が取れたらこちらを使う
async function gsiGeo(addr: string, pref?: string) {
  // 郵便番号が付いていると国土地理院の検索で見つからないので外す
  addr = (addr || "").replace(/〒\s*/g, "").replace(/^\s*\d{3}[-－‐ー]?\d{4}\s*/, "").replace(/\s+/g, "").trim();
  if (!addr || !/[市区町村郡]|丁目|番地|\d/.test(addr)) return null;
  const ps = (pref || "").replace(/(都|府|県)$/, "").replace(/^北海$/, "北海道");
  const pf = !ps ? "" : ps === "北海道" ? "北海道" : ps === "東京" ? "東京都" : (ps === "京都" || ps === "大阪") ? ps + "府" : ps + "県";
  if (ps && !addr.includes(ps)) addr = pf + addr;
  try {
    const res = await fetch("https://msearch.gsi.go.jp/address-search/AddressSearch?q=" + encodeURIComponent(addr), { signal: AbortSignal.timeout(5000) });
    const a = await res.json(); const f = Array.isArray(a) ? a[0] : null; if (!f) return null;
    const [lng, lat] = f.geometry?.coordinates || [];
    if (!(lat > 20 && lat < 46 && lng > 122 && lng < 154)) return null;
    if (ps && f.properties?.title && !String(f.properties.title).includes(ps)) return null;
    return { lat: +(+lat).toFixed(6), lng: +(+lng).toFixed(6) };
  } catch { return null; }
}

function cleanOthers(a: any) {
  return (Array.isArray(a) ? a : []).slice(0, 8).map((o: any) => ({
    source: str(o?.source), spring_name: str(o?.springName ?? o?.spring_name),
    springs: (Array.isArray(o?.springs) ? o.springs : []).map(String).filter((s: string) => SP.includes(s)),
    temp: num(o?.temp), ph: num(o?.ph), analysis: cleanAna(o?.analysis),
  })).filter((o: any) => o.source || o.spring_name || o.temp || o.ph || o.springs.length);
}

async function callApi(body: any) {
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) throw new Error("ANTHROPIC_API_KEY が設定されていません");
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d?.error?.message || "AIの呼び出しに失敗しました");
  return d;
}
const textOf = (d: any) => (d.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("");

// 決まった形で必ず返してもらう（ツール呼び出しの形を強制する）
async function structured(content: unknown, maxTokens = 2500) {
  const d = await callApi({
    model: MODEL, max_tokens: maxTokens, messages: [{ role: "user", content }],
    tools: [{ name: "result", description: "調べた・読み取った結果を、指示された形式の項目で返す", input_schema: { type: "object", additionalProperties: true } }],
    tool_choice: { type: "tool", name: "result" },
  });
  const t = (d.content || []).find((c: any) => c.type === "tool_use");
  if (!t?.input || typeof t.input !== "object") throw new Error("結果を受け取れませんでした");
  return t.input;
}

const RESULT_TOOL = { name: "result", description: "調べた・読み取った結果を、指示された形式の項目で返す", input_schema: { type: "object", additionalProperties: true } };
const hasValues = (j: any) => !!(j && (j.springName || (Array.isArray(j.springs) && j.springs.length) || j.temp || j.ph));
// ---- 温泉地の3文字略号（みんなで共有する台帳 onsen_codes に、1温泉地1つで保存）
// よみ（ひらがな）→ ローマ字 → 候補を順に試して、まだ使われていない最初の3文字にする
const KANA: Record<string, string> = { "きゃ":"kya","きゅ":"kyu","きょ":"kyo","しゃ":"sha","しゅ":"shu","しょ":"sho","ちゃ":"cha","ちゅ":"chu","ちょ":"cho","にゃ":"nya","にゅ":"nyu","にょ":"nyo","ひゃ":"hya","ひゅ":"hyu","ひょ":"hyo","みゃ":"mya","みゅ":"myu","みょ":"myo","りゃ":"rya","りゅ":"ryu","りょ":"ryo","ぎゃ":"gya","ぎゅ":"gyu","ぎょ":"gyo","じゃ":"ja","じゅ":"ju","じょ":"jo","びゃ":"bya","びゅ":"byu","びょ":"byo","ぴゃ":"pya","ぴゅ":"pyu","ぴょ":"pyo",
  "あ":"a","い":"i","う":"u","え":"e","お":"o","か":"ka","き":"ki","く":"ku","け":"ke","こ":"ko","さ":"sa","し":"shi","す":"su","せ":"se","そ":"so","た":"ta","ち":"chi","つ":"tsu","て":"te","と":"to","な":"na","に":"ni","ぬ":"nu","ね":"ne","の":"no","は":"ha","ひ":"hi","ふ":"fu","へ":"he","ほ":"ho","ま":"ma","み":"mi","む":"mu","め":"me","も":"mo","や":"ya","ゆ":"yu","よ":"yo","ら":"ra","り":"ri","る":"ru","れ":"re","ろ":"ro","わ":"wa","を":"o","ん":"n",
  "が":"ga","ぎ":"gi","ぐ":"gu","げ":"ge","ご":"go","ざ":"za","じ":"ji","ず":"zu","ぜ":"ze","ぞ":"zo","だ":"da","ぢ":"ji","づ":"zu","で":"de","ど":"do","ば":"ba","び":"bi","ぶ":"bu","べ":"be","ぼ":"bo","ぱ":"pa","ぴ":"pi","ぷ":"pu","ぺ":"pe","ぽ":"po","ぁ":"a","ぃ":"i","ぅ":"u","ぇ":"e","ぉ":"o","ゔ":"vu" };
// よみを拍（モーラ）ごとのローマ字に分ける。「おんせん」「おんせんきょう」は外す
function morae(yomi: string): string[] {
  let s = (yomi || "").normalize("NFKC").replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60)).replace(/[^ぁ-ゔー]/g, "");
  s = s.replace(/(おんせんきょう|おんせんごう|おんせん)$/, "");
  const out: string[] = [];
  for (let i = 0; i < s.length; i++) {
    const two = s.slice(i, i + 2);
    if (KANA[two]) { out.push(KANA[two]); i++; continue; }
    const c = s[i];
    if (c === "っ" || c === "ー") continue;
    if (KANA[c]) out.push(KANA[c]);
  }
  return out;
}
// 候補：拍の頭の文字を優先して並べ、だめならローマ字の文字の組み合わせ、最後はA〜Zの組み合わせ
function codeCandidates(yomi: string): string[] {
  const m = morae(yomi);
  if (!m.length) return [];
  // 「ん」と、母音だけの拍（のばす音など）は頭文字に使わない（1拍目は使う）
  const core = m.filter((x, i) => i === 0 || (x !== "n" && !/^[aiueo]$/.test(x)));
  const heads = core.map((x) => x[0].toUpperCase());
  const letters = m.join("").toUpperCase().split("");
  const out: string[] = [], add = (c: string) => { if (/^[A-Z]{3}$/.test(c) && !out.includes(c)) out.push(c); };
  const n = heads.length;
  if (n === 2) { add(heads[0] + heads[1] + core[1].slice(-1).toUpperCase()); add(heads[0] + core[0].slice(-1).toUpperCase() + heads[1]); }
  if (n >= 3) { add(heads[0] + heads[1] + heads[2]); add(heads[0] + heads[1] + heads[n - 1]); add(heads[0] + heads[n - 2] + heads[n - 1]);
    for (let i = 1; i < n; i++) for (let j = i + 1; j < n; j++) add(heads[0] + heads[i] + heads[j]); }
  for (let i = 1; i < letters.length; i++) for (let j = i + 1; j < letters.length; j++) add(letters[0] + letters[i] + letters[j]);
  for (const a of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") for (const b of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") add(letters[0] + a + b);
  return out;
}

// 温泉地名の一覧に略号を付ける。台帳にあればそれを、なければよみから作って台帳に足す
async function assignCodes(db: any, items: { name: string; yomi?: string }[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const list = items.filter((x) => x.name && norm(x.name)).slice(0, 30);
  if (!list.length) return out;
  const keys = [...new Set(list.map((x) => norm(x.name)))];
  const { data: have } = await db.from("onsen_codes").select("key,code").in("key", keys);
  (have || []).forEach((r: any) => (out[r.key] = r.code));
  const miss = list.filter((x, i, a) => !out[norm(x.name)] && a.findIndex((y) => norm(y.name) === norm(x.name)) === i);
  if (!miss.length) return out;
  // よみがわからないものは、まとめて1回だけAIに聞く（検索なし・安い。ポイントは使わない）
  const noY = miss.filter((x) => !x.yomi || !/[ぁ-ゔァ-ヶ]/.test(x.yomi));
  if (noY.length) {
    try {
      const j = await structured(`次の日本の温泉地名の読みを、ひらがなで答えてください。JSONだけを返すこと。形式: {"readings":[{"name":"温泉地名","yomi":"ひらがな"}]}\n${noY.map((x) => x.name).join("\n")}`, 800);
      for (const r of j?.readings || []) { const t = noY.find((x) => x.name === r?.name); if (t) t.yomi = String(r.yomi || ""); }
    } catch { /* よみが取れなければ、その温泉地は今回は付けない */ }
  }
  for (const x of miss) {
    const key = norm(x.name);
    for (const c of codeCandidates(x.yomi || "").slice(0, 400)) {
      const { error } = await db.from("onsen_codes").insert({ key, name: x.name, yomi: x.yomi || null, code: c });
      if (!error) { out[key] = c; break; }
      if (error.code !== "23505") break;
      // 同じ温泉地が同時に登録された場合はそれを使う。略号がかぶった場合は次の候補へ
      const { data: now } = await db.from("onsen_codes").select("code").eq("key", key).maybeSingle();
      if (now?.code) { out[key] = now.code; break; }
    }
  }
  return out;
}

// 1回の呼び出しごとの記録：どこで値が取れなかったか（管理者の画面にだけ出す）と、途中経過を画面に送る関数
type Ctx = { trace: string[]; step: (k: string, text: string) => void };
const noCtx = (): Ctx => ({ trace: [], step: () => {} });
// 文章の中の、検索結果からの引用（cited_text）も集める。ここに実際の数値が書かれていることが多い
const citesOf = (blocks: any[]) => [...new Set(blocks.filter((c: any) => c.type === "text").flatMap((c: any) => (c.citations || []).map((x: any) => x?.cited_text).filter(Boolean)))];
// 値を足し合わせる：base の空いている項目だけを add で埋める（見つかった値は消さない）
const emptyV = (v: unknown) => v == null || v === "" || (Array.isArray(v) && !v.length) || (typeof v === "object" && !Array.isArray(v) && !Object.keys(v as object).length);
function merge(base: any, add: any) {
  if (!add || typeof add !== "object") return base || {};
  const out: any = { ...(base || {}) };
  for (const [k, v] of Object.entries(add)) {
    if (k === "analysis" && v && typeof v === "object") { const a = { ...(out.analysis || {}) }; for (const [ak, av] of Object.entries(v as object)) if (emptyV(a[ak]) && !emptyV(av)) a[ak] = av; out.analysis = a; }
    else if (emptyV(out[k]) && !emptyV(v)) out[k] = v;
  }
  return out;
}
// pH と源泉温度がそろっているか（数字が入っているか）
const hasNum = (v: unknown) => /\d/.test(String(v ?? ""));
const missingPT = (j: any) => [!hasNum(j?.temp) && "源泉温度", !hasNum(j?.ph) && "pH"].filter(Boolean) as string[];
async function claude(content: unknown, search: boolean, ctx: Ctx = noCtx(), focus = "") {
  if (!search) return await structured(content);
  const tools: any[] = [{ type: "web_search_20250305", name: "web_search", max_uses: 3 }];
  const messages: any[] = [{ role: "user", content }];
  const body: any = { model: MODEL, max_tokens: 3000, messages, tools };
  ctx.step("search", "Web検索しています");
  let d = await callApi(body);
  const all: any[] = [...(d.content || [])];
  // Web検索が長いと途中で一旦止まる（pause_turn）ので、続きを頼む
  for (let i = 0; i < 3 && d.stop_reason === "pause_turn"; i++) {
    ctx.step("search", "さらに検索しています");
    messages.push({ role: "assistant", content: d.content });
    d = await callApi({ ...body, messages });
    all.push(...(d.content || []));
  }
  const pages = () => all.filter((c: any) => c.type === "web_search_tool_result" && Array.isArray(c.content))
    .flatMap((c: any) => c.content).filter((x: any) => x?.url);
  ctx.trace.push(`検索${pages().length}件・終了=${d.stop_reason}`);
  const queries = all.filter((c: any) => c.type === "server_tool_use" && c.input?.query).map((c: any) => String(c.input.query)).slice(0, 3);
  ctx.step("found", `${queries.length ? "「" + queries.join("」「") + "」で" : ""}検索しました（ページ${pages().length}件）`);
  ctx.step("read", "見つけたページから値を読み取っています");
  let best: any = {};
  try { best = merge(best, pickJson(textOf(d))); ctx.trace.push(hasValues(best) ? "1回目:値あり" : "1回目:JSONだが値が空"); } catch { ctx.trace.push("1回目:文章のみ"); }
  const done = () => hasValues(best) && !missingPT(best).length;
  if (!done()) ctx.trace.push("足りない:" + (hasValues(best) ? missingPT(best).join("・") : "全部"));

  // 2回目：同じ会話の中で、足りない値を名指しして探し直してもらう（必要なら追加で検索してよい）
  if (!done()) {
    const miss = hasValues(best) ? missingPT(best) : ["泉質", "源泉温度", "pH"];
    ctx.step("retry", `${miss.join("と")}がまだ空なので、探し直しています`);
    try {
      const d2 = await callApi({ ...body, messages: [...messages, { role: "assistant", content: d.content }, { role: "user", content:
        `${miss.join("・")}がまだ空です。ここまでの検索結果をもう一度よく読み、見つからなければ「施設名 泉温 pH」「施設名 温泉分析書」のように検索し直して、${miss.join("・")}を必ず探してください。分析書の「泉温」「源泉温度」「pH値」「水素イオン濃度」の欄に書かれた値です。答えは、最初の指示の形式のJSONだけで、すでにわかっている値も含めて全体を返すこと。どうしても見つからない項目だけ空にすること。` }] });
      all.push(...(d2.content || []));
      best = merge(best, pickJson(textOf(d2)));
      ctx.trace.push(done() ? "2回目:そろった" : "2回目:まだ " + missingPT(best).join("・"));
    } catch (e) { ctx.trace.push("2回目:失敗 " + String((e as Error)?.message || e).slice(0, 80)); }
  }

  // 3回目：AIの文章と、検索結果からの引用（ページの抜粋）を読み直して整理してもらう（検索なしで安い）
  if (!done()) {
    const notes = all.filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n");
    const cites = citesOf(all).join("\n");
    ctx.trace.push(`引用${citesOf(all).length}件`);
    if (notes.trim() || cites.trim()) {
      ctx.step("sort", "ページの抜粋からpH・源泉温度を探しています");
      try {
        const j3 = await structured(`次の調査メモと検索結果の抜粋に書かれている値を、指定の形式の項目にまとめてください。特に「泉温（源泉温度）」と「pH値（水素イオン濃度）」は、抜粋の中に数字があれば必ず入れること。書かれている数値・泉質名・源泉名は省略せずに入れ、どこにも無い値だけ空文字にすること。\n\n形式の指示:\n${typeof content === "string" ? content : ""}\n\n調査メモ:\n${notes.slice(0, 5000)}\n\n検索結果の抜粋:\n${cites.slice(0, 6000)}`);
        best = merge(best, j3);
        ctx.trace.push(done() ? "3回目:そろった" : "3回目:まだ " + (hasValues(best) ? missingPT(best).join("・") : "全部"));
      } catch (e) { ctx.trace.push("3回目:失敗 " + String((e as Error)?.message || e).slice(0, 80)); }
    }
  }

  // 4回目：pH・源泉温度だけがまだ空なら、それだけに絞って新しく検索する
  if (focus && hasValues(best) && missingPT(best).length) {
    const miss = missingPT(best);
    ctx.step("retry", `「${focus}」の${miss.join("と")}に絞って検索しています`);
    try {
      const m4: any[] = [{ role: "user", content: `日本の温泉施設「${focus}」の温泉分析書（掲示されている成分表）に書かれている「${miss.join("」「")}」だけを、Web検索で調べてください。ブログや口コミに書き写された分析書の値でもかまいません。JSONだけを返すこと。形式: {"temp":"源泉温度の数字（℃なし）","ph":"pHの数字","source":"源泉名","sources":[{"title":"","url":""}]}。見つからない項目は空文字にすること。` }];
      let d4 = await callApi({ model: MODEL, max_tokens: 1500, messages: m4, tools });
      for (let i = 0; i < 2 && d4.stop_reason === "pause_turn"; i++) { m4.push({ role: "assistant", content: d4.content }); d4 = await callApi({ model: MODEL, max_tokens: 1500, messages: m4, tools }); }
      all.push(...(d4.content || []));
      let j4: any = null;
      try { j4 = pickJson(textOf(d4)); } catch { j4 = await structured(`次のメモから、源泉温度とpHの数字をJSON {"temp":"","ph":"","source":""} で取り出してください。無ければ空文字。\n\n${textOf(d4).slice(0, 3000)}\n\n${citesOf(d4.content || []).join("\n").slice(0, 3000)}`); }
      best = merge(best, { temp: j4?.temp, ph: j4?.ph, source: j4?.source });
      ctx.trace.push(done() ? "4回目:そろった" : "4回目:まだ " + missingPT(best).join("・"));
    } catch (e) { ctx.trace.push("4回目:失敗 " + String((e as Error)?.message || e).slice(0, 80)); }
  }
  if (hasValues(best) && missingPT(best).length) ctx.step("sort", `${missingPT(best).join("と")}は、どのページにも見つかりませんでした`);
  const found = pages().slice(0, 3).map((x: any) => ({ title: x.title || "", url: x.url }));
  return (!Array.isArray(best.sources) || !best.sources.length) && found.length ? { ...best, sources: found } : best;
}

// 保存済みの施設データ（old）の空いている項目だけを、AIの結果（add）で埋める。埋めた項目名も返す
const LABEL: Record<string, string> = { spring_name: "泉質名", springs: "泉質", temp: "源泉温度", ph: "pH", source: "源泉名", address: "住所", pref: "都道府県", code: "略号", lat: "位置", others: "ほかの源泉" };
const blank = (v: unknown) => v == null || v === "" || (Array.isArray(v) && !v.length);
export function fillBlanks(old: any, add: any) {
  const patch: Record<string, unknown> = {}, filled: string[] = [];
  for (const k of Object.keys(LABEL)) {
    if (blank(old[k]) && !blank(add[k])) { patch[k] = add[k]; filled.push(LABEL[k]); if (k === "lat") patch.lng = add.lng; }
  }
  const a = { ...(old.analysis || {}) }; let na = 0;
  for (const [k, v] of Object.entries(add.analysis || {})) if (blank(a[k]) && !blank(v)) { a[k] = v; na++; }
  if (na) { patch.analysis = a; filled.push(`分析書の詳しい値${na}項目`); }
  const urls = new Set((old.sources || []).map((x: any) => x.url));
  const more = (add.sources || []).filter((x: any) => x.url && !urls.has(x.url));
  if (more.length && filled.length) patch.sources = [...(old.sources || []), ...more].slice(0, 8);
  return { patch, filled };
}

// 新しいAPIキー（sb_secret_…）だけのプロジェクトでも、昔の service_role キーのプロジェクトでも動くようにする
function serverKey() {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    return keys.default || Object.values(keys)[0] as string;
  } catch { /* 下で落ちる */ }
  throw new Error("サーバー用のキーが見つかりません");
}

async function handle(req: Request, input: any, ctx: Ctx): Promise<Response> {
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const db = createClient(url, serverKey(), { auth: { persistSession: false } });
    // ログイン中の人かどうかは、ここで自分で確かめる（Supabaseの「Verify JWT」はオフで使う）
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = token ? await db.auth.getUser(token) : { data: { user: null } };
    if (!user) return json({ error: "ログインしてください" }, 401);

    const mode = String(input.mode || "");
    const onsen = str(input.onsen), facility = str(input.facility);

    // 今月の利用回数と、追加回数（プロモーションコード・回数パック）の残り
    const { data: prof } = await db.from("profiles").select("plan,plan_until").eq("id", user.id).maybeSingle();
    // 支払いの通知が届かなかったときのために、期間の終わりから3日過ぎたplusは無料として扱う
    const plus = prof?.plan === "plus" && (!prof.plan_until || new Date(prof.plan_until).getTime() > Date.now() - 3 * 864e5);
    const plan = plus ? "plus" : "free", lim = LIMITS[plan];
    const since = new Date(); since.setUTCDate(1); since.setUTCHours(0, 0, 0, 0);
    const { data: used } = await db.from("ai_usage").select("pt,failed").eq("user_id", user.id).eq("cached", false).gte("created_at", since.toISOString());
    const st = { used: 0, fails: 0, bonus: 0 };
    (used || []).forEach((u: any) => { if (u.failed) st.fails++; st.used += u.pt || 0; });
    const { data: bal } = await db.rpc("credit_balance", { uid: user.id });
    st.bonus = Math.max(0, Number(bal) || 0);
    const q = () => ({ plan, used: st.used, limit: lim, bonus: st.bonus, cost: COST });
    const quota = q();
    const canUse = (k: string) => Math.max(0, lim - st.used) + st.bonus >= COST[k];
    // 1回分を記録する。何も取れなかった回は（月FAIL_FREE回まで）0pt。月のポイントで足りない分は追加ポイントから引く
    const record = async (k: string, ok: boolean) => {
      if (!ok && st.fails < FAIL_FREE) { st.fails++; await db.from("ai_usage").insert({ user_id: user.id, kind: k, failed: true }); return false; }
      const fromMonth = Math.min(COST[k], Math.max(0, lim - st.used)), fromBonus = COST[k] - fromMonth;
      await db.from("ai_usage").insert({ user_id: user.id, kind: k, pt: fromMonth, bonus_pt: fromBonus });
      st.used += fromMonth; st.bonus -= fromBonus;
      return true;
    };
    if (mode === "quota") return json({ quota });

    // 温泉地の略号を付ける（ポイントは使わない）
    if (mode === "codes") {
      const names = (Array.isArray(input.names) ? input.names : []).map((x: unknown) => str(x)).filter(Boolean).slice(0, 30);
      return json({ codes: await assignCodes(db, names.map((name: string) => ({ name }))) });
    }

    if (mode === "web") {
      if (!onsen && !facility) return json({ error: "温泉名か施設名を入れてください" }, 400);
      const key = norm(onsen) + "|" + norm(facility);
      ctx.step("check", "みんなのデータを確認しています");
      const { data: hit } = await db.from("facilities").select("*").eq("key", key).maybeSingle();
      // refresh: 保存済みの値があっても、AIで調べ直して足りない値を足す（ポイントは通常どおり使う）
      const refresh = !!input.refresh && !!hit;
      if (hit && !refresh) {
        await db.from("ai_usage").insert({ user_id: user.id, kind: "web", cached: true });
        return json({ result: hit, cached: true, quota });
      }
      if (!canUse("web")) return json({ error: "limit", quota }, 429);
      const prompt = facility
        ? `日本の温泉施設「${facility}」${onsen ? `（温泉地：${onsen}）` : ""}について、施設の公式サイトや掲示されている温泉分析書（成分表）の値を調べ、JSONだけを返してください。形式: {"name":"温泉地名","facility":"施設の正式名","pref":"都道府県名（県・府・都は付けない）","yomi":"温泉地名のよみ（ひらがな）","springName":"分析書の泉質名","springs":[],"source":"源泉名","temp":"分析書の源泉温度（数字のみ）","ph":"分析書のpH値（数字のみ）","address":"住所","lat":35.123,"lng":139.123,"note":"30字以内の特徴",${ANA},"others":[{"source":"2本目以降の源泉名","springName":"泉質名","springs":[],"temp":"源泉温度","ph":"pH"}],"sources":[{"title":"","url":""}]}。${CLS}${ANA_NOTE}この施設で使っている源泉が複数あるときは、主な1つを上の項目に、残りをすべて others に1つずつ入れること（1つだけなら others は空配列）。分析書の値が見つからない項目は空文字にし、推測や温泉地の一般的な値で埋めないこと。lat・lngは施設の緯度経度の数値（例の値は使わない）で、わからなければnull。`
        : `日本の温泉地「${onsen}」の基本情報を調べ、JSONだけを返してください。形式: {"name":"正式な温泉地名","pref":"都道府県名（県・府・都は付けない）","yomi":"温泉地名のよみ（ひらがな）","springs":[],"temp":"源泉温度の目安（例: 約55 / 約40〜90）","ph":"pHの目安（数字のみ）","lat":35.123,"lng":139.123,"note":"30字以内の特徴","sources":[{"title":"","url":""}]}。${CLS}lat・lngは温泉街の緯度経度の数値（例の値は使わない）で、わからなければnull。わからない項目は空文字か空配列にし、推測で埋めないこと。`;
      const r = clean(await claude(prompt, true, ctx, facility ? `${facility}${onsen ? "（" + onsen + "）" : ""}` : onsen));
      if (r.address) { const g = await gsiGeo(r.address, r.pref); if (g) { r.lat = g.lat; r.lng = g.lng; } }
      const oname = r.onsen || onsen;
      if (oname) { try { r.code = (await assignCodes(db, [{ name: oname, yomi: r.yomi }]))[norm(oname)] || ""; } catch { /* 略号が付かなくても続ける */ } }
      const found = facility ? !!(r.springs.length || r.spring_name || r.ph || r.temp) : !!(r.springs.length || r.temp || r.ph || r.pref || r.lat);
      const counted = await record("web", found);
      if (found) ctx.step("save", "みんなのデータに保存しています");
      const row = { key, onsen: r.onsen || onsen, facility: r.facility || facility, pref: r.pref, code: r.code, spring_name: r.spring_name, springs: r.springs, temp: r.temp, ph: r.ph, source: r.source, address: r.address, lat: r.lat, lng: r.lng, analysis: r.analysis, sources: r.sources, others: r.others, origin: "web", created_by: user.id, updated_at: new Date().toISOString() };
      if (refresh) {
        // すでに入っている値は書き換えず、空いているところだけAIの結果で埋める
        const { patch, filled } = fillBlanks(hit, row);
        if (filled.length) await db.from("facilities").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", hit.id);
        return json({ result: { ...hit, ...patch, note: r.note }, cached: false, refreshed: true, filled, empty: !found, counted, quota: q(), trace: ctx.trace });
      }
      if (r.springs.length || r.spring_name || r.ph || r.temp) await db.from("facilities").upsert(row, { onConflict: "key", ignoreDuplicates: true });
      return json({ result: { ...row, note: r.note }, cached: false, empty: !found, counted, quota: q(), trace: ctx.trace });
    }

    if (mode === "scan") {
      const img = String(input.image || "");
      if (!img || img.length > 4_000_000) return json({ error: "画像が大きすぎるか、ありません" }, 400);
      if (!canUse("scan")) return json({ error: "limit", quota }, 429);
      ctx.step("read", "分析書の写真を読み取っています");
      const r = clean(await claude([
        { type: "image", source: { type: "base64", media_type: "image/jpeg", data: img } },
        { type: "text", text: `この写真は日本の温泉の「温泉分析書（成分表）」です。書かれている値だけを読み取り、JSONだけを返してください。形式: {"facility":"施設名や申請者名（書かれていれば）","springName":"泉質名をそのまま","springs":[],"source":"源泉名","temp":"源泉温度（湧出地の泉温。数字のみ）","ph":"pH値（数字のみ）","address":"湧出地（書かれていれば）",${ANA}}。${CLS}${ANA_NOTE}読めない項目は空文字にし、推測しないこと。分析書でなければ全項目を空にすること。` },
      ], false));
      const hasAna = Object.values(r.analysis || {}).some((v: any) => (Array.isArray(v) ? v.length : !!v));
      const found = !!(r.spring_name || r.ph || r.temp || r.springs.length || hasAna);
      const counted = await record("scan", found);
      if (found) ctx.step("save", "読み取った値を保存しています");
      // 施設名がわかっていれば、分析書の値をみんなのデータとして保存（Web検索の結果より優先）
      if ((onsen || facility) && (r.spring_name || r.ph || Object.keys(r.analysis).length)) {
        const key = norm(onsen) + "|" + norm(facility);
        await db.from("facilities").upsert({ key, onsen, facility, spring_name: r.spring_name, springs: r.springs, temp: r.temp, ph: r.ph, source: r.source, address: r.address, analysis: r.analysis, origin: "scan", created_by: user.id, updated_at: new Date().toISOString() }, { onConflict: "key" });
      }
      return json({ result: r, empty: !found, counted, quota: q() });
    }
    return json({ error: "mode" }, 400);
  } catch (e) {
    return json({ error: String((e as Error)?.message || e) }, 500);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const input = await req.json().catch(() => ({}));
  const ctx: Ctx = { trace: ["関数の版 2026-12-30a"], step: () => {} };
  if (!input.stream) return await handle(req, input, ctx);
  // stream: 途中経過を1行ずつ送り、最後に結果（final）を送る
  const enc = new TextEncoder();
  const { readable, writable } = new TransformStream();
  const w = writable.getWriter();
  const send = (o: unknown) => w.write(enc.encode(JSON.stringify(o) + "\n")).catch(() => {});
  ctx.step = (k, text) => { send({ step: k, text }); };
  (async () => {
    let res: Response;
    try { res = await handle(req, input, ctx); } catch (e) { res = json({ error: String((e as Error)?.message || e) }, 500); }
    const body = await res.json().catch(() => ({}));
    await send({ final: true, status: res.status, body });
    await w.close().catch(() => {});
  })();
  return new Response(readable, { headers: { ...cors, "Content-Type": "application/x-ndjson", "Cache-Control": "no-cache" } });
});
