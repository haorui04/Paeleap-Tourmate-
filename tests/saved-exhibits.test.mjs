import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("saved exhibits persist once per account and are private to their owner", async () => {
  const owner = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const visitor = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users (id uuid primary key);
      create table public.deshou_artifacts (id text primary key);
      create function auth.uid() returns uuid language sql stable as $$
        select current_setting('request.jwt.claim.sub', true)::uuid
      $$;
      grant usage on schema auth to authenticated;
      insert into auth.users values ('${owner}'), ('${visitor}');
      insert into public.deshou_artifacts values ('DS005');
    `);
    await db.exec(await readFile(new URL("../supabase/deshou-saved-exhibits-schema.sql", import.meta.url), "utf8"));
    const table = "public.deshou_saved_exhibits";
    const signIn = id => db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
    const read = async () => (await db.query(`select artifact_id from ${table}`)).rows;

    await db.exec("set role anon");
    await assert.rejects(read, /permission denied/i);
    await db.exec("set role authenticated");
    await signIn(owner);
    for (let i = 0; i < 2; i++) {
      await db.query(`insert into ${table} values ($1, $2) on conflict (user_id, artifact_id) do nothing`, [owner, "DS005"]);
    }
    assert.deepEqual(await read(), [{ artifact_id: "DS005" }]);
    await assert.rejects(db.query(`insert into ${table} values ($1, $2)`, [owner, "unknown"]), /foreign key/i);
    await signIn(visitor);
    assert.deepEqual(await read(), []);
    await assert.rejects(db.query(`insert into ${table} values ($1, $2)`, [owner, "DS005"]), /row-level security/i);
    assert.equal((await db.query(`delete from ${table} where user_id = $1`, [owner])).affectedRows, 0);
    await signIn(owner);
    assert.deepEqual(await read(), [{ artifact_id: "DS005" }]);
    await db.query(`delete from ${table} where user_id = $1 and artifact_id = $2`, [owner, "DS005"]);
    assert.deepEqual(await read(), []);
  } finally {
    await db.close();
  }
});
