// The store, kept in memory: what every test uses, and what the server runs on when it has no database. Nothing here outlives the process.
// The interface is in ./index.js; ./contract.js holds the tests both implementations must pass.
import {randomUUID} from "node:crypto";
const DELETED_NAME = "Deleted player";          // what a run shows for a player whose account was deleted
const BUCKETS = {solo: [1, 1], small: [2, 4], large: [5, 10]};          // the same as in ./index.js (which imports this file)

export function createMemoryStore() {
  const accounts = new Map(), sessions = new Map(), flags = new Map(), identities = new Map(), runs = new Map();          // identities: `provider:userId` -> {accountId, displayName, avatarHash}          // id -> account; session key -> {accountId, expiresAt}; account id -> Set of flags
  const newAccount = () => { const a = {id: randomUUID(), kind: "anonymous", displayName: null, adultConfirmedAt: null, bannedAt: null, deletedAt: null, createdAt: Date.now()}; accounts.set(a.id, a); return a; };
  return {
    kind: "memory",
    async createAccount() { return {...newAccount()}; },
    async getAccount(id) { const a = accounts.get(id); return a ? {...a} : null; },
    async sessionAccount(key, {now = Date.now(), ttlMs}) {
      const s = sessions.get(key);
      if (s && s.expiresAt > now) { s.expiresAt = now + ttlMs; return s.accountId; }          // seen again: the session lives on
      const a = newAccount(); sessions.set(key, {accountId: a.id, expiresAt: now + ttlMs}); return a.id;
    },
    async peekSession(key, {now = Date.now()} = {}) { const s = sessions.get(key); return s && s.expiresAt > now ? s.accountId : null; },
    async endSession(key) { sessions.delete(key); },
    async signIn(key, {provider, providerUserId, displayName = null, avatarHash = null}, {now = Date.now(), ttlMs}) {
      const current = await this.sessionAccount(key, {now, ttlMs}), cur = accounts.get(current), idKey = `${provider}:${providerUserId}`, known = identities.get(idKey);
      const move = to => { for (const s of sessions.values()) if (s.accountId === current && (cur.kind === "anonymous" || s === sessions.get(key))) s.accountId = to; };
      if (known) {
        Object.assign(known, {displayName, avatarHash}); accounts.get(known.accountId).displayName = displayName;
        if (known.accountId === current) return {accountId: current, merged: false, created: false};
        const merged = cur.kind === "anonymous";
        if (merged) { const mine = flags.get(current) || new Set(); if (!flags.has(known.accountId)) flags.set(known.accountId, new Set()); for (const f of mine) flags.get(known.accountId).add(f); }
        move(known.accountId);
        if (merged) { accounts.delete(current); flags.delete(current); }
        return {accountId: known.accountId, merged, created: false};
      }
      let target = current;
      if (cur.kind !== "anonymous") { target = newAccount().id; move(target); }          // already someone else's sign-in: this one gets its own account
      Object.assign(accounts.get(target), {kind: "linked", displayName});
      identities.set(idKey, {accountId: target, displayName, avatarHash});
      return {accountId: target, merged: false, created: true};
    },
    async identityOf(accountId, provider) { for (const [k, v] of identities) if (v.accountId === accountId && k.startsWith(provider + ":")) return {provider, providerUserId: k.slice(provider.length + 1), displayName: v.displayName, avatarHash: v.avatarHash}; return null; },
    async setFlag(accountId, flag) { if (!accounts.has(accountId)) throw new Error("no such account"); if (!flags.has(accountId)) flags.set(accountId, new Set()); flags.get(accountId).add(flag); },
    async flagsOf(accountId) { return [...(flags.get(accountId) || [])].sort(); },
    async saveRun(r) { const id = randomUUID(); runs.set(id, structuredClone({...r, id, players: [...r.players].sort((a, b) => a.place - b.place)})); return id; },
    async getRun(id) { const r = runs.get(id); if (!r) return null; const {id: _, ...rest} = structuredClone(r); return rest; },
    async leaderboard({mode, bucket, by, limit, offset, accountId = null}) {
      const [lo, hi] = BUCKETS[bucket], better = by === "score" ? (a, b) => b.score - a.score || a.ms - b.ms || a.endedAt - b.endedAt : (a, b) => a.ms - b.ms || a.endedAt - b.endedAt;
      const best = new Map();
      for (const r of runs.values()) if (r.mode === mode && r.players.length >= lo && r.players.length <= hi) for (const p of r.players) {
        const acc = p.accountId && accounts.get(p.accountId); if (!acc || acc.bannedAt || acc.deletedAt) continue;
        const row = {accountId: p.accountId, name: p.name, ms: p.ms, score: p.score, deaths: p.deaths, revives: p.revives, players: r.players.length, endedAt: r.endedAt};
        if (!best.has(p.accountId) || better(row, best.get(p.accountId)) < 0) best.set(p.accountId, row);
      }
      const all = [...best.values()].sort(better).map(({accountId: id, ...row}, i) => ({rank: i + 1, ...row, me: id === accountId}));
      return {total: all.length, rows: all.slice(offset, offset + limit), me: all.find(r => r.me) || null};
    },
    async confirmAdult(accountId, now = Date.now()) { const a = accounts.get(accountId); if (!a) throw new Error("no such account"); a.adultConfirmedAt ??= now; },
    async deleteAccount(accountId) {
      accounts.delete(accountId); flags.delete(accountId);
      for (const [k, v] of sessions) if (v.accountId === accountId) sessions.delete(k);
      for (const [k, v] of identities) if (v.accountId === accountId) identities.delete(k);
      for (const r of runs.values()) for (const p of r.players) if (p.accountId === accountId) { p.accountId = null; p.name = DELETED_NAME; }
    },
    async close() {},
  };
}
