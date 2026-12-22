-- 湯の川温泉（湯元啄木亭）の位置を、住所から出した正しい位置に直す
-- 位置：国土地理院の住所検索で「北海道函館市湯川町一丁目18番15号」を調べた結果
-- 位置が空になっている記録と施設データだけを直します
update public.visits
set lat = 41.779045, lng = 140.78273
where addr = '北海道函館市湯川町1丁目18番15号' and lat is null;

update public.facilities
set lat = 41.779045, lng = 140.78273
where address = '北海道函館市湯川町1丁目18番15号' and lat is null;
