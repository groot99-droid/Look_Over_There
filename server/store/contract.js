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
  const disc = (id, name = "Ann") => ({provider: "discord", providerUserId: id, displayName: name, avatarHash: "a1b2"});
  test(`${name}: peeking at a session never makes an account`, async () => {
    const s = await make(), now = Date.UTC(2026, 0, 1);
    assert.equal(await s.peekSession(key(1), {now}), null);
    const a = await s.sessionAccount(key(1), {now, ttlMs: DAY});
    assert.equal(await s.peekSession(key(1), {now}), a);
    assert.equal(await s.peekSession(key(1), {now: now + 2 * DAY}), null, "an expired session is no session");
    await s.close();
  });
  test(`${name}: a first sign-in links the session's own account, and it keeps what it had`, async () => {
    const s = await make(), now = Date.UTC(2026, 0, 1);
    const a = await s.sessionAccount(key(1), {now, ttlMs: DAY}); await s.setFlag(a, "original_complete");
    assert.deepEqual(await s.signIn(key(1), disc("111"), {now, ttlMs: DAY}), {accountId: a, merged: false, created: true});
    const acc = await s.getAccount(a);
    assert.deepEqual([acc.kind, acc.displayName], ["linked", "Ann"]);
    assert.deepEqual(await s.flagsOf(a), ["original_complete"]);
    assert.deepEqual(await s.identityOf(a, "discord"), disc("111"));
    assert.equal(await s.identityOf(a, "other"), null);
    assert.deepEqual(await s.signIn(key(1), disc("111", "Annie"), {now, ttlMs: DAY}), {accountId: a, merged: false, created: false}, "signing in again changes nothing but the name");
    assert.equal((await s.getAccount(a)).displayName, "Annie");
    await s.close();
  });
  test(`${name}: signing in on another browser lands in the same account; the anonymous one is merged in and removed`, async () => {
    const s = await make(), now = Date.UTC(2026, 0, 1);
    const a = await s.sessionAccount(key(1), {now, ttlMs: DAY}); await s.setFlag(a, "original_complete"); await s.signIn(key(1), disc("111"), {now, ttlMs: DAY});
    const b = await s.sessionAccount(key(2), {now, ttlMs: DAY}); await s.setFlag(b, "job_intern");          // the second browser, played before signing in
    await s.sessionAccount(key(3), {now, ttlMs: DAY});
    assert.deepEqual(await s.signIn(key(2), disc("111"), {now, ttlMs: DAY}), {accountId: a, merged: true, created: false});
    assert.deepEqual(await s.flagsOf(a), ["job_intern", "original_complete"], "the flags of both");
    assert.equal(await s.getAccount(b), null, "the anonymous account is gone");
    assert.equal(await s.peekSession(key(2), {now}), a); assert.equal(await s.peekSession(key(1), {now}), a);
    assert.notEqual(await s.peekSession(key(3), {now}), a, "someone else's session is untouched");
    await s.close();
  });
  test(`${name}: a session signed in as one identity that signs in as another moves accounts, and nothing is merged`, async () => {
    const s = await make(), now = Date.UTC(2026, 0, 1);
    const a = await s.sessionAccount(key(1), {now, ttlMs: DAY}); await s.signIn(key(1), disc("111"), {now, ttlMs: DAY}); await s.setFlag(a, "original_complete");
    const r = await s.signIn(key(1), disc("222", "Bob"), {now, ttlMs: DAY});          // a second Discord user on the same browser, never seen before
    assert.deepEqual([r.merged, r.created], [false, true]); assert.notEqual(r.accountId, a);
    assert.deepEqual(await s.flagsOf(r.accountId), [], "Bob does not get Ann's flag");
    assert.deepEqual(await s.flagsOf(a), ["original_complete"]); assert.ok(await s.getAccount(a), "Ann's account stays");
    assert.deepEqual(await s.signIn(key(1), disc("111"), {now, ttlMs: DAY}), {accountId: a, merged: false, created: false}, "and back to Ann: Bob's account is not merged into hers");
    assert.ok(await s.getAccount(r.accountId)); assert.deepEqual(await s.flagsOf(a), ["original_complete"]);
    await s.close();
  });
  test(`${name}: one identity signing in from several new browsers at the same moment ends with one account`, async () => {
    const s = await make(), now = Date.UTC(2026, 0, 1);
    const out = await Promise.all([1, 2, 3, 4].map(n => s.signIn(key(n), disc("333"), {now, ttlMs: DAY})));
    assert.equal(new Set(out.map(o => o.accountId)).size, 1, JSON.stringify(out));
    assert.equal(out.filter(o => o.created).length, 1);
    for (const n of [1, 2, 3, 4]) assert.equal(await s.peekSession(key(n), {now}), out[0].accountId);
    await s.close();
  });
}
