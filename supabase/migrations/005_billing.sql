-- 課金・プロモーションコード・AIポイント
-- AIの回数は「ポイント」1つにまとめる（初期値：Web検索1回＝3pt、分析書1回＝1pt。重さは ai 関数の WEB_PT / SCAN_PT で変えられる）
-- SQL Editor で1回実行。何度実行しても同じ結果になります（004_admin.sql を先に実行しておくこと）。

-- ── AIの利用記録：使ったポイント（月の分 pt ／ 追加ポイントから bonus_pt）と、何も取れなかった回 ──
alter table public.ai_usage add column if not exists pt int not null default 0;
alter table public.ai_usage add column if not exists bonus_pt int not null default 0;
alter table public.ai_usage add column if not exists failed boolean not null default false;
alter table public.ai_usage drop column if exists bonus;
-- 今月これまでに使った分をポイントに直す（1回だけ。すでに pt が入っている行は触らない）
update public.ai_usage set pt = case kind when 'web' then 3 else 1 end
where not cached and not failed and pt = 0 and bonus_pt = 0
  and created_at >= date_trunc('month', now() at time zone 'UTC') at time zone 'UTC';

-- ── プランの状態（Stripe からの通知でだけ書き換える。利用者は書き換えられない） ──
alter table public.profiles add column if not exists stripe_customer_id text;
alter table public.profiles add column if not exists plan_status text;           -- active / past_due / canceled など
alter table public.profiles add column if not exists plan_until timestamptz;      -- 今の支払い期間の終わり
create unique index if not exists profiles_stripe_customer on public.profiles (stripe_customer_id) where stripe_customer_id is not null;

-- ── 追加ポイントの台帳（月のポイントとは別に、使い切るまで残る） ─────────
create table if not exists public.credits (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  pt int not null check (pt between 1 and 100000),
  reason text not null check (reason in ('promo', 'purchase', 'admin')),
  ref text,            -- コード名 / Stripe の購入ID / 管理者のメモ
  created_at timestamptz not null default now()
);
create index if not exists credits_user on public.credits (user_id);
create unique index if not exists credits_purchase_once on public.credits (ref) where reason = 'purchase';
alter table public.credits enable row level security;
drop policy if exists "own credits" on public.credits;
create policy "own credits" on public.credits for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- 追加ポイントの残り（もらったポイント − 追加ポイントから使ったポイント）
create or replace function public.credit_balance(uid uuid) returns int
language sql stable security definer set search_path = public as $$
  select (coalesce((select sum(c.pt) from public.credits c where c.user_id = uid), 0)
        - coalesce((select sum(a.bonus_pt) from public.ai_usage a where a.user_id = uid), 0))::int
$$;

-- ── プロモーションコード ──────────────────────
create table if not exists public.promo_codes (
  code text primary key check (code ~ '^[A-Z0-9-]{4,32}$'),
  pt int not null check (pt between 1 and 10000),
  max_uses int check (max_uses is null or max_uses > 0),   -- 空なら何人でも
  expires_at timestamptz,                                    -- 空なら期限なし
  active boolean not null default true,
  note text,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.promo_redemptions (
  code text not null references public.promo_codes(code) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (code, user_id)                                -- 1人1回まで
);
create table if not exists public.promo_attempts (           -- 総当たりで当てられないように、間違いの回数を数える
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  ok boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists promo_attempts_user on public.promo_attempts (user_id, created_at desc);
alter table public.promo_codes enable row level security;
alter table public.promo_redemptions enable row level security;
alter table public.promo_attempts enable row level security;
drop policy if exists "promo admin" on public.promo_codes;
create policy "promo admin" on public.promo_codes for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "redemptions admin read" on public.promo_redemptions;
create policy "redemptions admin read" on public.promo_redemptions for select to authenticated using (public.is_admin() or user_id = auth.uid());

create or replace function public.redeem_promo(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  c text := upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g'));
  r public.promo_codes%rowtype;
begin
  if uid is null then return jsonb_build_object('error', 'login'); end if;
  if (select count(*) from public.promo_attempts where user_id = uid and not ok and created_at > now() - interval '1 hour') >= 10 then
    return jsonb_build_object('error', 'too_many');
  end if;
  select * into r from public.promo_codes where code = c for update;
  if not found or not r.active or (r.expires_at is not null and r.expires_at < now()) then
    insert into public.promo_attempts (user_id, ok) values (uid, false);
    return jsonb_build_object('error', 'invalid');
  end if;
  if exists (select 1 from public.promo_redemptions where code = c and user_id = uid) then
    return jsonb_build_object('error', 'used');
  end if;
  if r.max_uses is not null and (select count(*) from public.promo_redemptions where code = c) >= r.max_uses then
    return jsonb_build_object('error', 'full');
  end if;
  insert into public.promo_redemptions (code, user_id) values (c, uid);
  insert into public.credits (user_id, pt, reason, ref) values (uid, r.pt, 'promo', c);
  insert into public.promo_attempts (user_id, ok) values (uid, true);
  return jsonb_build_object('ok', true, 'pt', r.pt);
end $$;

-- ── Stripe の通知を二重に処理しないための記録（Edge Function だけが使う） ──
create table if not exists public.stripe_events (
  id text primary key,
  type text,
  created_at timestamptz not null default now()
);
alter table public.stripe_events enable row level security;

-- ── 管理者用 ──────────────────────────────
drop function if exists public.admin_promos();
create or replace function public.admin_promos() returns table (
  code text, pt int, max_uses int, expires_at timestamptz, active boolean, note text, created_at timestamptz, uses bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query select p.code, p.pt, p.max_uses, p.expires_at, p.active, p.note, p.created_at,
    (select count(*) from public.promo_redemptions x where x.code = p.code)
  from public.promo_codes p order by p.created_at desc limit 200;
end $$;

drop function if exists public.admin_grant(uuid, int, int, text);
create or replace function public.admin_grant(uid uuid, add_pt int, memo text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if coalesce(add_pt, 0) <= 0 then raise exception 'bad amount'; end if;
  insert into public.credits (user_id, pt, reason, ref) values (uid, add_pt, 'admin', left(memo, 100));
end $$;

-- ユーザー一覧に、今月使ったポイント・追加ポイントの残り・プランの状態を足す（返す列が変わるので作り直す）
drop function if exists public.admin_users(text);
create or replace function public.admin_users(q text default '')
returns table (id uuid, name text, email text, plan text, friend_code text, is_admin boolean,
               created_at timestamptz, last_sign_in timestamptz, visits bigint, web_used bigint, scan_used bigint,
               pt_used bigint, bonus_pt int, plan_status text, plan_until timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare m timestamptz := date_trunc('month', now() at time zone 'UTC') at time zone 'UTC';
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select p.id, p.name, u.email::text, p.plan, p.friend_code, p.is_admin, p.created_at, u.last_sign_in_at,
           (select count(*) from public.visits v where v.user_id = p.id),
           (select count(*) from public.ai_usage a where a.user_id = p.id and a.kind = 'web'  and not a.cached and not a.failed and a.created_at >= m),
           (select count(*) from public.ai_usage a where a.user_id = p.id and a.kind = 'scan' and not a.cached and not a.failed and a.created_at >= m),
           (select coalesce(sum(a.pt), 0) from public.ai_usage a where a.user_id = p.id and a.created_at >= m),
           public.credit_balance(p.id), p.plan_status, p.plan_until
    from public.profiles p
    left join auth.users u on u.id = p.id
    where coalesce(q, '') = ''
       or p.name ilike '%' || q || '%' or u.email ilike '%' || q || '%' or p.friend_code ilike '%' || q || '%'
    order by p.created_at desc
    limit 300;
end $$;

-- 集計にも「何も取れず数えなかった回」「追加ポイントから使った分」「売上の件数」を足す
create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  m timestamptz := date_trunc('month', now() at time zone 'UTC') at time zone 'UTC';
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'users',      (select count(*) from public.profiles),
    'users7',     (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'plus',       (select count(*) from public.profiles where plan = 'plus'),
    'visits',     (select count(*) from public.visits),
    'visits30',   (select count(*) from public.visits where created_at > now() - interval '30 days'),
    'active30',   (select count(distinct user_id) from public.visits where created_at > now() - interval '30 days'),
    'facilities', (select count(*) from public.facilities),
    'friends',    (select count(*) from public.friendships where status = 'accepted'),
    'month',      m,
    'packs',      (select count(*) from public.credits where reason = 'purchase' and created_at >= m),
    'promos',     (select count(*) from public.promo_redemptions where created_at >= m),
    'ai', (select jsonb_build_object(
             'web',    count(*) filter (where kind = 'web'  and not cached and not failed),
             'scan',   count(*) filter (where kind = 'scan' and not cached and not failed),
             'cached', count(*) filter (where cached),
             'failed', count(*) filter (where failed),
             'pt',     coalesce(sum(pt), 0),
             'bonus_pt', coalesce(sum(bonus_pt), 0))
           from public.ai_usage where created_at >= m),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('d', d, 'web', w, 'scan', s, 'cached', c) order by d), '[]'::jsonb)
              from (select (created_at at time zone 'Asia/Tokyo')::date d,
                           count(*) filter (where kind = 'web'  and not cached and not failed) w,
                           count(*) filter (where kind = 'scan' and not cached and not failed) s,
                           count(*) filter (where cached) c
                    from public.ai_usage where created_at > now() - interval '30 days' group by 1) t)
  );
end $$;

-- ── 権限 ──────────────────────────────────
grant select on public.credits to authenticated;
grant select, insert, update, delete on public.promo_codes to authenticated;
grant select on public.promo_redemptions to authenticated;
revoke all on public.credits, public.promo_codes, public.promo_redemptions, public.promo_attempts, public.stripe_events from anon;
revoke all on public.promo_attempts, public.stripe_events from authenticated;
revoke all on function public.credit_balance(uuid) from public, anon, authenticated;
revoke all on function public.redeem_promo(text) from public, anon;
revoke all on function public.admin_promos() from public, anon;
revoke all on function public.admin_grant(uuid, int, text) from public, anon;
revoke all on function public.admin_users(text) from public, anon;
grant execute on function public.redeem_promo(text) to authenticated;
grant execute on function public.admin_promos() to authenticated;
grant execute on function public.admin_grant(uuid, int, text) to authenticated;
grant execute on function public.admin_users(text) to authenticated;
-- Edge Function（サーバー用のキー）が使う分
grant execute on function public.credit_balance(uuid) to service_role;
grant select, insert, update on public.credits, public.stripe_events, public.profiles, public.ai_usage to service_role;
