import test from "node:test";
import assert from "node:assert/strict";
import {PLACES, STEADY, config, start, act, result, plan, settled} from "./mg_stones.js";
import {rngFrom} from "./minigames.js";

const fresh = (level = 1, seed = 1) => start(rngFrom(seed), level);
const place = (s, i) => act(s, {t: "place", i});
const move = (s, [a, b]) => place(place(s, a), b);
const solve = s => { for (const m of plan(s)) s = move(s, m); return s; };
const legal = s => s.piles.every(p => p.every((x, k) => k === 0 || x < p[k - 1]));
const all = s => [...s.piles.flat(), ...(s.held ? [s.held.size] : [])].sort((a, b) => a - b);
// a move that is against the rule, if the arrangement has one: [from, to]
const wrong = s => { for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (a !== b && s.piles[a].length && s.piles[b].length && s.piles[a].at(-1) > s.piles[b].at(-1)) return [a, b]; return null; };

test("the level adds stones, starts further from done and cuts the spare moves; odd levels are clamped", () => {
  for (let l = 2; l <= 5; l++) { const a = config(l - 1), b = config(l); assert.ok(b.stones >= a.stones && b.far[0] > a.far[1] && b.spare < a.spare, "level " + l); }
  for (const [bad, want] of [[0, 1], [9, 5], ["x", 1], [undefined, 1], [2.6, 3]]) assert.equal(config(bad).level, want);
});

test("a start is seeded and JSON-able: every stone once, each pile biggest lowest, as far from done as the level says", () => {
  assert.deepEqual(fresh(3, 42), fresh(3, 42)); let differ = 0; for (let k = 1; k < 20; k++) if (JSON.stringify(fresh(3, k).piles) !== JSON.stringify(fresh(3, k + 1).piles)) differ++; assert.ok(differ > 10);
  for (let seed = 1; seed <= 150; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed), c = config(l); assert.deepEqual(JSON.parse(JSON.stringify(s)), s); assert.equal(result(s), null);
    assert.deepEqual(all(s), Array.from({length: c.stones}, (_, k) => k + 1)); assert.ok(legal(s)); assert.equal(s.piles.length, PLACES);
    assert.ok(s.best >= c.far[0] && s.best <= c.far[1]); assert.equal(s.limit, s.best + c.spare); assert.equal(plan(s).length, s.best); assert.equal(s.steady, STEADY);
  }
});

test("every level can be done in the fewest moves at every seed tried, and that scores 1", () => {
  for (let seed = 1; seed <= 60; seed++) for (let l = 1; l <= 5; l++) {
    const s = solve(fresh(l, seed));
    assert.equal(s.over, "done", `level ${l} seed ${seed}`); assert.equal(s.moves, s.best); assert.ok(legal(s)); assert.equal(s.piles[s.goal].length, s.n); assert.equal(settled(s), s.n);
    assert.deepEqual(result(s), {won: true, score: 1});
  }
});

test("lifting and putting down: back where it came from is free, on a bigger stone or the ground is a move", () => {
  let s = fresh(2, 3); const [a, b] = plan(s)[0], size = s.piles[a].at(-1);
  const up = place(s, a); assert.deepEqual(up.held, {size, from: a}); assert.equal(up.piles[a].length, s.piles[a].length - 1); assert.equal(up.last, "lift"); assert.deepEqual(all(up), all(s));
  const back = place(up, a); assert.deepEqual(back.piles, s.piles); assert.equal(back.moves, 0); assert.equal(back.held, null);
  const down = place(up, b); assert.equal(down.moves, 1); assert.equal(down.piles[b].at(-1), size); assert.equal(down.last, "set"); assert.ok(legal(down));
  const empty = s.piles.findIndex(p => !p.length); if (empty >= 0) assert.equal(place(s, empty), s, "nothing to lift from bare ground");
  assert.deepEqual(plan(up), [], "no plan while a stone is in the hand");
});

test("on a smaller stone the pile wobbles: the stone goes back, a steady hand is gone, the third topples it", () => {
  let s = fresh(4, 2); const w = wrong(s); assert.ok(w);
  let n = move(s, w); assert.equal(n.last, "wobble"); assert.deepEqual(n.piles, s.piles); assert.equal(n.steady, STEADY - 1); assert.equal(n.moves, 0); assert.equal(result(n), null);
  n = move(move(n, w), w); assert.equal(n.over, "toppled"); assert.equal(n.steady, 0);
  assert.deepEqual(result(n), {won: false, score: Math.round(0.3 * settled(n) / n.n * 100) / 100}); assert.equal(place(n, 0), n, "nothing moves once it is over");
  const shaky = solve(move(s, w)); assert.equal(shaky.over, "done"); assert.deepEqual(result(shaky), {won: true, score: 0.9}, "a wobble costs");
});

test("it can be lost by running out of moves; wasted moves cost a win some of its score", () => {
  let s = fresh(1, 5); const [a, b] = plan(s)[0];
  let w = s; for (let i = 0; i < 100 && !w.over; i++) w = move(w, i % 2 ? [b, a] : [a, b]);          // to and fro until the light goes
  assert.equal(w.over, "dark"); assert.equal(w.moves, w.limit); assert.equal(result(w).won, false); assert.ok(result(w).score <= 0.3);
  let t = move(move(s, [a, b]), [b, a]); t = solve(t); assert.equal(t.over, "done"); assert.equal(t.moves, t.best + 2);
  assert.deepEqual(result(t), {won: true, score: 0.9});
  let u = s; const c = [0, 1, 2].find(x => x !== a && x !== b);
  for (let k = 0; k < 4; k++) { u = move(move(u, [a, b]), [b, a]); } u = solve(u);
  assert.equal(u.over, "done", "the last move of the limit may finish it"); assert.equal(u.moves, u.limit); assert.deepEqual(result(u), {won: true, score: 0.6}); assert.ok(c >= 0);
});

test("inputs are never trusted and the state is never mutated", () => {
  const s = fresh(3, 9), frozen = JSON.stringify(s);
  for (const bad of [null, undefined, "place", 7, {}, {t: "win"}, {t: "done"}, {won: true}, {t: "place"}, {t: "place", i: -1}, {t: "place", i: 3}, {t: "place", i: 0.5}, {t: "place", i: "0"}, {t: "move", from: 0, to: 1}])
    assert.equal(act(s, bad), s, JSON.stringify(bad));
  const i = s.piles.findIndex(p => p.length), up = place(s, i); assert.notEqual(up, s); place(up, (i + 1) % 3); place(up, i);
  assert.equal(JSON.stringify(s), frozen); assert.deepEqual(JSON.parse(JSON.stringify(up)), up);
  assert.equal(act(null, {t: "place", i: 0}), null); assert.equal(result(null), null);
});
