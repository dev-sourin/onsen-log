-- Stripe を本番に切り替えるときに、1回だけ実行する
-- テストのときの「Stripeのお客さん情報」と「plusプランの状態」を消して、全員を無料プランから始め直す
-- （テストのお客さん情報は本番では使えないため。テストで追加されたポイントはそのまま残ります）
-- 管理者ページで手動でplusにした人（Stripeを使っていない人）は、そのままです
update public.profiles
set stripe_customer_id = null, plan = 'free', plan_status = null, plan_until = null
where stripe_customer_id is not null;
