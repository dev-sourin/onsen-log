-- 管理者ページ用：管理者フラグ、お知らせ、集計・ユーザー管理の関数、施設データの編集権限
-- SQL Editor で1回実行。何度実行しても同じ結果になります。
-- 実行したあと、自分を管理者にするSQL（1行）を別に実行してください（README参照）。

-- ── 管理者フラグ（利用者は自分で書き換えられない。update できるのは name だけのまま） ──
alter table public.profiles add column if not exists is_admin boolean not null default false;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

-- ── お知らせ ─────────────────────────────
create table if not exists public.announcements (
  id bigint generated always as identity primary key,
  body text not null check (char_length(body) between 1 and 300),
  level text not null default 'info' check (level in ('info', 'warn')),
  active boolean not null default true,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.announcements enable row level security;
drop policy if exists "announce read" on public.announcements;
create policy "announce read" on public.announcements for select to authenticated using (active or public.is_admin());
drop policy if exists "announce admin insert" on public.announcements;
create policy "announce admin insert" on public.announcements for insert to authenticated with check (public.is_admin());
drop policy if exists "announce admin update" on public.announcements;
create policy "announce admin update" on public.announcements for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "announce admin delete" on public.announcements;
create policy "announce admin delete" on public.announcements for delete to authenticated using (public.is_admin());

-- ── 施設データ：管理者だけ直接編集できる ──────────
drop policy if exists "facilities admin insert" on public.facilities;
create policy "facilities admin insert" on public.facilities for insert to authenticated with check (public.is_admin());
drop policy if exists "facilities admin update" on public.facilities;
create policy "facilities admin update" on public.facilities for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "facilities admin delete" on public.facilities;
create policy "facilities admin delete" on public.facilities for delete to authenticated using (public.is_admin());

-- ── 利用状況の集計 ──────────────────────────
create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  m timestamptz := date_trunc('month', now() at time zone 'UTC') at time zone 'UTC';  -- AIの回数と同じく毎月1日（UTC）で区切る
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
    'ai', (select jsonb_build_object(
             'web',    count(*) filter (where kind = 'web'  and not cached),
             'scan',   count(*) filter (where kind = 'scan' and not cached),
             'cached', count(*) filter (where cached))
           from public.ai_usage where created_at >= m),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('d', d, 'web', w, 'scan', s, 'cached', c) order by d), '[]'::jsonb)
              from (select (created_at at time zone 'Asia/Tokyo')::date d,
                           count(*) filter (where kind = 'web'  and not cached) w,
                           count(*) filter (where kind = 'scan' and not cached) s,
                           count(*) filter (where cached) c
                    from public.ai_usage where created_at > now() - interval '30 days' group by 1) t)
  );
end $$;

-- ── ユーザー一覧 ────────────────────────────
drop function if exists public.admin_users(text);
create or replace function public.admin_users(q text default '')
returns table (id uuid, name text, email text, plan text, friend_code text, is_admin boolean,
               created_at timestamptz, last_sign_in timestamptz, visits bigint, web_used bigint, scan_used bigint)
language plpgsql stable security definer set search_path = public as $$
declare m timestamptz := date_trunc('month', now() at time zone 'UTC') at time zone 'UTC';
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select p.id, p.name, u.email::text, p.plan, p.friend_code, p.is_admin, p.created_at, u.last_sign_in_at,
           (select count(*) from public.visits v where v.user_id = p.id),
           (select count(*) from public.ai_usage a where a.user_id = p.id and a.kind = 'web'  and not a.cached and a.created_at >= m),
           (select count(*) from public.ai_usage a where a.user_id = p.id and a.kind = 'scan' and not a.cached and a.created_at >= m)
    from public.profiles p left join auth.users u on u.id = p.id
    where coalesce(q, '') = ''
       or p.name ilike '%' || q || '%' or u.email ilike '%' || q || '%' or p.friend_code ilike '%' || q || '%'
    order by p.created_at desc
    limit 300;
end $$;

create or replace function public.admin_set_plan(uid uuid, new_plan text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if new_plan not in ('free', 'plus') then raise exception 'bad plan'; end if;
  update public.profiles set plan = new_plan where id = uid;
end $$;

-- ── 権限 ──────────────────────────────────
grant select, insert, update, delete on public.announcements to authenticated;
grant insert, update, delete on public.facilities to authenticated;
revoke all on public.announcements from anon;
revoke all on function public.is_admin() from public, anon;
revoke all on function public.admin_stats() from public, anon;
revoke all on function public.admin_users(text) from public, anon;
revoke all on function public.admin_set_plan(uuid, text) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_stats() to authenticated;
grant execute on function public.admin_users(text) to authenticated;
grant execute on function public.admin_set_plan(uuid, text) to authenticated;
