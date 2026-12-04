import test from "node:test";
import assert from "node:assert/strict";
import {start, act, tick, result} from "./mg_pg_seesaw.js";
import {rngFrom} from "./minigames.js";
import {FACE, TILT_MAX, HALF, TOP, dist, rotOf, onPlank, seatAt, eyeAt, keeperAt, yawOf, pitchOf, cueOf, hud, endLine} from "./mgw_pg_seesaw.js";
const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;
const PIV = [12, 0.6, -20];

test("the plank turns about z: his end (+x) down is a negative turn, your end down a positive one", () => {
  assert.ok(near(rotOf(0), 0) && near(rotOf(1), -TILT_MAX) && near(rotOf(-1), TILT_MAX) && near(rotOf(9), -TILT_MAX));
  const his = onPlank(PIV, rotOf(1), HALF, 0), mine = onPlank(PIV, rotOf(1), -HALF, 0);
  assert.ok(his[1] < PIV[1] && mine[1] > PIV[1], "th 1: his end is down, yours is up");
  assert.ok(near(his[2], PIV[2]), "it stays in its plane");
});
test("with an end on the ground the plank's end is about at the ground (the scene's pivot is 0.6 m up)", () => {
  assert.ok(Math.abs(onPlank(PIV, rotOf(1), HALF, 0)[1] - 0.08) < 0.1);
});
test("how far out each of you sits: in by the pivot at 0, near the end at 1, the same for both", () => {
  assert.ok(near(dist(0), 0.48) && near(dist(1), 1.84) && dist(0.5) > dist(0));
  assert.ok(near(dist(-3), dist(0)) && near(dist(3), dist(1)) && near(dist(NaN), dist(0)));
  assert.ok(seatAt(PIV, 0, 0.5)[0] < PIV[0] && keeperAt(PIV, 0, 0.5)[0] > PIV[0], "you are at -x, he is at +x");
});
test("the eyes sit over the seat and follow the plank up and down", () => {
  const level = eyeAt(PIV, 0, 0.5), mine = eyeAt(PIV, rotOf(-1), 0.5), his = eyeAt(PIV, rotOf(1), 0.5);
  assert.ok(near(level[1], PIV[1] + TOP + 0.68) && near(level[0], PIV[0] - dist(0.5)));
  assert.ok(mine[1] < level[1] && his[1] > level[1], "your end on the ground is the low one");
  assert.ok(near(Math.hypot(his[0] - PIV[0], his[1] - PIV[1]), Math.hypot(level[0] - PIV[0], level[1] - PIV[1])), "it is a turn about the pivot, no stretch");
});
test("the camera faces along the plank and the head follows part of the tilt, less with reduced motion", () => {
  assert.ok(near(yawOf(FACE), -Math.PI / 2));
  assert.ok(pitchOf(rotOf(1), 0) < 0 && pitchOf(rotOf(-1), 0) > 0, "his end down: the plank falls away ahead, you look down");
  assert.ok(Math.abs(pitchOf(0.2, 0, true)) < Math.abs(pitchOf(0.2, 0, false)) && near(pitchOf(0, 0.3), 0.3));
});
test("the cue says OUT when you should be further out, IN for the other way, and nothing when matched or over", () => {
  const s = {...start(rngFrom(1), 1), p: 0.5, w: 0.5, th: 0, om: 0};
  assert.deepEqual(cueOf(s), {cue: "", cueDim: false}, "sat where he sits, level: nothing to do");
  assert.equal(cueOf({...s, w: 0.8}).cue, "OUT", "he is further out: go out to match him");
  assert.equal(cueOf({...s, w: 0.2}).cue, "IN");
  assert.equal(cueOf({...s, th: 0.9}).cue, "OUT", "his end is down: out");
  assert.equal(cueOf({...s, th: -0.9}).cue, "IN");
  assert.equal(cueOf({...s, om: 1}).cue, "OUT", "running away from level: a cue before it has tipped");
  assert.equal(cueOf({...s, w: 0.8}).cueDim, true, "level now, only heading out: dim");
  assert.equal(cueOf({...s, w: 0.8, th: 0.9}).cueDim, false, "out of level: bright");
  assert.equal(cueOf({...s, w: 0.1, p: 0, th: -0.9}).cue, "", "you cannot slide further in than the pivot");
  assert.equal(cueOf({...s, w: 0.8, over: "time"}).cue, "");
  assert.equal(cueOf(null).cue, "");
});
test("following the cue wins a seeded game at every level (the rules decide; this only reads them)", () => {
  for (const lv of [1, 3, 5]) for (const seed of [1, 2, 3]) {
    let s = start(rngFrom(seed), lv), n = 0;
    while (!s.over && n++ < 4000) { const c = cueOf(s).cue; s = act(s, {t: "lean", d: c === "OUT" ? -1 : c === "IN" ? 1 : 0}); s = tick(s, 0.05); }
    assert.ok(result(s) && result(s).won, `level ${lv} seed ${seed}: ${s.over}`);
  }
});
test("hud lines say what is asked and where it stands", () => {
  const s = {...start(rngFrom(1), 1), held: 3.04, bumps: 1, t: 10}, h = hud(s);
  assert.match(h.goal, /12 s/); assert.match(h.left, /3\.0 \/ 12 s/); assert.match(h.right, /BUMPS 1\/3\s+35 s/);
  assert.match(endLine({won: true}), /nods/); assert.match(endLine({won: false}), /other equipment/); assert.match(endLine(null), /other equipment/);
});
