-- フレンドの記録（ログ・地図）を見られるようにする
-- SQL Editor で1回実行。何度実行しても同じ結果になります。
-- 見せるのは：日付・温泉名・施設名・県・泉質・源泉温度・pH・入浴時間・評価・分析書の値・位置
-- 見せないもの：メモ（自分だけのまま）
-- 本人が設定で「フレンドに記録を見せる」をオフにすると、ランキングの数字以外は見えなくなる

alter table public.profiles add column if not exists share_log boolean not null default true;
grant update (name, share_log) on public.profiles to authenticated;

-- フレンド（承認済み）の記録。fid を渡すとその人だけ、渡さないとフレンド全員分
drop function if exists public.friend_visits(uuid);
create or replace function public.friend_visits(fid uuid default null)
returns table (owner uuid, owner_name text, id uuid, date date, name text, pref text, code text, fac text, sp text[],
               temp text, ph text, min int, rate int, sp_name text, src text, addr text, analysis jsonb,
               lat double precision, lng double precision)
language sql stable security definer set search_path = public as $$
  with fr as (
    select case when requester = auth.uid() then addressee else requester end as uid
    from public.friendships where status = 'accepted' and auth.uid() in (requester, addressee)
  )
  select p.id, p.name, v.id, v.date, v.name, v.pref, v.code, v.fac, v.sp, v.temp, v.ph, v.min, v.rate,
         v.sp_name, v.src, v.addr, v.analysis, v.lat, v.lng
  from fr
  join public.profiles p on p.id = fr.uid and p.share_log
  join public.visits v on v.user_id = p.id
  where fid is null or p.id = fid
  order by v.date desc, v.created_at desc
  limit 3000
$$;

-- ランキングに「記録を見せているか」「最後に入った日」「入浴時間」「平均評価」を足す（返す列が変わるので作り直す）
drop function if exists public.friend_board();
create or replace function public.friend_board() returns table (
  id uuid, name text, is_me boolean, visits int, onsen int, prefs int, springs int,
  onsen_names text[], spring_list text[], pref_list text[],
  shares boolean, last_date date, mins int, avg_rate numeric
) language sql security definer set search_path = public stable as $$
  with members as (
    select auth.uid() as uid
    union
    select case when requester = auth.uid() then addressee else requester end
    from public.friendships where status = 'accepted' and auth.uid() in (requester, addressee)
  )
  select p.id, p.name, p.id = auth.uid(),
    count(v.id)::int,
    count(distinct v.name)::int,
    count(distinct nullif(v.pref, ''))::int,
    (select count(distinct s)::int from public.visits v2, unnest(v2.sp) s where v2.user_id = p.id),
    coalesce(array_agg(distinct v.name) filter (where v.name is not null), '{}'),
    coalesce((select array_agg(distinct s) from public.visits v2, unnest(v2.sp) s where v2.user_id = p.id), '{}'),
    coalesce(array_agg(distinct v.pref) filter (where coalesce(v.pref, '') <> ''), '{}'),
    p.share_log,
    case when p.share_log or p.id = auth.uid() then max(v.date) end,
    coalesce(sum(v.min), 0)::int,
    round(avg(nullif(v.rate, 0)), 1)
  from members m join public.profiles p on p.id = m.uid
  left join public.visits v on v.user_id = p.id
  group by p.id, p.name, p.share_log;
$$;

revoke all on function public.friend_visits(uuid) from public, anon;
revoke all on function public.friend_board() from public, anon;
grant execute on function public.friend_visits(uuid) to authenticated;
grant execute on function public.friend_board() to authenticated;
