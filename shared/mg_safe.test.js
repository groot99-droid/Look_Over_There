import test from "node:test";
import assert from "node:assert/strict";
import {STRIKES, DELAY, BASE, MAX, FALSE_GATE, config, start, act, tick, result, feel, speed} from "./mg_safe.js";
import {rngFrom} from "./minigames.js";

const fresh = (level = 1, seed = 1) => start(rngFrom(seed), level);
// play it the way a person can: tap the dial round, one number at a time, until the wheel is felt fully, then set
function feelFor(s) { for (let i = 0; i <= s.n && feel(s) < 1; i++) s = act(s, {t: "step", d: s.dirs[s.at]}); assert.equal(feel(s), 1, "a full turn always finds the number"); return s; }
function solve(s) { for (let g = 0; g < 10 && !result(s); g++) s = act(feelFor(s), {t: "set"}); return s; }

test("the level sets the dial, the wheels and the gates, and every setting gets harder with it", () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(l => config(l).wheels), [3, 3, 4, 4, 5]);
  for (let l = 2; l <= 5; l++) { const a = config(l - 1), b = config(l); assert.ok(b.n > a.n && b.wheels >= a.wheels && b.range <= a.range && b.decoys >= a.decoys && b.time >= a.time, "level " + l); }
  assert.ok(config(5).range < config(1).range && config(5).decoys > config(1).decoys && config(1).decoys === 0);
  for (const [bad, want] of [[0, 20], [9, 60], ["x", 20], [undefined, 20], [2.6, 40]]) assert.equal(config(bad).n, want);
  for (let l = 1; l <= 5; l++) { const s = fresh(l), c = config(l); assert.equal(s.level, l); assert.equal(s.n, c.n); assert.equal(s.combo.length, c.wheels); assert.equal(s.strikes, 0); assert.equal(s.time, c.time); }
});

test("a start is seeded, JSON-able and fair: the ways alternate, each number is at least a quarter turn on, the false gates stand clear", () => {
  assert.deepEqual(fresh(3, 42), fresh(3, 42)); assert.notDeepEqual(fresh(3, 42).combo, fresh(3, 43).combo);
  const first = new Set();
  for (let seed = 1; seed <= 200; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed), c = config(l); first.add(s.dirs[0]);
    assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
    let from = 0;
    s.combo.forEach((t, i) => {
      assert.ok(Number.isInteger(t) && t >= 0 && t < s.n); assert.ok(s.dirs[i] === 1 || s.dirs[i] === -1); if (i) assert.equal(s.dirs[i], -s.dirs[i - 1]);
      const ahead = (((t - from) * s.dirs[i]) % s.n + s.n) % s.n; assert.ok(ahead >= s.n / 4, `wheel ${i}: ${ahead} of ${s.n}`); from = t;
      assert.equal(s.decoys[i].length, c.decoys);
      for (const q of s.decoys[i]) { const d = Math.min((((q - t) % s.n) + s.n) % s.n, (((t - q) % s.n) + s.n) % s.n); assert.ok(d > s.range + 1, "a false gate is never on the way in to the number"); }
    });
    assert.equal(s.pos, 0); assert.equal(s.felt.length, s.n); assert.equal(result(s), null);
  }
  assert.equal(first.size, 2, "the first wheel turns either way");
});

test("every level can be opened by tapping round until the wheel is felt fully, at every seed tried", () => {
  for (let seed = 1; seed <= 80; seed++) for (let l = 1; l <= 5; l++) {
    const s = solve(fresh(l, seed)), r = result(s);
    assert.equal(s.over, "open", `level ${l} seed ${seed}`); assert.equal(s.strikes, 0); assert.deepEqual(r, {won: true, score: 1}, "no strike, no time gone");
  }
});

test("the feel: it climbs over the last `range` steps, is 1 only on the number, and one step past there is nothing", () => {
  for (let seed = 1; seed <= 40; seed++) for (const l of [1, 3, 5]) {
    let s = fresh(l, seed); const dir = s.dirs[0], t = s.combo[0]; let full = 0, prev = -1, run = 0;
    for (let i = 0; i < s.n; i++) { const f = feel(s); assert.ok(f >= 0 && f <= 1); if (f === 1) { full++; assert.equal(s.pos, t); } if (s.pos !== t && s.decoys[0].every(q => q !== s.pos)) assert.ok(f < 1); s = act(s, {t: "step", d: dir}); }
    assert.equal(full, 1, "exactly one number feels full");
    s = feelFor(fresh(l, seed)); assert.equal(s.pos, t);
    let back = {...s, pos: (((t - dir * s.range) % s.n) + s.n) % s.n};
    for (let i = 0; i < s.range; i++) { const f = feel(back); assert.ok(f > prev && f < 1, "closer feels more"); prev = f; back = act(back, {t: "step", d: dir}); run++; }
    assert.equal(run, s.range); assert.equal(feel(back), 1);
    const past = act(back, {t: "step", d: dir}); assert.ok(feel(past) < 1 - 1 / (s.range + 1) + 1e-9 && (feel(past) === 0 || feel(past) <= FALSE_GATE), "past the number it is gone");
  }
});

test("a false gate never feels more than a little over half, and setting on it is a strike", () => {
  for (let seed = 1; seed <= 40; seed++) { const s = fresh(5, seed); for (const q of s.decoys[0]) { const on = {...s, pos: q}; assert.equal(feel(on), FALSE_GATE); const n = act(on, {t: "set"}); assert.equal(n.last, "wrong"); assert.equal(n.strikes, 1); assert.equal(n.at, 0); } }
  assert.ok(FALSE_GATE < 1 - 1 / (config(5).range + 1), "even at level 5 the step before the real number feels more than a false gate");
});

test("what was felt is kept on the dial until the wheel drops", () => {
  let s = fresh(2, 3); const dir = s.dirs[0];
  for (let i = 0; i < s.n + 3; i++) s = act(s, {t: "step", d: dir});
  assert.equal(s.felt[s.combo[0]], 1); for (const q of s.decoys[0]) assert.equal(s.felt[q], FALSE_GATE);
  assert.ok(s.felt.filter(v => v > 0).length >= s.range + 1 && s.felt.every(v => v >= 0 && v <= 1));
  s = act(feelFor(s), {t: "set"}); assert.equal(s.at, 1); assert.ok(s.felt.reduce((a, b) => a + b, 0) <= 1, "a new wheel, a clean dial");
});

test("setting: on the number the wheel drops and the next turns the other way; off it is a strike and the third jams the lock", () => {
  let s = act(feelFor(fresh()), {t: "set"});
  assert.equal(s.last, "set"); assert.equal(s.at, 1); assert.equal(s.strikes, 0); assert.equal(s.pos, s.combo[0]); assert.equal(s.dirs[1], -s.dirs[0]);
  assert.equal(act(s, {t: "step", d: s.dirs[0]}), s, "the old way does nothing now"); assert.equal(act(s, {t: "hold", d: s.dirs[0]}), s);
  let w = act(s, {t: "set"}); assert.equal(w.last, "wrong"); assert.equal(w.strikes, 1); assert.equal(w.at, 1); assert.equal(result(w), null);
  w = act(act(w, {t: "set"}), {t: "set"});
  assert.equal(w.over, "jammed"); assert.equal(w.strikes, STRIKES); assert.deepEqual(result(w), {won: false, score: 0.1});
  assert.equal(act(w, {t: "set"}), w); assert.equal(tick(w, 1), w, "nothing moves once it is over");
  assert.deepEqual(result(act(act(act(fresh(), {t: "set"}), {t: "set"}), {t: "set"})), {won: false, score: 0});
});

test("the dial is heavy: a tap is one number, a hold waits, then runs faster and faster up to a limit; letting go stops it", () => {
  const s = fresh(5, 2), dir = s.dirs[0];
  let h = act(s, {t: "hold", d: dir}); assert.equal(h.hold, dir); assert.equal(speed(h), 0);
  h = tick(h, DELAY * 0.9); assert.equal(h.pos, 0, "a short press is not a run"); assert.equal(speed(h), 0);
  let p1 = h; for (let i = 0; i < 25; i++) p1 = tick(p1, 0.02);
  let p2 = p1; for (let i = 0; i < 25; i++) p2 = tick(p2, 0.02);
  const d1 = ((p1.pos * dir) % s.n + s.n) % s.n, d2 = (((p2.pos - p1.pos) * dir) % s.n + s.n) % s.n;
  assert.ok(d1 >= 1 && d2 > d1, `it gathers speed: ${d1} then ${d2}`); assert.ok(speed(p2) > speed(p1) && speed(p1) >= BASE);
  let fast = p2; for (let i = 0; i < 200; i++) fast = tick(fast, 0.02); assert.equal(speed(fast), MAX);
  const stop = act(fast, {t: "hold", d: 0}); assert.equal(stop.hold, 0); assert.equal(speed(stop), 0); assert.equal(tick(stop, 0.2).pos, stop.pos); assert.equal(act(stop, {t: "hold", d: 0}), stop);
  assert.ok(fast.felt[s.combo[0]] === 1, "a number run past at speed is still marked");
  const same = (a, b) => { let x = act(s, {t: "hold", d: dir}), y = x; for (let i = 0; i < a; i++) x = tick(x, 1 / a); for (let i = 0; i < b; i++) y = tick(y, 1 / b); return Math.abs((((x.pos - y.pos) * dir) % s.n + s.n) % s.n) <= 1 || Math.abs(x.pos - y.pos) >= s.n - 1; };
  assert.ok(same(20, 60), "the run does not depend on the frame rate by more than a number");
});

test("the clock: time running out loses with a little for the wheels dropped; one step never takes more than a quarter of a second", () => {
  assert.equal(tick(fresh(), 60).t, 0.25);
  let late = act(feelFor(fresh()), {t: "set"}); while (!late.over) late = tick(late, 0.25);
  assert.equal(late.over, "time"); assert.deepEqual(result(late), {won: false, score: 0.1});
  const z = fresh(); assert.equal(tick(z, 0), z); assert.equal(tick(z, -1), z); assert.equal(tick(z, NaN), z);
});

test("the score: a clean fast open is 1; a strike and lost time cost", () => {
  const clean = result(solve(fresh(1, 5)));
  const rough = result(solve(act(fresh(1, 5), {t: "set"}))); assert.ok(rough.won && rough.score < clean.score);
  let slow = fresh(1, 5); for (let i = 0; i < 100; i++) slow = tick(slow, 0.25); slow = solve(slow);
  assert.equal(slow.over, "open"); assert.ok(result(slow).score < clean.score);
  for (const r of [clean, rough, result(slow)]) assert.ok(r.won && r.score >= 0 && r.score <= 1);
});

test("inputs are never trusted and the state is never mutated", () => {
  const s = tick(fresh(2, 9), 0.1), dir = s.dirs[0], frozen = JSON.stringify(s);
  for (const bad of [null, undefined, "set", 7, {}, {t: "win"}, {t: "open"}, {won: true}, {t: "step"}, {t: "step", d: 2}, {t: "step", d: -dir}, {t: "step", d: 0}, {t: "hold"}, {t: "hold", d: -dir}, {t: "hold", d: 5}, {t: "hold", d: 0}, {t: "dial", pos: s.combo[0]}])
    assert.equal(act(s, bad), s, JSON.stringify(bad));
  for (const ok of [{t: "step", d: dir}, {t: "hold", d: dir}, {t: "set"}]) assert.notEqual(act(s, ok), s, JSON.stringify(ok));
  tick(act(s, {t: "hold", d: dir}), 0.25);
  assert.equal(JSON.stringify(s), frozen);
  assert.equal(act(null, {t: "set"}), null); assert.equal(result(null), null); assert.equal(tick(null, 1), null);
});
