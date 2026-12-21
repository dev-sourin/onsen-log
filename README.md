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
4. 関数 `ai` の詳細画面で **Verify JWT（with legacy secret）をオフ** にする（ログインの確認は関数の中で行っています）

### 4. ログインの設定
ログイン画面は「Googleでログイン」がメインで、予備として「ユーザー名＋パスワード」も使えます。どちらもメールは送りません。

**Googleログイン**
1. https://console.cloud.google.com でプロジェクトを作る
2. **Google Auth Platform**（または「OAuth 同意画面」）で、アプリ名・サポート用メールを入れて、対象を **外部** にする
3. **クライアント** → **クライアントを作成** → 種類は **ウェブ アプリケーション**
   - 承認済みのリダイレクト URI：`https://xpepdxbybcfvjxevsjzv.supabase.co/auth/v1/callback`
4. 出てきた **クライアント ID** と **クライアント シークレット** を、Supabase の **Authentication → Sign In / Providers → Google** に入れて有効にする（シークレットはここにだけ入れる）
5. 確認画面に `xxxx.supabase.co` と出ないようにするには、同じクライアントの **承認済みの JavaScript 生成元** に `https://dev-sourin.github.io` を足し、クライアントIDを `config.js` の `GOOGLE_CLIENT_ID` に書く（Google純正のログインボタンに切り替わります）
6. Google側が「テスト中」のままだと、テストユーザーに登録した人しかログインできません。友だちに使ってもらうときは **公開（本番環境）** にする

**ユーザー名＋パスワード（予備）**
- **Authentication → Sign In / Providers → Email** の **Confirm email** をオフ
- 内部では `ユーザー名@users.onsen-log.app` で登録します。パスワードを忘れた人は、管理者が **Authentication → Users** で再設定

**共通**
- **Authentication → URL Configuration** の Site URL と Redirect URLs に `https://dev-sourin.github.io/onsen-log/` を入れる
- schema.sql を先に実行済みなら、`supabase/migrations/` の SQL を番号順に1回ずつ実行（001：Googleの名前を表示名に、002：分析書の詳しい値の欄を追加、003：主な温泉地の代表的な施設の値、004：管理者ページ、005：課金、006：施設データの追加とお試しモードでの読み取り、007：フレンドのログ・地図、008：ほかの源泉、009：温泉地の略号の台帳）

### 5. config.js にキーを書く
**Project Settings → API Keys** の Project URL と **publishable key** を `config.js` に書きます（ブラウザに置いてよい公開用の値です。secret key は書かないこと）。

### 6. 公開する
GitHub のリポジトリで **Settings → Pages → Branch: main / (root) → Save**。数分で `https://dev-sourin.github.io/onsen-log/` に出ます。

## AIの回数と課金
- AIの回数はポイントで数えます（無料：月30pt。Web検索1回3pt・分析書1回1pt）。下の「課金」の節を参照
- `profiles.plan` を `plus` にした人は上限が増えます。Stripe などで課金するときは、支払い完了の通知（webhook）でこの値を書き換える関数を足します
- 誰かが調べた施設の結果を表示するだけなら、回数は使いません

## データの見え方
- 入湯記録は本人だけが読み書きできます
- フレンドに見えるのは、入湯回数・温泉名・都道府県・泉質の集計だけです（日付・施設・メモは見えません）
- 「みんなの温泉データ」は、ログインした全員が読めます

## 管理者ページ

https://dev-sourin.github.io/onsen-log/admin.html

1. SQL Editor で `supabase/migrations/004_admin.sql` を実行します。
2. 自分のフレンドコード（アプリの「フレンド」タブに出る6文字）を使って、次の1行を実行します。

   ```sql
   update public.profiles set is_admin = true where friend_code = 'ここにフレンドコード';
   ```

3. アプリでログインしたまま管理者ページを開きます。設定画面にも「管理者ページ」のボタンが出ます。

管理者かどうかはデータベースが判定するので、ページのURLを知っている人が開いても、管理者でなければ何も読めません。

## 課金（Stripe）とプロモーションコード

### しくみ
- **AIポイント**：Web検索と分析書の読み取りは、同じポイントから使います。Web検索はAI代が高いので1回3pt、分析書の読み取りは1回1ptです。
- **月のポイント**：無料は30pt、plusプランは200ptです。毎月1日に戻ります。
- **追加ポイント**：ポイントパック（80pt）やプロモーションコードで増えるポイントです。月のポイントを使い切ったあとに使われ、期限はありません。
- **減らない回**：何も見つからなかった回・読み取れなかった回はポイントが減りません。ただしAI代が増えすぎないよう、1人月20回までです。エラーで止まった回も数えません。
- ポイントを変えたいときは、Supabase の Secrets に `WEB_PT` `SCAN_PT` `FREE_PT` `PLUS_PT` `PACK_PT` `FAIL_FREE`（`WEB_PT` `SCAN_PT` `PLUS_PT` `PACK_PT` は ai と billing の両方の関数で同じ値に） を入れると、その値になります。

### 準備（最初はテストモードで）
1. SQL Editor で `supabase/migrations/005_billing.sql` を実行します。
2. https://dashboard.stripe.com/register でStripeのアカウントを作ります。最初は「テストモード」のまま進めます。
3. Stripe で商品を2つ作ります（商品カタログ → 商品を追加）。
   - 「ポイントパック」（80pt）：1回限り、180円
   - 「plusプラン」（毎月200pt）：継続、毎月、480円
   それぞれの価格ID（`price_` で始まる）を控えます。
4. Stripe の「開発者 → APIキー」で**シークレットキー**（`sk_test_`）を表示します。チャットやGitHubには貼らないでください。
5. Supabase の「Edge Functions → Secrets」に次を追加します。
   - `STRIPE_SECRET_KEY`：4のシークレットキー
   - `STRIPE_PRICE_PACK`：ポイントパックの価格ID
   - `STRIPE_PRICE_PLUS`：plusプランの価格ID
6. Supabase で Edge Function を2つ作り、それぞれ GitHub のファイルの中身を貼って Deploy します。どちらも「Verify JWT」はオフにします。
   - `billing`：`supabase/functions/billing/index.ts`
   - `stripe-webhook`：`supabase/functions/stripe-webhook/index.ts`
   - `ai` も新しい中身で Deploy し直します。
7. Stripe の「開発者 → Webhook → エンドポイントを追加」で次のように設定します。
   - URL：`https://xpepdxbybcfvjxevsjzv.supabase.co/functions/v1/stripe-webhook`
   - イベント：`checkout.session.completed`、`checkout.session.async_payment_succeeded`、`customer.subscription.created`、`customer.subscription.updated`、`customer.subscription.deleted`
   作ったら「署名シークレット」（`whsec_`）を表示し、Supabase の Secrets に `STRIPE_WEBHOOK_SECRET` として入れます。
8. Stripe の「設定 → Billing → カスタマーポータル」を開いて保存します。これで「支払いの管理・解約」が使えるようになります。
9. アプリの設定画面に購入ボタンが出ます。テスト用のカード番号 `4242 4242 4242 4242`（期限は未来の日付、セキュリティコードは何でも可）で試します。

### 本番にするとき
- `config.js` の `SELLER` に、特定商取引法の表記に出す名前とメールアドレスを入れます（`tokushoho.html` に表示されます）。
- Stripe でアカウントの本人確認を済ませ、本番モードで同じ商品・Webhook を作り直します。Secrets を本番の値（`sk_live_`・本番の価格ID・本番の `whsec_`）に入れ替えます。
- 値段は Stripe で新しい価格を作り、Secrets の価格IDを入れ替えると変わります。アプリの表示も自動で変わります。

## 追加のSQL（順番に、SQL Editor で1回ずつ実行）
- `006_more_facilities.sql`：施設データの追加と、ログインしていない人も施設データを読めるようにする
- `007_friend_share.sql`：フレンドの記録（ログ・地図）を見られるようにする
- `008_multi_springs.sql`：1つの施設に複数の源泉を記録できるようにする
- `009_onsen_codes.sql`：温泉地の3文字の略号をみんなで共有する台帳
- `010_social.sql`：フレンドの記録に♨（いいね）を付ける・自分の記録に付いた♨のお知らせ
