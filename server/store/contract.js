// What any store must do. Run against the in-memory store always (store.test.js) and against PostgreSQL when TEST_DATABASE_URL is set (postgres.test.js).
import assert from "node:assert/strict";
const DAY = 86400000, key = n => `k${n}`.padEnd(64, "0");

export function storeContract(test, name, make) {
  test(`${name}: an account is anonymous, has an id, and can be read back`, async () => {
    const s = await make();
    const a = await s.createAccount(), b = await s.createAccount();
    assert.match(a.id, /^[0-9a-f-]{36}$/); assert.notEqual(a.id, b.id);
    assert.deepEqual([a.kind, a.displayName, a.bannedAt, a.deletedAt], ["anonymous", null, null, null]);
    assert.deepEqual(await s.getAccount(a.id), a);
    assert.equal(await s.getAccount("00000000-0000-4000-8000-000000000000"), null);
    await s.close();
  });
  test(`${name}: a session gets an account on first sight and the same one afterwards`, async () => {
    const s = await make(), now = Date.UTC(2026, 0, 1);
    const a = await s.sessionAccount(key(1), {now, ttlMs: DAY});
    assert.ok(await s.getAccount(a));
    assert.equal(await s.sessionAccount(key(1), {now: now + 1000, ttlMs: DAY}), a);
    assert.notEqual(await s.sessionAccount(key(2), {now, ttlMs: DAY}), a, "another session is another account");
    await s.close();
  });
  test(`${name}: seeing a session extends it; an expired one starts over with a new account`, async () => {
    const s = await make(), now = Date.UTC(2026, 0, 1);
    const a = await s.sessionAccount(key(1), {now, ttlMs: DAY});
    assert.equal(await s.sessionAccount(key(1), {now: now + DAY - 1, ttlMs: DAY}), a, "still alive just before it ends, and extended");
    assert.equal(await s.sessionAccount(key(1), {now: now + 2 * DAY - 2, ttlMs: DAY}), a, "alive past the first end because it was seen");
    const b = await s.sessionAccount(key(1), {now: now + 4 * DAY, ttlMs: DAY});
    assert.notEqual(b, a, "expired: a new account");
    assert.ok(await s.getAccount(a), "the old account is not removed");
    await s.close();
  });
  test(`${name}: an ended session starts over`, async () => {
    const s = await make(), now = Date.UTC(2026, 0, 1);
    const a = await s.sessionAccount(key(1), {now, ttlMs: DAY});
    await s.endSession(key(1)); await s.endSession(key(9));
    assert.notEqual(await s.sessionAccount(key(1), {now, ttlMs: DAY}), a);
    await s.close();
  });
  test(`${name}: two first sights of one session at the same moment end with one account`, async () => {
    const s = await make(), now = Date.UTC(2026, 0, 1);
    const ids = await Promise.all(Array.from({length: 8}, () => s.sessionAccount(key(1), {now, ttlMs: DAY})));
    assert.equal(new Set(ids).size, 1, ids.join(" "));
    await s.close();
  });
  test(`${name}: flags are per account, kept once, and listed sorted`, async () => {
    const s = await make();
    const a = await s.createAccount(), b = await s.createAccount();
    assert.deepEqual(await s.flagsOf(a.id), []);
    await s.setFlag(a.id, "original_complete"); await s.setFlag(a.id, "job_intern"); await s.setFlag(a.id, "original_complete");
    assert.deepEqual(await s.flagsOf(a.id), ["job_intern", "original_complete"]);
    assert.deepEqual(await s.flagsOf(b.id), []);
    await assert.rejects(s.setFlag("00000000-0000-4000-8000-000000000000", "original_complete"), "a flag needs an account");
    await s.close();
  });
}
