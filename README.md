# stylistai

Atricent（アトリセント）を逆エンジニアリングし、Superpower モードで 0 から再構築する AI パーソナルスタイリスト × デジタルワードローブ アプリの設計・スターターです。

## 概要

- **AI パーソナルスタイリスト** — チャットでコーデ相談、ワードローブからの組み立て、ブランド商品レコメンド
- **デジタルワードローブ** — 服の写真アップロード → AI 自動分類・タグ付け・価値トラッキング
- **AI コーデ作成** — 説明から自動組み立て、またはドラッグ&ドロップで手動作成
- **バーチャルトライオン** — 自分の写真にコーデを合成プレビュー
- **ソーシャルフィード (Fit Check)** — コーデ投稿・いいね・コメント・ショッパブルポスト
- **ショッピング統合** — 3,000+ ブランドカタログ、Find Similar、Pack My Bag
- **Atricent+ / クリエイター** — サブスクリプション、10% コミッションショップ

## リポジトリ構成

```
docs/ATRICENT_REVERSE_ENGINEERING_AND_SUPERPOWER_DESIGN.md  # 逆エンジニアリング報告書 + 超強力設計
supabase/schema.sql                                          # PostgreSQL DDL (RLS 付き)
package.json                                                 # Next.js 15 + TypeScript スタター
README.md                                                    # 本ファイル
```

## セットアップ手順

### 1. Supabase プロジェクトの作成

連携済みの Supabase コネクタを使ってプロジェクトを作成し、スキーマを適用します。

```bash
# 組織一覧を確認
# (Connector: supabase → list_organizations)

# プロジェクト作成 (例: 東京リージョン, free プラン)
# (Connector: supabase → create_project)
#   name: "stylistai", organization_id: <org-id>, region: "ap-northeast-1",
#   db_pass: <強力なパスワード>, plan: "free"

# スキーマ適用
# (Connector: supabase → execute_query または create_migration)
#   supabase/schema.sql の内容を実行
```

### 2. 環境変数

`.env.local` を作成:

```env
NEXT_PUBLIC_SUPABASE_URL=<your-supabase-project-url>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-supabase-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<your-supabase-service-role-key>

ANTHROPIC_API_KEY=<your-anthropic-api-key>      # AI スタイリスト用
OPENAI_API_KEY=<your-openai-api-key>            # 代替/補助
STRIPE_SECRET_KEY=<your-stripe-secret-key>      # Atricent+ サブスク
STRIPE_WEBHOOK_SECRET=<your-stripe-webhook-secret>
```

### 3. アプリ起動

```bash
npm install
npm run dev
# http://localhost:3000 で起動
```

### 4. Vercel へデプロイ

連携済みの Vercel コネクタでプロジェクトを作成し、Git リポジトリを接続:

```bash
# (Connector: vercel → create_project)
#   name: "stylistai", framework: "nextjs",
#   git_repository: { type: "github", repo: "<owner>/stylistai" },
#   build_command: "next build", install_command: "npm install",
#   output_directory: ".next", root_directory: "."
```

環境変数は Vercel ダッシュボード or `create_env_var` で設定します。

## 設計哲学 (Superpower Mode)

AI ネイティブ / ワードローブ・ファースト / クロスプラットフォーム(Web+iOS+Android) /
ソーシャルコマース / クリエイターエコノミー / セキュリティ・プライバシー最優先

詳細は `docs/ATRICENT_REVERSE_ENGINEERING_AND_SUPERPOWER_DESIGN.md` を参照してください。

## ライセンス

Private / 内部利用を想定。
