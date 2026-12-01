// The session cookie (docs/BACKEND.md, "Anonymous"). The cookie holds a random id signed by the server, so only an id this server issued is accepted;
// the store is given the SHA-256 of the id, never the id. HttpOnly, SameSite=Lax, and Secure when the request came over https.
import {createHmac, createHash, randomBytes, timingSafeEqual} from "node:crypto";
export const COOKIE = "lot_session", SESSION_TTL_MS = 180 * 86400000;

export function createSessions({secret = randomBytes(32), ttlMs = SESSION_TTL_MS} = {}) {
  if ((typeof secret === "string" ? Buffer.byteLength(secret) : secret.length) < 32) throw new Error("the session secret must be 32 bytes or more");
  const sign = id => createHmac("sha256", secret).update(id).digest("base64url");
  const keyOf = id => createHash("sha256").update(id).digest("hex");
  return {
    ttlMs,
    // a new cookie value, and the key the store will know it by
    issue() { const id = randomBytes(32).toString("base64url"); return {value: `${id}.${sign(id)}`, key: keyOf(id)}; },
    // the store key of the session in a Cookie header, or null when there is none or it was not issued here
    read(header) {
      for (const part of String(header || "").split(";")) {
        const i = part.indexOf("="); if (i < 0 || part.slice(0, i).trim() !== COOKIE) continue;
        const [id, mac, more] = part.slice(i + 1).trim().split(".");
        if (more !== undefined || !/^[\w-]{43}$/.test(id || "") || !/^[\w-]{43}$/.test(mac || "")) return null;
        const a = Buffer.from(mac), b = Buffer.from(sign(id));
        return a.length === b.length && timingSafeEqual(a, b) ? keyOf(id) : null;
      }
      return null;
    },
    setCookie(value, {secure = false} = {}) { return `${COOKIE}=${value}; Path=/; Max-Age=${Math.floor(ttlMs / 1000)}; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`; },
  };
}
