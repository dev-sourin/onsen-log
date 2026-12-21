// 湯めぐりログ 管理者ページ
// 権限の判定はデータベース側（is_admin と RLS）で行う。このページを開けても、管理者でなければ何も読めない・書けない。
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const $ = (i) => document.getElementById(i);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const LIMITS = { free: { web: 10, scan: 30 }, plus: { web: 50, scan: 150 } }; // ai/index.ts の初期値と同じ
const norm = (s) => (s || "").normalize("NFKC").replace(/\s+/g, "").replace(/温泉郷?$/, "").toLowerCase(); // ai/index.ts と同じ
const fmtD = (t) => (t ? new Date(t).toLocaleDateString("ja-JP", { year: "numeric", month: "numeric", day: "numeric" }) : "—");
const fmtDT = (t) => (t ? new Date(t).toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
const yen = (n) => "約" + Math.round(n).toLocaleString("ja-JP") + "円";
function toast(t) { const e = document.createElement("div"); e.className = "toast"; e.textContent = t; document.body.appendChild(e); setTimeout(() => e.remove(), 2600); }
const debounce = (f, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };

const sb = createClient(SUPABASE_URL.trim(), SUPABASE_ANON_KEY.trim(), { auth: { persistSession: true, autoRefreshToken: true } });
let me = null;

function show(id) {
  ["stLoading", "stLogin", "stDenied", "stSetup"].forEach((s) => ($(s).hidden = s !== id));
}

// ---- 画面切り替え
const loaded = {};
function view(v) {
  document.querySelectorAll("#seg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === v)));
  document.querySelectorAll(".v").forEach((s) => (s.hidden = s.id !== v));
  if (!loaded[v]) { loaded[v] = true; ({ vSum: loadSum, vUsr: loadUsers, vFac: loadFac, vPro: loadPromo, vAnn: loadAnn })[v](); }
  scrollTo(0, 0);
}
$("seg").onclick = (e) => { const b = e.target.closest("button"); if (b) view(b.dataset.v); };

// ---- 概要
let lastAi = null;
const unit = { web: +(localStorage.getItem("adm-uWeb") ?? 6), scan: +(localStorage.getItem("adm-uScan") ?? 1) };
$("uWeb").value = unit.web; $("uScan").value = unit.scan;
function drawCost() {
  if (!lastAi) return;
  $("costV").textContent = yen(lastAi.web * unit.web + lastAi.scan * unit.scan);
}
for (const k of ["web", "scan"]) {
  const el = $(k === "web" ? "uWeb" : "uScan");
  el.oninput = () => { const v = parseFloat(el.value); unit[k] = isFinite(v) && v >= 0 ? v : 0; localStorage.setItem(k === "web" ? "adm-uWeb" : "adm-uScan", unit[k]); drawCost(); };
}
async function loadSum() {
  const { data: s, error } = await sb.rpc("admin_stats");
  if (error) return toast("読み込めませんでした");
  const k = (n, l) => `<div><b>${Number(n || 0).toLocaleString("ja-JP")}</b><small>${l}</small></div>`;
  $("kUsers").innerHTML = k(s.users, "ユーザー") + k(s.users7, "直近7日の新規") + k(s.active30, "30日以内に記録した人") + k(s.plus, "plusプラン")
    + k(s.visits, "記録の合計") + k(s.visits30, "直近30日の記録") + k(s.facilities, "施設データ") + k(s.friends, "フレンドのつながり");
  lastAi = s.ai || { web: 0, scan: 0, cached: 0 };
  const tot = lastAi.web + lastAi.cached;
  lastAi.failed = lastAi.failed || 0; lastAi.bonus = lastAi.bonus || 0;
  $("aiTitle").textContent = `今月のAI（${new Date(s.month).getMonth() + 1}月1日から）`;
  $("kAi").innerHTML = k(lastAi.web, "Web検索（有料）") + k(lastAi.scan, "分析書の読み取り") + k(lastAi.cached, "キャッシュで無料") + `<div><b>${tot ? Math.round((lastAi.cached / tot) * 100) : 0}%</b><small>Web検索のキャッシュ率</small></div>`
    + k(lastAi.failed, "何も取れず数えなかった回") + k(lastAi.bonus, "追加回数から使った回") + k(s.packs, "回数パックの購入") + k(s.promos, "コードが使われた回");
  drawCost();
  drawChart(s.daily || []);
}
function drawChart(rows) {
  const days = [], by = Object.fromEntries(rows.map((r) => [r.d, r]));
  for (let i = 29; i >= 0; i--) { const d = new Date(Date.now() + 9 * 3600e3 - i * 864e5).toISOString().slice(0, 10); days.push({ d, ...(by[d] || { web: 0, scan: 0, cached: 0 }) }); }
  const max = Math.max(1, ...days.map((x) => x.web + x.scan + x.cached));
  const W = 320, H = 120, top = 8, bot = 18, bw = W / 30, h = H - top - bot;
  let g = `<line x1="0" x2="${W}" y1="${H - bot}" y2="${H - bot}" stroke="var(--line)"/>`;
  days.forEach((x, i) => {
    let y = H - bot; const X = i * bw + 1, w = bw - 2;
    for (const [v, c] of [[x.web, "var(--acc)"], [x.scan, "#4f93d6"], [x.cached, "var(--line)"]]) {
      if (!v) continue; const hh = (v / max) * h; y -= hh;
      g += `<rect x="${X.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${hh.toFixed(1)}" rx="1.5" fill="${c}"><title>${x.d}：Web ${x.web}・分析書 ${x.scan}・キャッシュ ${x.cached}</title></rect>`;
    }
    if (i === 0 || i === 29 || (i % 7 === 0 && i < 26)) g += `<text x="${i === 0 ? 0 : i === 29 ? W : (X + w / 2).toFixed(1)}" y="${H - 4}" text-anchor="${i === 0 ? "start" : i === 29 ? "end" : "middle"}">${+x.d.slice(5, 7)}/${+x.d.slice(8)}</text>`;
  });
  g += `<text x="2" y="${top + 2}" dominant-baseline="hanging">最大 ${max}回</text>`;
  $("chart").innerHTML = g;
}
$("reSum").onclick = loadSum;

// ---- ユーザー
async function loadUsers() {
  const q = $("uQ").value.trim();
  const { data, error } = await sb.rpc("admin_users", { q });
  if (error) return toast("読み込めませんでした");
  $("uCount").textContent = `${data.length}人${data.length >= 300 ? "（新しい順に300人まで）" : ""}`;
  $("uList").innerHTML = data.map((u) => {
    const lim = LIMITS[u.plan] || LIMITS.free;
    const login = u.email?.endsWith("@users.onsen-log.app") ? `ユーザー名：${u.email.split("@")[0]}` : u.email || "";
    return `<div class="it" data-id="${u.id}">
      <div class="t"><b>${esc(u.name || "（名前なし）")}</b><span>${u.is_admin ? '<span class="badge adm">管理者</span> ' : ""}<span class="badge ${u.plan === "plus" ? "plus" : ""}">${esc(u.plan)}</span></span></div>
      <div class="m">${esc(login)}・コード ${esc(u.friend_code)}</div>
      <div class="m">登録 ${fmtD(u.created_at)}・最終ログイン ${fmtDT(u.last_sign_in)}</div>
      <div class="nums"><span>記録 <b>${u.visits}</b></span><span>Web検索 <b>${u.web_used}/${lim.web}</b></span><span>分析書 <b>${u.scan_used}/${lim.scan}</b></span><span>追加の残り Web <b>${u.bonus_web ?? 0}</b>・分析書 <b>${u.bonus_scan ?? 0}</b></span></div>
      ${u.plan_status ? `<div class="m">支払い：${esc(u.plan_status)}${u.plan_until ? `・期間の終わり ${fmtD(u.plan_until)}` : ""}</div>` : ""}
      <div class="plan"><button data-plan="free" aria-pressed="${u.plan !== "plus"}">free</button><button data-plan="plus" aria-pressed="${u.plan === "plus"}">plus</button><button data-grant="1">回数を追加</button></div>
    </div>`;
  }).join("") || '<p class="empty">見つかりません</p>';
}
$("uQ").oninput = debounce(loadUsers);
$("uList").onclick = async (e) => {
  const g = e.target.closest("[data-grant]");
  if (g) {
    const card = g.closest(".it"), name = card.querySelector(".t b").textContent;
    const w = parseInt(prompt(`${name} さんに追加する Web検索 の回数`, "5") ?? ""); if (!Number.isFinite(w)) return;
    const sc = parseInt(prompt(`${name} さんに追加する 分析書 の回数`, "0") ?? ""); if (!Number.isFinite(sc)) return;
    if (w < 0 || sc < 0 || w + sc === 0) return toast("1回以上にしてください");
    const memo = prompt("メモ（任意。例：不具合のおわび）", "") || null;
    const { error } = await sb.rpc("admin_grant", { uid: card.dataset.id, add_web: w, add_scan: sc, memo });
    if (error) return toast("追加できませんでした");
    toast("追加しました"); return loadUsers();
  }
  const b = e.target.closest("[data-plan]"); if (!b || b.getAttribute("aria-pressed") === "true") return;
  const card = b.closest(".it"), name = card.querySelector(".t b").textContent, p = b.dataset.plan;
  if (!confirm(`${name} さんを ${p} プランにしますか？\n（Stripeで支払っている人の場合、次の支払いの通知で元に戻ることがあります）`)) return;
  const { error } = await sb.rpc("admin_set_plan", { uid: card.dataset.id, new_plan: p });
  if (error) return toast("変更できませんでした");
  toast(`${p} プランにしました`); loadUsers();
};

// ---- 施設
let facRows = [], editing = null;
const ORIGIN = { web: "AI検索", scan: "分析書", admin: "管理者" };
async function loadFac() {
  const q = $("fQ").value.trim().replace(/[,()%*\\]/g, " ").trim(), o = $("fO").value;
  let r = sb.from("facilities").select("*", { count: "exact" }).order("updated_at", { ascending: false }).limit(100);
  if (q) r = r.or(`onsen.ilike.%${q}%,facility.ilike.%${q}%`);
  if (o) r = r.eq("origin", o);
  const { data, error, count } = await r;
  if (error) return toast("読み込めませんでした");
  facRows = data;
  $("fCount").textContent = `${count ?? data.length}件${(count ?? 0) > 100 ? "（新しく更新された順に100件）" : ""}`;
  $("fList").innerHTML = data.map((f, i) => `<button class="it" data-i="${i}" type="button">
      <div class="t"><b>${esc(f.facility || "（施設名なし）")}</b><span class="badge">${esc(ORIGIN[f.origin] || f.origin)}</span></div>
      <div class="m">${esc(f.onsen)}${f.pref ? "・" + esc(f.pref) : ""}</div>
      <div class="nums"><span>${esc(f.spring_name || (f.springs || []).join("・") || "泉質なし")}</span><span>${f.temp ? esc(f.temp) + "℃" : ""}</span><span>${f.ph ? "pH " + esc(f.ph) : ""}</span></div>
      <div class="m">更新 ${fmtDT(f.updated_at)}</div>
    </button>`).join("") || '<p class="empty">見つかりません</p>';
}
$("fQ").oninput = debounce(loadFac);
$("fO").onchange = loadFac;
$("fList").onclick = (e) => { const b = e.target.closest("[data-i]"); if (b) openFac(facRows[+b.dataset.i]); };
$("fNew").onclick = () => openFac(null);

const F = ["onsen", "facility", "pref", "code", "spring_name", "temp", "ph", "source", "address"];
function openFac(f) {
  editing = f;
  $("eT").textContent = f ? "施設を編集" : "施設を追加";
  F.forEach((k) => ($("e_" + k).value = f?.[k] ?? ""));
  $("e_springs").value = (f?.springs || []).join(",");
  $("e_analysis").value = JSON.stringify(f?.analysis || {}, null, 1);
  $("e_sources").value = JSON.stringify(f?.sources || [], null, 1);
  $("eMeta").textContent = f ? `由来：${ORIGIN[f.origin] || f.origin}・更新 ${fmtDT(f.updated_at)}` : "";
  $("eErr").textContent = "";
  $("eDel").hidden = !f;
  $("shFac").classList.add("open");
}
const closeFac = () => $("shFac").classList.remove("open");
$("eX").onclick = closeFac;
$("shFac").onclick = (e) => { if (e.target.id === "shFac") closeFac(); };
$("eSave").onclick = async () => {
  const row = {};
  F.forEach((k) => { const v = $("e_" + k).value.trim(); row[k] = v || null; });
  row.onsen = row.onsen || ""; row.facility = row.facility || "";
  if (!row.facility) return ($("eErr").textContent = "施設名を入れてください");
  if (row.code) row.code = row.code.toUpperCase();
  row.springs = $("e_springs").value.split(/[,、，]/).map((s) => s.trim()).filter(Boolean);
  try { row.analysis = JSON.parse($("e_analysis").value || "{}"); row.sources = JSON.parse($("e_sources").value || "[]"); }
  catch { return ($("eErr").textContent = "JSONの形が正しくありません（詳しい値・出典）"); }
  if (typeof row.analysis !== "object" || Array.isArray(row.analysis) || !Array.isArray(row.sources)) return ($("eErr").textContent = "詳しい値は {…}、出典は […] の形にしてください");
  row.key = norm(row.onsen) + "|" + norm(row.facility);
  row.updated_at = new Date().toISOString();
  $("eSave").disabled = true;
  const res = editing
    ? await sb.from("facilities").update({ ...row, origin: editing.origin === "scan" ? "scan" : "admin" }).eq("id", editing.id).select()
    : await sb.from("facilities").insert({ ...row, origin: "admin", created_by: me.id }).select();
  $("eSave").disabled = false;
  if (res.error) return ($("eErr").textContent = res.error.code === "23505" ? "同じ温泉名・施設名のデータがすでにあります" : "保存できませんでした");
  if (!res.data?.length) return ($("eErr").textContent = "保存できませんでした（権限がありません）");
  toast("保存しました"); closeFac(); loadFac();
};
$("eDel").onclick = async () => {
  if (!editing || !confirm(`「${editing.facility}」を削除しますか？元に戻せません。`)) return;
  const { data, error } = await sb.from("facilities").delete().eq("id", editing.id).select();
  if (error || !data?.length) return ($("eErr").textContent = "削除できませんでした");
  toast("削除しました"); closeFac(); loadFac();
};

// ---- プロモーションコード
const ALPH = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 読み間違えやすい O/0・I/1 は使わない
function genCode() {
  const r = crypto.getRandomValues(new Uint8Array(8));
  const s = [...r].map((x) => ALPH[x % ALPH.length]).join("");
  return "YU-" + s.slice(0, 4) + "-" + s.slice(4);
}
$("pGen").onclick = () => ($("pCode").value = genCode());
$("pCode").oninput = () => ($("pCode").value = $("pCode").value.toUpperCase().replace(/[^A-Z0-9-]/g, ""));
async function loadPromo() {
  const { data, error } = await sb.rpc("admin_promos");
  if (error) return toast("読み込めませんでした（005_billing.sql は実行しましたか？）");
  const now = Date.now();
  $("pList").innerHTML = data.map((p) => {
    const expired = p.expires_at && new Date(p.expires_at).getTime() < now, full = p.max_uses != null && p.uses >= p.max_uses;
    const st = !p.active ? ["off", "停止中"] : expired ? ["off", "期限切れ"] : full ? ["off", "上限に達した"] : ["adm", "使える"];
    return `<div class="it" data-code="${esc(p.code)}" data-active="${p.active}">
      <div class="t"><span class="code">${esc(p.code)}</span><span class="badge ${st[0]}">${st[1]}</span></div>
      <div class="nums"><span>Web検索 <b>+${p.web}</b></span><span>分析書 <b>+${p.scan}</b></span><span>使われた <b>${p.uses}${p.max_uses != null ? "/" + p.max_uses : ""}</b>人</span></div>
      <div class="m">${p.expires_at ? "期限 " + fmtD(p.expires_at) + "・" : ""}作成 ${fmtD(p.created_at)}${p.note ? "・" + esc(p.note) : ""}</div>
      <div class="acts"><button data-a="copy" class="copy">コピー</button><button data-a="toggle">${p.active ? "停止する" : "再開する"}</button><button data-a="del" class="del">削除</button></div>
    </div>`;
  }).join("") || '<p class="empty">まだコードはありません</p>';
}
$("pAdd").onclick = async () => {
  const code = $("pCode").value.trim() || genCode();
  const web = parseInt($("pWeb").value) || 0, scan = parseInt($("pScan").value) || 0;
  const max = $("pMax").value.trim() ? parseInt($("pMax").value) : null;
  if (!/^[A-Z0-9-]{4,32}$/.test(code)) return ($("pErr").textContent = "コードは英大文字・数字・ハイフンで4〜32文字にしてください");
  if (web < 0 || scan < 0 || web + scan === 0 || web > 1000 || scan > 1000) return ($("pErr").textContent = "回数は合わせて1回以上、それぞれ1000回までにしてください");
  if (max !== null && !(max > 0)) return ($("pErr").textContent = "使える人数は1以上にしてください");
  const exp = $("pExp").value ? new Date($("pExp").value + "T23:59:59+09:00").toISOString() : null;
  $("pErr").textContent = "";
  const { error } = await sb.from("promo_codes").insert({ code, web, scan, max_uses: max, expires_at: exp, note: $("pNote").value.trim() || null });
  if (error) return ($("pErr").textContent = error.code === "23505" ? "同じコードがすでにあります" : "作れませんでした");
  $("pCode").value = ""; $("pNote").value = ""; toast(`${code} を作りました`); loadPromo();
};
$("pList").onclick = async (e) => {
  const b = e.target.closest("[data-a]"); if (!b) return;
  const card = b.closest(".it"), code = card.dataset.code;
  if (b.dataset.a === "copy") { try { await navigator.clipboard.writeText(code); toast("コピーしました"); } catch { prompt("コピーしてください", code); } return; }
  if (b.dataset.a === "del") {
    if (!confirm(`${code} を削除しますか？\n（すでに使った人の回数は残ります）`)) return;
    const { error } = await sb.from("promo_codes").delete().eq("code", code); if (error) return toast("削除できませんでした");
  } else {
    const { error } = await sb.from("promo_codes").update({ active: card.dataset.active !== "true" }).eq("code", code); if (error) return toast("変更できませんでした");
  }
  loadPromo();
};

// ---- お知らせ
async function loadAnn() {
  const { data, error } = await sb.from("announcements").select("*").order("created_at", { ascending: false }).limit(50);
  if (error) return toast("読み込めませんでした");
  $("nList").innerHTML = data.map((n) => `<div class="it" data-id="${n.id}" data-active="${n.active}">
      <div class="t"><span class="shp">${fmtDT(n.created_at)}</span><span>${n.level === "warn" ? '<span class="badge warn">注意</span> ' : ""}<span class="badge ${n.active ? "adm" : "off"}">${n.active ? "表示中" : "非表示"}</span></span></div>
      <div style="margin-top:6px;white-space:pre-wrap;overflow-wrap:anywhere">${esc(n.body)}</div>
      <div class="acts"><button data-a="toggle">${n.active ? "非表示にする" : "もう一度表示"}</button><button data-a="del" class="del">削除</button></div>
    </div>`).join("") || '<p class="empty">まだお知らせはありません</p>';
}
$("nPost").onclick = async () => {
  const body = $("nBody").value.trim(); if (!body) return;
  $("nPost").disabled = true;
  const { error } = await sb.from("announcements").insert({ body, level: $("nLevel").value });
  $("nPost").disabled = false;
  if (error) return toast("出せませんでした");
  $("nBody").value = ""; toast("アプリに表示しました"); loadAnn();
};
$("nList").onclick = async (e) => {
  const b = e.target.closest("[data-a]"); if (!b) return;
  const card = b.closest(".it"), id = card.dataset.id;
  if (b.dataset.a === "del") {
    if (!confirm("このお知らせを削除しますか？")) return;
    const { error } = await sb.from("announcements").delete().eq("id", id); if (error) return toast("削除できませんでした");
  } else {
    const { error } = await sb.from("announcements").update({ active: card.dataset.active !== "true" }).eq("id", id); if (error) return toast("変更できませんでした");
  }
  loadAnn();
};

// ---- 起動
(async () => {
  const { data: { session } } = await sb.auth.getSession();
  if (!session?.user) return show("stLogin");
  me = session.user;
  const { data, error } = await sb.rpc("is_admin");
  if (error) return show(error.code === "PGRST202" || /is_admin/.test(error.message || "") ? "stSetup" : "stDenied");
  if (!data) {
    const { data: p } = await sb.from("profiles").select("friend_code").eq("id", me.id).maybeSingle();
    $("deniedMsg").textContent = `このアカウントは管理者に設定されていません。フレンドコード：${p?.friend_code || "—"}`;
    return show("stDenied");
  }
  show(null);
  $("seg").hidden = false;
  view("vSum");
})();
