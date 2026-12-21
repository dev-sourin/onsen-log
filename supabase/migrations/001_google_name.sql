-- Googleログインの人の表示名を、Googleアカウントの名前にする（schema.sql を実行済みの場合だけ、これを1回実行）
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name) values (new.id, left(coalesce(nullif(new.raw_user_meta_data->>'name',''), nullif(new.raw_user_meta_data->>'full_name',''), split_part(new.email,'@',1), ''), 20)) on conflict do nothing;
  return new;
end $$;
