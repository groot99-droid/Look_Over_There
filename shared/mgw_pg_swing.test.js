import test from "node:test";
import assert from "node:assert/strict";
import {start, act, tick, off} from "./mg_pg_swing.js";
import {rngFrom} from "./minigames.js";
import {FACE, ANGLE_MAX, CHAIN, EYE_UP, angleOf, tailAngle, hang, eyeAt, seatAt, feetAt, yawOf, pitchOf, turnOf, hud, endLine, SAY} from "./mgw_pg_swing.js";

const PIV = [-34.8, 2.4, -20];
const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;

test("at rest the seat hangs straight under the pivot and the eyes sit above it", () => {
  const s = seatAt(PIV, FACE, 0), e = eyeAt(PIV, FACE, 0);
  assert.ok(near(s[0], PIV[0]) && near(s[1], PIV[1] - CHAIN) && near(s[2], PIV[2]), "seat 1.98 m under the bar");
  assert.ok(near(e[1], PIV[1] - CHAIN + EYE_UP) && e[2] < PIV[2], "eyes 0.62 over the seat and a hair behind it");
});
test("the seat stays CHAIN from the pivot at every angle, and a forward angle is toward the face", () => {
  for (const phi of [-ANGLE_MAX, -0.5, 0, 0.3, ANGLE_MAX]) {
    const s = seatAt(PIV, FACE, phi); assert.ok(near(Math.hypot(s[1] - PIV[1], s[2] - PIV[2]), CHAIN, 1e-9), `at ${phi}`);
    assert.equal(s[0], PIV[0], "the swing stays in its own plane");
  }
  assert.ok(seatAt(PIV, FACE, 0.8)[2] > PIV[2] && seatAt(PIV, FACE, -0.8)[2] < PIV[2]);
  assert.ok(near(seatAt(PIV, [0, -1], 0.8)[2] - PIV[2], -(seatAt(PIV, FACE, 0.8)[2] - PIV[2])), "facing the other way mirrors it");
});
test("the eyes rise as the seat swings out, front or back, and are highest at the ends", () => {
  const y = phi => eyeAt(PIV, FACE, phi)[1];
  assert.ok(y(0.6) > y(0) && y(-0.6) > y(0) && y(ANGLE_MAX) > y(0.6));
  assert.ok(y(ANGLE_MAX) < PIV[1], "even at full height the eyes are under the bar");
});
test("the rules are the source: angleOf reads pos(state), the rules' own seat place", () => {
  let s = start(rngFrom(1), 1);
  assert.ok(near(angleOf(s), -s.amp * Math.cos(2 * Math.PI * s.ph) * ANGLE_MAX));
  assert.ok(angleOf({amp: 1, ph: 0}) < 0 && near(angleOf({amp: 1, ph: 0}), -ANGLE_MAX), "the top of the back swing is the furthest back");
  assert.ok(near(angleOf({amp: 1, ph: 0.5}), ANGLE_MAX), "the top of the front swing is the furthest forward");
  for (let i = 0; i < 400; i++) { s = tick(s, 0.05); assert.ok(Math.abs(angleOf(s)) <= s.amp * ANGLE_MAX + 1e-9); }
});
test("a played game is a swing that goes back and forth: the angle crosses zero and its largest size is the largest amp", () => {
  let s = start(rngFrom(3), 1), lo = 0, hi = 0;
  for (let i = 0; i < 2000 && !s.over; i++) { if (off(s) < 0 && off(s) > -0.1) s = act(s, {t: "push"}); s = tick(s, 0.02); const a = angleOf(s); lo = Math.min(lo, a); hi = Math.max(hi, a); }
  assert.ok(lo < -0.1 && hi > 0.1 && hi <= ANGLE_MAX && lo >= -ANGLE_MAX, `${lo} ${hi}`);
});
test("the run-down after the rules are over starts at the top of the front swing and dies away", () => {
  assert.ok(near(tailAngle(0.8, 2, 0), 0.8 * ANGLE_MAX));
  assert.ok(tailAngle(0.8, 2, 1) < 0, "half a swing later it is at the back");
  let peak = 0; for (let t = 6; t < 8; t += 0.01) peak = Math.max(peak, Math.abs(tailAngle(0.8, 2, t)));
  assert.ok(peak < 0.8 * ANGLE_MAX * 0.1, "after six seconds it has nearly stopped");
});
test("yaw, pitch and the seat's own turn follow the facing", () => {
  assert.ok(near(yawOf(FACE), Math.PI)); assert.ok(near(yawOf([0, -1]), 0)); assert.ok(near(Math.abs(yawOf([1, 0])), Math.PI / 2));
  assert.ok(pitchOf(0.8) > pitchOf(0) && pitchOf(0.8, 0, true) < pitchOf(0.8), "less lean with reduced motion");
  assert.equal(turnOf(0.7, FACE), -0.7); assert.equal(turnOf(0.7, [0, -1]), 0.7);
  // the object turns about x by turnOf and its (0, -L, 0) lands where seatAt says (x axis: y' = y cos t - z sin t; z' = y sin t + z cos t)
  const t = turnOf(0.7, FACE), y = -CHAIN * Math.cos(t), z = -CHAIN * Math.sin(t), s = seatAt([0, 0, 0], FACE, 0.7);
  assert.ok(near(y, s[1]) && near(z, s[2]));
});
test("hang is the identity under the pivot and is linear in its offsets", () => {
  assert.deepEqual(hang([1, 2, 3], FACE, 0, 0, -1), [1, 1, 3]);
  const h = hang([0, 0, 0], FACE, Math.PI / 2, 0, -1); assert.ok(near(h[2], 1) && near(h[1], 0));
  assert.ok(feetAt(PIV, FACE, 0)[1] < seatAt(PIV, FACE, 0)[1]);
});
test("hud lines say what is asked and where it stands", () => {
  const s = {...start(rngFrom(1), 1), amp: 0.7}, h = hud(s);
  assert.match(h.goal, /60%/); assert.equal(h.left, "SWINGS 12"); assert.match(h.right, /HEIGHT 70%\s+OVER THE BAR/);
  assert.doesNotMatch(hud({...s, amp: 0.3}).right, /OVER/);
  assert.match(endLine({won: true}), /Over the bar/); assert.match(endLine({won: false}), /Under the bar/); assert.match(endLine(null), /Under/);
  assert.deepEqual(Object.keys(SAY).sort(), ["clean", "early", "late", "scuff"]);
});
test("the cue says PUSH inside the clean window at the top of the back swing, and nothing once you have pushed", async () => {
  const {cueOf} = await import("./mgw_pg_swing.js");
  let s = start(rngFrom(2), 1), seen = new Set(), pushedSeen = false;
  for (let i = 0; i < 400 && !s.over; i++) { const c = cueOf(s); seen.add(c.cue + (c.cueDim ? "~" : "")); if (c.cue === "PUSH" && !s.pushed) { assert.ok(Math.abs(off(s)) <= s.tol); s = act(s, {t: "push"}); assert.equal(cueOf(s).cue, "", "a push is made, no more cue this swing"); pushedSeen = true; } s = tick(s, 0.02); }
  assert.ok(seen.has("PUSH") && seen.has("push~") && seen.has("") && pushedSeen, [...seen].join("|"));
  assert.equal(cueOf({...s, over: "done"}).cue, ""); assert.equal(cueOf(null).cue, "");
});
