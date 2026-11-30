# Atricent 逆エンジニアリング報告書 & Superpower モード構築設計

> 作成日: 2026-11-30  
> 対象: Atricent (Atricent, Inc.) — AI パーソナルスタイリスト × デジタルワードローブ アプリ  
> プラットフォーム: iOS (App Store id6448105847), Android (com.atricent), Web  
> ユーザー: 1M+ / 取扱ブランド: 3,000+ / 価格: フリーミアム (Atricent+ 有料プラン)

---

## Part 1. Atricent 逆エンジニアリング報告書

### 1.1 Atricent とは何か

Atricent は「あなたのクローゼットを AI がスタイリングする」ファッションプラットフォーム。単なるECアプリではなく、**「持っている服 → コーディネート → 仮試着 → 購入 → ソーシャルシェア」**を一気通貫で閉じたソーシャルファッションアプリ。

**キャッチコピー:** *"It's like Cher's closet from Clueless, but real."* (映画『クルーレス』のコンピュータクローゼットを現実に)

### 1.2 コア機能 6 本柱

| 機能 | 概要 | ユーザー価値 |
|------|------|-------------|
| **AI パーソナルスタイリスト** | チャットベースのスタイリング相談。「今年の夏に似合うシックな服」と伝えると 3,000+ ブランドからパーソナライズされたアイテムを提案。ワードローブからの組み合わせ提案も可能。 | スタイリングの悩みを即座に解決 |
| **デジタルワードローブ** | 服・靴・アクセサリーの写真をアップロード → AI が自動分類 (tops / bottoms / shoes / アクセサリー等) → ワードローブ全体の推定金額をトラッキング。 | 持ち物を把握し、買いすぎを防ぐ |
| **AI コーディネート作成** | やりたい雰囲気を説明 → AI がワードローブ内アイテムを組み合わせ。またはアイテムをスロットにドラッグして手動作成。保存・お気に入り化。 | 毎朝のコーデ決めが不要に |
| **バーチャルトライオン** | 自分の全身写真 + 服の画像 → AI で実際に着用した姿をプレビュー。アイテム単体ではなく「コーデ全体」を試着可能。 | 購入前のフィット不安を解消、返品削減 |
| **ソーシャルフィード (Fit Check)** | コーデを投稿・発見・いいね・コメント。ショッパブルポスト (投稿から直接購入)。他SNSへのシェア。 | スタイルの発見とコミュニティ承認 |
| **ショッピング統合** | アプリ内で直接ブラウズ・購入。AI 推奨。「Find Similar」(似ている商品検索)。「Pack My Bag」(旅行の荷造り計画)。 | シームレスな購買体験 |

### 1.3 補足機能・サブプロダクト

- **Style Quiz (スタイルクイズ):** オンボーディング時に好み・体型・サイズ・予算などを収集し、スタイルプロファイルを構築。
- **Wardrobe Milestone:** ワードローブアイテム数などの進行を可視化し、追加投稿を促すゲーム要素。
- **Atricent+ (有料プラン):** AI スタイリング回数増加、バーチャルトライオン回数増加、高度なワードローブツール。
- **Atricent Creators:** クリエイタープログラム。3,000+ ブランドの属性売上に対して一律 10% コミッション。ファンはクリエイタープロファイル経由でゲスト購入 (アカウント作成不要) 可能。LTK / ShopMy などクリエイターECの代替として位置づけ。

### 1.4 ユーザージャーニー (推定フロー)

```
アプリインストール/Webアクセス
    ↓
アカウント作成 (メール/SNS/Apple/Google)
    ↓
Style Quiz (好み・体型・サイズ・予算)
    ↓
自分の全身写真 + 持ち物の写真アップロード
    ↓
AI による自動分類・タグ付け・アイテム画像のクリーンアップ
    ↓
AI スタイリストとチャット ("今日のデート用コーデを")
    ↓
ワードローブからコーデ自動組み立て or 手動ドラッグ
    ↓
バーチャルトライオンで自分の写真に合成プレビュー
    ↓
保存 / 購入 (似た商品をECから検索) / ソーシャルフィードに投稿
    ↓
いいね・コメント・シェア → スタイルプロファイルを更新 → パーソナライズ精度向上
```

### 1.5 収益モデル

1. **Freemium / サブスクリプション (Atricent+):** 無料枠でスタート、有料で AI スタイリング・トライオン回数と高度ツイルを拡張。
2. **アフィリエイト / アトリビューション売上:** ユーザーがアプリ内で商品を購入 → ブランド/リテーラーから手数料。
3. **クリエイターコミッション:** Creators プログラムの 10% コミッション (プラットフォーム側も取り分を想定)。
4. **データ/レコメンド価値:** パーソナライズドフィードによるCVR向上。

### 1.6 推定技術スタック (外部観測から)

| レイヤー | 推定 |
|----------|------|
| Web フロントエンド | Next.js (App Router) — `_next/image` 画像最適化、サーバーサイドレンダリング |
| モバイル | iOS (Swift/Objective-C または React Native/Flutter), Android (Kotlin または React Native/Flutter) |
| 画像ホスティング | 最適化済み画像配信 (Next.js Image / CDN) |
| 認証 | メール/ソーシャルログイン (Supabase Auth / Firebase Auth 相当) |
| AI スタイリスト | LLM (Anthropic / OpenAI 系) + ワードローブ・スタイルプロファイルコンテキスト |
| 画像分類/タグ付け | コンピュータビジョン (カテゴリ分類・カラー・シーズン抽出)、セグメンテーション (切り抜き) |
| バーチャルトライオン | 画像合成/ディフュージョンベース仮試着モデル (IDM-VTON / TryOnDiffusion 類) |
| 類似商品検索 | 画像埋め込み (CLIP 等) + ベクトル類似検索 |
| デプロイ | Web: Vercel / モバイル: App Store Connect + Google Play Console |

### 1.7 競合と差別化要因

| 競合 | 特徴 | Atricent との違い |
|------|------|------------------|
| Acloset | 広範なAIツール、一括追加、無料枠にアイテム数制限 | ワードローブ→コーデ→トライオン→ソーシャルの一気通貫、無料枠も柔軟 |
| Alta | アバター試着、詳細な旅行計画 | 実写ベースのバーチャルトライオン、Android/Web対応 |
| Whering / Indyx / Fits / Cladwell | 無料ワードローブ追跡、カプセルワードローブ、人間スタイリスト | AIスタイリストチャット + コーデ作成 + ソーシャルフィードの組み合わせ |
| LTK / ShopMy | クリエイターECリンク | クリエイターショップとアプリ内スタイリング・ワードローブが連携 |

**差別化の核心:** 「自分の服」を起点に、AIスタイリストがコーデを組み、自分の写真に仮試着し、ソーシャルで共有・購入まで完結する **ワードローブ・ファーストのソーシャルファッション体験**。

---

## Part 2. Superpower モードで 0 から構築する設計

「Superpower モード」とは、MVP 思考にとどまらず、**AI ネイティブ・クロスプラットフォーム・スケーラブル・セキュア**を前提に、最大限の能力を盛り込んだ設計を行うことです。

### 2.1 設計哲学 (Superpower 原則)

1. **AI ネイティブ:** 画像アップロードからコーデ生成、トライオン、レコメンドまで、あらゆる体験に AI を組み込む。
2. **ワードローブ・ファースト:** 購入前提ではなく「持っている服を最大活用」がエントリーポイント。
3. **クロスプラットフォーム:** Web (PWA) + iOS + Android で同一データ・同一体験。
4. **ソーシャル・コマース:** 発見・共有・購入をアプリ内で完結。
5. **クリエイターエコノミー:** インフルエンサー/スタイリストがショップを持てる仕組みを最初から設計。
6. **セキュリティ・プライバシー最優先:** 個人画像・体型データは厳格に保護。

### 2.2 アーキテクチャ全体図 (テキスト表現)

```
┌─────────────────────────────────────────────────────────────┐
│                   クライアント層 (Client Layer)               │
│  Web (Next.js + PWA)  iOS (React Native/Swift)  Android     │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │
│  │スタイリスト│  │ワードローブ │  │バーチャル   │         │
│  │チャットUI   │  │アイテム登録 │  │トライオン   │         │
│  │コーデ作成UI │  │ソーシャルUI │  │ショッピング │         │
│  └─────────────┘  └─────────────┘  └─────────────┘         │
└──────────────────────┬──────────────────────────────────────┘
                       │ HTTPS / WSS (Realtime)
┌──────────────────────▼──────────────────────────────────────┐
│                  エッジ/API 層 (Vercel + Supabase)            │
│  Next.js API Routes / Vercel Edge Functions                   │
│  Supabase Edge Functions (TypeScript, JWT検証)                │
│  ├─ AI スタイリスト (LLM連携)                                 │
│  ├─ ワードローブ取り込み (CV分類・タグ付け)                   │
│  ├─ バーチャルトライオン (GPU推論)                            │
│  ├─ 類似商品検索 (pgvector)                                   │
│  └─ ソーシャル / 決済 / クリエイター                            │
└──────────────────────┬──────────────────────────────────────┘
                       │
┌──────────────────────▼──────────────────────────────────────┐
│                  データ・AI 層 (Supabase + 外部AI)              │
│  PostgreSQL + pgvector (商品類似検索)                         │
│  Supabase Auth (メール/ソーシャル認証, RLS)                   │
│  Supabase Storage (アイテム画像, トライオン結果, 署名付きURL) │
│  Supabase Realtime (いいね/コメントの即時反映)                │
│  LLM API (Anthropic Claude / OpenAI GPT)                      │
│  CVモデル (画像分類・セグメンテーション / 仮試着ディフュージョン)│
│  Stripe (サブスク, クリエイター入金)                          │
│  アフィリエイトAPI / ブランドフィード (3,000+ブランドカタログ) │
└─────────────────────────────────────────────────────────────┘
```

### 2.3 推奨テクノロジスタック (Supermode)

| レイヤー | 技術 | 理由 |
|----------|------|------|
| Web フロントエンド | **Next.js 15 (App Router) + React 19 + TypeScript** | SSR/SSG, Image Optimization, Server Actions, Vercel 統合 |
| UI コンポーネント | **Tailwind CSS + shadcn/ui + Radix UI** | 一貫したデザインシステム, アクセシビリティ |
| モバイル | **React Native (Expo) または Flutter** | iOS/Android 同時開発, Web とロジック共有可能 |
| 状態管理 | **TanStack Query (React Query) + Zustand** | サーバーキャッシュ, ローカル状態 |
| バックエンド/DB | **Supabase (PostgreSQL, Auth, Realtime, Storage, Edge Functions)** | RLSによる行単位権限, リアルタイム, 画像ストレージ, エッジ関数 |
| ベクトル検索 | **pgvector (Supabase 拡張)** | 商品・アイテムの類似検索 (Find Similar) |
| AI スタイリスト | **Vercel AI SDK + Anthropic Claude / OpenAI** | ストリーミングチャット, ツール呼び出し |
| 画像 CV | **CLIP + セグメンテーションモデル (SAM 等) / クラウドVision API** | カテゴリ分類, カラー抽出, 切り抜き |
| 仮試着 | **IDM-VTON / TryOnDiffusion 類 (Replicate / RunPod / 自前GPU)** | 実写ベース仮試着 |
| 決済 | **Stripe (サブスクリプション, クリエイター入金)** | 定期課金, マーケットプレイス入金 |
| アフィリエイト/カタログ | **Impact.com / AWIN / 直接ブランドフィード** | 3,000+ブランド商品データ |
| 分析/監視 | **PostHog / Mixpanel + Sentry + Logtail** | 行動分析, エラー追跡 |
| デプロイ | **Vercel (Web), EAS / App Store Connect / Google Play Console (モバイル)** | CI/CD, プレビュー環境 |
| CI/CD | **GitHub Actions** | テスト, ビルド, デプロイ自動化 |

### 2.4 データモデル設計 (Supabase / PostgreSQL)

以下は `supabase/schema.sql` に相当する設計です。RLS (Row Level Security) をすべてのテーブルに適用し、ユーザーは自分のデータのみアクセス可能とします。

```sql
-- enable extensions
create extension if not exists pgvector;
create extension if not exists "uuid-ossp";

-- ============================
-- 1. Profiles (拡張ユーザープロフィール)
-- ============================
create table public.profiles (
  id uuid references auth.users not null primary key,
  email text,
  display_name text,
  avatar_url text,
  -- スタイルクイズ結果
  style_profile jsonb default '{}', -- { preferred_styles: [], colors: [], body_type, size, budget, occasions: [] }
  wardrobe_value_estimate numeric default 0,
  subscription_tier text default 'free' check (subscription_tier in ('free','plus')),
  subscription_expires_at timestamptz,
  creator boolean default false, -- Atricent Creators 参加フラグ
  creator_shop_name text,
  creator_commission_rate numeric default 0.10,
  creator_total_earnings numeric default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============================
-- 2. Wardrobe Items (デジタルワードローブ)
-- ============================
create table public.wardrobe_items (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  name text not null,
  brand text,
  category text check (category in ('tops','bottoms','shoes','outerwear','dresses','accessories','other')),
  sub_category text,
  colors jsonb default '[]', -- [{name, hex}]
  size text,
  fit text,
  season jsonb default '[]',
  occasion_tags jsonb default '[]',
  price_paid numeric,
  purchase_date date,
  purchase_link text,
  image_url text,           -- ストレージ上のオリジナル
  clean_image_url text,     -- AI による背景除去/切り抜き後
  ai_tags jsonb default '[]',
  ai_confidence numeric,
  is_worn boolean default false,
  last_worn_at timestamptz,
  wear_count integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============================
-- 3. Outfits (コーディネート)
-- ============================
create table public.outfits (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  name text,
  occasion text,
  season text,
  is_ai_generated boolean default false,
  ai_prompt text,
  cover_image_url text,
  is_public boolean default false, -- ソーシャルフィードに出すか
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.outfit_items (
  id uuid default uuid_generate_v4() primary key,
  outfit_id uuid references public.outfits(id) on delete cascade not null,
  wardrobe_item_id uuid references public.wardrobe_items(id) on delete cascade not null,
  slot text check (slot in ('top','bottom','shoes','outerwear','accessory','other')),
  position integer default 0,
  unique (outfit_id, wardrobe_item_id)
);

-- ============================
-- 4. Products (ブランドカタログ / アフィリエイト商品)
-- ============================
create table public.products (
  id uuid default uuid_generate_v4() primary key,
  external_id text,
  brand text not null,
  name text not null,
  category text,
  price numeric,
  currency text default 'JPY',
  image_url text,
  product_url text,
  affiliate_url text,
  source text, -- 'brand_feed','affiliate_network','manual'
  colors jsonb default '[]',
  season jsonb default '[]',
  occasion_tags jsonb default '[]',
  embedding vector(768), -- CLIP 埋め込み (pgvector)
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============================
-- 5. Social Posts (フィード / Fit Check)
-- ============================
create table public.social_posts (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  outfit_id uuid references public.outfits(id) on delete set null,
  caption text,
  image_url text,
  is_shoppable boolean default false,
  shoppable_product_ids jsonb default '[]',
  likes_count integer default 0,
  comments_count integer default 0,
  created_at timestamptz default now()
);

create table public.post_likes (
  id uuid default uuid_generate_v4() primary key,
  post_id uuid references public.social_posts(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  created_at timestamptz default now(),
  unique (post_id, user_id)
);

create table public.post_comments (
  id uuid default uuid_generate_v4() primary key,
  post_id uuid references public.social_posts(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  parent_id uuid references public.post_comments(id) on delete cascade,
  content text not null,
  created_at timestamptz default now()
);

-- ============================
-- 6. Virtual Try-On Sessions
-- ============================
create table public.try_on_sessions (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  user_photo_url text,
  garment_image_url text,
  result_image_url text,
  status text default 'pending' check (status in ('pending','completed','failed')),
  created_at timestamptz default now()
);

-- ============================
-- 7. Creator Shops / Referrals
-- ============================
create table public.creator_referrals (
  id uuid default uuid_generate_v4() primary key,
  creator_id uuid references public.profiles(id) on delete cascade not null,
  product_id uuid references public.products(id),
  referred_user_id uuid references public.profiles(id),
  order_reference text,
  commission_amount numeric default 0,
  status text default 'pending' check (status in ('pending','paid','cancelled')),
  created_at timestamptz default now()
);

-- ============================
-- Indexes & RLS
-- ============================
create index idx_wardrobe_items_user on wardrobe_items(user_id);
create index idx_outfits_user on outfits(user_id);
create index idx_products_embedding on products using ivfflat (embedding vector_cosine_ops);
create index idx_social_posts_created on social_posts(created_at desc);
create index idx_try_on_user on try_on_sessions(user_id);

-- RLS 有効化
alter table public.profiles enable row level security;
alter table public.wardrobe_items enable row level security;
alter table public.outfits enable row level security;
alter table public.outfit_items enable row level security;
alter table public.social_posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_comments enable row level security;
alter table public.try_on_sessions enable row level security;
alter table public.creator_referrals enable row level security;

-- ポリシー例 (ユーザーは自分のデータのみ)
create policy "Users can view own profile" on profiles for select using (auth.uid() = id);
create policy "Users can update own profile" on profiles for update using (auth.uid() = id);
create policy "Users can view own wardrobe" on wardrobe_items for select using (auth.uid() = user_id);
create policy "Users can insert own wardrobe" on wardrobe_items for insert with check (auth.uid() = user_id);
create policy "Users can update own wardrobe" on wardrobe_items for update using (auth.uid() = user_id);
create policy "Users can delete own wardrobe" on wardrobe_items for delete using (auth.uid() = user_id);
-- ソーシャル投稿は全員閲覧可能、作成は認証ユーザーのみ
create policy "Anyone can view social posts" on social_posts for select using (true);
create policy "Authenticated users can create posts" on social_posts for insert with check (auth.uid() = user_id);
-- 製品カタログは全員閲覧可能
create policy "Anyone can view products" on products for select using (true);
```

### 2.5 機能ごと詳細設計

#### A. AI パーソナルスタイリスト (Chat to Shop)

**フロー:**
1. ユーザーが自然語で相談 ("今週のデートに着ていく服", "夏に向けたシックなコーデ")
2. エッジ関数が以下をコンテキストとして LLM に渡す:
   - ユーザーのスタイルプロファイル (style_quiz 結果)
   - ワードローブ内アイテム一覧 (カテゴリ・色・シーズン)
   - 過去のコーデ・いいね履歴
   - 現在の天気・季節 (オプション)
3. LLM が以下を出力 (構造化 JSON):
   - 推奨アイテム (ワードローブ内 or カタログ商品)
   - 理由文
   - コーデ構成 (トップス/ボトムス/シューズ)
4. フロントエンドでチャットUI + 商品カード + コーデプレビューを表示
5. 「このコーデを試着する」→ バーチャルトライオンへ連携

**実装:** Vercel AI SDK (`streamText`, `toolCall`) + Supabase Edge Function で LLM 呼び出し。ツール呼び出しでワードローブ検索・商品検索を実行。

#### B. デジタルワードローブ (Auto-categorize & AI Analysis)

**画像取り込みパイプライン:**
1. ユーザーが服の写真をアップロード → Supabase Storage (バケット: `wardrobe-raw`)
2. エッジ関数が画像を受け取り、CVモデルで:
   - カテゴリ分類 (tops/bottoms/shoes/...)
   - カラー抽出 (主要色・補助色 + HEX)
   - シーズン・シーンタグ付け
   - 背景除去/セグメンテーション → `clean_image_url` 生成
   - ブランド推定 (ロゴ認識, 任意)
3. 結果を `wardrobe_items` に保存、ユーザーに確認・編集を促す
4. ワードローブ全体の推定金額を `profiles.wardrobe_value_estimate` に集計

**高度機能 (Plus):**
- アイテムの着用回数トラッキング (`wear_count`, `last_worn_at`)
- 「久しく着ていないアイテム」の通知
- Wardrobe Milestone (アイテム数達成バッジ)

#### C. AI コーディネート作成 (Outfit Creator)

**2 つの作成モード:**
1. **AI 自動組み立て:** ユーザーがやりたい雰囲気を入力 → LLM がワードローブから互換性のあるアイテムを選択 → スロット (top/bottom/shoes/accessory) に割り当て → `outfits` + `outfit_items` に保存
2. **手動ドラッグ&ドロップ:** ワードローブアイテムをスロットにドラッグ → 手動コーデ → 保存

**保存・活用:**
-  occasion (デート, オフィス, カジュアル, 旅行...) で分類・フィルタ
- カバー画像 (アイテムをタイル状に合成) を自動生成
- ソーシャルフィードへの公開フラグ (`is_public`)

#### D. バーチャルトライオン (Virtual Try-On)

**フロー:**
1. ユーザーが全身写真をアップロード (ユーザーフォト)
2. 試着したい衣服画像を選択 (ワードローブ内 or カタログ商品)
3. エッジ関数が仮試着モデル (IDM-VTON / TryOnDiffusion 類) にリクエスト → GPU 推論 → 結果画像生成
4. `try_on_sessions` にステータス管理 (pending → completed/failed)
5. 結果をプレビュー表示。気に入ればコーデ保存 or 購入へ

**注意:** トライオンは「プレビュー」でありサイズ保証ではないことを明記。無料枠では回数制限 (Plus で拡張)。

#### E. ソーシャルフィード (Fit Check / Share Your Style)

- `social_posts`: コーデ投稿 (画像 + キャプション + 関連outfit)
- `post_likes` / `post_comments`: リアクション (Realtime で即時反映)
- `is_shoppable` + `shoppable_product_ids`: 投稿内アイテムを直接購入可能 (ショッパブルポスト)
- フィードアルゴリズム: フォロー中ユーザー + スタイル類似ユーザー + 人気投稿 (混合ランキング)
- 外部SNSシェア (Instagram/TikTok/Pinterest) 連携

#### F. ショッピング統合 (Shop With AI Stylist)

- **カタログ:** `products` テーブルに 3,000+ ブランド商品をフィード/アフィリエイトAPIで同期
- **Find Similar:** 商品画像の CLIP 埋め込みを `pgvector` でコサイン類似検索 → 似た商品を提示
- **Pack My Bag:** 旅行先・期間・天気からワードローブ内アイテムを選定し、荷造りリストを自動作成
- **購入フロー:** アプリ内ブラウザ or ディープリンクでリテーラーECへ遷移、またはアプリ内チェックアウト (アフィリエイトアトリビューション)
- **クリエイター購入:** クリエイタープロファイル経由でゲスト購入 → 10% コミッション記録 (`creator_referrals`)

#### G. Atricent+ (サブスクリプション) & クリエイター

- **Stripe** で定期課金 (月額/年額)。`profiles.subscription_tier` で free/plus 切替。
- Plus 特典: AI スタイリング回数無制限, トライオン回数拡張, 高度ワードローブツール, 広告非表示。
- **Creators:** `profiles.creator = true` でショップ開設。`creator_referrals` で売上トラッキングと Stripe Connect 経由の入金。

### 2.6 AI パイプライン設計 (Superpower 要)

```
ワードローブ取り込み:
  ユーザー画像アップロード
    → Supabase Storage
    → Edge Function
    → CVモデル (分類/カラー/セグメント)
    → wardrobe_items (ai_tags, clean_image_url)
    → 着用可能アイテムとして解放

AIスタイリストチャット:
  ユーザーメッセージ + スタイルプロファイル + ワードローブ文脈
    → LLM (ツール呼び出し: search_wardrobe, search_products, create_outfit)
    → 構造化応答 (推奨アイテム + 理由 + コーデ構成)
    → フロントエンドでチャット + カード表示

類似商品検索 (Find Similar):
  商品画像 → CLIP エンコーダ → 768次元ベクトル
    → pgvector インデックス (ivfflat, コサイン類似)
    → TOP-K 類似商品返却

バーチャルトライオン:
  ユーザーフォト + 衣服画像
    → 仮試着ディフュージョンモデル (GPUエンドポイント)
    → 合成結果画像 → try_on_sessions.result_image_url
```

### 2.7 セキュリティ・プライバシー設計

| 項目 | 対策 |
|------|------|
| 認証 | Supabase Auth (メールOTP/パスワードレス, Apple/Googleソーシャル) |
| 認可 | RLS (すべてのテーブル), エッジ関数で JWT 検証 (`verify_jwt: true`) |
| 画像アップロード | 署名付きURL, サイズ制限, ウイルス/NSWスキャン (Cloud Vision Safe Search 等) |
| 個人データ | 体型・サイズ・購入履歴は暗号化保存, 第三者提供なし, 削除要求対応 (GDPR/CCPA) |
| AI エンドポイント | レート制限 (ユーザー/IP 単位), プロンプトインジェクション対策, 入力サニタイズ |
| 決済 | Stripe トークナイズ, アプリサーバーでカード番号を扱わない |
| 通信 | 全エンドポイント HTTPS/WSS, HSTS, CSP ヘッダー |

### 2.8 フェーズ別実装ロードマップ

| フェーズ | 目標 | 主要機能 | 目安期間 |
|----------|------|----------|----------|
| **Phase 0: 基盤** | プロジェクト基盤・認証・DB | Supabase プロジェクト, スキーマ, RLS, Next.js アプリ, ログイン | 1–2 週間 |
| **Phase 1: MVP** | ワードローブ + AI スタイリスト | アイテムアップロード・自動分類, チャットスタイリスト, コーデ作成, 保存 | 3–4 週間 |
| **Phase 2: 体験拡張** | 仮試着 + ソーシャル | バーチャルトライオン, フィード/いいね/コメント, ショッパブルポスト | 4–6 週間 |
| **Phase 3: コマース** | 購入 + アフィリエイト | 商品カタログ同期, Find Similar, Pack My Bag, Stripe サブスク (Atricent+) | 4–6 週間 |
| **Phase 4: クリエイター & モバイル** | Creators + iOS/Android | クリエイターショップ, コミッション入金, React Native/Flutter アプリ, ストアリリース | 6–8 週間 |
| **Phase 5: スケール** | パフォーマンス・分析 | ベクトル検索最適化, 推薦アルゴリズム高度化, 分析ダッシュボード, マルチリージョン | 継続 |

### 2.9 即座に着手できる次のアクション

1. **Supabase プロジェクト作成** (コネクタ `supabase` が有効):
   - `list_organizations` → 組織特定
   - `create_project` (plan: free, リージョン: ap-northeast-1 東京)
   - `create_migration` で上記スキーマを適用
   - `create_secrets` で Stripe, LLM API キーなどを登録
2. **Next.js プロジェクト初期化** (App Router + TypeScript + Tailwind):
   - `npx create-next-app@latest` → Vercel に接続
   - `@supabase/supabase-js`, `ai`, `@ai-sdk/anthropic` インストール
3. **ワードローブ画像アップロード機能** のプロトタイプ実装 (Storage + エッジ関数でCV分類)
4. **AI スタイリストチャット** のプロトタイプ (Vercel AI SDK + LLM)
5. **Vercel プロジェクト作成** (コネクタ `vercel` が有効) で Web アプリをデプロイし、カスタムドメインを設定

---

### 2.10 このリポジトリに含めるもの (推奨)

- `docs/ATRICENT_REVERSE_ENGINEERING_AND_SUPERPOWER_DESIGN.md` — 本設計書
- `supabase/schema.sql` — 上記データモデルの DDL
- `package.json` / `next.config.ts` など — Next.js スターター (必要に応じて追加)
- `README.md` — セットアップ手順と環境変数一覧

---

### 付録: Atricent 公開情報まとめ

- 公式サイト: https://atricent.com/
- iOS: https://apps.apple.com/us/app/atricent-your-ai-stylist/id6448105847
- Android パッケージ: com.atricent
- 運営: Atricent, Inc.
- ユーザー数: 1M+ / 取扱ブランド: 3,000+
- プラン: 無料スタート / Atricent+ (有料)
- クリエイター: Atricent Creators (10% コミッション, ゲスト購入対応)
- 主要機能: AIスタイリストチャット / デジタルワードローブ / AIコーデ作成 / バーチャルトライオン / ソーシャルフィード(Fit Check) / ショッピング統合 / スタイルクイズ / Pack My Bag
