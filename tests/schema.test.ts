import { readFileSync } from "node:fs"
import { PGlite } from "@electric-sql/pglite"
import { expect, it } from "vitest"

const alice = "11111111-1111-4111-8111-111111111111"
const bob = "22222222-2222-4222-8222-222222222222"

// PGlite runs actual PostgreSQL DDL/RLS/PLpgSQL without a production project.
// Only Supabase's pre-existing auth/storage schemas are stubbed.
it("installs twice, backfills profiles, enforces ownership and saves outfits atomically", async () => {
  const db = new PGlite()
  try {
    await db.exec(`
      create schema auth; create schema storage;
      create role authenticated; create role anon;
      create table auth.users (id uuid primary key, email text,
        raw_user_meta_data jsonb not null default '{}'::jsonb);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      create table storage.buckets (
        id text primary key, name text not null, public boolean not null,
        file_size_limit integer, allowed_mime_types text[]
      );
      create table storage.objects (
        id uuid primary key default gen_random_uuid(), bucket_id text, name text
      );
      alter table storage.objects enable row level security;
      create function storage.foldername(name text) returns text[] language sql immutable as $$
        select string_to_array(name, '/')
      $$;
    `)
    const schema = readFileSync("supabase/schema.sql", "utf8")
    await db.exec(schema)
    await db.exec(schema) // all policies, triggers and buckets are idempotent

    const bucket = await db.query<{ public: boolean; file_size_limit: number }>(
      "select public, file_size_limit from storage.buckets where id = 'wardrobe-images'"
    )
    expect(bucket.rows[0]).toMatchObject({ public: false, file_size_limit: 5242880 })

    // The trigger repairs new users; the backfill runs for pre-existing ones.
    await db.query(
      "insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3::jsonb), ($4, $5, $6::jsonb)",
      [alice, "a@example.com", JSON.stringify({ full_name: "Alice", avatar_url: "https://example.com/avatar.jpg" }),
        bob, "b@example.com", "{}"]
    )
    await db.exec(schema)
    const profiles = await db.query<{ id: string; display_name: string; avatar_url: string }>(
      "select id, display_name, avatar_url from public.profiles order by id"
    )
    expect(profiles.rows.map((profile) => profile.id)).toEqual([alice, bob])
    expect(profiles.rows[0]).toMatchObject({ display_name: "Alice", avatar_url: "https://example.com/avatar.jpg" })

    await db.query("insert into public.wardrobe_items (user_id, name) values ($1, 'Alice top'), ($2, 'Bob top')", [alice, bob])
    const items = await db.query<{ id: string; user_id: string }>("select id, user_id from public.wardrobe_items order by user_id")
    const aliceItem = items.rows[0].id
    const bobItem = items.rows[1].id
    await db.query("insert into storage.objects (bucket_id, name) values ('wardrobe-images', $1), ('wardrobe-images', $2)", [
      `${alice}/top.jpg`, `${bob}/top.jpg`,
    ])

    // Test the SQL privileges supplied by schema.sql itself. The previous
    // test granted ALL on public tables, masking a production 42501 error.
    const grants = await db.query<{
      wardrobe_select: boolean; wardrobe_insert: boolean; outfits_select: boolean;
      outfits_insert: boolean; outfit_items_select: boolean; outfit_items_insert: boolean;
      profiles_select: boolean; quota_select: boolean; anon_wardrobe_select: boolean;
    }>(`select
      has_table_privilege('authenticated', 'public.wardrobe_items', 'SELECT') as wardrobe_select,
      has_table_privilege('authenticated', 'public.wardrobe_items', 'INSERT') as wardrobe_insert,
      has_table_privilege('authenticated', 'public.outfits', 'SELECT') as outfits_select,
      has_table_privilege('authenticated', 'public.outfits', 'INSERT') as outfits_insert,
      has_table_privilege('authenticated', 'public.outfit_items', 'SELECT') as outfit_items_select,
      has_table_privilege('authenticated', 'public.outfit_items', 'INSERT') as outfit_items_insert,
      has_table_privilege('authenticated', 'public.profiles', 'SELECT') as profiles_select,
      has_table_privilege('authenticated', 'public.ai_usage', 'SELECT') as quota_select,
      has_table_privilege('anon', 'public.wardrobe_items', 'SELECT') as anon_wardrobe_select`)
    expect(grants.rows[0]).toEqual({
      wardrobe_select: true, wardrobe_insert: true, outfits_select: true,
      outfits_insert: true, outfit_items_select: true, outfit_items_insert: true,
      profiles_select: true, quota_select: false, anon_wardrobe_select: false,
    })
    // Supabase already grants auth/storage schema privileges; the PGlite
    // stubs need them for the policies and storage fixture only.
    await db.exec(`
      grant usage on schema auth, storage to authenticated;
      grant select, insert, delete on storage.objects to authenticated;
      grant execute on function auth.uid() to authenticated;
      grant execute on function storage.foldername(text) to authenticated;
      set role authenticated;
      set request.jwt.claim.sub = '${alice}';
    `)
    const visible = await db.query<{ name: string }>("select name from public.wardrobe_items")
    expect(visible.rows.map((item) => item.name)).toEqual(["Alice top"])
    const photos = await db.query<{ name: string }>("select name from storage.objects")
    expect(photos.rows.map((item) => item.name)).toEqual([`${alice}/top.jpg`])
    await expect(db.query("insert into storage.objects (bucket_id, name) values ('wardrobe-images', $1)", [`${bob}/fake.jpg`])).rejects.toThrow()

    // Even with an outfit owned by Alice, she cannot reference Bob's item.
    const outfitId = (await db.query<{ id: string }>(
      "insert into public.outfits (user_id, name) values ($1, 'mine') returning id", [alice]
    )).rows[0].id
    await expect(db.query(
      "insert into public.outfit_items (outfit_id, wardrobe_item_id) values ($1, $2)", [outfitId, bobItem]
    )).rejects.toThrow()
    const before = (await db.query<{ count: number }>("select count(*)::int as count from public.outfits")).rows[0].count

    const save = (itemId: string) => db.query<{ id: string }>(
      "select public.create_outfit_with_items($1, $2, $3, $4::jsonb) as id",
      ["春コーデ", "休日", "春の外出", JSON.stringify([{ wardrobe_item_id: itemId, slot: "top" }])]
    )
    await expect(save(bobItem)).rejects.toThrow()
    expect((await db.query<{ count: number }>("select count(*)::int as count from public.outfits")).rows[0].count).toBe(before)
    const saved = await save(aliceItem)
    expect(saved.rows[0].id).toBeTruthy()
    expect((await db.query<{ count: number }>("select count(*)::int as count from public.outfit_items")).rows[0].count).toBe(1)

    for (let n = 0; n < 10; n++) {
      const quota = await db.query<{ allowed: boolean }>("select public.consume_ai_quota('analyze') as allowed")
      expect(quota.rows[0].allowed).toBe(true)
    }
    expect((await db.query<{ allowed: boolean }>("select public.consume_ai_quota('analyze') as allowed")).rows[0].allowed).toBe(false)
    expect((await db.query<{ allowed: boolean }>("select public.consume_ai_quota('outfit') as allowed")).rows[0].allowed).toBe(true)
    await expect(db.query("insert into public.ai_usage (user_id, action) values ($1, 'outfit')", [bob])).rejects.toThrow()

    // Even if another migration accidentally grants anonymous read access,
    // RLS must still hide user data and write RPCs must remain inaccessible.
    await db.exec(`
      reset role;
      grant usage on schema auth, storage to anon;
      grant select on public.wardrobe_items, storage.objects to anon;
      grant execute on function auth.uid() to anon;
      grant execute on function storage.foldername(text) to anon;
      set request.jwt.claim.sub = '';
      set role anon;
    `)
    expect((await db.query("select id from public.wardrobe_items")).rows).toHaveLength(0)
    expect((await db.query("select name from storage.objects")).rows).toHaveLength(0)
    await expect(save(aliceItem)).rejects.toThrow()
    await expect(db.query("select public.consume_ai_quota('analyze')")).rejects.toThrow()
  } finally {
    await db.close()
  }
}, 30_000)
