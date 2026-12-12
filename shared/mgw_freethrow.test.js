import test from "node:test";
import assert from "node:assert/strict";
import {start, act, tick, need, judge, apex} from "./mg_freethrow.js";
import {rngFrom} from "./minigames.js";
import {HAND, HOOP_Y, PLANE, BALL_R, dirTo, shooterAt, worldPoint, yawOf, ballAt, windowOf, clears, guide, hud, endLine} from "./mgw_freethrow.js";
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

test("geometry: the hand and the rim are the rules' (2 m and 3.05 m)", () => { assert.ok(near(HAND, 2) && near(HOOP_Y, 3.05)); const v = 5 + 6 * 0.5; assert.ok(near(apex(60, 0.5), HAND + (v * Math.sin(Math.PI / 3)) ** 2 / (2 * 9.8)), "HAND is the rules'"); });
test("the shooter stands `dist` back from the hoop along the line, facing it", () => {
  const dir = dirTo([14, -7.6], [14, -12.565]); assert.deepEqual(dir.map(Math.round), [0, -1]);
  const s = shooterAt([14, -12.565], dir, 4.6); assert.ok(near(s[0], 14) && near(s[1], -7.965));
  assert.ok(near(Math.hypot(...[0, 1].map(i => [14, -12.565][i] - s[i])), 4.6));
  const w = worldPoint(s, dir, 4.6, HOOP_Y); assert.ok(near(w[0], 14) && near(w[2], -12.565) && near(w[1], 3.05));
  assert.ok(near(yawOf([0, -1]), 0) && near(Math.abs(yawOf([0, 1])), Math.PI) && near(yawOf([1, 0]), -Math.PI / 2));
});
test("an \"in\" shot is over the hoop at the plane at hoop height, at every angle the rules allow, for every shot of a game", () => {
  for (const seed of [1, 2, 3]) for (const level of [1, 3, 5]) {
    const s = start(rngFrom(seed), level);
    for (const shot of s.shots) for (const angle of [40, 50, 60, 70]) {
      const b = ballAt(shot, angle, 0.5, "in", PLANE);
      assert.ok(near(b.d, shot.dist, 1e-6) && Math.abs(b.y - HOOP_Y) < 0.02, `${shot.dist} @${angle}: ${b.d} ${b.y}`);
    }
  }
});
test("the ball starts in the hand and a made shot falls inside the ring after the plane", () => {
  const shot = start(rngFrom(1), 1).shots[0], b0 = ballAt(shot, 55, 0.5, "in", 0);
  assert.ok(near(b0.d, 0) && near(b0.y, HAND));
  const b1 = ballAt(shot, 55, 0.5, "in", 1); assert.ok(near(b1.d, shot.dist) && b1.y < HOOP_Y - 0.5 && b1.y >= BALL_R, "down through the net");
});
test("a short or long throw is drawn with the player's own power: short is under the rim at the plane, long is over it, and short comes back", () => {
  const shot = start(rngFrom(2), 1).shots[0], a = 52, n = need(a, shot.dist);
  const sh = ballAt(shot, a, n - 0.2, "short", PLANE), lo = ballAt(shot, a, n + 0.2, "long", PLANE);
  assert.ok(sh.y < HOOP_Y - 0.1 || sh.d < shot.dist - 0.1, "short is not at the hoop");
  assert.ok(lo.y > HOOP_Y + 0.1 || lo.d > shot.dist + 0.1, "long is not at the hoop");
  assert.ok(ballAt(shot, a, n - 0.2, "short", 1).d < ballAt(shot, a, n - 0.2, "short", PLANE).d, "the rim turns a short ball back");
});
test("a ceiling shot never goes above the ceiling and drops", () => {
  const shot = start(rngFrom(3), 1).shots[0], a = 70, p = 0.95;
  assert.equal(judge(shot, 0.1, a, p), "ceiling");
  let top = 0; for (let i = 0; i <= 40; i++) top = Math.max(top, ballAt(shot, a, p, "ceiling", i / 40).y);
  assert.ok(top <= shot.ceiling + 1e-6 && top > shot.ceiling - 0.3, `${top} vs ${shot.ceiling}`);
  assert.ok(ballAt(shot, a, p, "ceiling", 1).y < top - 0.5);
});
test("the window and the ceiling agree with the rules: a reading inside the window is judged in, and a steep arc reports it", () => {
  let s = start(rngFrom(4), 1); const w = windowOf(s); assert.ok(w.lo >= 0 && w.hi > w.lo);
  assert.equal(judge(s.shots[0], s.base, s.angle, (w.lo + w.hi) / 2), "in");
  assert.equal(clears(s), true);
  s = {...s, angle: 70}; assert.equal(clears(s), judge(s.shots[0], s.base, 70, need(70, s.shots[0].dist)) === "in");
});
test("the guide is dots along the launch angle from the hand", () => {
  const g = guide(60); assert.equal(g.length, 6); assert.ok(near(Math.atan2(g[3].y - g[0].y, g[3].d - g[0].d) * 180 / Math.PI, 60));
});
test("hud: the goal, the counts, NOW inside the window and TOO STEEP when the arc will not clear", () => {
  let s = start(rngFrom(4), 1), h = hud(s); assert.match(h.goal, /Sink 2 of 5/); assert.match(h.left, /SHOT 1\/5/); assert.equal(h.right, "MADE 0/2");
  s = act(s, {t: "go"}); const w = windowOf(s);
  assert.equal(hud({...s, meter: (w.lo + w.hi) / 2}).cue, "NOW"); assert.equal(hud({...s, meter: 0}).cue, "");
  s = {...start(rngFrom(4), 1), angle: 70, shots: start(rngFrom(4), 1).shots.map(x => ({...x, ceiling: 3.6}))}; assert.equal(hud(s).cue, "TOO STEEP");
  assert.match(endLine({won: true}), /Enough/); assert.match(endLine({won: false}), /Not enough/);
});
test("the whole play: the view's helpers run alongside the rules without touching them", () => {
  let s = start(rngFrom(5), 1); for (let i = 0; i < 5; i++) { s = act(s, {t: "go"}); const w = windowOf(s); s = {...s, meter: (w.lo + w.hi) / 2}; s = act(s, {t: "go"}); for (let k = 0; k < 30; k++) s = tick(s, 0.05); }
  assert.ok(s.over); assert.equal(s.over, "won");
});
