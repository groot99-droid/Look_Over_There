// Migrations: plain numbered .sql files in ./migrations, applied in order, each in its own transaction and recorded in schema_migrations.
// A file that was applied is never applied again and must not be edited afterwards: a change is a new file.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "migrations");

export function migrationFiles(dir = DIR) {
  const files = fs.readdirSync(dir).filter(f => f.endsWith(".sql")).sort();
  for (const f of files) if (!/^\d{3}_[a-z0-9_]+\.sql$/.test(f)) throw new Error(`migration ${f}: name it NNN_words.sql`);
  const nums = files.map(f => Number(f.slice(0, 3)));
  nums.forEach((n, i) => { if (n !== i + 1) throw new Error(`migrations must be numbered 001, 002, ... with no gap: found ${files[i]} at place ${i + 1}`); });
  return files.map(f => ({name: f, sql: fs.readFileSync(path.join(dir, f), "utf8")}));
}

// applies what is pending; returns the names it applied. `pool` is a pg Pool.
export async function migrate(pool, {dir = DIR, log = () => {}} = {}) {
  const c = await pool.connect(), applied = [];
  try {
    await c.query("select pg_advisory_lock(727001)");          // two servers starting at once: one applies, the other waits and finds nothing to do
    await c.query("create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())");
    const done = new Set((await c.query("select name from schema_migrations")).rows.map(r => r.name));
    for (const m of migrationFiles(dir)) {
      if (done.has(m.name)) continue;
      try { await c.query("begin"); await c.query(m.sql); await c.query("insert into schema_migrations (name) values ($1)", [m.name]); await c.query("commit"); }
      catch (e) { await c.query("rollback").catch(() => {}); throw new Error(`migration ${m.name} failed: ${e.message}`); }
      applied.push(m.name); log(`migration applied: ${m.name}`);
    }
  } finally { await c.query("select pg_advisory_unlock(727001)").catch(() => {}); c.release(); }
  return applied;
}
