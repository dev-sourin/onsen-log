// 湯めぐりログ：Stripe からの「支払いが終わった」「プランが変わった」通知を受けて反映する Edge Function
// 使う設定（Supabase の Edge Functions → Secrets）:
//   STRIPE_SECRET_KEY      … Stripe のシークレットキー
//   STRIPE_WEBHOOK_SECRET  … Stripe の Webhook の署名シークレット（whsec_…）
// Stripe の Webhook の送り先に設定するイベント:
//   checkout.session.completed / checkout.session.async_payment_succeeded
//   customer.subscription.created / customer.subscription.updated / customer.subscription.deleted
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const env = (k: string, d = "") => (Deno.env.get(k) || d).trim();
const ok = (msg = "ok", status = 200) => new Response(msg, { status });

function serverKey() {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  try { const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); return keys.default || Object.values(keys)[0] as string; } catch { /* 下で落ちる */ }
  throw new Error("サーバー用のキーが見つかりません");
}

// Stripe の署名を確かめる（本物の Stripe から届いた通知だけを受け付ける）
export async function verify(body: string, header: string, secret: string, now = Date.now() / 1000, tolerance = 300) {
  const v1: string[] = [];
  let t = "";
  for (const p of (header || "").split(",")) {
    const [k, v] = p.split("=", 2);
    if (k === "t") t = v; else if (k === "v1") v1.push(v);
  }
  if (!t || !v1.length || !secret) return false;
  if (Math.abs(now - Number(t)) > tolerance) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${body}`)));
  const hex = [...sig].map((b) => b.toString(16).padStart(2, "0")).join("");
  return v1.some((s) => s.length === hex.length && [...s].reduce((d, c, i) => d | (c.charCodeAt(0) ^ hex.charCodeAt(i)), 0) === 0);
}

async function stripe(path: string) {
  const r = await fetch("https://api.stripe.com/v1/" + path, { headers: { Authorization: "Bearer " + env("STRIPE_SECRET_KEY") } });
  const j = await r.json();
  if (!r.ok) throw new Error("Stripe: " + (j?.error?.message || r.status));
  return j;
}

// 支払い期間の終わり（Stripe の新しいAPIでは items の中にある）
const periodEnd = (s: any) => s?.current_period_end || s?.items?.data?.[0]?.current_period_end || null;

export async function handle(event: any, db: any) {
  const o = event.data?.object || {};
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const uid = o.metadata?.user_id || o.client_reference_id;
      if (!uid) return "no user";
      if (o.customer) await db.from("profiles").update({ stripe_customer_id: o.customer }).eq("id", uid);
      if (o.mode === "payment") {
        if (o.payment_status !== "paid") return "not paid yet"; // コンビニ払いなどは、入金の通知（async_payment_succeeded）で反映
        const pt = Math.max(0, parseInt(o.metadata?.pt) || 0);
        if (!pt) return "no points";
        // 決めた商品（ポイントパック）の支払いかを、Stripe の価格IDで確かめる
        const pack = env("STRIPE_PRICE_PACK");
        if (pack) {
          const items = await stripe("checkout/sessions/" + o.id + "/line_items");
          if (!items?.data?.some((li: any) => li.price?.id === pack)) return "not pack";
        }
        // 同じ購入を2回足さない（ref に購入IDを入れ、データベース側でも1回だけに制限している）
        const { error } = await db.from("credits").insert({ user_id: uid, pt, reason: "purchase", ref: o.id });
        if (error && error.code !== "23505") throw new Error(error.message);
        return "pack";
      }
      if (o.mode === "subscription" && o.subscription) {
        const sub = await stripe("subscriptions/" + o.subscription);
        await applySub(sub, db, uid);
        return "plus";
      }
      return "ignored";
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      // 通知は順番が入れ替わって届くことがあるので、通知の中身ではなく Stripe から今の状態を取り直して反映する
      const sub = o.id ? await stripe("subscriptions/" + o.id) : o;
      await applySub(sub, db, sub.metadata?.user_id);
      return "sub";
    }
  }
  return "ignored";
}

async function applySub(sub: any, db: any, uid?: string) {
  // 一時停止中（カスタマーポータルの「一時停止」）は支払いが止まっているので、plusにしない
  const paused = !!sub.pause_collection;
  const live = ["active", "trialing", "past_due"].includes(sub.status) && !paused;
  // 解約の予約済み（期間の終わりで止まる）。期間の終わりまではplusのまま使える
  const canceling = live && !!(sub.cancel_at || sub.cancel_at_period_end);
  const end = (canceling && sub.cancel_at) || periodEnd(sub);
  const patch: Record<string, unknown> = {
    plan: live ? "plus" : "free",
    plan_status: paused ? "paused" : canceling ? "canceling" : sub.status,
    plan_until: end ? new Date(end * 1000).toISOString() : null,
  };
  if (uid) await db.from("profiles").update({ ...patch, stripe_customer_id: sub.customer }).eq("id", uid);
  else await db.from("profiles").update(patch).eq("stripe_customer_id", sub.customer);
}

if (typeof Deno !== "undefined" && (Deno as any).serve) Deno.serve(async (req) => {
  if (req.method !== "POST") return ok("method", 405);
  const body = await req.text();
  if (!(await verify(body, req.headers.get("Stripe-Signature") || "", env("STRIPE_WEBHOOK_SECRET")))) return ok("bad signature", 400);
  const event = JSON.parse(body);
  // テスト用の通知と本番の通知を取り違えない
  const testKey = env("STRIPE_SECRET_KEY").startsWith("sk_test_");
  if (event.livemode === testKey) return ok("mode mismatch");
  const db = createClient(Deno.env.get("SUPABASE_URL")!, serverKey(), { auth: { persistSession: false } });
  const { data: seen } = await db.from("stripe_events").select("id").eq("id", event.id).maybeSingle();
  if (seen) return ok("duplicate");
  try {
    const r = await handle(event, db);
    await db.from("stripe_events").insert({ id: event.id, type: event.type });
    return ok(r);
  } catch (e) {
    // 500 を返すと Stripe が時間をおいて送り直してくれる
    return ok(String((e as Error)?.message || e), 500);
  }
});
