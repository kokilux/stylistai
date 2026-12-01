-- stylistai MVP schema. Run in the Supabase SQL editor as the project owner.
-- Safe to re-run when upgrading an installation that used the earlier schema.
begin;

create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade not null primary key,
  email text,
  display_name text,
  avatar_url text,
  style_profile jsonb default '{}',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- The initial schema did not cascade deletion of auth.users to profiles.
alter table public.profiles drop constraint if exists profiles_id_fkey;
alter table public.profiles add constraint profiles_id_fkey
  foreign key (id) references auth.users(id) on delete cascade;

create table if not exists public.wardrobe_items (
  id uuid default gen_random_uuid() primary key,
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
  ai_tags jsonb default '{}',
  ai_confidence numeric,
  is_worn boolean default false,
  wear_count integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.wardrobe_items alter column ai_tags set default '{}'::jsonb;

create table if not exists public.outfits (
  id uuid default gen_random_uuid() primary key,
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

create table if not exists public.outfit_items (
  id uuid default gen_random_uuid() primary key,
  outfit_id uuid references public.outfits(id) on delete cascade not null,
  wardrobe_item_id uuid references public.wardrobe_items(id) on delete cascade not null,
  slot text,
  position integer default 0,
  unique (outfit_id, wardrobe_item_id)
);

create index if not exists wardrobe_items_user_created_idx
  on public.wardrobe_items (user_id, created_at desc);
create index if not exists outfits_user_created_idx
  on public.outfits (user_id, created_at desc);
create index if not exists outfit_items_outfit_idx
  on public.outfit_items (outfit_id);
create index if not exists outfit_items_wardrobe_idx
  on public.outfit_items (wardrobe_item_id);

-- Every Auth user needs a profile before the wardrobe FK can be satisfied.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Preserve the existing project's display name/avatar mapping for OAuth
  -- accounts while making profile creation idempotent for every Auth user.
  insert into public.profiles (id, email, display_name, avatar_url)
  values (new.id, new.email,
          new.raw_user_meta_data->>'full_name',
          new.raw_user_meta_data->>'avatar_url')
    on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Repair accounts created before the trigger existed.
insert into public.profiles (id, email)
select id, email from auth.users on conflict (id) do nothing;

alter table public.profiles enable row level security;
alter table public.wardrobe_items enable row level security;
alter table public.outfits enable row level security;
alter table public.outfit_items enable row level security;

-- PostgreSQL does not support CREATE POLICY IF NOT EXISTS; drop/recreate so this
-- file works for both first-time installs and existing projects.
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated
  using (auth.uid() = id);
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists wardrobe_select_own on public.wardrobe_items;
create policy wardrobe_select_own on public.wardrobe_items for select to authenticated
  using (auth.uid() = user_id);
drop policy if exists wardrobe_insert_own on public.wardrobe_items;
create policy wardrobe_insert_own on public.wardrobe_items for insert to authenticated
  with check (auth.uid() = user_id);
drop policy if exists wardrobe_update_own on public.wardrobe_items;
create policy wardrobe_update_own on public.wardrobe_items for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists wardrobe_delete_own on public.wardrobe_items;
create policy wardrobe_delete_own on public.wardrobe_items for delete to authenticated
  using (auth.uid() = user_id);

drop policy if exists outfits_select_own on public.outfits;
create policy outfits_select_own on public.outfits for select to authenticated
  using (auth.uid() = user_id);
drop policy if exists outfits_insert_own on public.outfits;
create policy outfits_insert_own on public.outfits for insert to authenticated
  with check (auth.uid() = user_id);
drop policy if exists outfits_update_own on public.outfits;
create policy outfits_update_own on public.outfits for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists outfits_delete_own on public.outfits;
create policy outfits_delete_own on public.outfits for delete to authenticated
  using (auth.uid() = user_id);

drop policy if exists outfit_items_select_own on public.outfit_items;
create policy outfit_items_select_own on public.outfit_items for select to authenticated
  using (exists (select 1 from public.outfits o
    where o.id = outfit_id and o.user_id = auth.uid()));
drop policy if exists outfit_items_insert_own on public.outfit_items;
create policy outfit_items_insert_own on public.outfit_items for insert to authenticated
  with check (
    exists (select 1 from public.outfits o
      where o.id = outfit_id and o.user_id = auth.uid())
    and exists (select 1 from public.wardrobe_items w
      where w.id = wardrobe_item_id and w.user_id = auth.uid())
  );
drop policy if exists outfit_items_delete_own on public.outfit_items;
create policy outfit_items_delete_own on public.outfit_items for delete to authenticated
  using (exists (select 1 from public.outfits o
    where o.id = outfit_id and o.user_id = auth.uid()));

-- A single RPC keeps outfit + item inserts in one transaction: an invalid item
-- or an RLS failure cannot leave an empty/orphaned outfit behind.
create or replace function public.create_outfit_with_items(
  p_name text, p_occasion text, p_ai_prompt text, p_items jsonb
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  v_user_id uuid := auth.uid();
  v_outfit_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Invalid items';
  end if;
  if jsonb_array_length(p_items) not between 1 and 10
    or length(coalesce(p_name, '')) > 100
    or length(coalesce(p_occasion, '')) > 100
    or length(coalesce(p_ai_prompt, '')) > 500 then
    raise exception 'Invalid outfit';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_items) item
    where jsonb_typeof(item) is distinct from 'object'
      or jsonb_typeof(item->'wardrobe_item_id') is distinct from 'string'
      or item->>'slot' is null
      or item->>'slot' not in ('top', 'bottom', 'shoes', 'outerwear', 'dress', 'accessory', 'other')
      or not exists (select 1 from public.wardrobe_items w
        where w.id::text = item->>'wardrobe_item_id' and w.user_id = v_user_id)
  ) or (select count(distinct item->>'wardrobe_item_id')
        from jsonb_array_elements(p_items) item) <> jsonb_array_length(p_items) then
    raise exception 'Invalid or unowned wardrobe item';
  end if;

  insert into public.outfits (user_id, name, occasion, ai_prompt, is_ai_generated)
  values (v_user_id, coalesce(nullif(btrim(p_name), ''), 'AI生成コーデ'),
          p_occasion, p_ai_prompt, true)
  returning id into v_outfit_id;

  insert into public.outfit_items (outfit_id, wardrobe_item_id, slot, position)
  select v_outfit_id, (item->>'wardrobe_item_id')::uuid,
         item->>'slot', (ordinality - 1)::integer
  from jsonb_array_elements(p_items) with ordinality as entries(item, ordinality);

  return v_outfit_id;
end;
$$;
revoke all on function public.create_outfit_with_items(text, text, text, jsonb)
  from public, anon;
grant execute on function public.create_outfit_with_items(text, text, text, jsonb)
  to authenticated;

-- Fixed per-user budgets prevent a single account from making unlimited Gemini
-- requests. The table has no direct RLS policies; only this constrained RPC
-- (with a fixed action/limit) may update it. The UPSERT is concurrency-safe.
create table if not exists public.ai_usage (
  user_id uuid references auth.users(id) on delete cascade not null,
  action text not null check (action in ('analyze', 'outfit')),
  window_start timestamptz not null default now(),
  requests integer not null default 0,
  primary key (user_id, action)
);
alter table public.ai_usage enable row level security;

-- RLS filters rows; it does not grant SQL table privileges. The existing
-- project had policies but no grants, so every authenticated PostgREST read
-- failed with permission denied. Grant only the operations the app uses.
grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.wardrobe_items, public.outfits to authenticated;
grant select, insert, delete on public.outfit_items to authenticated;
-- Never allow direct reads or writes to the quota counter, even if the
-- project's default privileges grant access to newly created public tables.
revoke all on public.ai_usage from public, anon, authenticated;

create or replace function public.consume_ai_quota(p_action text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_user_id uuid := auth.uid();
  v_count integer;
begin
  if v_user_id is null or p_action not in ('analyze', 'outfit') then
    return false;
  end if;
  insert into public.ai_usage as usage (user_id, action, window_start, requests)
  values (v_user_id, p_action, now(), 1)
  on conflict (user_id, action) do update set
    window_start = case when usage.window_start <= now() - interval '1 hour'
      then now() else usage.window_start end,
    requests = case when usage.window_start <= now() - interval '1 hour'
      then 1 else usage.requests + 1 end
  where usage.requests < 10 or usage.window_start <= now() - interval '1 hour'
  returning requests into v_count;
  return v_count is not null;
end;
$$;
revoke all on function public.consume_ai_quota(text) from public, anon;
grant execute on function public.consume_ai_quota(text) to authenticated;

-- Private image bucket: object names must start with the owner's auth.uid().
-- Apply the migration steps in README before switching an existing public
-- bucket containing legacy (root-level) photos to private.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wardrobe-images', 'wardrobe-images', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Supabase owns storage.objects and enables its RLS by default. The SQL editor
-- role cannot ALTER that table, but can manage its policies.
drop policy if exists wardrobe_images_select_own on storage.objects;
create policy wardrobe_images_select_own on storage.objects for select to authenticated
  using (bucket_id = 'wardrobe-images'
    and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists wardrobe_images_insert_own on storage.objects;
create policy wardrobe_images_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'wardrobe-images'
    and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists wardrobe_images_delete_own on storage.objects;
create policy wardrobe_images_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'wardrobe-images'
    and (storage.foldername(name))[1] = auth.uid()::text);

commit;
