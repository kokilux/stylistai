-- ============================================================
-- stylistai — Digital Wardrobe + AI Outfit (MVP)
-- Supabase / PostgreSQL
-- 個人利用に絞った最小スキーマ
-- ============================================================

create extension if not exists "uuid-ossp";

-- Profiles (拡張ユーザープロフィール)
create table if not exists public.profiles (
  id uuid references auth.users not null primary key,
  email text,
  display_name text,
  avatar_url text,
  style_profile jsonb default '{}',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Wardrobe Items (デジタルワードローブ)
create table if not exists public.wardrobe_items (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  name text not null,
  brand text,
  category text,
  sub_category text,
  colors jsonb default '[]',
  size text,
  season jsonb default '[]',
  occasion_tags jsonb default '[]',
  price_paid numeric,
  image_url text,
  clean_image_url text,
  ai_tags jsonb default '[]',
  ai_confidence numeric,
  is_worn boolean default false,
  wear_count integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Outfits (コーディネート)
create table if not exists public.outfits (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  name text,
  occasion text,
  is_ai_generated boolean default false,
  ai_prompt text,
  cover_image_url text,
  is_public boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Outfit Items (コーデに含まれるアイテム)
create table if not exists public.outfit_items (
  id uuid default uuid_generate_v4() primary key,
  outfit_id uuid references public.outfits(id) on delete cascade not null,
  wardrobe_item_id uuid references public.wardrobe_items(id) on delete cascade not null,
  slot text,
  position integer default 0,
  unique (outfit_id, wardrobe_item_id)
);

-- RLS
alter table public.profiles enable row level security;
alter table public.wardrobe_items enable row level security;
alter table public.outfits enable row level security;
alter table public.outfit_items enable row level security;

create policy if not exists profiles_select_own on public.profiles for select using (auth.uid() = id);
create policy if not exists profiles_update_own on public.profiles for update using (auth.uid() = id);
create policy if not exists wardrobe_select_own on public.wardrobe_items for select using (auth.uid() = user_id);
create policy if not exists wardrobe_insert_own on public.wardrobe_items for insert with check (auth.uid() = user_id);
create policy if not exists wardrobe_update_own on public.wardrobe_items for update using (auth.uid() = user_id);
create policy if not exists wardrobe_delete_own on public.wardrobe_items for delete using (auth.uid() = user_id);
create policy if not exists outfits_select_own on public.outfits for select using (auth.uid() = user_id);
create policy if not exists outfits_insert_own on public.outfits for insert with check (auth.uid() = user_id);
create policy if not exists outfits_update_own on public.outfits for update using (auth.uid() = user_id);
create policy if not exists outfits_delete_own on public.outfits for delete using (auth.uid() = user_id);
create policy if not exists outfit_items_select_own on public.outfit_items for select using (exists (select 1 from public.outfits o where o.id = outfit_id and o.user_id = auth.uid()));
create policy if not exists outfit_items_insert_own on public.outfit_items for insert with check (exists (select 1 from public.outfits o where o.id = outfit_id and o.user_id = auth.uid()));
create policy if not exists outfit_items_delete_own on public.outfit_items for delete using (exists (select 1 from public.outfits o where o.id = outfit_id and o.user_id = auth.uid()));

-- Storage bucket for wardrobe images (create via Supabase Dashboard or SQL)
-- insert into storage.buckets (id, name, public) values ('wardrobe-images', 'wardrobe-images', true);
