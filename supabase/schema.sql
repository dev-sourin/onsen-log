-- 湯めぐりログ：データベースとアクセス制御
-- Supabase の SQL Editor に全部貼り付けて Run。何度実行しても同じ結果になります。

create extension if not exists pgcrypto;

-- ── プロフィール ─────────────────────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  friend_code text unique not null default upper(substr(encode(gen_random_bytes(4),'hex'),1,6)),
  plan text not null default 'free',            -- free / plus（課金を入れたら更新）
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "own profile read" on public.profiles;
create policy "own profile read" on public.profiles for select using (id = auth.uid());
drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
-- plan は利用者が自分で書き換えられないようにする
revoke update on public.profiles from authenticated;
grant update (name) on public.profiles to authenticated;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name) values (new.id, left(coalesce(nullif(new.raw_user_meta_data->>'name',''), nullif(new.raw_user_meta_data->>'full_name',''), split_part(new.email,'@',1), ''), 20)) on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
insert into public.profiles (id, name) select id, split_part(email,'@',1) from auth.users on conflict do nothing;

-- ── 入湯記録（本人だけが読み書き） ─────────────
create table if not exists public.visits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  date date not null,
  name text not null,
  pref text, code text, fac text,
  sp text[] not null default '{}',
  temp text, ph text, min int, rate int, memo text,
  sp_name text, src text, addr text,
  analysis jsonb not null default '{}',   -- 分析書の詳しい値（湧出量・色・成分など）
  lat double precision, lng double precision,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.visits add column if not exists analysis jsonb not null default '{}';
create index if not exists visits_user_date on public.visits (user_id, date desc);
alter table public.visits enable row level security;
drop policy if exists "own visits" on public.visits;
create policy "own visits" on public.visits for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ── みんなで育てる温泉・施設データ（AIで調べた結果や分析書の読み取り結果） ──
create table if not exists public.facilities (
  id uuid primary key default gen_random_uuid(),
  key text unique not null,            -- 温泉名|施設名 を正規化したもの
  onsen text not null default '',
  facility text not null default '',
  pref text, code text, spring_name text,
  springs text[] not null default '{}',
  temp text, ph text, source text, address text,
  analysis jsonb not null default '{}',
  lat double precision, lng double precision,
  sources jsonb not null default '[]',
  origin text not null default 'web',  -- web / scan
  created_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.facilities add column if not exists analysis jsonb not null default '{}';
create index if not exists facilities_onsen on public.facilities (onsen);
alter table public.facilities enable row level security;
drop policy if exists "facilities read" on public.facilities;
create policy "facilities read" on public.facilities for select to authenticated using (true);
-- 書き込みは Edge Function（service role）だけ

-- ── AIの利用回数 ───────────────────────────
create table if not exists public.ai_usage (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,                  -- web / scan
  cached boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists ai_usage_user on public.ai_usage (user_id, created_at desc);
alter table public.ai_usage enable row level security;
drop policy if exists "own usage" on public.ai_usage;
create policy "own usage" on public.ai_usage for select using (user_id = auth.uid());

-- ── フレンド ───────────────────────────────
create table if not exists public.friendships (
  requester uuid not null references public.profiles(id) on delete cascade,
  addressee uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending',   -- pending / accepted
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);
alter table public.friendships enable row level security;
drop policy if exists "friend read" on public.friendships;
create policy "friend read" on public.friendships for select using (auth.uid() in (requester, addressee));
drop policy if exists "friend accept" on public.friendships;
create policy "friend accept" on public.friendships for update using (addressee = auth.uid()) with check (addressee = auth.uid() and status = 'accepted');
drop policy if exists "friend remove" on public.friendships;
create policy "friend remove" on public.friendships for delete using (auth.uid() in (requester, addressee));

-- フレンドコードで申請（相手からも申請が来ていればそのまま成立）
create or replace function public.add_friend(code text) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); other public.profiles;
begin
  if me is null then raise exception 'ログインが必要です'; end if;
  select * into other from public.profiles where friend_code = upper(trim(code));
  if other.id is null then raise exception 'そのコードの人は見つかりませんでした'; end if;
  if other.id = me then raise exception '自分のコードです'; end if;
  if exists (select 1 from friendships where requester = other.id and addressee = me) then
    update friendships set status = 'accepted' where requester = other.id and addressee = me;
    return other.name || 'さんとフレンドになりました';
  end if;
  insert into friendships (requester, addressee) values (me, other.id) on conflict do nothing;
  return other.name || 'さんに申請しました';
end $$;

-- 自分とフレンドの名前（申請中も含む）
create or replace function public.friend_list() returns table (id uuid, name text, status text, incoming boolean)
language sql security definer set search_path = public stable as $$
  select p.id, p.name, f.status, f.addressee = auth.uid()
  from friendships f join profiles p on p.id = case when f.requester = auth.uid() then f.addressee else f.requester end
  where auth.uid() in (f.requester, f.addressee);
$$;

-- 比較用の集計（メモ・日付・施設は渡さない）
create or replace function public.friend_board() returns table (
  id uuid, name text, is_me boolean, visits int, onsen int, prefs int, springs int, onsen_names text[], spring_list text[], pref_list text[]
) language sql security definer set search_path = public stable as $$
  with members as (
    select auth.uid() as uid
    union
    select case when requester = auth.uid() then addressee else requester end
    from friendships where status = 'accepted' and auth.uid() in (requester, addressee)
  )
  select p.id, p.name, p.id = auth.uid(),
    count(v.id)::int,
    count(distinct v.name)::int,
    count(distinct nullif(v.pref,''))::int,
    (select count(distinct s)::int from visits v2, unnest(v2.sp) s where v2.user_id = p.id),
    coalesce(array_agg(distinct v.name) filter (where v.name is not null), '{}'),
    coalesce((select array_agg(distinct s) from visits v2, unnest(v2.sp) s where v2.user_id = p.id), '{}'),
    coalesce(array_agg(distinct v.pref) filter (where coalesce(v.pref,'') <> ''), '{}')
  from members m join profiles p on p.id = m.uid
  left join visits v on v.user_id = p.id
  group by p.id, p.name;
$$;

-- ── 権限 ───────────────────────────────────
grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.visits to authenticated;
grant select on public.facilities to authenticated;
grant select on public.ai_usage to authenticated;
grant select, update, delete on public.friendships to authenticated;
revoke all on public.visits, public.facilities, public.ai_usage, public.friendships, public.profiles from anon;
revoke all on function public.add_friend(text) from public, anon;
revoke all on function public.friend_list() from public, anon;
revoke all on function public.friend_board() from public, anon;
grant execute on function public.add_friend(text) to authenticated;
grant execute on function public.friend_list() to authenticated;
grant execute on function public.friend_board() to authenticated;
