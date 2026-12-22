-- 湯の川温泉の記録を調べる（読むだけです。何も書き換えません）
-- SQL Editor に貼って Run。結果の表をスクリーンショットで送ってください
with me as (select id from auth.users where email = 'sourinsakamoto@gmail.com')
select * from (
  -- 自分の記録
  select '1 記録' as 種類, v.date::text as 日付, v.name as 温泉名, v.fac as 施設, v.pref as 県,
         array_to_string(v.sp, '・') as 泉質, v.temp as 源泉温度, v.ph as ph, v.src as 源泉,
         v.addr as 住所, round(v.lat::numeric, 3)::text as 緯度, round(v.lng::numeric, 3)::text as 経度,
         jsonb_array_length(v.others)::text as 追加源泉, v.created_at as 時刻
  from public.visits v, me
  where v.user_id = me.id and (v.name like '%湯%川%' or v.fac like '%湯%川%')
  union all
  -- みんなで共有している施設データ（AIの結果をためておく所）
  select '2 施設データ', f.origin, f.onsen, f.facility, f.pref,
         array_to_string(f.springs, '・'), f.temp, f.ph, f.source,
         f.address, round(f.lat::numeric, 3)::text, round(f.lng::numeric, 3)::text,
         jsonb_array_length(f.sources)::text || '件の出典', f.updated_at
  from public.facilities f
  where f.onsen like '%湯%川%' or f.facility like '%湯%川%'
  union all
  -- 略号の台帳
  select '3 略号', c.code, c.name, c.yomi, null, null, null, null, null, null, null, null, c.key, null
  from public.onsen_codes c
  where c.name like '%湯%川%'
  union all
  -- 自分のAIの使用（この3日）
  select '4 AI', a.kind, case when a.cached then 'ほかの人の結果を使用' when a.failed then '見つからず' else '調べた' end,
         a.pt::text || 'pt', null, null, null, null, null, null, null, null, null, a.created_at
  from public.ai_usage a, me
  where a.user_id = me.id and a.created_at > now() - interval '3 days'
) t
order by 種類, 時刻 desc nulls last;
