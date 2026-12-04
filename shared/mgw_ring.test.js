import test from "node:test";
import assert from "node:assert/strict";
import {start, act, tick, lit, LEAD, TRIES} from "./mg_ring.js";
import {rngFrom} from "./minigames.js";
import {RADIUS, STAND, STOMP_S, angleOf, at, mushroomAt, yawAt, stompRadius, squash, dip, sayFor, cueOf, hud, endLine} from "./mgw_ring.js";

const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;
test("mushroom 0 is the nearest to where you start and the others are evenly round the circle, further right as the number goes up", () => {
  for (const n of [5, 6, 7, 8]) {
    const m0 = mushroomAt(0, n); assert.ok(near(m0.u, 0) && near(m0.v, -RADIUS), "straight in front of the start, on the near side");
    for (let i = 0; i < n; i++) { const m = mushroomAt(i, n), nx = mushroomAt((i + 1) % n, n); assert.ok(near(Math.hypot(m.u, m.v), RADIUS)); assert.ok(near(Math.hypot(m.u - nx.u, m.v - nx.v), 2 * RADIUS * Math.sin(Math.PI / n), 1e-9), "evenly spaced"); }
    assert.ok(mushroomAt(1, n).u > 0, "the next one is on your right");
  }
});
test("you stand outside the ring by your mushroom and look in at the middle: the yaw is the angle round", () => {
  assert.ok(STAND > RADIUS + 1);
  for (const a of [0, 0.7, -1.3, 3]) { const p = at(a, STAND), look = [-p.u, -p.v], yaw = Math.atan2(-look[0], -(-look[1])); void yaw; assert.equal(yawAt(a), a); assert.ok(near(Math.hypot(p.u, p.v), STAND)); }
  const p = at(Math.PI / 2, STAND); assert.ok(near(p.u, STAND) && near(p.v, 0, 1e-9), "a quarter round is on the right");
});
test("a stomp goes in to the mushroom's circle at its middle and back out, and the cap squashes then recovers", () => {
  assert.ok(near(stompRadius(0), STAND) && near(stompRadius(STOMP_S / 2), RADIUS) && near(stompRadius(STOMP_S), STAND, 1e-9));
  assert.ok(near(squash(0), 1) && squash(STOMP_S / 2) < 0.5 && near(squash(STOMP_S), 1, 1e-9) && near(squash(9), 1, 1e-9));
  assert.ok(dip(STOMP_S / 2) > 0.1 && near(dip(0), 0));
});
test("the cue says WATCH while they light (not in the dark lead), YOUR TURN until the first step, nothing at the end", () => {
  let s = start(rngFrom(1), 1); assert.deepEqual(cueOf(s), {cue: "", cueDim: true}, "the dark before a showing");
  s = tick(s, 0.25); s = tick(s, 0.25); s = tick(s, 0.25); assert.ok(s.st >= LEAD); assert.deepEqual(cueOf(s), {cue: "WATCH", cueDim: true});
  while (s.phase === "show") s = tick(s, 0.1);
  assert.deepEqual(cueOf(s), {cue: "YOUR TURN", cueDim: false});
  s = act(s, {t: "step"}); assert.equal(cueOf(s).cue, "", "once you have stepped the cue is gone"); assert.equal(cueOf({...s, over: "won"}).cue, ""); assert.equal(cueOf(null).cue, "");
});
test("playing it by the rules: every step the view would stomp on is the right mushroom, and the HUD follows", () => {
  let s = start(rngFrom(5), 1), seen = [];
  while (!s.over) {
    while (s.phase === "show") s = tick(s, 0.1);
    for (const i of s.seqs[s.round]) { s = act(s, {t: "on", i}); seen.push(i); if (s.over) break; }
  }
  assert.equal(s.over, "won"); assert.ok(seen.length > 10);
  const h = hud(s); assert.match(h.left, /ROUND 4 \/ 4/); assert.match(h.right, /TRIES ●●●/); assert.match(endLine({won: true}), /lit/); assert.match(endLine({won: false}), /dark/);
  assert.equal(TRIES, 3); assert.equal(lit(s), -1);
});
test("what the view says after a step: wrong, right, a round done", () => {
  let s = start(rngFrom(6), 1); while (s.phase === "show") s = tick(s, 0.1);
  const seq = s.seqs[0], wrong = (seq[0] + 1) % s.n; let w = act(s, {t: "on", i: wrong}); assert.match(sayFor(s, w), /Not that one.*2 tries left/);
  let r = s; for (let k = 0; k < seq.length; k++) { const n = act(r, {t: "on", i: seq[k]}); if (k < seq.length - 1) assert.match(sayFor(r, n), new RegExp(`^${k + 1} of ${seq.length}`)); else assert.match(sayFor(r, n), /Round 1 done/); r = n; }
  let z = {...s, tries: 1}; z = act(z, {t: "on", i: wrong}); assert.match(sayFor(s, z), /stays dark/);
});
