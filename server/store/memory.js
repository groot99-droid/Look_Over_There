// The store, kept in memory: what every test uses, and what the server runs on when it has no database. Nothing here outlives the process.
// The interface is in ./index.js; ./contract.js holds the tests both implementations must pass.
import {randomUUID} from "node:crypto";

export function createMemoryStore() {
  const accounts = new Map(), sessions = new Map(), flags = new Map();          // id -> account; session key -> {accountId, expiresAt}; account id -> Set of flags
  const newAccount = () => { const a = {id: randomUUID(), kind: "anonymous", displayName: null, bannedAt: null, deletedAt: null, createdAt: Date.now()}; accounts.set(a.id, a); return a; };
  return {
    kind: "memory",
    async createAccount() { return {...newAccount()}; },
    async getAccount(id) { const a = accounts.get(id); return a ? {...a} : null; },
    async sessionAccount(key, {now = Date.now(), ttlMs}) {
      const s = sessions.get(key);
      if (s && s.expiresAt > now) { s.expiresAt = now + ttlMs; return s.accountId; }          // seen again: the session lives on
      const a = newAccount(); sessions.set(key, {accountId: a.id, expiresAt: now + ttlMs}); return a.id;
    },
    async endSession(key) { sessions.delete(key); },
    async setFlag(accountId, flag) { if (!accounts.has(accountId)) throw new Error("no such account"); if (!flags.has(accountId)) flags.set(accountId, new Set()); flags.get(accountId).add(flag); },
    async flagsOf(accountId) { return [...(flags.get(accountId) || [])].sort(); },
    async close() {},
  };
}
