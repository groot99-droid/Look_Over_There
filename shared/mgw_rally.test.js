import test from "node:test";
import assert from "node:assert/strict";
import {start, act, tick, due} from "./mg_rally.js";
import {rngFrom} from "./minigames.js";
import {LANE_W, WALL_GAP, WALL_Y, HIT_Y, BALL_R, laneXs, courtOf, ballAt, cueOf, hud, endLine, yawOf} from "./mgw_rally.js";
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const NET = {minX: -20.35, maxX: -7.65, z: 0}, AT = [-14, 0, 12.485];

test("the court: three lanes 3.2 m apart centred on the net, the wall 5 m past the net on the far side, facing -z", () => {
  const c = courtOf(NET, AT); assert.ok(near(c.cx, -14) && c.dirZ === -1 && near(c.wallZ, -5) && near(c.baseZ, 12.485));
  assert.deepEqual(c.lanes.map(x => Math.round(x * 100) / 100), [-17.2, -14, -10.8]); assert.ok(near(c.lanes[1] - c.lanes[0], LANE_W));
  assert.equal(courtOf(NET, [-14, 0, -12]).dirZ, 1, "from the other end it is the other way"); assert.ok(near(yawOf([0, -1]), 0) && near(yawOf([1, 0]), -Math.PI / 2));
  assert.equal(laneXs(0).length, 3);
});
test("serve: the ball is in your hand, in your lane", () => {
  const s = start(rngFrom(1), 1), c = courtOf(NET, AT), b = ballAt(s, c); assert.equal(s.phase, "serve"); assert.ok(Math.abs(b.x - c.lanes[1]) < 0.5 && b.y < 1.2 && b.z < c.baseZ);
});
test("out: the ball leaves your lane for the lane it will return in and is on the wall at the end of the leg", () => {
  let s = act(start(rngFrom(2), 1), {t: "swing"}), c = courtOf(NET, AT); assert.equal(s.phase, "out");
  const a = ballAt(s, c), x1 = c.lanes[s.lanes[s.k]]; assert.ok(a.z > 0 && near(a.x, c.lanes[s.from], 0.4));
  const e = ballAt({...s, u: s.leg}, c); assert.ok(near(e.x, x1) && near(e.z, c.wallZ) && near(e.y, WALL_Y, 1e-9), JSON.stringify(e));
  const mid = ballAt({...s, u: s.leg / 2}, c); assert.ok(mid.y > Math.min(HIT_Y, WALL_Y), "it rises"); assert.ok(mid.z < a.z && mid.z > c.wallZ);
});
test("in: it comes back down the lane the rules chose, touches the court, and is at the racket exactly when the rules say it is due", () => {
  const c = courtOf(NET, AT); let s = act(start(rngFrom(3), 1), {t: "swing"}); s = {...s, phase: "in", u: 0};
  const lane = s.lanes[s.k], w = ballAt(s, c); assert.ok(near(w.x, c.lanes[lane]) && near(w.z, c.wallZ) && near(w.y, WALL_Y));
  let low = 9; for (let q = 0; q <= 1.0001; q += 0.02) { const b = ballAt({...s, u: q * s.leg}, c); assert.ok(near(b.x, c.lanes[lane]), "straight down the lane"); low = Math.min(low, b.y); }
  assert.ok(low <= BALL_R + 0.02, "it bounces on the court");
  const at = ballAt({...s, u: s.leg}, c); assert.ok(near(at.z, c.baseZ + c.dirZ * 0.1, 1e-9) && near(at.y, HIT_Y, 1e-9) && near(due({...s, u: s.leg}), 0));
  assert.ok(ballAt({...s, u: s.leg + s.win}, c).z > at.z, "past the racket it goes by");
});
test("the cue: the lane arrow when you stand in the wrong lane, SWING only in the right lane inside the window", () => {
  let s = act(start(rngFrom(4), 1), {t: "swing"}); s = {...s, phase: "in", u: 0}; const lane = s.lanes[s.k];
  const wrong = [0, 1, 2].find(i => i !== lane); assert.equal(cueOf({...s, lane: wrong}).cueDim, true); assert.equal(cueOf({...s, lane: wrong}).cue, wrong < lane ? "→" : "←");
  assert.equal(cueOf({...s, lane, u: 0}).cue, ""); assert.equal(cueOf({...s, lane, u: s.leg}).cue, "SWING");
  assert.equal(cueOf({...s, lane, u: s.leg - s.win * 1.5}).cue, "");
  assert.equal(cueOf(start(rngFrom(4), 1)).cue, "");
});
test("hud: the goal, the returns and the balls", () => {
  const s = start(rngFrom(5), 1), h = hud(s); assert.match(h.goal, /Return 10/); assert.equal(h.left, "RETURNS 0/10"); assert.match(h.right, /BALLS 3.*A: SERVE/);
  assert.doesNotMatch(hud({...s, phase: "out"}).right, /SERVE/); assert.match(endLine({won: true}), /wall/); assert.match(endLine({won: false}), /wins/);
});
test("a whole rally, played by lane and timing only from the view's numbers, wins", () => {
  const c = courtOf(NET, AT); let s = start(rngFrom(6), 2), guard = 0;
  while (!s.over && guard++ < 100000) {
    const want = s.lanes[s.k]; if (s.lane !== want) s = act(s, {t: "lane", i: want});
    if (s.phase === "serve") s = act(s, {t: "swing"});
    else if (s.phase === "in" && Math.abs(due(s)) < s.win / 6) s = act(s, {t: "swing"});
    s = tick(s, 0.01); const b = ballAt(s, c); assert.ok(Number.isFinite(b.x + b.y + b.z));
  }
  assert.equal(s.over, "won");
});
