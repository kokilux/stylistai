# stylistai

自分の服の写真を登録し、AI にコーデを提案してもらう Next.js / Supabase の MVP です。

**実装済み:** メール認証（確認メール・パスワード再設定対応）、任意設定の Google/Apple OAuth、非公開ワードローブ画像（最大 5 MB）、Gemini による服の分類とコーデ提案、コーデの保存・削除。**未実装:** バーチャル試着、ソーシャル、ショッピング、課金、IP/全体単位の AI 利用量制限。これらは [将来構想](docs/ATRICENT_REVERSE_ENGINEERING_AND_SUPERPOWER_DESIGN.md) であり、現行アプリの機能ではありません。

## セットアップ

Node.js 22 以上と Supabase プロジェクトが必要です。

1. `npm ci` を実行し、`.env.example` を参考に `.env.local` に **`NEXT_PUBLIC_SUPABASE_URL` と `NEXT_PUBLIC_SUPABASE_ANON_KEY`** を設定します。公開可能なキーのみを Next.js に渡してください。
2. Supabase の SQL Editor で [`supabase/schema.sql`](supabase/schema.sql) を実行します。テーブル、Auth ユーザー作成時のプロフィール補完、RLS と **authenticated ロールへの必要最小限のテーブル権限**、非公開 Storage バケット、コーデ保存用 RPC と AI 利用回数制限（機能ごとに 1 時間 10 回）を作ります。RLS ポリシーだけではテーブルの読み書き権限は付与されません。**既存の公開画像がある場合は先に下記の移行を実施**してください。SQL は既存環境にも再適用できます。
3. Supabase Dashboard → Authentication → URL Configuration で公開アプリの Site URL と `https://<app-domain>/auth/callback`、`https://<app-domain>/auth/callback?next=/auth/reset-password` を Redirect URLs に登録します。ローカル開発時は `http://localhost:3000` の同じ 2 パスも登録します。Google / Apple を使う場合のみ各 OAuth provider を有効化してください。メール確認やパスワード再設定のリンクは、既定の PKCE メールフローではリンクを発行したブラウザで開いてください。別端末でも確認したい場合は Supabase のメールテンプレートを token_hash 方式に変更します（`/auth/callback` は `token_hash` と `type` にも対応）。
4. Supabase Edge Function secrets に **`GEMINI_API_KEY`**（必要なら `GEMINI_MODEL`、既定値 `gemini-3.5-flash-lite`）を設定し、`wardrobe-analyze` と `outfit-generate` をデプロイします。Supabase CLI を使う例:

   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase functions deploy wardrobe-analyze
   npx supabase functions deploy outfit-generate
   ```

   Edge Functions の JWT 検証を無効化しないでください。関数内でもユーザーを検証し、DB / Storage をそのユーザーの JWT で読み取ります。API キーは Supabase 側の Secrets に保存し、**`.env.local` の `NEXT_PUBLIC_*` に入れない**でください。
5. `npm run dev` で起動します。画像は本人のフォルダーにアップロードされ、DB には URL ではなくバケット内の相対パスが保存されます。表示用の署名付き URL は一時的（1 時間）です。

### ワードローブの画像解析画面

`/wardrobe` では写真を選択またはドロップし、「AI解析して保存」を押すと、本人の非公開 Storage へアップロード → 認証済み Edge Function で Gemini 解析 → DB 保存の順に処理します。**保存が成功した後だけ**解析結果カードに種類・色・季節・用途・参考スコア・JSONを表示します。保存済みのアイテムは一覧の「解析結果を見る」から再表示できます（過去の不完全な解析データは表示しません）。解析または保存に失敗した場合はアップロード済み画像を削除し、一覧の再取得だけが失敗した場合は保存済みの結果を残して警告します。Gemini のキー入力欄はなく、キーはサーバーの Secrets にとどまります。

`sandbox/garment-lab` は別のローカル実験画面（テスト用キーをブラウザで一時入力）です。本番の `/wardrobe` はそれを iframe や無認証 API として埋め込まず、既存の認証・所有権・利用回数制限とDB保存を維持します。

### 既存の公開画像からの移行

以前のアプリは画像を公開バケット直下に保存していました。今回のスキーマはバケットを **private** に切り替え、所有者の `<user-id>/` フォルダーへのアクセスのみ許可します。**既存の画像がある環境では、スキーマを再適用する前に** DB と Storage をバックアップし、以下を管理者の端末で実行してください。

```bash
# .env.local に NEXT_PUBLIC_SUPABASE_URL と SUPABASE_SERVICE_ROLE_KEY を一時的に設定
node --env-file=.env.local scripts/migrate-wardrobe-images.mjs           # dry run
node --env-file=.env.local scripts/migrate-wardrobe-images.mjs --apply   # 実行
```

スクリプトは公開 URL / 直下の画像を所有者フォルダーに移動し、DB の `image_url`（同じ画像を指す場合 `clean_image_url` も）を更新します。知らないドメイン・所有者の異なるパスはスキップして失敗扱いにします。**失敗が 0 件で画像を確認できてから** `supabase/schema.sql` を適用してください。キーはクライアントや Vercel に渡さず、作業後に `.env.local` から削除してください。稼働中の書き込みと並行して移行しないでください。

## 開発・確認

```bash
npm run lint            # 対話なしの ESLint
npm test                # UI / AI 応答検証 / PostgreSQL RLS・RPC (PGlite)
npm run typecheck       # Next.js / TypeScript
npm run typecheck:edge  # Deno Edge Functions の型検査
npm run build           # 要 NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY
```

`.github/workflows/ci.yml` は PR と main の push でこれらを実行します。CI のビルドはダミーの公開キーを使います。DB テストは PGlite 上で Supabase の Auth/Storage のテーブルを模したもので、**実際の Supabase ステージング環境での E2E テストはまだありません**。

## 障害時の確認

- 服・コーデの取得に失敗し、エラーコード `42501` が出る場合: `authenticated` にテーブル権限があるか確認し、`supabase/schema.sql` の権限付与を適用してください。RLS の所有者ポリシーとは別に必要です。アプリは SQL の詳細を画面には表示しません。ワードローブのブラウザ→PostgREST 通信が失敗した場合（SDK の `status: 0`）は、同一オリジンの `/api/wardrobe` から認証済み Cookie と RLS を使って再取得します。API は `Cache-Control: private, no-store` を返し、サービスロールは使用しません。両方失敗した場合はサーバー側の安全なエラー文／HTTP ステータスを表示します。
- AI 解析やコーデ生成に失敗する場合: Supabase Dashboard の Edge Function ログで `wardrobe-analyze failed` / `outfit-generate failed` と `Gemini request failed with status` を確認してください。`provider-configuration`（HTTP 400/401/403/404）はリクエスト設定・API キーの有効性・モデルへのアクセスを、`provider-quota`（429）は Gemini 側の利用枠を、`timeout` / `provider-unavailable` は一時的な接続障害を確認します。Gemini の応答本文や API キーは画面にも Function のログにも出しません。`GEMINI_API_KEY` が「存在する」だけでは有効性は分かりません。
- 既定モデルは [Google の推奨移行先](https://ai.google.dev/gemini-api/docs/models) `gemini-3.5-flash-lite`（画像入力・JSON 出力対応、思考レベルの既定値は minimal）です。アクセス制限のある旧 `gemini-2.5-flash` を使わず、旧モデルの `thinkingBudget: 0` も送信しません。Gemini の設定エラーには、原因を切り分けられるよう提供元の HTTP ステータス番号だけを画面に含めます。無効な AI 応答や途中で切れた応答も区別します。失敗した AI 呼び出しも 1 時間あたりの利用回数に含まれます。

## デプロイと既知の制限

Vercel の **Production と Preview の両方**に `NEXT_PUBLIC_SUPABASE_URL` と `NEXT_PUBLIC_SUPABASE_ANON_KEY` を設定し、各 URL が意図した Supabase プロジェクトを指すことをデプロイ前に照合してください。Preview は Production の環境変数を引き継ぎません（未設定のビルドは失敗します）。開発用と本番用のプロジェクトを分け、Preview から本番データへ書き込ませないことを推奨します。既存の Vercel 設定が別アプリの Supabase を指している場合は、そのプロジェクトにこのスキーマを適用しないでください。DB のバックアップ・公開画像の移行・スキーマと Edge Functions の適用を完了するまで、アプリだけを本番へデプロイしないでください。`.env.example` の `SUPABASE_SERVICE_ROLE_KEY` は移行時だけ使います。

- AI への呼び出しは認証・サイズ・所有権と **ユーザー別の 10 回/時（解析とコーデそれぞれ）** で制限しています。複数アカウントによる濫用を防ぐ IP/プロジェクト全体のコスト上限は未実装です。公開運用前に追加してください。
- アップロード画像の MIME/容量は検証しますが、マルウェア/不適切画像の検査はありません。画像を扱う運用要件に応じて追加してください。
- 写真 URL は 1 時間で失効するため、長時間ページを開いたままの場合は再読み込みが必要です。
- `npm audit` では Next.js 15 が内部で使う古い PostCSS の警告が残ります。Next.js 16 への移行時に互換性を確認して対処してください。

ライセンス: Private / 内部利用。
