// "Continue with Discord" (docs/BACKEND.md, build step 3): the authorization code grant, server side, with PKCE.
// Facts checked against Discord's OAuth2 page on 2026-12-01: the authorize and token URLs, a form-encoded token request with the client by Basic auth,
// scope `identify` (no email), `iss=https://discord.com` on every redirect back (RFC 9207), GET /users/@me, and the token revoke URL. That page names S256 PKCE
// but does not spell out the request's parameter names: the standard ones (RFC 7636) are used here and have not been tried against the real Discord.
// The access token is used once to read who signed in, then revoked. No token is stored or logged.
import {createHmac, createHash, randomBytes, timingSafeEqual} from "node:crypto";
export const OAUTH_COOKIE = "lot_oauth", OAUTH_TTL_S = 600;
export const DISCORD = {authorizeUrl: "https://discord.com/oauth2/authorize", tokenUrl: "https://discord.com/api/oauth2/token", revokeUrl: "https://discord.com/api/oauth2/token/revoke",
  apiBase: "https://discord.com/api/v10", issuer: "https://discord.com"};

export class SignInError extends Error { constructor(code) { super(code); this.code = code; } }          // code: a short word for the log, never anything a provider sent
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
const cookieIn = (header, name) => { for (const part of String(header || "").split(";")) { const i = part.indexOf("="); if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim(); } return null; };

export function createDiscord({clientId, clientSecret, redirectUri, secret, endpoints = DISCORD, fetch = globalThis.fetch, timeoutMs = 8000}) {
  if (!clientId || !clientSecret || !redirectUri || !secret) throw new Error("Discord sign-in needs a client id, a client secret, a redirect address and the session secret");
  const mac = (state, verifier, sessionKey) => createHmac("sha256", secret).update(`oauth.${state}.${verifier}.${sessionKey}`).digest("base64url");
  const agent = `DiscordBot (${new URL(redirectUri).origin}, 1)`;          // Discord asks every API client for a User-Agent of this shape
  const call = (url, init) => fetch(url, {...init, headers: {"user-agent": agent, ...init.headers}, signal: AbortSignal.timeout(timeoutMs), redirect: "error"});
  const basic = "Basic " + Buffer.from(`${encodeURIComponent(clientId)}:${encodeURIComponent(clientSecret)}`).toString("base64");
  const form = fields => ({method: "POST", headers: {"content-type": "application/x-www-form-urlencoded", authorization: basic}, body: new URLSearchParams(fields).toString()});
  return {
    // the address to send the browser to, and the cookie that ties the way back to this browser and this session
    start(sessionKey, {secure = false} = {}) {
      const state = randomBytes(24).toString("base64url"), verifier = randomBytes(48).toString("base64url");
      const q = new URLSearchParams({response_type: "code", client_id: clientId, scope: "identify", state, redirect_uri: redirectUri,
        code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256"});
      return {url: `${endpoints.authorizeUrl}?${q}`,
        cookie: `${OAUTH_COOKIE}=${state}.${verifier}.${mac(state, verifier, sessionKey)}; Path=/auth; Max-Age=${OAUTH_TTL_S}; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`};
    },
    clearCookie: ({secure = false} = {}) => `${OAUTH_COOKIE}=; Path=/auth; Max-Age=0; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`,
    // the way back: `query` is the callback's URLSearchParams. Returns who signed in, or throws a SignInError.
    async finish({query, cookieHeader, sessionKey}) {
      const [state, verifier, sig, more] = String(cookieIn(cookieHeader, OAUTH_COOKIE) || "").split(".");
      if (!state || !verifier || !sig || more !== undefined || !sessionKey || !same(sig, mac(state, verifier, sessionKey))) throw new SignInError("no_start");          // not started in this browser, by this session
      if (!same(query.get("state") || "", state)) throw new SignInError("state");
      if (query.get("iss") !== endpoints.issuer) throw new SignInError("issuer");
      if (query.get("error")) throw new SignInError("denied");
      const code = query.get("code"); if (!code || code.length > 512) throw new SignInError("no_code");
      let token;
      try {
        const res = await call(endpoints.tokenUrl, form({grant_type: "authorization_code", code, redirect_uri: redirectUri, code_verifier: verifier}));
        if (!res.ok) throw new SignInError("token");
        const t = await res.json(); if (typeof t.access_token !== "string" || !/^bearer$/i.test(t.token_type || "")) throw new SignInError("token");
        token = t.access_token;
      } catch (e) { throw e instanceof SignInError ? e : new SignInError("token"); }
      try {
        const res = await call(`${endpoints.apiBase}/users/@me`, {method: "GET", headers: {authorization: `Bearer ${token}`}});
        if (!res.ok) throw new SignInError("user");
        const u = await res.json(); if (typeof u.id !== "string" || !/^\d{5,25}$/.test(u.id)) throw new SignInError("user");
        const name = [u.global_name, u.username].find(n => typeof n === "string" && n.trim()) || "Player";
        return {provider: "discord", providerUserId: u.id, displayName: name.replace(/[\u0000-\u001f\u007f<>&"']/g, "").trim().slice(0, 32) || "Player", avatarHash: typeof u.avatar === "string" && /^[a-z0-9_]{1,64}$/.test(u.avatar) ? u.avatar : null};
      } catch (e) { throw e instanceof SignInError ? e : new SignInError("user"); }
      finally { call(endpoints.revokeUrl, form({token, token_type_hint: "access_token"})).then(r => r.body?.cancel?.(), () => {}); }          // done with it: revoke, whatever happened
    },
  };
}
