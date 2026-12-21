// 湯めぐりログ：支払い（Stripe）の画面を開くための Edge Function
// Stripe のシークレットキー（STRIPE_SECRET_KEY）はここだけで使い、ブラウザには渡しません。
// 使う設定（Supabase の Edge Functions → Secrets）:
//   STRIPE_SECRET_KEY   … Stripe のシークレットキー（sk_test_… / sk_live_…）
//   STRIPE_PRICE_PACK   … ポイントパックの価格ID（price_…、1回払い）
//   STRIPE_PRICE_PLUS   … plusプランの価格ID（price_…、毎月）
//   PACK_PT  … ポイントパック1つで増えるポイント（なければ 80）
//   PLUS_PT  … plusプランの月のポイント（ai 関数と同じ値。なければ 200）
//   WEB_PT / SCAN_PT … 1回で減るポイント（ai 関数と同じ値。なければ 3 / 1。表示にだけ使う）
//   APP_URL             … 支払い後に戻るURL（なければ https://dev-sourin.github.io/onsen-log/）
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const env = (k: string, d = "") => (Deno.env.get(k) || d).trim();
const envN = (k: string, d: number) => { const v = parseInt(env(k)); return Number.isFinite(v) && v >= 0 ? v : d; };

function serverKey() {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  try { const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); return keys.default || Object.values(keys)[0] as string; } catch { /* 下で落ちる */ }
  throw new Error("サーバー用のキーが見つかりません");
}

// Stripe の API を直接呼ぶ（ライブラリなし）。入れ子の値は metadata[user_id] の形で送る
function form(o: Record<string, unknown>, pre = "", out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(o)) {
    if (v == null) continue;
    const key = pre ? `${pre}[${k}]` : k;
    if (typeof v === "object") form(v as Record<string, unknown>, key, out);
    else out.append(key, String(v));
  }
  return out;
}
export async function stripe(path: string, body?: Record<string, unknown>, method = body ? "POST" : "GET", idem?: string) {
  const headers: Record<string, string> = { Authorization: "Bearer " + env("STRIPE_SECRET_KEY"), "Content-Type": "application/x-www-form-urlencoded" };
  // 同じ操作を2回送っても、Stripe 側で1回分にまとめてもらう（ボタンの連打や通信のやり直し対策）
  if (idem) headers["Idempotency-Key"] = idem;
  const r = await fetch("https://api.stripe.com/v1/" + path, {
    method,
    headers,
    body: body ? form(body) : undefined,
  });
  const j = await r.json();
  if (!r.ok) throw new Error("Stripe: " + (j?.error?.message || r.status));
  return j;
}

// 保存してあるお客さんIDが、今のキー（テスト／本番）の Stripe に本当にあるか
async function validCustomer(id?: string | null) {
  if (!id) return null;
  try { const c = await stripe("customers/" + id); return c?.deleted ? null : id; } catch { return null; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, serverKey(), { auth: { persistSession: false } });
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = token ? await db.auth.getUser(token) : { data: { user: null } };
    if (!user) return json({ error: "ログインしてください" }, 401);

    const input = await req.json().catch(() => ({}));
    const mode = String(input.mode || "");
    const enabled = !!(env("STRIPE_SECRET_KEY") && env("STRIPE_PRICE_PACK") && env("STRIPE_PRICE_PLUS"));
    const { data: prof } = await db.from("profiles").select("plan,plan_status,plan_until,stripe_customer_id,is_admin").eq("id", user.id).maybeSingle();
    const pack = { pt: envN("PACK_PT", 80) };
    const plusLim = { pt: envN("PLUS_PT", 200) };
    const cost = { web: Math.max(1, envN("WEB_PT", 3)), scan: Math.max(1, envN("SCAN_PT", 1)) };
    const isPlus = prof?.plan === "plus" && ["active", "trialing", "past_due", "canceling"].includes(prof?.plan_status || "active");

    if (mode === "info") {
      if (!enabled) return json({ enabled: false });
      const [pp, pl] = await Promise.all([stripe("prices/" + env("STRIPE_PRICE_PACK")), stripe("prices/" + env("STRIPE_PRICE_PLUS"))]);
      return json({
        enabled: true, cost, test: env("STRIPE_SECRET_KEY").startsWith("sk_test_"),
        pack: { amount: pp.unit_amount, currency: pp.currency, ...pack },
        plus: { amount: pl.unit_amount, currency: pl.currency, interval: pl.recurring?.interval || "month", ...plusLim },
        plan: isPlus ? "plus" : "free", plan_status: prof?.plan_status || null, plan_until: prof?.plan_until || null,
        can_manage: !!prof?.stripe_customer_id,
      });
    }
    if (!enabled) return json({ error: "支払いの準備ができていません" }, 503);
    const app = env("APP_URL", "https://dev-sourin.github.io/onsen-log/");

    // 支払いの管理（カードの変更・解約・領収書）
    if (mode === "portal") {
      const cust = await validCustomer(prof?.stripe_customer_id);
      if (!cust) return json({ error: "まだ支払いの記録がありません" }, 400);
      const s = await stripe("billing_portal/sessions", { customer: cust, return_url: app + "?from=portal", locale: "ja" });
      return json({ url: s.url });
    }

    // テスト用のキーのあいだは、テスト用カードでポイントを増やせてしまうので、管理者だけが購入できる
    const testKey = env("STRIPE_SECRET_KEY").includes("_test_");
    if (mode === "checkout" && testKey && !prof?.is_admin) return json({ error: "test_only" }, 403);
    if (mode === "checkout") {
      const item = input.item === "plus" ? "plus" : "pack";
      if (item === "plus" && isPlus) return json({ error: "already" }, 409);
      // Stripe 側のお客さん情報を1人1つ作って使い回す（支払い管理・解約に使う）
      // テストのときのお客さん情報は本番では使えないので、Stripe に無ければ作り直す
      let customer = await validCustomer(prof?.stripe_customer_id);
      if (!customer) {
        const live = !env("STRIPE_SECRET_KEY").includes("_test_");
        const c = await stripe("customers", { email: user.email, metadata: { user_id: user.id } }, "POST", "customer-" + user.id + (live ? "-live" : "-test"));
        customer = c.id;
        await db.from("profiles").update({ stripe_customer_id: customer }).eq("id", user.id);
      }
      const meta = { user_id: user.id, item, pt: item === "pack" ? pack.pt : 0 };
      const s = await stripe("checkout/sessions", {
        mode: item === "plus" ? "subscription" : "payment",
        customer,
        client_reference_id: user.id,
        line_items: { 0: { price: env(item === "plus" ? "STRIPE_PRICE_PLUS" : "STRIPE_PRICE_PACK"), quantity: 1 } },
        metadata: meta,
        ...(item === "plus" ? { subscription_data: { metadata: { user_id: user.id } } } : { payment_intent_data: { metadata: meta } }),
        locale: "ja",
        success_url: app + "?paid=" + item,
        cancel_url: app + "?paid=cancel",
      });
      return json({ url: s.url });
    }
    return json({ error: "mode" }, 400);
  } catch (e) {
    return json({ error: String((e as Error)?.message || e) }, 500);
  }
});
