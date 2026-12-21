-- 同じ施設の「ほかの源泉」（2本目以降）を記録できるようにする
-- SQL Editor で1回実行。何度実行しても同じ結果になります（007 を先に実行しておくこと）。
-- 1本目の源泉はこれまでどおりの欄に、2本目以降を others に入れる
-- 形：[{"source":"源泉名","spring_name":"泉質名","springs":[...],"temp":"","ph":"","analysis":{...}}]

alter table public.visits add column if not exists others jsonb not null default '[]';
alter table public.facilities add column if not exists others jsonb not null default '[]';

-- フレンドの記録にも、ほかの源泉を含める（返す列が変わるので作り直す）
drop function if exists public.friend_visits(uuid);
create or replace function public.friend_visits(fid uuid default null)
returns table (owner uuid, owner_name text, id uuid, date date, name text, pref text, code text, fac text, sp text[],
               temp text, ph text, min int, rate int, sp_name text, src text, addr text, analysis jsonb,
               lat double precision, lng double precision, others jsonb)
language sql stable security definer set search_path = public as $$
  with fr as (
    select case when requester = auth.uid() then addressee else requester end as uid
    from public.friendships where status = 'accepted' and auth.uid() in (requester, addressee)
  )
  select p.id, p.name, v.id, v.date, v.name, v.pref, v.code, v.fac, v.sp, v.temp, v.ph, v.min, v.rate,
         v.sp_name, v.src, v.addr, v.analysis, v.lat, v.lng, v.others
  from fr
  join public.profiles p on p.id = fr.uid and p.share_log
  join public.visits v on v.user_id = p.id
  where fid is null or p.id = fid
  order by v.date desc, v.created_at desc
  limit 3000
$$;

revoke all on function public.friend_visits(uuid) from public, anon;
grant execute on function public.friend_visits(uuid) to authenticated;
