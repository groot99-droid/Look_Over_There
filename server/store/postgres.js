// The store on PostgreSQL (docs/BACKEND.md). `pool` is a pg Pool (or anything with its query/connect). The interface is in ./index.js.
import {randomUUID} from "node:crypto";
const BUCKETS = {solo: [1, 1], small: [2, 4], large: [5, 10]};          // the same as in ./index.js (which imports this file)

export function createPgStore(pool) {
  const one = async (sql, args) => (await pool.query(sql, args)).rows[0] || null;
  const account = r => r && {id: r.id, kind: r.kind, displayName: r.display_name, adultConfirmedAt: r.adult_confirmed_at ? +r.adult_confirmed_at : null, bannedAt: r.banned_at ? +r.banned_at : null, deletedAt: r.deleted_at ? +r.deleted_at : null, createdAt: +r.created_at};
  return {
    kind: "postgres",
    async createAccount() { return account(await one("insert into accounts (id) values ($1) returning *", [randomUUID()])); },
    async getAccount(id) { return account(await one("select * from accounts where id = $1", [id])); },
    // the account of a session, made on first sight. Two joins with one new cookie at the same moment must end with one account: the session row decides, and the loser's account is removed.
    async sessionAccount(key, {now = Date.now(), ttlMs}) {
      const at = new Date(now), until = new Date(now + ttlMs);
      const seen = await one("update sessions set expires_at = $3, last_seen_at = $2 where id = $1 and expires_at > $2 returning account_id", [key, at, until]);
      if (seen) return seen.account_id;
      const c = await pool.connect();
      try {
        await c.query("begin");
        await c.query("delete from sessions where id = $1 and expires_at <= $2", [key, at]);          // an expired session: its cookie starts over with a new account
        const id = randomUUID();
        await c.query("insert into accounts (id, created_at) values ($1, $2)", [id, at]);
        const made = (await c.query("insert into sessions (id, account_id, created_at, expires_at, last_seen_at) values ($1, $2, $3, $4, $3) on conflict (id) do nothing returning account_id", [key, id, at, until])).rows[0];
        if (!made) await c.query("delete from accounts where id = $1", [id]);
        await c.query("commit");
        if (made) return id;
      } catch (e) { await c.query("rollback").catch(() => {}); throw e; } finally { c.release(); }
      return (await one("select account_id from sessions where id = $1", [key])).account_id;
    },
    async peekSession(key, {now = Date.now()} = {}) { const r = await one("select account_id from sessions where id = $1 and expires_at > $2", [key, new Date(now)]); return r ? r.account_id : null; },
    async endSession(key) { await pool.query("delete from sessions where id = $1", [key]); },
    // this session signs in with an identity (see ./index.js for the rule). One transaction; the identity row is locked, and a lost race on a new identity is tried once more.
    async signIn(key, {provider, providerUserId, displayName = null, avatarHash = null}, {now = Date.now(), ttlMs}) {
      const current = await this.sessionAccount(key, {now, ttlMs});
      for (let attempt = 0; ; attempt++) {
        const c = await pool.connect();
        try {
          await c.query("begin");
          const cur = (await c.query("select kind from accounts where id = $1 for update", [current])).rows[0];
          const known = (await c.query("select account_id from identities where provider = $1 and provider_user_id = $2 for update", [provider, providerUserId])).rows[0];
          let out;
          if (known) {
            const to = known.account_id;
            await c.query("update identities set display_name = $3, avatar_hash = $4 where provider = $1 and provider_user_id = $2", [provider, providerUserId, displayName, avatarHash]);
            await c.query("update accounts set display_name = $2 where id = $1", [to, displayName]);
            if (to === current) out = {accountId: current, merged: false, created: false};
            else if (cur.kind === "anonymous") {          // the account that was signed in before wins; what this browser earned goes into it
              await c.query("insert into flags (account_id, flag, set_at) select $2, flag, set_at from flags where account_id = $1 on conflict do nothing", [current, to]);
              await c.query("update sessions set account_id = $2 where account_id = $1", [current, to]);
              await c.query("delete from accounts where id = $1", [current]);
              out = {accountId: to, merged: true, created: false};
            } else { await c.query("update sessions set account_id = $2 where id = $1", [key, to]); out = {accountId: to, merged: false, created: false}; }
          } else {
            let target = current;
            if (cur.kind !== "anonymous") { target = randomUUID(); await c.query("insert into accounts (id) values ($1)", [target]); await c.query("update sessions set account_id = $2 where id = $1", [key, target]); }
            await c.query("update accounts set kind = 'linked', display_name = $2 where id = $1", [target, displayName]);
            await c.query("insert into identities (id, account_id, provider, provider_user_id, display_name, avatar_hash) values ($1, $2, $3, $4, $5, $6)", [randomUUID(), target, provider, providerUserId, displayName, avatarHash]);
            out = {accountId: target, merged: false, created: true};
          }
          await c.query("commit"); return out;
        } catch (e) { await c.query("rollback").catch(() => {}); if (e.code === "23505" && attempt === 0) continue; throw e; } finally { c.release(); }          // 23505: someone else just made this identity; the second try finds it
      }
    },
    async identityOf(accountId, provider) { const r = await one("select provider_user_id, display_name, avatar_hash from identities where account_id = $1 and provider = $2", [accountId, provider]); return r && {provider, providerUserId: r.provider_user_id, displayName: r.display_name, avatarHash: r.avatar_hash}; },
    async setFlag(accountId, flag) { await pool.query("insert into flags (account_id, flag) values ($1, $2) on conflict do nothing", [accountId, flag]); },
    async flagsOf(accountId) { return (await pool.query("select flag from flags where account_id = $1 order by flag", [accountId])).rows.map(r => r.flag); },
    async saveRun(r) {
      const id = randomUUID(), c = await pool.connect();
      try {
        await c.query("begin");
        await c.query("insert into run_records (id, room_code, mode, started_at, ended_at, players, floors) values ($1, $2, $3, $4, $5, $6, $7)", [id, r.roomCode, r.mode, new Date(r.startedAt), new Date(r.endedAt), r.players.length, JSON.stringify(r.floors || [])]);
        for (const p of r.players) await c.query("insert into run_players (run_id, place, account_id, name, char, ms, downs, deaths, revives, shots, score) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)",
          [id, p.place, p.accountId, p.name, p.char, p.ms, p.downs, p.deaths, p.revives, p.shots, p.score]);
        await c.query("commit"); return id;
      } catch (e) { await c.query("rollback").catch(() => {}); throw e; } finally { c.release(); }
    },
    async getRun(id) {
      const r = await one("select * from run_records where id = $1", [id]); if (!r) return null;
      const ps = (await pool.query("select * from run_players where run_id = $1 order by place", [id])).rows;
      return {roomCode: r.room_code, mode: r.mode, startedAt: +r.started_at, endedAt: +r.ended_at, floors: r.floors,
        players: ps.map(p => ({accountId: p.account_id, name: p.name, char: p.char, place: p.place, ms: p.ms, downs: p.downs, deaths: p.deaths, revives: p.revives, shots: p.shots, score: p.score}))};
    },
    // each account's best run on this board (distinct on), ranked; then the page asked for, and the asker's own row wherever it is
    async leaderboard({mode, bucket, by, limit, offset, accountId = null}) {
      const [lo, hi] = BUCKETS[bucket], order = by === "score" ? "p.score desc, p.ms, r.ended_at" : "p.ms, r.ended_at", rank = by === "score" ? "score desc, ms, ended_at" : "ms, ended_at";
      const sql = `with best as (
          select distinct on (p.account_id) p.account_id, p.name, p.ms, p.score, p.deaths, p.revives, r.players, r.ended_at
          from run_players p join run_records r on r.id = p.run_id join accounts a on a.id = p.account_id
          where r.mode = $1 and r.players between $2 and $3 and a.banned_at is null and a.deleted_at is null
          order by p.account_id, ${order}),
        ranked as (select *, row_number() over (order by ${rank}, account_id)::int as rank, count(*) over ()::int as total from best)
        select * from ranked where (rank > $4 and rank <= $4 + $5) or account_id = $6 order by rank`;
      const rows = (await pool.query(sql, [mode, lo, hi, offset, limit, accountId])).rows;
      const shape = r => ({rank: r.rank, name: r.name, ms: r.ms, score: r.score, deaths: r.deaths, revives: r.revives, players: r.players, endedAt: +r.ended_at, me: accountId !== null && r.account_id === accountId});
      const total = rows.length ? rows[0].total : (await one("select count(distinct p.account_id)::int as n from run_players p join run_records r on r.id = p.run_id join accounts a on a.id = p.account_id where r.mode = $1 and r.players between $2 and $3 and a.banned_at is null and a.deleted_at is null", [mode, lo, hi])).n;
      const mine = rows.find(r => r.account_id === accountId);
      return {total, rows: rows.filter(r => r.rank > offset && r.rank <= offset + limit).map(shape), me: mine ? shape(mine) : null};
    },
    async confirmAdult(accountId, now = Date.now()) { const r = await pool.query("update accounts set adult_confirmed_at = coalesce(adult_confirmed_at, $2) where id = $1", [accountId, new Date(now)]); if (!r.rowCount) throw new Error("no such account"); },
    // the account row goes, and with it (on delete cascade) its sessions, flags and identities; its run rows stay for the other players' sake, without the account and under another name
    async deleteAccount(accountId) {
      const c = await pool.connect();
      try { await c.query("begin"); await c.query("update run_players set name = 'Deleted player', account_id = null where account_id = $1", [accountId]); await c.query("delete from accounts where id = $1", [accountId]); await c.query("commit"); }
      catch (e) { await c.query("rollback").catch(() => {}); throw e; } finally { c.release(); }
    },
    async close() { await pool.end(); },
  };
}
