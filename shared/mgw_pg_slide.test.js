import test from "node:test";
import assert from "node:assert/strict";
import {start, act, tick, result} from "./mg_pg_slide.js";
import {rngFrom} from "./minigames.js";
import {FACE, TURN, STEP, SLOPE, BASE_Y, LANE_W, EYE_UP, BEHIND, trackOf, pointAt, across, eyeAt, feetAt, yawAt, rollOf, pitchOf, yawOf, rightOf, laneColor, COLORS, cueOf, hud, endLine, bendSay} from "./mgw_pg_slide.js";
const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;
const S = start(rngFrom(5), 2), TR = trackOf(S.segs, {p: [-12.4, -20], yaw: yawOf(FACE)});

test("the path starts where it is told, heading +x, and ends at the rules' length", () => {
  assert.ok(near(yawOf(FACE), -Math.PI / 2));
  const p0 = pointAt(TR, 0); assert.ok(near(p0.p[0], -12.4) && near(p0.p[2], -20) && near(p0.yaw, -Math.PI / 2));
  assert.ok(near(TR.total, S.total) && near(TR.d[TR.n - 1], S.total) && near(TR.d[0], 0));
  assert.ok(near(pointAt(TR, S.total).p[1], BASE_Y) && near(pointAt(TR, 9999).p[1], BASE_Y) && near(pointAt(TR, -5).p[1], pointAt(TR, 0).p[1]));
});
test("the samples are about a step apart, never a jump, and the surface goes down by the slope, to the metre", () => {
  for (let i = 1; i < TR.n; i++) {
    const gap = Math.hypot(TR.x[i] - TR.x[i - 1], TR.z[i] - TR.z[i - 1]), ds = TR.d[i] - TR.d[i - 1];
    assert.ok(ds > 0 && ds <= STEP + 1e-9, "step " + i); assert.ok(gap <= ds + 1e-9 && gap > ds * 0.95, "gap " + i);
    assert.ok(near(TR.y[i - 1] - TR.y[i], SLOPE * ds, 1e-9));
  }
});
test("a bend turns the chute by TURN, a right bend (dir 1) turning the yaw down, a straight not at all", () => {
  for (const [i, sg] of S.segs.entries()) {
    const a = pointAt(TR, sg.at + 1e-6), b = pointAt(TR, sg.at + sg.len - 1e-6), dy = b.yaw - a.yaw;
    if (sg.dir) { assert.ok(near(dy, -sg.dir * TURN, 1e-3), "bend " + i); assert.ok(near(a.rate, -sg.dir * TURN / sg.len, 1e-6)); } else { assert.ok(near(dy, 0, 1e-9)); assert.ok(near(a.rate, 0)); }
  }
});
test("the right of a rider heading +x is +z; facing -z it is +x; a rider in the right lane is to the right of the middle", () => {
  assert.ok(near(rightOf(0)[0], 1) && near(rightOf(0)[1], 0)); assert.ok(near(rightOf(-Math.PI / 2)[0], 0) && near(rightOf(-Math.PI / 2)[1], 1));
  const mid = across(TR, 0, 0), r = across(TR, 0, 1), l = across(TR, 0, -1);
  assert.ok(near(r[2] - mid[2], LANE_W) && near(l[2] - mid[2], -LANE_W) && near(r[0], mid[0]) && near(r[1], mid[1]));
});
test("the eyes are over the surface, a little behind the point, and the head turns towards the chute ahead", () => {
  const e = eyeAt(TR, 10, 0), s = pointAt(TR, 10 - BEHIND);
  assert.ok(near(e[1], s.p[1] + EYE_UP) && near(e[0], s.p[0]) && near(e[2], s.p[2])); assert.ok(near(feetAt(TR, 10, 0)[1], pointAt(TR, 10).p[1]));
  const sg = S.segs.find(g => g.dir), mid = sg.at + sg.len / 2;
  assert.ok(Math.sign(yawAt(TR, mid) - pointAt(TR, mid).yaw) === -sg.dir, "in a right bend the camera is ahead of the heading, to the right");
  assert.ok(near(pitchOf(0), -Math.atan(SLOPE) - 0.1) && near(pitchOf(0.2), pitchOf(0) + 0.2));
});
test("the rider leans into a bend: left bend, head to the left (positive roll), right bend the other way, less with reduced motion, none on a straight", () => {
  const L = S.segs.find(g => g.dir === -1), R = S.segs.find(g => g.dir === 1), St = S.segs.find(g => !g.dir);
  assert.ok(rollOf(TR, L.at + 1) > 0 && rollOf(TR, R.at + 1) < 0 && near(rollOf(TR, St.at + 0.1), 0));
  assert.ok(Math.abs(rollOf(TR, L.at + 1, true)) < Math.abs(rollOf(TR, L.at + 1)));
});
test("the lanes are painted as the overlay paints them: the inside of a bend green, the outside dark red, grit brown", () => {
  const bend = {at: 0, len: 8, dir: 1, grit: null}, st = {at: 8, len: 4, dir: 0, grit: 1};
  assert.equal(laneColor(bend, 1), COLORS.fast); assert.equal(laneColor(bend, 0), COLORS.mid); assert.equal(laneColor(bend, -1), COLORS.slow);
  assert.equal(laneColor(st, 0), COLORS.fast); assert.equal(laneColor(st, 1), COLORS.grit); assert.equal(laneColor(st, -1), COLORS.mid);
});
test("the cue names the way to lean to the best line, the next stretch's when it is near, and nothing when you are on it", () => {
  const s0 = start(rngFrom(5), 1), i = s0.segs.findIndex(g => g.dir === 1), seg = s0.segs[i];
  const mid = {...s0, i, d: seg.at + 1, want: 0};
  assert.deepEqual(cueOf(mid), {cue: "RIGHT", cueDim: false}); assert.deepEqual(cueOf({...mid, want: 1}), {cue: "", cueDim: false});
  assert.equal(cueOf({...mid, want: 1, d: seg.at + seg.len - 1}).cueDim, true, "the next stretch is a straight: the middle is the line, and it is near");
  assert.equal(cueOf({...mid, want: 1, d: seg.at + seg.len - 1}).cue, "LEFT");
  assert.equal(cueOf({...mid, over: "bottom"}).cue, ""); assert.equal(cueOf(null).cue, "");
});
test("following the cue, one lean at a time, gets a seeded rider to the bottom at levels 1 to 3", () => {
  for (const lv of [1, 2, 3]) for (const seed of [1, 2]) {
    let s = start(rngFrom(seed), lv), n = 0;
    while (!s.over && n++ < 4000) { const c = cueOf(s).cue; if (c) s = act(s, {t: "lean", d: c === "LEFT" ? -1 : 1}); s = tick(s, 0.05); }
    assert.equal(s.over, "bottom", `level ${lv} seed ${seed}`); assert.ok(result(s).won);
  }
});
test("hud lines say what is asked and where it stands", () => {
  const s = {...start(rngFrom(1), 1), i: 6, t: 10, v: 2.5}, h = hud(s);
  assert.match(h.goal, /green line/); assert.equal(h.left, "BEND 3 / 12"); assert.match(h.right, new RegExp(`${(s.time - 10).toFixed(1)} s\\s+SPEED 50%`));
  assert.match(endLine({won: true}), /bottom/); assert.match(endLine(null), /rest/);
  assert.equal(bendSay({dir: -1, grit: null}), "A bend to the left."); assert.equal(bendSay({dir: 0, grit: -1}), "Grit on the left."); assert.equal(bendSay({dir: 0, grit: null}), "");
});
