// The store: what must outlive a room (docs/BACKEND.md). A room itself still lives in the server's memory.
//
// Every method is async. Two implementations pass the same tests (./contract.js):
//   createMemoryStore()   ./memory.js     the tests, and a server with no DATABASE_URL
//   createPgStore(pool)   ./postgres.js   PostgreSQL
//
//   createAccount()                        -> {id, kind: "anonymous", displayName, adultConfirmedAt, bannedAt, deletedAt, createdAt}
//   getAccount(id)                         -> the account, or null
//   sessionAccount(key, {now, ttlMs})      -> the id of the session's account; a session never seen (or expired) gets a new anonymous account. Seeing a session extends it.
//   peekSession(key, {now})                -> the id of the session's account, or null; never makes one
//   endSession(key)                        -> the session is gone (its account stays)
//   signIn(key, identity, {now, ttlMs})    -> {accountId, merged, created}: this session signs in with identity {provider, providerUserId, displayName, avatarHash}.
//                                             A new identity: the session's anonymous account becomes "linked" and keeps everything (created). An identity that already
//                                             has an account: that account wins, the anonymous account's flags are added to it, its sessions move over and it is removed
//                                             (merged). A session whose account is already linked to another identity just moves to the right account; nothing is merged.
//   identityOf(accountId, provider)        -> {provider, providerUserId, displayName, avatarHash}, or null
//   setFlag(accountId, flag)               -> the account holds the flag (again is fine)
//   flagsOf(accountId)                     -> [flag], sorted
//   saveRun({roomCode, mode, startedAt, endedAt, floors, players}) -> the run's id. players: [{accountId | null, name, char, place, ms, downs, deaths, revives, shots, score}]
//   getRun(id)                             -> the run as saved (players by place), or null
//   leaderboard({mode, bucket, by, limit, offset, accountId}) -> {total, rows, me}. bucket: "solo" (1 player), "small" (2 to 4), "large" (5 to 10).
//                                             Each account is on a board once, with its best run: by "time" the fastest (the earlier run first on a tie), by "score" the
//                                             highest (the faster time first on a tie, then the earlier run). A row is {rank, name, ms, score, deaths, revives, players,
//                                             endedAt, me}; `me` (the same shape, or null) is accountId's own row wherever it ranks. Banned and deleted accounts, and
//                                             players with no account, are on no board.
//   confirmAdult(accountId, now)           -> the account's "I am 18 or older" is stored with its time (the first time is kept). It cannot verify an age.
//   deleteAccount(accountId)               -> the account, its sign-in, its sessions and its flags are removed; its rows in run records stay as "Deleted player" with no
//                                             account, so the other players' records are whole and the deleted player is on no board
//   close()
//
// A session `key` is the SHA-256 of the id in the player's cookie (server/auth/session.js): the store never sees the cookie itself.
// Only the server's own round code calls setFlag and saveRun: a client cannot (RND-26).
export const BUCKETS = {solo: [1, 1], small: [2, 4], large: [5, 10]};          // a board's group size: the players of the run
export {createMemoryStore} from "./memory.js";
export {createPgStore} from "./postgres.js";
export {migrate, migrationFiles} from "./migrate.js";

// the store for a database URL: connects, applies pending migrations, and returns the store. `pg` is loaded only here, so a server without a database does not need it.
export async function openPgStore(databaseUrl, {log = () => {}} = {}) {
  const {default: pg} = await import("pg"), {createPgStore} = await import("./postgres.js"), {migrate} = await import("./migrate.js");
  const pool = new pg.Pool({connectionString: databaseUrl, max: 5});
  pool.on("error", e => log(`database: ${e.message}`));          // an idle connection dropped: the pool makes another
  await migrate(pool, {log});
  return createPgStore(pool);
}
