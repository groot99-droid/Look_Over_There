import test from "node:test";
import assert from "node:assert/strict";
import {HOLDS, DIRS, OPPOSITE, PACE_UP, PACE_DOWN, QUICK, config, start, act, tick, result, buck, wanted, shown, bounceTime} from "./mg_pg_spring_riders.js";
import {rngFrom} from "./minigames.js";

const fresh = (level = 1, seed = 1) => start(rngFrom(seed), level);
const lean = (s, d) => act(s, {t: "lean", d});
// one bounce: wait until the buck shows (and `slow` seconds more, a person's reaction), lean `how` ("right" = the lean that rides it), ride to the landing
function bounce(s, how = "right", slow = 0) {
  const i = s.i; let seen = 0;
  for (let g = 0; g < 2000 && !s.over && s.i === i; g++) {
    if (shown(s) && !s.lean) { if (seen >= slow && how !== "none") s = lean(s, how === "right" ? wanted(s) : DIRS.find(d => d !== wanted(s))); seen += 0.01; }
    s = tick(s, 0.01);
  }
  return s;
}
function ride(s, slow = 0) { for (let g = 0; g < 200 && !result(s); g++) s = bounce(s, "right", slow); return s; }

test("the level sets the race, and every setting gets harder with it", () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(l => config(l).goal), [16, 18, 20, 22, 24]);
  assert.deepEqual([1, 2, 3, 4, 5].map(l => config(l).dirs), [2, 2, 3, 4, 4]);
  for (let l = 2; l <= 5; l++) { const a = config(l - 1), b = config(l); assert.ok(b.period < a.period && b.rival < a.rival && b.cue > a.cue && b.against >= a.against && b.dirs >= a.dirs, "level " + l); }
  for (const [bad, want] of [[0, 16], [9, 24], ["x", 16], [undefined, 16], [2.6, 20]]) assert.equal(config(bad).goal, want);
  for (let l = 1; l <= 5; l++) { const s = fresh(l); assert.equal(s.level, l); assert.equal(s.goal, config(l).goal); assert.equal(s.holds, HOLDS); assert.equal(s.rivals.length, 2); }
});

test("a start is seeded, JSON-able, with enough bucks for any race and only the directions and marks of its level", () => {
  assert.deepEqual(fresh(4, 42), fresh(4, 42)); assert.notDeepEqual(fresh(4, 42).bucks, fresh(4, 43).bucks);
  const against = [0, 0, 0, 0, 0, 0];
  for (let seed = 1; seed <= 200; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed), c = config(l);
    assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
    assert.ok(s.bucks.length >= s.goal + HOLDS);
    for (const b of s.bucks) { assert.ok(DIRS.indexOf(b.dir) >= 0 && DIRS.indexOf(b.dir) < c.dirs); if (b.against) against[l]++; }
    assert.ok(!s.bucks[0].against && !s.bucks[1].against, "the first two are plain");
    for (const r of s.rivals) assert.ok(r.rate > 0 && r.rate <= 1 / c.rival + 0.001 && r.count === 0);
    assert.ok(s.rivals.some(r => Math.abs(r.rate - 1 / c.rival) < 0.001), "one rival is the one to beat");
    assert.equal(result(s), null);
  }
  assert.deepEqual(against.slice(1, 4), [0, 0, 0]); assert.ok(against[4] > 0 && against[5] > against[4]);
});

test("every level can be won by leaning the right way as the buck shows, also a third of a second late, at every seed tried", () => {
  for (let seed = 1; seed <= 40; seed++) for (let l = 1; l <= 5; l++) for (const slow of [0, l < 5 ? 0.33 : 0.25]) {
    const s = ride(fresh(l, seed), slow), r = result(s);
    assert.equal(s.over, "first", `level ${l} seed ${seed} slow ${slow}`); assert.equal(r.won, true); assert.equal(s.count, s.goal); assert.equal(s.holds, HOLDS);
    assert.ok(r.score >= 0.7 && r.score <= 1, "no hold lost: " + r.score);
  }
});

test("a bounce: the first lean is the one that counts; ridden, it counts and the next is quicker; an AGAINST buck wants the opposite", () => {
  let s = fresh(1, 3); const t0 = bounceTime(s), w = wanted(s);
  assert.equal(t0, config(1).period); assert.equal(shown(s), true, "level 1 shows the buck from the start");
  s = lean(s, w); assert.equal(s.lean, w); assert.equal(lean(s, OPPOSITE[w]), s, "no second thoughts");
  s = bounce(s); assert.equal(s.count, 1); assert.equal(s.i, 1); assert.equal(s.last, "rode"); assert.equal(s.lean, ""); assert.equal(s.pace, PACE_UP);
  assert.ok(Math.abs(bounceTime(s) - t0 / (1 + QUICK * PACE_UP)) < 1e-9 && bounceTime(s) < t0);
  let p = fresh(1, 3); for (let i = 0; i < 12; i++) p = bounce(p); assert.equal(p.pace, 1); assert.ok(Math.abs(bounceTime(p) - t0 / (1 + QUICK)) < 1e-9);
  const a = fresh(5, 1), k = a.bucks.findIndex(b => b.against), at = {...a, i: k};
  assert.equal(buck(at).against, true); assert.equal(wanted(at), OPPOSITE[buck(at).dir]);
  assert.equal(shown(fresh(5, 1)), false, "level 5 shows it late"); assert.equal(shown(tick(tick(fresh(5, 1), 0.25), 0.2)), true);
});

test("a wrong lean, or none: the bounce does not count, a hold and most of the pace go; three and you are thrown", () => {
  let s = fresh(1, 3); for (let i = 0; i < 6; i++) s = bounce(s);
  const pace = s.pace; let w = bounce(s, "wrong");
  assert.equal(w.last, "wrong"); assert.equal(w.count, 6); assert.equal(w.holds, HOLDS - 1); assert.ok(Math.abs(w.pace - (pace - PACE_DOWN)) < 0.002); assert.equal(result(w), null);
  w = bounce(w, "none"); assert.equal(w.last, "late"); assert.equal(w.holds, HOLDS - 2); assert.equal(w.pace, 0);
  w = bounce(w, "wrong"); assert.equal(w.over, "thrown"); assert.equal(w.holds, 0);
  assert.deepEqual(result(w), {won: false, score: Math.round(0.3 * 6 / 16 * 100) / 100}); assert.deepEqual(result(w), result(w));
  assert.equal(lean(w, "left"), w); assert.equal(tick(w, 1), w, "nothing moves once it is over");
  let idle = fresh(); while (!idle.over) idle = tick(idle, 0.25);
  assert.equal(idle.over, "thrown"); assert.deepEqual(result(idle), {won: false, score: 0});
});

test("the rivals: they bounce at their own steady rate, and the quicker one wins a race you ride too slowly", () => {
  let s = fresh(3, 2); const quick = Math.max(...s.rivals.map(r => r.rate));
  for (let i = 0; i < 100; i++) s = tick(s, 0.02);
  for (const r of s.rivals) assert.equal(r.count, Math.floor(r.rate * s.t + 1e-9));
  // ride every other bounce: never thrown, never fast enough
  let slow = {...fresh(3, 2), holds: 99}; for (let g = 0; g < 200 && !slow.over; g++) slow = bounce(slow, g % 2 ? "right" : "none");
  assert.equal(slow.over, "beaten"); assert.ok(slow.rivals.some(r => r.count === slow.goal)); assert.ok(Math.abs(slow.t - slow.goal / quick) < 0.05);
  const r = result(slow); assert.equal(r.won, false); assert.ok(r.score > 0 && r.score < 0.3);
});

test("the score: a clean race well ahead is near 1; a lost hold and a narrow lead cost", () => {
  const clean = result(ride(fresh(2, 5)));
  let rough = fresh(2, 5); rough = bounce(rough, "wrong"); rough = ride(rough);
  assert.equal(rough.over, "first"); assert.equal(rough.holds, HOLDS - 1); assert.ok(result(rough).score < clean.score);
  assert.ok(clean.score > 0.9, "clean: " + clean.score);
  for (const r of [clean, result(rough)]) assert.ok(r.won && r.score >= 0 && r.score <= 1);
});

test("the clock: one step is never more than a quarter of a second and lands one bounce at most", () => {
  const s = tick(fresh(), 60); assert.ok(Math.abs(s.t - 0.25) < 1e-9); assert.equal(s.i, 0);
  let n = fresh(5, 1); for (let i = 0; i < 400 && !n.over; i++) { const b = n.i; n = tick(n, 0.25); assert.ok(n.i - b <= 1 && n.phase >= 0 && n.phase < 1); }
  const z = fresh(); assert.equal(tick(z, 0), z); assert.equal(tick(z, -1), z); assert.equal(tick(z, NaN), z);
});

test("inputs are never trusted and the state is never mutated", () => {
  const s = tick(fresh(4, 9), 0.1), frozen = JSON.stringify(s);
  for (const bad of [null, undefined, "lean", 7, {}, {t: "win"}, {t: "first"}, {won: true}, {t: "lean"}, {t: "lean", d: "forward"}, {t: "lean", d: 1}, {t: "lean", d: ""}, {t: "count", n: 99}])
    assert.equal(act(s, bad), s, JSON.stringify(bad));
  for (const d of DIRS) assert.notEqual(lean(s, d), s);
  tick(s, 0.1); assert.equal(JSON.stringify(s), frozen);
  assert.equal(act(null, {t: "lean", d: "left"}), null); assert.equal(tick(null, 1), null); assert.equal(result(null), null);
});
