-- フレンドの記録に「♨（いいね）」を付けられるようにする
-- SQL Editor で1回実行。何度実行しても同じ結果になります（007_friend_share.sql を先に実行しておくこと）。
-- ♨を付けられるのは：自分の記録と、記録を見せているフレンドの記録だけ
-- 表に直接は触らせず、下の関数からだけ読み書きする

create table if not exists public.visit_likes (
  visit_id uuid not null references public.visits(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (visit_id, user_id)
);
create index if not exists visit_likes_user on public.visit_likes (user_id);
alter table public.visit_likes enable row level security;
-- ポリシーを作らない＝利用者は直接読めない・書けない（関数を通す）

-- その記録を、今の人が見てよいか（自分の記録、または記録を見せているフレンドの記録）
create or replace function public.can_see_visit(vid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.visits v join public.profiles p on p.id = v.user_id
    where v.id = vid and auth.uid() is not null and (
      v.user_id = auth.uid()
      or (p.share_log and exists (
        select 1 from public.friendships f
        where f.status = 'accepted'
          and ((f.requester = auth.uid() and f.addressee = v.user_id) or (f.addressee = auth.uid() and f.requester = v.user_id))
      ))
    )
  )
$$;

-- ♨を付ける／外す。返り値：{liked: 付いたか, n: 今の数}
create or replace function public.toggle_like(vid uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); on_now boolean;
begin
  if me is null then raise exception 'ログインが必要です'; end if;
  if not public.can_see_visit(vid) then raise exception 'この記録には♨を付けられません'; end if;
  if exists (select 1 from public.visit_likes where visit_id = vid and user_id = me) then
    delete from public.visit_likes where visit_id = vid and user_id = me; on_now := false;
  else
    insert into public.visit_likes (visit_id, user_id) values (vid, me) on conflict do nothing; on_now := true;
  end if;
  return jsonb_build_object('liked', on_now, 'n', (select count(*) from public.visit_likes where visit_id = vid));
end $$;

-- 記録ごとの♨の数・自分が付けたか・付けた人の名前（見てよい記録だけ）
create or replace function public.visit_likes(ids uuid[])
returns table (visit_id uuid, n int, mine boolean, names text[])
language sql stable security definer set search_path = public as $$
  select l.visit_id, count(*)::int, bool_or(l.user_id = auth.uid()),
         (array_agg(p.name order by l.created_at desc))[1:10]
  from public.visit_likes l join public.profiles p on p.id = l.user_id
  where l.visit_id = any(ids[1:1000]) and public.can_see_visit(l.visit_id)
  group by l.visit_id
$$;

-- 自分の記録に付いた♨（新しい順。お知らせ用）
create or replace function public.likes_received(lim int default 30)
returns table (visit_id uuid, visit_name text, liker text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select l.visit_id, v.name, p.name, l.created_at
  from public.visit_likes l
  join public.visits v on v.id = l.visit_id and v.user_id = auth.uid()
  join public.profiles p on p.id = l.user_id
  where l.user_id <> auth.uid()
  order by l.created_at desc
  limit least(greatest(lim, 1), 100)
$$;

revoke all on function public.can_see_visit(uuid) from public, anon;
revoke all on function public.toggle_like(uuid) from public, anon;
revoke all on function public.visit_likes(uuid[]) from public, anon;
revoke all on function public.likes_received(int) from public, anon;
grant execute on function public.can_see_visit(uuid) to authenticated;
grant execute on function public.toggle_like(uuid) to authenticated;
grant execute on function public.visit_likes(uuid[]) to authenticated;
grant execute on function public.likes_received(int) to authenticated;
