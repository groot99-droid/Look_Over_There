import test from "node:test";
import assert from "node:assert/strict";
import {SHOTS, ANGLES, FLIGHT, config, start, act, tick, result, need, tolOf, apex, judge} from "./mg_freethrow.js";
import {rngFrom} from "./minigames.js";

const fresh = (level = 1, seed = 1) => start(rngFrom(seed), level);
// the angles a shot can be made from (the arc at the right power clears the ceiling), steepest first
const good = (s, shot = s.shots[s.n]) => { const out = []; for (let a = ANGLES.max; a >= ANGLES.min; a -= ANGLES.step) if (judge(shot, s.base, a, need(a, shot.dist)) === "in") out.push(a); return out; };
function aimAt(s, angle) { while (s.angle !== angle) s = act(s, {t: "angle", d: angle > s.angle ? 1 : -1}); return s; }
// shoot one ball the way a person can: aim, start the meter, stop it near `at` (a function of the state giving the meter reading wanted)
function shoot(s, angle, at) {
  s = act(aimAt(s, angle), {t: "go"}); const want = at(s);
  for (let i = 0; i < 5000 && Math.abs(s.meter - want) > 0.008; i++) s = tick(s, 0.004);
  s = act(s, {t: "go"}); while (s.phase === "flight" && !s.over) s = tick(s, 0.05);
  return s;
}
const sink = s => { const a = good(s)[0]; return shoot(s, a, x => need(a, x.shots[x.n].dist)); };
const miss = s => shoot(s, ANGLES.min, () => 0.02);

test("the level sets the window, the meter and the goal; odd levels are clamped", () => {
  for (let l = 2; l <= 5; l++) { const a = config(l - 1), b = config(l); assert.ok(b.base < a.base && b.period < a.period && b.goal >= a.goal && b.top[0] < a.top[0], "level " + l); }
  for (const [bad, want] of [[0, 1], [9, 5], ["x", 1], [undefined, 1], [2.6, 3]]) assert.equal(config(bad).level, want);
  assert.equal(fresh(4).level, 4); assert.equal(fresh(1).goal, 2); assert.equal(fresh(5).goal, 3);
});

test("a start is seeded and JSON-able, and every shot has an arc that clears the ceiling and a reachable power", () => {
  assert.deepEqual(fresh(3, 42), fresh(3, 42)); assert.notDeepEqual(fresh(3, 42).shots, fresh(3, 43).shots);
  for (let seed = 1; seed <= 200; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed); assert.deepEqual(JSON.parse(JSON.stringify(s)), s); assert.equal(s.shots.length, SHOTS); assert.equal(result(s), null);
    for (const shot of s.shots) {
      const g = good(s, shot); assert.ok(g.length >= 4, `level ${l} seed ${seed}: ${g.length} angles`); assert.ok(g[0] < ANGLES.max, "the ceiling rules the steepest arc out");
      for (const a of g) { const p = need(a, shot.dist); assert.ok(p - tolOf(a, s.base) > 0.05 && p + tolOf(a, s.base) < 0.95, "the window is on the meter"); }
    }
  }
});

test("every level can be won with five clean shots at every seed tried, and the score is 1", () => {
  for (let seed = 1; seed <= 40; seed++) for (let l = 1; l <= 5; l++) {
    let s = fresh(l, seed); for (let i = 0; i < SHOTS; i++) s = sink(s);
    assert.equal(s.over, "won", `level ${l} seed ${seed}`); assert.equal(s.made, SHOTS); assert.deepEqual(result(s), {won: true, score: 1});
    assert.ok(s.shots.every(x => x.out === "in"));
  }
});

test("a shot: the meter only runs after go, the second go throws, the ball flies, then the next shot is up", () => {
  let s = fresh(2, 3);
  assert.equal(tick(s, 0.1), s, "nothing moves while you aim");
  s = act(s, {t: "angle", d: 1}); assert.equal(s.angle, ANGLES.first + ANGLES.step);
  s = act(s, {t: "go"}); assert.equal(s.phase, "power"); assert.equal(act(s, {t: "angle", d: 1}), s, "the angle is fixed once the meter runs");
  const seen = new Set(); let w = s; for (let i = 0; i < 600; i++) { w = tick(w, 0.01); seen.add(Math.round(w.meter * 10)); assert.ok(w.meter >= 0 && w.meter <= 1); }
  assert.equal(seen.size, 11, "the meter covers its whole range");
  s = act(tick(s, 0.05), {t: "go"}); assert.equal(s.phase, "flight"); assert.ok(["short", "long", "ceiling", "in"].includes(s.last));
  assert.equal(act(s, {t: "go"}), s, "nothing to press while the ball is in the air");
  s = tick(s, 0.25); assert.equal(s.phase, "flight"); for (let i = 0; i < 10 && s.phase === "flight"; i++) s = tick(s, 0.25);
  assert.equal(s.phase, "aim"); assert.equal(s.n, 1); assert.equal(s.angle, ANGLES.first + ANGLES.step, "the angle stays where you left it");
  { const z = fresh(); assert.equal(tick(z, 60), z, "a long step while aiming changes nothing"); }; assert.ok(FLIGHT > 0.5);
});

test("short, long and the ceiling are told apart, and a steeper arc forgives more", () => {
  const s = fresh(3, 7), shot = s.shots[0], a = good(s)[3], p = need(a, shot.dist), t = tolOf(a, s.base);
  assert.equal(judge(shot, s.base, a, p - t - 0.01), "short"); assert.equal(judge(shot, s.base, a, p + t * 0.9), "in"); assert.equal(judge(shot, s.base, a, p - t * 0.9), "in");
  assert.equal(judge(shot, s.base, ANGLES.min, need(ANGLES.min, shot.dist) + tolOf(ANGLES.min, s.base) + 0.01), "long");
  assert.equal(judge(shot, s.base, ANGLES.max, need(ANGLES.max, shot.dist)), "ceiling", "the steepest arc meets the ceiling even at the right power");
  assert.ok(tolOf(60, s.base) > tolOf(44, s.base)); assert.ok(apex(60, 0.5) > apex(44, 0.5));
});

test("it can be lost: five misses score 0, and one short of the goal still loses with a little", () => {
  let s = fresh(1, 4); for (let i = 0; i < SHOTS; i++) s = miss(s);
  assert.equal(s.over, "lost"); assert.deepEqual(result(s), {won: false, score: 0});
  let t = fresh(3, 4); for (let i = 0; i < SHOTS; i++) t = i < t.goal - 1 ? sink(t) : miss(t);
  assert.equal(t.over, "lost"); assert.deepEqual(result(t), {won: false, score: 0.12});
  let u = fresh(3, 4); for (let i = 0; i < SHOTS; i++) u = i < u.goal ? sink(u) : miss(u);
  assert.deepEqual(result(u), {won: true, score: 0.6});
  assert.equal(act(u, {t: "go"}), u); assert.equal(tick(u, 1), u, "nothing moves once it is over");
});

test("inputs are never trusted and the state is never mutated", () => {
  const s = fresh(2, 9), frozen = JSON.stringify(s);
  for (const bad of [null, undefined, "go", 7, {}, {t: "win"}, {t: "in"}, {won: true}, {t: "angle"}, {t: "angle", d: 2}, {t: "angle", d: 0.5}, {t: "power", p: 0.5}])
    assert.equal(act(s, bad), s, JSON.stringify(bad));
  for (const ok of [{t: "angle", d: 1}, {t: "angle", d: -1}, {t: "go"}]) assert.notEqual(act(s, ok), s);
  const p = act(s, {t: "go"}); tick(p, 0.1); assert.equal(JSON.stringify(s), frozen);
  let n = s; for (let i = 0; i < 40; i++) n = act(n, {t: "angle", d: 1}); assert.equal(n.angle, ANGLES.max); assert.equal(act(n, {t: "angle", d: 1}), n);
  for (const z of [0, -1, NaN]) assert.equal(tick(p, z), p);
  assert.equal(tick(p, 60).mt, 0.25, "one step never takes more than a quarter of a second");
  assert.equal(act(null, {t: "go"}), null); assert.equal(result(null), null);
});
