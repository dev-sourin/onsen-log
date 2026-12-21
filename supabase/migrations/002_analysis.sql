-- 分析書の詳しい値（湧出量・知覚的試験・溶存物質総量・成分など）を保存する欄を追加
-- schema.sql を実行済みなら、これを1回実行
alter table public.visits add column if not exists analysis jsonb not null default '{}';
alter table public.facilities add column if not exists analysis jsonb not null default '{}';
