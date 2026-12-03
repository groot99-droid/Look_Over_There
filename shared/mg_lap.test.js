import test from "node:test";
import assert from "node:assert/strict";
import {TOP, BRAKE, WIDE, PENALTY, SLOWEST, config, start, act, tick, result, where, bot} from "./mg_lap.js";
import {rngFrom} from "./minigames.js";

const fresh = (level = 1, seed = 1) => start(rngFrom(seed), level);
// drive a lap with a rule for the pedal, a frame at a time as the page does
function drive(s, pedal, dt = 1 / 60) { for (let i = 0; i < 40000 && !s.over; i++) s = tick(act(s, {t: "pedal", d: pedal(s)}), dt); return s; }

test("the level adds bends, tightens them and cuts the margin; odd levels are clamped", () => {
  for (let l = 2; l <= 5; l++) { const a = config(l - 1), b = config(l); assert.ok(b.bends > a.bends && b.lim[0] < a.lim[0] && b.slack < a.slack, "level " + l); }
  for (const [bad, want] of [[0, 1], [9, 5], ["x", 1], [undefined, 1], [2.6, 3]]) assert.equal(config(bad).level, want);
});

test("a start is seeded and JSON-able: a straight, then bend and straight in turn, a par and a target above it", () => {
  assert.deepEqual(fresh(3, 42), fresh(3, 42)); assert.notDeepEqual(fresh(3, 42).track, fresh(3, 43).track);
  for (let seed = 1; seed <= 100; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed), c = config(l); assert.deepEqual(JSON.parse(JSON.stringify(s)), s); assert.equal(result(s), null);
    assert.equal(s.track.length, c.bends * 2 + 1); assert.equal(s.total, s.track.reduce((a, x) => a + x.len, 0));
    s.track.forEach((x, i) => { if (i % 2) assert.ok(x.limit >= c.lim[0] && x.limit <= c.lim[1] && x.len >= 60); else assert.ok(x.limit === 0 && x.len >= 150); });
    assert.ok(s.par > 15 && s.par < 90, "a lap is under a minute and a half: " + s.par); assert.ok(s.target > s.par * 1.1 && s.target < s.par * 1.41);
  }
});

test("every level can be won by braking in time, at every seed tried, with no bend run wide; a more careful driver still wins level 1", () => {
  for (let seed = 1; seed <= 30; seed++) for (let l = 1; l <= 5; l++) {
    const s = drive(fresh(l, seed), bot), r = result(s);
    assert.equal(s.over, "won", `level ${l} seed ${seed}: ${s.t} against ${s.target}`); assert.equal(s.offs, 0); assert.ok(r.won && r.score > 0.8, "on par: " + r.score);
    assert.equal(s.pos, s.total);
  }
  for (let seed = 1; seed <= 30; seed++) { const s = drive(fresh(1, seed), x => bot(x, 2.2)); assert.equal(s.over, "won", "braking twice as early, seed " + seed); assert.ok(result(s).score <= result(drive(fresh(1, seed), bot)).score); }
});

test("the pedal: it pulls towards TOP, coasting loses a little, braking loses a lot, and nothing moves backwards", () => {
  let s = act(fresh(1, 2), {t: "pedal", d: 1}); assert.equal(s.pedal, 1); assert.equal(act(s, {t: "pedal", d: 1}), s, "the same pedal is no change");
  const a = tick(s, 0.25); assert.ok(a.v > 3 && a.v < 3.6 && a.pos > 0, "about 14 m/s2 from rest: " + a.v);
  let fast = s; for (let i = 0; i < 40; i++) fast = tick(fast, 0.05); const v = fast.v; assert.ok(v > 20 && v < TOP);
  const coast = tick(act(fast, {t: "pedal", d: 0}), 0.25), brake = tick(act(fast, {t: "pedal", d: -1}), 0.25);
  assert.ok(coast.v < v && coast.v > v - 1.5); assert.ok(Math.abs(v - brake.v - BRAKE * 0.25) < 0.01);
  let stop = act(fast, {t: "pedal", d: -1}); for (let i = 0; i < 40; i++) stop = tick(stop, 0.1); assert.equal(stop.v, 0); assert.ok(stop.pos >= fast.pos);
  assert.equal(tick(fresh(), 60).t, 0.25, "one step never takes more than a quarter of a second");
  { const x = tick(tick(s, 0.05), 0.05), y = tick(s, 0.1); assert.ok(Math.abs(x.pos - y.pos) < 0.01 && Math.abs(x.v - y.v) < 0.01 && x.t === y.t, "the same game whatever the frame rate, near enough"); }
});

test("a bend: too fast into it and you run wide; inside it the car holds the limit; the boards say how far it is", () => {
  let s = act(fresh(1, 2), {t: "pedal", d: 1}); const w0 = where(s); assert.equal(w0.i, 0); assert.equal(w0.next.dist, s.track[0].len); assert.equal(w0.next.limit, s.track[1].limit);
  while (where(s).i === 0) s = tick(s, 0.02);
  assert.equal(s.last, "wide"); assert.equal(s.offs, 1); assert.ok(s.v <= s.track[1].limit * WIDE + 0.5);
  while (where(s).i === 1) { s = tick(s, 0.02); assert.ok(s.v <= s.track[1].limit + 1e-9); }
  assert.equal(s.offs, 1, "flat out inside the bend is safe"); assert.equal(s.last, "");
  let c = fresh(1, 2); while (where(c).i === 0) c = tick(act(c, {t: "pedal", d: bot(c)}), 0.02);
  assert.equal(c.last, "clean"); assert.equal(c.offs, 0);
});

test("it can be lost: flat out all the way is slow at level 5, a lap never started is called off, and a loss scores a little for the distance", () => {
  let lost = 0; for (let seed = 1; seed <= 20; seed++) { const s = drive(fresh(5, seed), () => 1); assert.equal(s.offs, 7); assert.ok(s.t > 7 * PENALTY); if (s.over === "slow") { lost++; assert.deepEqual(result(s), {won: false, score: 0.25}); } }
  assert.equal(lost, 20, "never braking loses level 5");
  const idle = drive(fresh(2, 3), () => 0, 0.05); assert.equal(idle.over, "time"); assert.ok(idle.t > idle.target * SLOWEST); assert.deepEqual(result(idle), {won: false, score: 0});
  assert.equal(act(idle, {t: "pedal", d: 1}), idle); assert.equal(tick(idle, 1), idle, "nothing moves once it is over");
});

test("inputs are never trusted and the state is never mutated", () => {
  const s = tick(act(fresh(2, 9), {t: "pedal", d: 1}), 0.1), frozen = JSON.stringify(s);
  for (const bad of [null, undefined, "pedal", 7, {}, {t: "win"}, {t: "finish"}, {won: true}, {t: "pedal"}, {t: "pedal", d: 2}, {t: "pedal", d: 0.5}, {t: "pedal", d: "1"}, {t: "speed", v: 99}])
    assert.equal(act(s, bad), s, JSON.stringify(bad));
  for (const ok of [{t: "pedal", d: 0}, {t: "pedal", d: -1}]) assert.notEqual(act(s, ok), s);
  tick(s, 0.1); assert.equal(JSON.stringify(s), frozen);
  for (const z of [0, -1, NaN]) assert.equal(tick(s, z), s);
  assert.equal(act(null, {t: "pedal", d: 1}), null); assert.equal(result(null), null);
});
