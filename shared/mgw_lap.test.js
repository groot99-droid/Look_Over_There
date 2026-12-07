import test from "node:test";
import assert from "node:assert/strict";
import {start, act, tick, bot, where, TOP} from "./mg_lap.js";
import {rngFrom} from "./minigames.js";
import {ROAD_W, TURN_TOTAL, MIN_R, turns, walk, layout, inside, poseAt, edgeAt, boards, mouths, hud, kmh, yawOf, FWD, LEFT} from "./mgw_lap.js";
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const B = {minX: -61, maxX: 61, minZ: -34, maxZ: 31}, START = [6, -33], YAW = yawOf([1, 0]);

test("the page's yaw: facing +x is -90 degrees, forward and left are unit vectors", () => {
  assert.ok(near(YAW, -Math.PI / 2)); const f = FWD(YAW), l = LEFT(YAW); assert.ok(near(f[0], 1) && near(f[1], 0, 1e-9) && near(l[0], 0, 1e-9) && near(l[1], -1), `${f} ${l}`);
});
test("every level's strip fits the ground, starts on the line facing +x, and is as long as the rules' strip scaled by k", () => {
  for (const level of [1, 2, 3, 4, 5]) for (const seed of [1, 2, 3, 4]) {
    const s = start(rngFrom(seed), level), L = layout(s.track, START, YAW, B);
    assert.ok(inside(L, B), `level ${level} seed ${seed} k ${L.k}`); assert.ok(L.k > 0.03 && L.k <= 0.5, `k ${L.k}`);
    assert.equal(L.xs.length, s.total + 1); assert.ok(near(L.xs[0], 6) && near(L.zs[0], -33) && near(L.yaws[0], YAW));
    let len = 0; for (let i = 1; i < L.xs.length; i++) len += Math.hypot(L.xs[i] - L.xs[i - 1], L.zs[i] - L.zs[i - 1]); assert.ok(near(len, s.total * L.k, 1e-6 * s.total), `${len} vs ${s.total * L.k}`);
  }
});
test("a bend turns right (the yaw falls) in proportion to how tight it is, never tighter than MIN_R, and the straights do not turn", () => {
  const s = start(rngFrom(2), 3), L = layout(s.track, START, YAW, B); let sum = 0, a = 0;
  s.track.forEach((seg, i) => {
    const d = L.yaws[a + seg.len] - L.yaws[a]; if (!seg.limit) assert.ok(near(d, 0, 1e-12), "straight"); else { assert.ok(d < 0 && near(-d, L.turns[i]), "bend turns right"); assert.ok(seg.len * L.k / -d >= MIN_R - 1e-9, "radius"); sum += -d; } a += seg.len;
  });
  assert.ok(sum <= TURN_TOTAL + 1e-9 && sum > 0.5 * TURN_TOTAL, `${sum}`);
  const t = turns([{len: 100, limit: 20}, {len: 100, limit: 0}, {len: 100, limit: 40}], 0.5); assert.ok(t[0] > t[2] && t[1] === 0, "the lower the limit the more it turns");
});
test("poseAt: at pos 0 the line, at the end the last point, half-way between points in between, and the heading follows the road", () => {
  const s = start(rngFrom(1), 1), L = layout(s.track, START, YAW, B), a = poseAt(L, 0), e = poseAt(L, s.total), m = poseAt(L, 10.5);
  assert.ok(near(a.x, 6) && near(a.z, -33) && near(a.curv, 0)); assert.ok(near(e.x, L.xs[s.total]) && near(e.z, L.zs[s.total]));
  assert.ok(near(m.x, (L.xs[10] + L.xs[11]) / 2, 1e-9)); assert.ok(poseAt(L, -5).x === a.x && poseAt(L, s.total + 9).x === e.x, "clamped");
  const mo = mouths(s.track)[0]; assert.ok(poseAt(L, mo.pos + mo.end >> 1).curv < 0, "in a bend the curvature is to the right");
  for (const p of [20, 150, 400]) { const q = poseAt(L, p), q2 = poseAt(L, p + 1), f = FWD(q.yaw), dx = q2.x - q.x, dz = q2.z - q.z; assert.ok(f[0] * dx + f[1] * dz > 0.9 * Math.hypot(dx, dz), "the heading points along the road"); }
});
test("edgeAt: the road's edge is ROAD_W/2 from its middle at right angles; left is positive", () => {
  const s = start(rngFrom(1), 1), L = layout(s.track, START, YAW, B), q = poseAt(L, 5), l = edgeAt(L, 5, ROAD_W / 2), r = edgeAt(L, 5, -ROAD_W / 2);
  assert.ok(near(Math.hypot(l[0] - q.x, l[1] - q.z), ROAD_W / 2) && near(Math.hypot(r[0] - q.x, r[1] - q.z), ROAD_W / 2));
  assert.ok(l[1] < r[1], "facing +x the left is toward -z");
});
test("boards: three before every bend whose start is far enough in, at 150, 100 and 50 m, each with the bend's limit; mouths agree with the rules' where()", () => {
  const s = start(rngFrom(3), 2), bs = boards(s.track), ms = mouths(s.track);
  assert.equal(bs.length, 3 * ms.length, "the first straight is 150 m or more, so every bend has all three");
  for (const b of bs) { const m = ms.find(x => x.bend === b.bend); assert.ok(near(m.pos - b.pos, b.dist) && b.limit === m.limit); }
  for (const m of ms) { const w = where({...s, track: s.track}, m.pos + 1); assert.equal(w.seg.limit, m.limit); }
});
test("hud: the clock, speed and the next bend count down with the rules' own where()", () => {
  const s = start(rngFrom(1), 1), h0 = hud(s); assert.match(h0.goal, /Beat \d+\.\d s/); assert.match(h0.left, /0\.0 \/ \d+\.\d s   0 km\/h/); assert.match(h0.right, /NEXT \d+ km\/h in \d+ m/);
  const m = mouths(s.track)[0], h1 = hud({...s, pos: m.pos + 5, v: 20}); assert.match(h1.right, /IN THE BEND/); assert.equal(kmh(20), 72);
  assert.match(hud({...s, pos: s.total - 1}).right, /FINISH/); assert.match(hud({...s, offs: 2}).right, /WIDE x2/);
});
test("the view's helpers run alongside a bot's whole lap and stay finite", () => {
  const s0 = start(rngFrom(4), 3), L = layout(s0.track, START, YAW, B); let s = s0, guard = 0;
  while (!s.over && guard++ < 20000) { s = act(s, {t: "pedal", d: bot(s)}); s = tick(s, 0.03); const q = poseAt(L, s.pos); assert.ok(Number.isFinite(q.x + q.z + q.yaw + q.curv)); hud(s); }
  assert.equal(s.over, "won");
});
