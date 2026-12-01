import test from "node:test";
import assert from "node:assert/strict";
import {createMemoryStore, migrationFiles} from "./index.js";
import {storeContract} from "./contract.js";

storeContract(test, "memory store", async () => createMemoryStore());

test("the migrations are numbered 001, 002, ... with no gap, and a wrong name is refused", async () => {
  const files = migrationFiles();
  assert.ok(files.length >= 1); assert.equal(files[0].name, "001_accounts.sql");
  const fs = await import("node:fs"), os = await import("node:os"), path = await import("node:path");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mig-"));
  fs.writeFileSync(path.join(dir, "001_a.sql"), "select 1"); fs.writeFileSync(path.join(dir, "003_c.sql"), "select 1");
  assert.throws(() => migrationFiles(dir), /no gap/);
  fs.renameSync(path.join(dir, "003_c.sql"), path.join(dir, "2_c.sql"));
  assert.throws(() => migrationFiles(dir), /NNN_words/);
  fs.rmSync(dir, {recursive: true});
});
