-- 温泉地の3文字略号を、みんなで共有する台帳にする（1温泉地に1つ。最初に記録された時に決まる）
-- SQL Editor で1回実行。何度実行しても同じ結果になります。
-- 新しい温泉地の略号は、AI関数がよみ（ローマ字）からルールで作って、ここに足します。利用者は書き換えられません。

create table if not exists public.onsen_codes (
  key text primary key,                       -- 温泉地名を正規化したもの（「温泉」「温泉郷」を外す）
  name text not null,
  yomi text,
  code text not null unique check (code ~ '^[A-Z]{3}$'),
  created_at timestamptz not null default now()
);
alter table public.onsen_codes enable row level security;
drop policy if exists "codes read" on public.onsen_codes;
create policy "codes read" on public.onsen_codes for select to anon, authenticated using (true);
drop policy if exists "codes admin" on public.onsen_codes;
create policy "codes admin" on public.onsen_codes for update to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.onsen_codes to anon, authenticated;
grant update on public.onsen_codes to authenticated;
grant select, insert on public.onsen_codes to service_role;

-- 最初から入っている43の温泉地
insert into public.onsen_codes (key, name, yomi, code) values
('草津','草津温泉','くさつ','KSZ'),
('万座','万座温泉','まんざ','MNZ'),
('伊香保','伊香保温泉','いかほ','IKH'),
('四万','四万温泉','しま','SMA'),
('法師','法師温泉','ほうし','HSI'),
('宝川','宝川温泉','たからがわ','TKG'),
('箱根','箱根温泉','はこね','HKN'),
('湯河原','湯河原温泉','ゆがわら','YGW'),
('熱海','熱海温泉','あたみ','ATM'),
('修善寺','修善寺温泉','しゅぜんじ','SZJ'),
('鬼怒川','鬼怒川温泉','きぬがわ','KNG'),
('那須湯本','那須湯本温泉','なすゆもと','NSU'),
('日光湯元','日光湯元温泉','にっこうゆもと','YMT'),
('石和','石和温泉','いさわ','ISW'),
('増富ラジウム','増富ラジウム温泉','ますとみ','MTM'),
('野沢','野沢温泉','のざわ','NZW'),
('渋','渋温泉','しぶ','SBU'),
('下呂','下呂温泉','げろ','GER'),
('和倉','和倉温泉','わくら','WKR'),
('山中','山中温泉','やまなか','YMN'),
('登別','登別温泉','のぼりべつ','NBT'),
('定山渓','定山渓温泉','じょうざんけい','JZK'),
('酸ヶ湯','酸ヶ湯温泉','すかゆ','SKY'),
('乳頭','乳頭温泉郷','にゅうとう','NYT'),
('玉川','玉川温泉','たまがわ','TMG'),
('秋保','秋保温泉','あきう','AKU'),
('鳴子','鳴子温泉','なるこ','NRK'),
('銀山','銀山温泉','ぎんざん','GZN'),
('蔵王','蔵王温泉','ざおう','ZAO'),
('有馬','有馬温泉','ありま','ARM'),
('城崎','城崎温泉','きのさき','KNS'),
('白浜','白浜温泉','しらはま','SRH'),
('湯の峰','湯の峰温泉','ゆのみね','YNM'),
('三朝','三朝温泉','みささ','MSA'),
('道後','道後温泉','どうご','DGO'),
('別府','別府温泉','べっぷ','BPU'),
('由布院','由布院温泉','ゆふいん','YFN'),
('長湯','長湯温泉','ながゆ','NGY'),
('嬉野','嬉野温泉','うれしの','URS'),
('雲仙','雲仙温泉','うんぜん','UNZ'),
('黒川','黒川温泉','くろかわ','KRK'),
('指宿','指宿温泉','いぶすき','IBS'),
('霧島','霧島温泉','きりしま','KRS')
on conflict (key) do nothing;
