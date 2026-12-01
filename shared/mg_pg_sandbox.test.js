import test from "node:test";
import assert from "node:assert/strict";
import {THINGS, config, start, act, result, hint, left} from "./mg_pg_sandbox.js";
import {rngFrom} from "./minigames.js";

const fresh = (level = 1, seed = 1) => start(rngFrom(seed), level);
const dig = (s, at) => act(s, {t: "dig", at});
const steps = (s, a, b) => Math.abs(Math.floor(a / s.size) - Math.floor(b / s.size)) + Math.abs(a % s.size - b % s.size);
const sand = s => { for (let a = 0; a < s.size * s.size; a++) if (!s.dug.includes(a) && !s.things.some(t => t.at === a)) return a; return -1; };
// play it the way a person does, from the numbers alone: keep every way the things still buried could lie that agrees with the open squares, and dig the
// square most of those ways have a thing under. It never reads where the things are.
function byEar(s) {
  const cells = s.size * s.size, k = left(s), open = s.dug.filter(a => !s.things.some(t => t.at === a)), want = open.map(a => hint(s, a));
  const free = []; for (let a = 0; a < cells; a++) if (!s.dug.includes(a) && open.every((o, i) => steps(s, a, o) >= want[i])) free.push(a);
  if (!open.length) return free.reduce((b, a) => steps(s, a, cells >> 1) < steps(s, b, cells >> 1) ? a : b);          // nothing to go on: the middle
  const count = new Map(), pick = [];
  (function rec(from) {
    if (pick.length === k) { if (open.every((o, i) => pick.some(p => steps(s, p, o) === want[i]))) for (const p of pick) count.set(p, (count.get(p) || 0) + 1); return; }
    for (let i = from; i < free.length; i++) { pick.push(free[i]); rec(i + 1); pick.pop(); }
  })(0);
  let best = free[0], n = -1; for (const [a, c] of count) if (c > n) { n = c; best = a; }
  return best;
}

test("the level sets the box, the things and the digs; a higher level leaves fewer digs for each square", () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(l => config(l).size), [5, 6, 6, 7, 8]);
  assert.deepEqual([1, 2, 3, 4, 5].map(l => config(l).things), [2, 3, 3, 4, 4]);
  for (let l = 2; l <= 5; l++) { const a = config(l - 1), b = config(l); assert.ok(b.digs / (b.size * b.size) < a.digs / (a.size * a.size), "level " + l); }
  for (const [bad, want] of [[0, 5], [9, 8], ["x", 5], [undefined, 5], [3.6, 7]]) assert.equal(config(bad).size, want);
  for (let l = 1; l <= 5; l++) { const s = fresh(l), c = config(l); assert.equal(s.level, l); assert.equal(s.things.length, c.things); assert.equal(s.digs, c.digs); assert.equal(s.max, c.digs); }
});

test("a start is seeded, JSON-able, and the things lie on different squares inside the box, each with a name of its own", () => {
  assert.deepEqual(fresh(3, 42), fresh(3, 42)); assert.notDeepEqual(fresh(3, 42).things, fresh(3, 43).things);
  for (let seed = 1; seed <= 200; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed), cells = s.size * s.size;
    assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
    assert.equal(new Set(s.things.map(t => t.at)).size, s.things.length); assert.equal(new Set(s.things.map(t => t.name)).size, s.things.length);
    for (const t of s.things) { assert.ok(Number.isInteger(t.at) && t.at >= 0 && t.at < cells && !t.found); assert.ok(typeof THINGS[t.name] === "string"); }
    assert.ok(s.cur >= 0 && s.cur < cells); assert.deepEqual(s.dug, []); assert.equal(result(s), null);
  }
});

test("every level can be won by digging where the things are, at every seed tried, and that scores full marks", () => {
  for (let seed = 1; seed <= 60; seed++) for (let l = 1; l <= 5; l++) {
    let s = fresh(l, seed); for (const t of s.things) { assert.equal(result(s), null); s = dig(s, t.at); assert.equal(s.last, "found"); }
    assert.equal(s.over, "found", `level ${l} seed ${seed}`); assert.equal(left(s), 0); assert.deepEqual(result(s), {won: true, score: 1});
  }
});

test("levels 1 to 3 can be won from the numbers alone, nearly always", () => {
  for (const [l, seeds, least] of [[1, 150, 0.98], [2, 60, 0.95], [3, 60, 0.95]]) {
    let wins = 0;
    for (let seed = 1; seed <= seeds; seed++) { let s = fresh(l, seed); for (let g = 0; g < 40 && !result(s); g++) s = dig(s, byEar(s)); if (result(s).won) wins++; }
    assert.ok(wins >= seeds * least, `level ${l}: ${wins} of ${seeds}`);
  }
});

test("the sand: a number is the steps to the nearest thing still buried, and it changes when a thing comes out", () => {
  const s = {...fresh(1, 1), things: [{at: 0, name: 0, found: false}, {at: 24, name: 1, found: false}]};          // the two far corners of a 5 x 5
  assert.equal(hint(s, 1), 1); assert.equal(hint(s, 12), 4); assert.equal(hint(s, 23), 1); assert.equal(hint(s, 4), 4); assert.equal(hint(s, 19), 1);
  let n = dig(s, 19); assert.equal(n.last, "sand"); assert.equal(n.found, -1); assert.equal(n.digs, s.digs - 1); assert.deepEqual(n.dug, [19]); assert.equal(n.cur, 19);
  n = dig(n, 24); assert.equal(n.last, "found"); assert.equal(n.found, 1); assert.equal(n.things[1].found, true); assert.equal(left(n), 1);
  assert.equal(hint(n, 19), 7, "the square next to the hole now tells of the far corner");
  n = dig(n, 0); assert.equal(n.over, "found"); assert.equal(hint(n, 19), 0);
  for (let seed = 1; seed <= 30; seed++) { const g = fresh(4, seed); for (let a = 0; a < 49; a++) assert.equal(hint(g, a), Math.min(...g.things.map(t => steps(g, a, t.at)))); }
});

test("the digs run out: a loss, with a little for what was found; the last dig can still win", () => {
  let s = fresh(1, 4); while (!s.over) s = dig(s, sand(s));
  assert.equal(s.over, "digs"); assert.equal(s.digs, 0); assert.deepEqual(result(s), {won: false, score: 0});
  assert.equal(dig(s, sand(s)), s); assert.equal(act(s, {t: "move", dx: 1, dy: 0}), s, "nothing moves once it is over");
  let h = dig(fresh(1, 4), fresh(1, 4).things[0].at); while (!h.over) h = dig(h, sand(h));
  assert.deepEqual(result(h), {won: false, score: 0.15}); assert.deepEqual(result(h), result(h));
  let w = fresh(1, 4); while (w.digs > 2) w = dig(w, sand(w)); for (const t of w.things) w = dig(w, t.at);
  assert.equal(w.digs, 0); assert.equal(w.over, "found"); assert.deepEqual(result(w), {won: true, score: 0.4});
  let mid = fresh(1, 4); for (let i = 0; i < 5; i++) mid = dig(mid, sand(mid)); for (const t of mid.things) mid = dig(mid, t.at);
  assert.deepEqual(result(mid), {won: true, score: 0.8}, "spare digs are the score");
});

test("the trowel: it moves a square at a time, stops at the edge, and digs where it is", () => {
  let s = fresh(1, 2); assert.equal(s.cur, 12);
  s = act(s, {t: "move", dx: 1, dy: 0}); assert.equal(s.cur, 13); s = act(s, {t: "move", dx: 0, dy: -1}); assert.equal(s.cur, 8);
  s = act(act(s, {t: "move", dx: 1, dy: 0}), {t: "move", dx: 0, dy: -1}); assert.equal(s.cur, 4);
  assert.equal(act(s, {t: "move", dx: 1, dy: 0}), s); assert.equal(act(s, {t: "move", dx: 0, dy: -1}), s, "the edge");
  const d = act(s, {t: "dig"}); assert.deepEqual(d.dug, [4]); assert.equal(act(d, {t: "dig"}), d, "a square is dug once");
});

test("inputs are never trusted and the state is never mutated", () => {
  const s = dig(fresh(2, 9), 0), frozen = JSON.stringify(s);
  for (const bad of [null, undefined, "dig", 7, {}, {t: "win"}, {t: "found"}, {won: true}, {t: "dig", at: -1}, {t: "dig", at: 36}, {t: "dig", at: 1.5}, {t: "dig", at: "3"}, {t: "dig", at: 0},
    {t: "move"}, {t: "move", dx: 1, dy: 1}, {t: "move", dx: 0, dy: 0}, {t: "move", dx: 2, dy: 0}, {t: "move", dx: -1, dy: 0}, {t: "find", i: 0}])
    assert.equal(act(s, bad), s, JSON.stringify(bad));
  for (const ok of [{t: "dig", at: 5}, {t: "move", dx: 1, dy: 0}, {t: "move", dx: 0, dy: 1}]) assert.notEqual(act(s, ok), s, JSON.stringify(ok));
  assert.equal(JSON.stringify(s), frozen);
  assert.equal(act(null, {t: "dig"}), null); assert.equal(result(null), null);
});
