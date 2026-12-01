// What any store must do. Run against the in-memory store always (store.test.js) and against PostgreSQL when TEST_DATABASE_URL is set (postgres.test.js).
import assert from "node:assert/strict";
const DAY = 86400000, key = n => `k${n}`.padEnd(64, "0");

export function storeContract(test, name, make) {
  test(`${name}: an account is anonymous, has an id, and can be read back`, async () => {
    const s = await make();
    const a = await s.createAccount(), b = await s.createAccount();
    assert.match(a.id, /^[0-9a-f-]{36}$/); assert.notEqual(a.id, b.id);
    assert.deepEqual([a.kind, a.displayName, a.adultConfirmedAt, a.bannedAt, a.deletedAt], ["anonymous", null, null, null, null]);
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
  // ---- run records and the boards (build step 4). A run is what the server saw of a finished round; a board lists each account's best run.
  const T0 = Date.UTC(2026, 0, 1), run = (players, over = {}) => ({roomCode: "R", mode: "original", startedAt: T0, endedAt: T0 + 600000, floors: [{scene: "B1", ms: 1000}], players, ...over});
  const pl = (accountId, name, ms, score, place = 1) => ({accountId, name, char: 0, place, ms, downs: 0, deaths: 0, revives: 0, shots: 0, score});
  const board = (s, q) => s.leaderboard({mode: "original", bucket: "solo", by: "time", limit: 10, offset: 0, ...q});
  test(`${name}: a run is kept as given and read back by its id`, async () => {
    const s = await make(), a = await s.createAccount();
    const id = await s.saveRun(run([pl(a.id, "Ann", 61000, 880), pl(null, "Guest", 70000, 800, 2)]));
    assert.match(id, /^[0-9a-f-]{36}$/);
    const r = await s.getRun(id);
    assert.deepEqual([r.roomCode, r.mode, r.startedAt, r.endedAt, r.floors], ["R", "original", T0, T0 + 600000, [{scene: "B1", ms: 1000}]]);
    assert.deepEqual(r.players, [pl(a.id, "Ann", 61000, 880), pl(null, "Guest", 70000, 800, 2)], "in the order they walked out; a player with no account is kept too");
    assert.equal(await s.getRun("00000000-0000-4000-8000-000000000000"), null);
    await s.close();
  });
  test(`${name}: a board lists each account's best run, by time or by score, with ranks`, async () => {
    const s = await make(), [a, b, c] = [await s.createAccount(), await s.createAccount(), await s.createAccount()];
    await s.saveRun(run([pl(a.id, "Ann", 90000, 500)], {endedAt: T0 + 1}));
    await s.saveRun(run([pl(a.id, "Ann", 60000, 700)], {endedAt: T0 + 2}));          // Ann's faster run
    await s.saveRun(run([pl(a.id, "Annie", 95000, 950)], {endedAt: T0 + 3}));        // Ann's best score, under another name
    await s.saveRun(run([pl(b.id, "Bob", 70000, 950)], {endedAt: T0 + 4}));
    await s.saveRun(run([pl(c.id, "Cy", 60000, 100)], {endedAt: T0 + 5}));           // the same time as Ann's best, later
    await s.saveRun(run([pl(null, "Guest", 1000, 9999)], {endedAt: T0 + 6}));        // no account: kept, never ranked
    const t = await board(s);
    assert.equal(t.total, 3);
    assert.deepEqual(t.rows.map(r => [r.rank, r.name, r.ms, r.score]), [[1, "Ann", 60000, 700], [2, "Cy", 60000, 100], [3, "Bob", 70000, 950]], "by time, the earlier run first on a tie");
    const sc = await board(s, {by: "score"});
    assert.deepEqual(sc.rows.map(r => [r.rank, r.name, r.ms, r.score]), [[1, "Bob", 70000, 950], [2, "Annie", 95000, 950], [3, "Cy", 60000, 100]], "by score, the faster time first on a tie");
    assert.deepEqual(Object.keys(t.rows[0]).sort(), ["deaths", "endedAt", "me", "ms", "name", "players", "rank", "revives", "score"], "a row holds no account id");
    await s.close();
  });
  test(`${name}: boards are apart by mode and by group size (solo, 2 to 4, 5 to 10)`, async () => {
    const s = await make(), ids = []; for (let i = 0; i < 6; i++) ids.push((await s.createAccount()).id);
    await s.saveRun(run([pl(ids[0], "Solo", 50000, 900)]));
    await s.saveRun(run([pl(ids[0], "A", 80000, 600), pl(ids[1], "B", 81000, 590, 2)]));
    await s.saveRun(run(ids.slice(0, 5).map((id, i) => pl(id, "P" + i, 90000 + i, 500 - i, i + 1))));
    await s.saveRun(run([pl(ids[5], "Other", 10, 9999)], {mode: "going_back_in"}));
    assert.deepEqual((await board(s)).rows.map(r => r.name), ["Solo"]);
    assert.deepEqual((await board(s, {bucket: "small"})).rows.map(r => [r.name, r.players]), [["A", 2], ["B", 2]]);
    assert.deepEqual((await board(s, {bucket: "large"})).rows.map(r => r.name), ["P0", "P1", "P2", "P3", "P4"]);
    assert.deepEqual((await board(s, {mode: "going_back_in"})).rows.map(r => r.name), ["Other"]);
    await s.close();
  });
  test(`${name}: a board comes in pages, and says where you are even when you are not on the page`, async () => {
    const s = await make(), ids = []; for (let i = 0; i < 7; i++) { ids.push((await s.createAccount()).id); await s.saveRun(run([pl(ids[i], "P" + i, 10000 + i * 1000, 900 - i)], {endedAt: T0 + i})); }
    const p1 = await board(s, {limit: 3, offset: 0, accountId: ids[5]}), p2 = await board(s, {limit: 3, offset: 3, accountId: ids[5]}), p3 = await board(s, {limit: 3, offset: 6, accountId: ids[5]});
    assert.deepEqual([p1, p2, p3].map(p => p.rows.map(r => r.rank)), [[1, 2, 3], [4, 5, 6], [7]]);
    assert.equal(p1.total, 7);
    assert.deepEqual([p1.me.rank, p1.me.name, p1.me.ms], [6, "P5", 15000], "my rank, from a page I am not on");
    assert.deepEqual(p1.rows.map(r => r.me), [false, false, false]); assert.deepEqual(p2.rows.map(r => r.me), [false, false, true]);
    assert.equal((await board(s, {accountId: (await s.createAccount()).id})).me, null, "no run, no rank");
    assert.equal((await board(s)).me, null);
    await s.close();
  });
  // ---- privacy (build step 5)
  test(`${name}: the 18+ confirmation is stored once, with its time`, async () => {
    const s = await make(), a = await s.createAccount();
    assert.equal((await s.getAccount(a.id)).adultConfirmedAt, null);
    await s.confirmAdult(a.id, T0); await s.confirmAdult(a.id, T0 + 5000);
    assert.equal((await s.getAccount(a.id)).adultConfirmedAt, T0, "the first time is kept");
    await s.close();
  });
  test(`${name}: deleting an account removes it, its sign-in, its sessions and its flags, and its runs lose its name`, async () => {
    const s = await make(), now = Date.UTC(2026, 0, 1);
    const a = await s.sessionAccount(key(1), {now, ttlMs: DAY}); await s.signIn(key(1), disc("111"), {now, ttlMs: DAY}); await s.setFlag(a, "original_complete");
    const b = (await s.createAccount()).id;
    const solo = await s.saveRun(run([pl(a, "Ann", 60000, 700)])), duo = await s.saveRun(run([pl(a, "Ann", 80000, 600), pl(b, "Bob", 81000, 590, 2)]));
    await s.deleteAccount(a);
    assert.equal(await s.getAccount(a), null); assert.equal(await s.peekSession(key(1), {now}), null); assert.equal(await s.identityOf(a, "discord"), null); assert.deepEqual(await s.flagsOf(a), []);
    assert.deepEqual((await s.getRun(solo)).players.map(p => [p.accountId, p.name, p.ms]), [[null, "Deleted player", 60000]], "the run stays, without the player");
    assert.deepEqual((await s.getRun(duo)).players.map(p => [p.accountId, p.name]), [[null, "Deleted player"], [b, "Bob"]], "and the other player's row is untouched");
    assert.deepEqual((await board(s)).rows, [], "a deleted player is on no board");
    assert.deepEqual((await board(s, {bucket: "small"})).rows.map(r => [r.rank, r.name]), [[1, "Bob"]]);
    const again = await s.signIn(key(2), disc("111"), {now, ttlMs: DAY});
    assert.deepEqual([again.created, await s.flagsOf(again.accountId)], [true, []], "the same Discord user signing in later starts from nothing");
    await s.deleteAccount(a); await s.deleteAccount("00000000-0000-4000-8000-000000000000");          // deleting what is not there is not an error
    await s.close();
  });
}
