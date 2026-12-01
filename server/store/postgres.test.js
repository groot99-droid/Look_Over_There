// The PostgreSQL store against a real database. Runs only when TEST_DATABASE_URL is set (a database this test may empty: it drops and remakes the schema `public`).
// Never point it at a database that holds anything.
import test from "node:test";
import assert from "node:assert/strict";
import {createPgStore, migrate} from "./index.js";
import {storeContract} from "./contract.js";
const url = process.env.TEST_DATABASE_URL;

if (!url) test("postgres store: skipped (set TEST_DATABASE_URL to run it)", {skip: true}, () => {});
else {
  const {default: pg} = await import("pg");
  const fresh = async () => { const pool = new pg.Pool({connectionString: url, max: 10}); await pool.query("drop schema public cascade; create schema public"); await migrate(pool); return pool; };
  storeContract(test, "postgres store", async () => createPgStore(await fresh()));
  test("postgres store: migrations apply once, in order, and a second run applies nothing", async () => {
    const pool = new pg.Pool({connectionString: url}); await pool.query("drop schema public cascade; create schema public");
    const first = await migrate(pool); assert.equal(first[0], "001_accounts.sql");
    assert.deepEqual(await migrate(pool), []);
    assert.deepEqual((await pool.query("select name from schema_migrations order by name")).rows.map(r => r.name), first);
    await pool.end();
  });
  test("postgres store: a failing migration changes nothing and says which file", async () => {
    const fs = await import("node:fs"), os = await import("node:os"), path = await import("node:path");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mig-"));
    fs.writeFileSync(path.join(dir, "001_ok.sql"), "create table t1 (a int)"); fs.writeFileSync(path.join(dir, "002_bad.sql"), "create table t2 (a int); select nothing_here()");
    const pool = new pg.Pool({connectionString: url}); await pool.query("drop schema public cascade; create schema public");
    await assert.rejects(migrate(pool, {dir}), /002_bad\.sql/);
    assert.deepEqual((await pool.query("select name from schema_migrations")).rows.map(r => r.name), ["001_ok.sql"]);
    assert.equal((await pool.query("select to_regclass('public.t2') as t")).rows[0].t, null, "the failed file left no table");
    await pool.end(); fs.rmSync(dir, {recursive: true});
  });
  test("postgres store: removing an account removes its sessions and flags", async () => {
    const pool = await fresh(), s = createPgStore(pool);
    const id = await s.sessionAccount("k".repeat(64), {ttlMs: 1000}); await s.setFlag(id, "original_complete");
    await pool.query("delete from accounts where id = $1", [id]);
    assert.equal((await pool.query("select count(*)::int as n from sessions")).rows[0].n + (await pool.query("select count(*)::int as n from flags")).rows[0].n, 0);
    await s.close();
  });
}
