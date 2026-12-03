import test from "node:test";
import assert from "node:assert/strict";
import {BEND, SIDE, GRIT, config, start, act, tick, result, factor, best} from "./mg_pg_slide.js";
import {rngFrom} from "./minigames.js";

const fresh = (level = 1, seed = 1) => start(rngFrom(seed), level);
const DT = 0.02;
// play it the way a person can: look at the segment a little way ahead and step over to its best line
function ride(s, pick = (seg, s) => best(seg), ahead = 1) {
  for (let n = 0; n < 20000 && !result(s); n++) {
    let i = s.i; while (i < s.segs.length - 1 && s.segs[i + 1].at <= s.d + ahead) i++;
    const to = pick(s.segs[i], s); if (to !== s.want) s = act(s, {t: "lean", d: to > s.want ? 1 : -1});
    s = tick(s, DT);
  }
  return s;
}

test("the level sets the slide, and every setting gets harder with it", () => {
  for (let l = 2; l <= 5; l++) { const a = config(l - 1), b = config(l); assert.ok(b.bends > a.bends && b.vmax > a.vmax && b.slack < a.slack && b.grit > a.grit, "level " + l); }
  for (const [bad, want] of [[0, 1], [9, 5], ["x", 1], [undefined, 1], [2.6, 3]]) assert.equal(fresh(bad).level, want);
});

test("a start is seeded, JSON-able, and the slide is whole: bends and straights end to end, never three bends the same way", () => {
  assert.deepEqual(fresh(3, 42), fresh(3, 42)); assert.notDeepEqual(fresh(3, 42).segs, fresh(3, 43).segs);
  let grit = 0;
  for (let seed = 1; seed <= 100; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed); assert.deepEqual(JSON.parse(JSON.stringify(s)), s); assert.equal(result(s), null);
    assert.equal(s.segs.length, config(l).bends * 2 + 1); assert.equal(s.segs.filter(g => g.dir).length, config(l).bends);
    let at = 0, run = 0, prev = 0;
    for (const g of s.segs) {
      assert.ok(Math.abs(g.at - at) < 0.01); at += g.len; assert.ok(g.len >= 3 && g.len <= 10);
      if (g.dir) { run = g.dir === prev ? run + 1 : 1; prev = g.dir; assert.ok(run <= 2); assert.equal(g.grit, null); }
      else { assert.ok(g.grit === null || [-1, 0, 1].includes(g.grit)); if (g.grit !== null) grit++; }
    }
    assert.ok(Math.abs(s.total - at) < 0.01); assert.ok(s.time > s.ideal);
    if (l === 1) assert.ok(s.segs.every(g => g.grit === null), "no grit at level 1");
  }
  assert.ok(grit > 100);
});

test("the lines: the inside of a bend is fast, the outside slow; the middle of a straight is fast unless the grit is there", () => {
  const bend = {dir: 1, grit: null}, str = {dir: 0, grit: null};
  assert.deepEqual([1, 0, -1].map(l => factor(bend, l)), BEND); assert.deepEqual([-1, 0, 1].map(l => factor({dir: -1, grit: null}, l)), BEND);
  assert.deepEqual([-1, 0, 1].map(l => factor(str, l)), [SIDE, 1, SIDE]);
  assert.equal(factor({dir: 0, grit: 0}, 0), GRIT); assert.equal(factor({dir: 0, grit: 0}, 1), SIDE); assert.ok(Math.abs(factor({dir: 0, grit: -1}, -1) - SIDE * GRIT) < 1e-9);
  assert.equal(best(bend), 1); assert.equal(best({dir: -1, grit: null}), -1); assert.equal(best(str), 0); assert.notEqual(best({dir: 0, grit: 0}), 0); assert.equal(best({dir: 0, grit: 1}), 0);
});

test("every level is won by reading a little ahead and taking the best line, at every seed tried; the same seed and inputs are the same ride", () => {
  for (let seed = 1; seed <= 40; seed++) for (let l = 1; l <= 5; l++) {
    const s = ride(fresh(l, seed)), r = result(s);
    assert.equal(s.over, "bottom", `level ${l} seed ${seed}: ${s.d}/${s.total} at ${s.t}/${s.time}`); assert.equal(r.won, true);
    assert.ok(r.score > 0.3 && r.score <= 1); assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
  }
  assert.deepEqual(ride(fresh(5, 9)), ride(fresh(5, 9)));
});

test("it can be lost: sitting in the middle, or taking the outside of every bend, runs the clock out", () => {
  for (let seed = 1; seed <= 20; seed++) for (let l = 1; l <= 5; l++) {
    const idle = ride(fresh(l, seed), () => 0); assert.equal(idle.over, "time", `idle level ${l} seed ${seed}`);
    const r = result(idle); assert.equal(r.won, false); assert.ok(r.score > 0 && r.score <= 0.3);
    const wrong = ride(fresh(l, seed), g => -g.dir); assert.equal(wrong.over, "time"); assert.ok(wrong.d < idle.d);
  }
});

test("level 1 forgives: a rider who misses every third bend still gets down in time", () => {
  for (let seed = 1; seed <= 20; seed++) { const s = ride(fresh(1, seed), (g, s) => g.dir && Math.floor(s.i / 2) % 3 === 2 ? 0 : best(g)); assert.equal(s.over, "bottom", "seed " + seed); }
});

test("the rider takes a moment to cross, a line is one step or a tap, and a long step is capped", () => {
  let s = act(fresh(), {t: "lean", d: 1}); assert.equal(s.want, 1); assert.equal(s.lane, 0);
  assert.equal(act(s, {t: "lean", d: 1}), s, "no line past the wall");
  s = tick(s, 0.1); assert.ok(s.lane > 0.4 && s.lane < 0.6); s = tick(s, 0.2); assert.equal(s.lane, 1);
  assert.equal(act(s, {t: "lane", l: -1}).want, -1); assert.equal(act(s, {t: "lane", l: 1}), s);
  assert.ok(Math.abs(tick(fresh(), 60).t - 0.25) < 1e-9);
  const z = fresh(); assert.equal(tick(z, 0), z); assert.equal(tick(z, -1), z); assert.equal(tick(z, NaN), z);
  const a = tick(fresh(2, 4), 0.25); let b = fresh(2, 4); for (let i = 0; i < 25; i++) b = tick(b, 0.01);
  assert.ok(Math.abs(a.d - b.d) < 0.05, "a slow frame rides the same slide");
});

test("the score: the more of the clock is left at the bottom, the more", () => {
  const clean = ride(fresh(2, 5)), lazy = ride(fresh(2, 5), (g, s) => g.dir && s.i % 8 === 1 ? 0 : best(g));
  assert.equal(lazy.over, "bottom"); assert.ok(lazy.t > clean.t); assert.ok(result(lazy).score < result(clean).score);
  assert.deepEqual(result(clean), result(clean));
});

test("inputs are never trusted, the state is never mutated, and nothing moves once it is over", () => {
  const s = tick(fresh(2, 9), 0.1), frozen = JSON.stringify(s);
  for (const bad of [null, undefined, "lean", 7, {}, {t: "win"}, {won: true}, {t: "lean"}, {t: "lean", d: 2}, {t: "lean", d: 0}, {t: "lane", l: 0}, {t: "lane", l: 2}, {t: "lane", l: 0.5}, {t: "bottom"}])
    assert.equal(act(s, bad), s, JSON.stringify(bad));
  for (const ok of [{t: "lean", d: 1}, {t: "lean", d: -1}, {t: "lane", l: 1}]) assert.notEqual(act(s, ok), s);
  tick(s, 0.1); assert.equal(JSON.stringify(s), frozen);
  const end = ride(fresh(1)); assert.equal(act(end, {t: "lean", d: 1}), end); assert.equal(act(end, {t: "lean", d: -1}), end); assert.equal(tick(end, 1), end);
  assert.equal(act(null, {t: "lean", d: 1}), null); assert.equal(result(null), null);
});
