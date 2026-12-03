import test from "node:test";
import assert from "node:assert/strict";
import {FUSES, DIRS, config, start, act, tick, result, next, isLive, liveCount, terminalAt, wireAt} from "./mg_wires.js";
import {rngFrom} from "./minigames.js";

const fresh = (level = 1, seed = 1) => start(rngFrom(seed), level);
const dirTo = (s, a, b) => Object.keys(DIRS).find(d => next(s, a, d) === b);
// walk the cursor (nothing in hand) to a square, one arrow at a time
function goTo(s, i) {
  assert.equal(s.held, -1);
  for (let g = 0; g < 40 && s.cur !== i; g++) { const dx = i % s.w - s.cur % s.w, dy = Math.floor(i / s.w) - Math.floor(s.cur / s.w); s = act(s, {t: "move", d: dx > 0 ? "right" : dx < 0 ? "left" : dy > 0 ? "down" : "up"}); }
  assert.equal(s.cur, i); return s;
}
// join wire k the way a player does: to its terminal, pick it up, run it along the laid route
function join(s, k) { s = act(goTo(s, s.sol[k][0]), {t: "toggle"}); assert.equal(s.held, k); for (let j = 1; j < s.sol[k].length; j++) s = act(s, {t: "move", d: dirTo(s, s.sol[k][j - 1], s.sol[k][j])}); return s; }
function solve(s) { for (let k = 0; k < s.pairs.length && !s.over; k++) s = join(s, k); return s; }

test("the level sets the panel, the wires and the clock, and each gets harder with it", () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(l => config(l).pairs), [3, 4, 5, 6, 7]);
  for (let l = 2; l <= 5; l++) { const a = config(l - 1), b = config(l); assert.ok(b.pairs > a.pairs && b.w * b.h >= a.w * a.h && b.cover >= a.cover && b.time > a.time, "level " + l); }
  for (const [bad, want] of [[0, 3], [9, 7], ["x", 3], [undefined, 3], [2.6, 5]]) assert.equal(config(bad).pairs, want);
  for (let l = 1; l <= 5; l++) { const s = fresh(l), c = config(l); assert.equal(s.level, l); assert.equal(s.pairs.length, c.pairs); assert.equal(s.w, c.w); assert.equal(s.fuses, FUSES); assert.equal(s.time, c.time); }
});

test("a start is seeded, JSON-able and a fair panel: the laid wires share no square and end on their own terminals", () => {
  assert.deepEqual(fresh(3, 42), fresh(3, 42)); assert.notDeepEqual(fresh(3, 42).pairs, fresh(3, 43).pairs);
  for (let seed = 1; seed <= 150; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed), c = config(l), all = s.sol.flat();
    assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
    assert.equal(new Set(all).size, all.length, "no square twice"); assert.ok(all.every(i => Number.isInteger(i) && i >= 0 && i < s.w * s.h));
    assert.ok(all.length >= c.cover * s.w * s.h, "the panel is full enough to need thought");
    s.sol.forEach((p, k) => {
      assert.ok(p.length >= c.min && p.length <= c.max); assert.deepEqual(s.pairs[k], {a: p[0], b: p[p.length - 1]});
      for (let j = 1; j < p.length; j++) assert.ok(dirTo(s, p[j - 1], p[j]), "each square is next to the one before");
      assert.ok(!dirTo(s, p[0], p[p.length - 1]) || p.length === 2, "the two terminals are not side by side");
    });
    assert.ok(s.paths.every(p => p.length === 0)); assert.equal(s.held, -1); assert.equal(result(s), null); assert.equal(liveCount(s), 0);
  }
});

test("every level can be finished by running each wire along its laid route, at every seed tried", () => {
  for (let seed = 1; seed <= 80; seed++) for (let l = 1; l <= 5; l++) {
    const e = solve(fresh(l, seed)), r = result(e);
    assert.equal(e.over, "done", `level ${l} seed ${seed}`); assert.equal(liveCount(e), e.pairs.length); assert.equal(e.fuses, FUSES); assert.equal(e.held, -1);
    assert.deepEqual(r, {won: true, score: 1});
  }
});

test("running a wire: it follows the arrows, takes a square back, joins at its own terminal and lets go", () => {
  let s = fresh(2, 4); const p = s.sol[0];
  s = act(goTo(s, p[0]), {t: "toggle"}); assert.equal(s.held, 0); assert.deepEqual(s.paths[0], [p[0]]);
  s = act(s, {t: "move", d: dirTo(s, p[0], p[1])}); assert.deepEqual(s.paths[0], [p[0], p[1]]); assert.equal(s.cur, p[1]);
  const back = act(s, {t: "move", d: dirTo(s, p[1], p[0])}); assert.deepEqual(back.paths[0], [p[0]], "stepping back takes the square back"); assert.equal(back.cur, p[0]);
  const let1 = act(s, {t: "toggle"}); assert.equal(let1.held, -1); assert.deepEqual(let1.paths[0], [p[0], p[1]], "a dropped wire stays where it lies");
  assert.deepEqual(act(back, {t: "drop"}).paths[0], [], "a wire that went nowhere is put away");
  const again = act({...let1, cur: p[1]}, {t: "grab"}); assert.equal(again.held, 0); assert.deepEqual(again.paths[0], [p[0], p[1]], "picked up again by its end");
  for (let j = 2; j < p.length; j++) s = act(s, {t: "move", d: dirTo(s, p[j - 1], p[j])});
  assert.equal(s.last, "live"); assert.ok(isLive(s, 0)); assert.equal(s.held, -1); assert.equal(liveCount(s), 1); assert.equal(result(s), null);
  const other = join(fresh(2, 4), 0), from = act(goTo(other, p[p.length - 1]), {t: "grab"});
  assert.deepEqual(from.paths[0], [p[p.length - 1]], "picking a live wire up at a terminal starts it again from there"); assert.ok(!isLive(from, 0));
  const off = act(goTo(other, p[1]), {t: "clear"}); assert.deepEqual(off.paths[0], [], "clear takes the wire under the cursor off"); assert.equal(act(off, {t: "clear"}), off);
});

// two wires that are neighbours somewhere: wire k's route has a square next to a middle square of wire o's
function crossing(s) {
  for (let k = 0; k < s.sol.length; k++) for (let j = 0; j < s.sol[k].length - 1; j++) for (const d of Object.keys(DIRS)) {
    const n = next(s, s.sol[k][j], d), o = s.sol.findIndex((p, q) => q !== k && p.indexOf(n) > 0 && p.indexOf(n) < p.length - 1);
    if (o >= 0) return {k, j, d, o, n};
  }
  return null;
}
function upTo(s, k, j) { s = act(goTo(s, s.sol[k][0]), {t: "grab"}); for (let q = 1; q <= j; q++) s = act(s, {t: "move", d: dirTo(s, s.sol[k][q - 1], s.sol[k][q])}); return s; }

test("running into a live wire blows a fuse and the third loses; into a loose one knocks it off from there", () => {
  let tried = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const s0 = fresh(3, seed), c = crossing(s0); if (!c) continue; tried++;
    let s = upTo(join(s0, c.o), c.k, c.j);
    const hit = act(s, {t: "move", d: c.d});
    assert.equal(hit.last, "short"); assert.equal(hit.fuses, FUSES - 1); assert.deepEqual(hit.paths, s.paths, "nothing moves"); assert.equal(hit.held, c.k); assert.ok(isLive(hit, c.o)); assert.equal(result(hit), null);
    let e = hit; for (let i = 0; i < FUSES - 1; i++) e = act(e, {t: "move", d: c.d});
    assert.equal(e.over, "fuses"); assert.equal(e.fuses, 0); assert.equal(result(e).won, false); assert.ok(result(e).score > 0 && result(e).score <= 0.3, "a little for the wire that was joined");
    assert.equal(act(e, {t: "toggle"}), e); assert.equal(tick(e, 1), e, "nothing moves once it is over");
    // the same meeting with the other wire only half run: it is cut, no fuse
    const at = s0.sol[c.o].indexOf(c.n); let h = act(upTo(s0, c.o, Math.max(at, 1)), {t: "drop"}); h = upTo(h, c.k, c.j);
    const cut = act(h, {t: "move", d: c.d});
    assert.equal(cut.last, "cut"); assert.equal(cut.fuses, FUSES); assert.ok(!cut.paths[c.o].includes(c.n)); assert.equal(cut.paths[c.k].at(-1), c.n);
    assert.equal(new Set(cut.paths.flat()).size, cut.paths.flat().length, "two wires never share a square");
  }
  assert.ok(tried >= 10, "enough panels with neighbours: " + tried);
});

test("another wire's terminal and the edge of the panel stop a wire; a loop back onto itself comes off", () => {
  const s = {...fresh(1, 1), w: 4, h: 4, pairs: [{a: 0, b: 3}, {a: 4, b: 7}], sol: [[0, 1, 2, 3], [4, 5, 6, 7]], paths: [[], []], cur: 0};
  let h = act(s, {t: "grab"});
  assert.equal(act(h, {t: "move", d: "up"}), h, "the edge"); assert.equal(act(h, {t: "move", d: "down"}), h, "another wire's terminal");
  for (const d of ["right", "down", "down", "left", "up"]) h = act(h, {t: "move", d});          // 0 1 5 9 8, then up onto 4: a terminal, stopped
  assert.deepEqual(h.paths[0], [0, 1, 5, 9, 8]);
  h = act(act(h, {t: "move", d: "right"}), {t: "move", d: "up"});                                // back to 9 (taken back), then up onto 5
  assert.deepEqual(h.paths[0], [0, 1, 5], "back onto itself: the loop comes off"); assert.equal(h.cur, 5);
  assert.equal(terminalAt(s, 7), 1); assert.equal(terminalAt(s, 5), -1); assert.deepEqual(wireAt(h, 1), {k: 0, at: 1}); assert.equal(wireAt(h, 9), null);
});

test("touch: the cursor jumps to a square; with a wire in hand only a square next to its end is a step", () => {
  let s = fresh(2, 6); const p = s.sol[1];
  s = act(s, {t: "cell", i: p[0]}); assert.equal(s.cur, p[0]); assert.equal(act(s, {t: "cell", i: p[0]}), s);
  s = act(s, {t: "grab"}); assert.equal(s.held, 1); assert.equal(act(s, {t: "grab"}), s);
  const far = [...Array(s.w * s.h).keys()].find(i => i !== p[0] && !dirTo(s, p[0], i)); assert.equal(act(s, {t: "cell", i: far}), s);
  for (let j = 1; j < p.length; j++) s = act(s, {t: "cell", i: p[j]});
  assert.ok(isLive(s, 1)); assert.equal(act(s, {t: "drop"}), s, "nothing in hand to drop");
});

test("the clock: it runs out and loses; one step never takes more than a quarter of a second", () => {
  assert.equal(tick(fresh(), 60).t, 0.25);
  let s = join(fresh(1, 2), 0); while (!s.over) s = tick(s, 0.25);
  assert.equal(s.over, "time"); assert.equal(s.t, s.time); assert.deepEqual(result(s), {won: false, score: 0.1});
  const z = fresh(); assert.equal(tick(z, 0), z); assert.equal(tick(z, -1), z); assert.equal(tick(z, NaN), z);
});

test("the score: a clean fast panel is 1; a blown fuse and lost time cost", () => {
  let slow = fresh(2, 5); for (let i = 0; i < 100; i++) slow = tick(slow, 0.25); slow = solve(slow);
  assert.equal(slow.over, "done"); assert.ok(result(slow).score < 1 && result(slow).score > 0.5);
  for (let seed = 1; seed <= 40; seed++) { const s0 = fresh(3, seed), c = crossing(s0); if (!c) continue;
    let s = act(upTo(join(s0, c.o), c.k, c.j), {t: "move", d: c.d}); s = act(s, {t: "clear"});
    for (let k = 0; k < s.pairs.length; k++) if (!isLive(s, k)) s = join(s, k);
    assert.equal(s.over, "done"); assert.equal(result(s).score, Math.round((0.5 * (FUSES - 1) / FUSES + 0.5) * 100) / 100); return; }
  assert.fail("no panel with neighbours");
});

test("inputs are never trusted and the state is never mutated", () => {
  const s = tick(fresh(2, 9), 0.1), frozen = JSON.stringify(s);
  const empty = [...Array(s.w * s.h).keys()].find(i => terminalAt(s, i) < 0), onEmpty = {...s, cur: empty};
  for (const bad of [null, undefined, "grab", 7, {}, {t: "win"}, {t: "done"}, {won: true}, {t: "move"}, {t: "move", d: "north"}, {t: "move", d: 1}, {t: "move", d: "constructor"}, {t: "cell"}, {t: "cell", i: -1}, {t: "cell", i: 999}, {t: "cell", i: 0.5}, {t: "drop"}, {t: "clear"}])
    assert.equal(act(s, bad), s, JSON.stringify(bad));
  assert.equal(act(onEmpty, {t: "grab"}), onEmpty); assert.equal(act(onEmpty, {t: "toggle"}), onEmpty, "nothing to pick up on an empty square");
  assert.notEqual(act(s, {t: "toggle"}), s);
  for (const d of Object.keys(DIRS)) act(act(s, {t: "grab"}), {t: "move", d});
  tick(s, 0.1);
  assert.equal(JSON.stringify(s), frozen);
  assert.equal(act(null, {t: "grab"}), null); assert.equal(result(null), null); assert.equal(tick(null, 1), null);
});
