import test from "node:test";
import assert from "node:assert/strict";
import {start, act, tick, canReach} from "./mg_pg_monkey_bars.js";
import {rngFrom} from "./minigames.js";
import {RUNG_Y, ARM, GAP, rungXs, xAt, swingAngle, eyeAt, pitchOf, reachOf, fallEye, cueOf, hud, endLine, SAY} from "./mgw_pg_monkey_bars.js";
const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;

test("the rungs run along the row, a far one further on than a plain one", () => {
  const s = start(rngFrom(3), 3), xs = rungXs(s.rungs);
  assert.equal(xs.length, s.rungs.length); assert.equal(xs[0], 0);
  for (let i = 1; i < xs.length; i++) assert.ok(near(xs[i] - xs[i - 1], GAP[s.rungs[i].kind]), "rung " + i);
  assert.ok(s.rungs.some(r => r.kind === "far") && GAP.far > GAP.plain);
});
test("a hand between two rungs is between their places, and never off the row", () => {
  const xs = [0, 0.6, 1.2, 2.15];
  assert.ok(near(xAt(xs, 0), 0) && near(xAt(xs, 1.5), 0.9) && near(xAt(xs, 3), 2.15) && near(xAt(xs, 9), 2.15) && near(xAt(xs, -1), 0) && near(xAt(xs, NaN), 0));
  assert.equal(xAt([5], 0.5), 5);
});
test("a body hanging from a rung swings forward and back like a pendulum about the hands, the same arm length at every angle", () => {
  const o = [-38.4, 0, 17.6], rest = eyeAt(o, 0, 0), fwd = eyeAt(o, 0, 1), back = eyeAt(o, 0, -1);
  assert.ok(near(rest[0], o[0]) && near(rest[1], RUNG_Y - ARM) && near(rest[2], o[2]));
  assert.ok(fwd[0] > rest[0] && back[0] < rest[0] && fwd[1] > rest[1], "forward and back, a little higher at the ends");
  for (const e of [rest, fwd, back]) assert.ok(near(Math.hypot(e[0] - o[0], e[1] - RUNG_Y), ARM));
  assert.ok(near(swingAngle(5), swingAngle(1)) && near(swingAngle(-5), -swingAngle(1)));
  assert.ok(Math.abs(swingAngle(1, true)) < Math.abs(swingAngle(1)) && Math.abs(eyeAt(o, 0, 1, true)[0] - rest[0]) < Math.abs(fwd[0] - rest[0]));
});
test("the head looks up at the next rung and follows the lean", () => {
  assert.ok(pitchOf(0) > 0.2 && pitchOf(1) > pitchOf(-1) && near(pitchOf(0, 0.1), pitchOf(0) + 0.1));
  assert.ok(Math.abs(pitchOf(1, 0, true) - pitchOf(0)) < Math.abs(pitchOf(1) - pitchOf(0)));
});
test("the reaching hand goes out with the swing and comes back after a miss", () => {
  const s = start(rngFrom(1), 1);
  assert.equal(reachOf({...s, swing: -1}), 0); assert.ok(near(reachOf({...s, swing: 0.6}), 0.6)); assert.equal(reachOf({...s, swing: 1}), 1);
  assert.equal(reachOf({...s, swing: 0.9, stun: 0.2}), 0); assert.equal(reachOf({...s, over: "drop"}), 0); assert.equal(reachOf(null), 0);
});
test("a drop falls to the floor and stays there", () => {
  const e = [1, 1.4, 2];
  assert.ok(near(fallEye(e, 0)[1], 1.4) && fallEye(e, 0.2)[1] < 1.4 && near(fallEye(e, 5)[1], 0.4) && fallEye(e, 0.2)[0] === 1);
});
test("the cue says REACH at the top of the swing, a dim reach while the rung can still be taken, and nothing otherwise", () => {
  let s = start(rngFrom(2), 1), seen = new Set();
  for (let i = 0; i < 400 && !s.over; i++) { const c = cueOf(s); seen.add(c.cue + (c.cueDim ? "~" : "")); assert.equal(!!c.cue, canReach(s)); if (c.cue === "REACH") s = act(s, {t: "reach"}); s = tick(s, 0.02); }
  assert.ok(seen.has("REACH") && seen.has("reach~") && seen.has(""), [...seen].join("|"));
  assert.equal(cueOf({...s, over: "drop"}).cue, ""); assert.equal(cueOf(null).cue, "");
});
test("following the cue crosses a seeded bar at levels 1 to 3", () => {
  for (const lv of [1, 2, 3]) {
    let s = start(rngFrom(5), lv), n = 0;
    while (!s.over && n++ < 20000) { if (cueOf(s).cue === "REACH") s = act(s, {t: "reach"}); s = tick(s, 0.02); }
    assert.equal(s.over, "across", "level " + lv);
  }
});
test("hud lines say what is asked and where it stands", () => {
  const s = {...start(rngFrom(1), 1), at: 4, grip: 0.2}, h = hud(s);
  assert.match(h.goal, /Reach/); assert.equal(h.left, "RUNG 4 / 17"); assert.match(h.right, /GRIP 20%\s+GOING/); assert.doesNotMatch(hud({...s, grip: 0.8}).right, /GOING/);
  assert.match(endLine({won: true}), /Across/); assert.match(endLine({won: false}), /drop/); assert.match(endLine(null), /drop/);
  assert.deepEqual(Object.keys(SAY).sort(), ["early", "grab", "perfect"]);
});
