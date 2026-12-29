-- 指宿温泉の位置を調べる（読むだけです。何も書き換えません）
-- SQL Editor に貼って Run。結果の表をスクリーンショットで送ってください
-- 正しい位置の目安：指宿市の中心は 緯度31.25・経度130.63 あたり
select * from (
  select '1 記録' as 種類, v.date::text as 日付, v.name as 温泉名, v.fac as 施設, v.pref as 県,
         v.addr as 住所, round(v.lat::numeric, 3)::text as 緯度, round(v.lng::numeric, 3)::text as 経度, v.created_at as 時刻
  from public.visits v
  where v.name like '%指宿%' or v.fac like '%指宿%' or v.addr like '%指宿%'
  union all
  select '2 施設データ', f.origin, f.onsen, f.facility, f.pref,
         f.address, round(f.lat::numeric, 3)::text, round(f.lng::numeric, 3)::text, f.updated_at
  from public.facilities f
  where f.onsen like '%指宿%' or f.facility like '%指宿%' or f.address like '%指宿%'
) t
order by 種類, 時刻 desc nulls last;
