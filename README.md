# 湯めぐりログ（Web版）

入った温泉を記録して、泉質・源泉温度・pHを集め、地図とランキングで友だちと比べるWebアプリです。

- **画面**：HTML / CSS / JavaScript だけ（ビルド不要）。スマホのホーム画面に追加するとアプリのように使えます
- **裏側**：Supabase（ログイン・データベース・AIの呼び出し）
- **AI**：温泉分析書の写真読み取りと、施設のWeb検索。APIキーはSupabaseの中だけで使い、ブラウザには出しません
- **費用を抑える仕組み**：一度調べた施設は「みんなの温泉データ」に保存され、次からは誰が調べてもAIを使わずに表示されます

## ファイル構成

```
index.html / styles.css / app.js   画面
config.js                          ← Supabase の URL と publishable key を書く
japan.json                         地図（国土数値情報 行政区域データを加工）
manifest.webmanifest / sw.js / icon*  ホーム画面に追加するための設定
supabase/schema.sql                データベースとアクセス制御（SQL Editorで1回実行）
supabase/functions/ai/index.ts     AI用の関数（Edge Function）
```

## セットアップ（スマホでできます）

### 1. Supabase のプロジェクトを作る
1. https://supabase.com/dashboard で **New project**。Region は **Northeast Asia (Tokyo)**
2. データベースのパスワードは控えておくだけでOK（アプリでは使いません）

### 2. データベースを作る
1. このリポジトリの `supabase/schema.sql` を開き、**Raw** を押して全文をコピー
2. Supabase の **SQL Editor** に貼り付けて **Run** → 「Success」と出ればOK

### 3. AI用の関数を置く
1. https://console.anthropic.com でAPIキーを作る（先にクレジットを少額チャージし、**Limits** で月の上限金額を決めておくと安心）
2. Supabase の **Edge Functions → Secrets** で、名前 `ANTHROPIC_API_KEY`、値に作ったキーを入れて保存
   （キーはここにだけ入れます。チャットやGitHubには貼らないでください）
3. **Edge Functions → Deploy a new function → Via Editor**。名前を `ai` にして、`supabase/functions/ai/index.ts` の全文を貼り付けて **Deploy**

### 4. ログインメールの設定
1. **Authentication → URL Configuration** の Site URL と Redirect URLs に、公開URL（例：`https://dev-sourin.github.io/onsen-log/`）を入れる
2. **Authentication → Emails → Templates → Magic Link** の本文に、次の1行を足す（アプリにコードを入れてログインできるようにするため）
   ```
   <p>ログインコード：{{ .Token }}</p>
   ```
3. 友だちを招待する前に、**Authentication → Emails → SMTP Settings** でメール送信サービス（Brevo・Resend など）を設定する。
   Supabase 標準のメール送信は、プロジェクトのメンバー宛てにしか届かず、回数もごく少ないためです。

### 5. config.js にキーを書く
**Project Settings → API Keys** の Project URL と **publishable key** を `config.js` に書きます（ブラウザに置いてよい公開用の値です。secret key は書かないこと）。

### 6. 公開する
GitHub のリポジトリで **Settings → Pages → Branch: main / (root) → Save**。数分で `https://dev-sourin.github.io/onsen-log/` に出ます。

## AIの回数と課金
- 回数は `supabase/functions/ai/index.ts` の `LIMITS` で決めています（無料：Web検索10回・分析書30回／月）
- `profiles.plan` を `plus` にした人は上限が増えます。Stripe などで課金するときは、支払い完了の通知（webhook）でこの値を書き換える関数を足します
- 誰かが調べた施設の結果を表示するだけなら、回数は使いません

## データの見え方
- 入湯記録は本人だけが読み書きできます
- フレンドに見えるのは、入湯回数・温泉名・都道府県・泉質の集計だけです（日付・施設・メモは見えません）
- 「みんなの温泉データ」は、ログインした全員が読めます
