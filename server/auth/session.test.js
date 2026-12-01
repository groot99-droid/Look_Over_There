import test from "node:test";
import assert from "node:assert/strict";
import {createSessions, COOKIE} from "./session.js";
const SECRET = "test-secret-not-a-real-one-0123456789abcdef";          // a made-up value: tests never hold a real secret

test("a cookie this server issued is read back as its store key; the key is not the cookie", () => {
  const s = createSessions({secret: SECRET}), c = s.issue();
  assert.match(c.key, /^[0-9a-f]{64}$/); assert.ok(!c.value.includes(c.key));
  assert.equal(s.read(`${COOKIE}=${c.value}`), c.key);
  assert.equal(s.read(`theme=dark; ${COOKIE}=${c.value}; other=1`), c.key, "among other cookies");
  assert.notEqual(s.issue().key, c.key);
});
test("a cookie that was changed, made up, or signed with another secret is not accepted", () => {
  const s = createSessions({secret: SECRET}), c = s.issue(), [id, mac] = c.value.split(".");
  const other = createSessions({secret: SECRET + "x"}).issue();
  for (const bad of [`${id}.${mac.slice(0, -1)}${mac.at(-1) === "A" ? "B" : "A"}`, `${"A".repeat(43)}.${mac}`, id, `${id}.`, `${id}.${mac}.x`, other.value, "", "x.y"])
    assert.equal(s.read(`${COOKIE}=${bad}`), null, bad);
  assert.equal(s.read(undefined), null); assert.equal(s.read("other=1"), null);
});
test("the cookie is HttpOnly and SameSite=Lax, Secure only over https, and a short secret is refused", () => {
  const s = createSessions({secret: SECRET, ttlMs: 60000}), v = s.issue().value;
  assert.equal(s.setCookie(v), `${COOKIE}=${v}; Path=/; Max-Age=60; HttpOnly; SameSite=Lax`);
  assert.ok(s.setCookie(v, {secure: true}).endsWith("; Secure"));
  assert.throws(() => createSessions({secret: "short"}), /32 bytes/);
});
