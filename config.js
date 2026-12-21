// Supabase の Project URL と publishable（anon）key。
// どちらもブラウザに置いてよい公開用の値です。secret / service_role key は絶対に書かないでください。
export const SUPABASE_URL = "https://xpepdxbybcfvjxevsjzv.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_Ec5apyr7UH3Rry21D6bI8w_50mhtUsk";

// Google Cloud の「ウェブ アプリケーション」クライアントID（公開してよい値）。
// これを書くと、ログイン画面に Google 純正のボタンが出て、確認画面に xxxx.supabase.co が出なくなります。
export const GOOGLE_CLIENT_ID = "790086023285-0kv450k76pg6l5m4hlbcqem4uh6sqi92.apps.googleusercontent.com";

// 特定商取引法に基づく表記に出す、販売する人の名前と連絡先のメールアドレス（本番の支払いを始める前に入れる）
export const SELLER = { name: "坂本壮凜", email: "develop.sourin@gmail.com" };
