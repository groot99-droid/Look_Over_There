import test from "node:test";
import assert from "node:assert/strict";
import {TRIES, LEAD, config, start, act, tick, result, lit} from "./mg_ring.js";
import {rngFrom} from "./minigames.js";

const fresh = (level = 1, seed = 1) => start(rngFrom(seed), level);
// watch a showing the way a person does: note each mushroom as it lights
function watch(s) { const seen = []; let prev = -1; for (let i = 0; i < 5000 && s.phase === "show" && !s.over; i++) { const l = lit(s); if (l >= 0 && prev < 0) seen.push(l); prev = l; s = tick(s, 0.01); } return [s, seen]; }
// walk to a mushroom the short way round and step on it
function walk(s, i) { const d = ((i - s.cur) % s.n + s.n) % s.n, dir = d <= s.n / 2 ? 1 : -1; while (s.cur !== i) s = act(s, {t: "turn", d: dir}); return act(s, {t: "step"}); }
function playRound(s) { const [w, seen] = watch(s); s = w; for (const m of seen) s = walk(s, m); return s; }
const solve = s => { for (let i = 0; i < 20 && !s.over; i++) s = playRound(s); return s; };

test("the level makes the ring bigger, the rounds longer and the lights quicker; odd levels are clamped", () => {
  for (let l = 2; l <= 5; l++) { const a = config(l - 1), b = config(l); assert.ok(b.n >= a.n && b.first + b.rounds > a.first + a.rounds - 1 && b.per < a.per, "level " + l); }
  for (const [bad, want] of [[0, 1], [9, 5], ["x", 1], [undefined, 1], [2.6, 3]]) assert.equal(config(bad).level, want);
});

test("a start is seeded and JSON-able: each round one longer; below level 4 it is the last round with one more, from 4 a new order", () => {
  assert.deepEqual(fresh(3, 42), fresh(3, 42)); assert.notDeepEqual(fresh(3, 42).seqs, fresh(3, 43).seqs);
  for (let seed = 1; seed <= 150; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed), c = config(l); assert.deepEqual(JSON.parse(JSON.stringify(s)), s); assert.equal(result(s), null); assert.equal(s.seqs.length, c.rounds);
    s.seqs.forEach((q, r) => {
      assert.equal(q.length, c.first + r); q.forEach((m, k) => { assert.ok(Number.isInteger(m) && m >= 0 && m < c.n); if (k) assert.notEqual(m, q[k - 1]); });
      if (r && !c.anew) assert.deepEqual(q.slice(0, -1), s.seqs[r - 1]);
    });
  }
  assert.ok([1, 2, 3, 4, 5, 6].some(seed => { const s = fresh(5, seed); return JSON.stringify(s.seqs[1].slice(0, -1)) !== JSON.stringify(s.seqs[0]); }), "level 5 rounds are new orders");
});

test("every level can be won by watching and stepping in the order shown, at every seed tried", () => {
  for (let seed = 1; seed <= 50; seed++) for (let l = 1; l <= 5; l++) {
    const s = solve(fresh(l, seed)); assert.equal(s.over, "won", `level ${l} seed ${seed}`); assert.equal(s.tries, TRIES); assert.deepEqual(result(s), {won: true, score: 1});
  }
});

test("a showing: dark first, each mushroom lit in turn with a dark moment between, then it is your turn; stepping waits for you", () => {
  let s = fresh(1, 3); assert.equal(lit(s), -1); assert.equal(act(s, {t: "step"}), s, "no stepping during the showing"); assert.equal(act(s, {t: "on", i: s.seqs[0][0]}), s);
  assert.equal(lit(tick(tick(s, 0.25), 0.25)), -1, "still dark before LEAD"); assert.ok(LEAD > 0.5);
  const [w, seen] = watch(s); assert.deepEqual(seen, s.seqs[0]); assert.equal(w.phase, "step"); assert.equal(lit(w), -1);
  assert.equal(tick(w, 5), w, "no clock on your turn");
  const moved = act(s, {t: "turn", d: -1}); assert.equal(moved.cur, s.n - 1, "you can walk the ring while it shows, and it wraps");
  let n = walk(w, s.seqs[0][0]); assert.equal(n.last, "right"); assert.equal(n.at, 1); assert.equal(n.cur, s.seqs[0][0]);
  n = act(n, {t: "on", i: s.seqs[0][1]}); assert.equal(n.at, 2); n = act(n, {t: "on", i: s.seqs[0][2]});
  assert.equal(n.last, "round"); assert.equal(n.round, 1); assert.equal(n.phase, "show"); assert.equal(n.at, 0); assert.equal(n.st, 0);
});

test("a wrong step: a try is gone and the same round shows again; the third loses, with a little for the rounds done", () => {
  let [s] = watch(fresh(2, 4)); const wrong = x => (x.seqs[x.round][x.at] + 1) % x.n;
  let n = act(s, {t: "on", i: s.seqs[0][0]}); n = act(n, {t: "on", i: wrong(n)});
  assert.equal(n.last, "wrong"); assert.equal(n.tries, TRIES - 1); assert.equal(n.round, 0); assert.equal(n.phase, "show"); assert.equal(n.at, 0); assert.equal(result(n), null);
  const again = solve(n); assert.equal(again.over, "won"); assert.deepEqual(result(again), {won: true, score: 0.7}, "a try lost costs");
  let t = playRound(playRound(fresh(2, 4)));
  for (let i = 0; i < TRIES; i++) { [t] = watch(t); t = act(t, {t: "on", i: wrong(t)}); }
  assert.equal(t.over, "lost"); assert.equal(t.tries, 0); assert.deepEqual(result(t), {won: false, score: 0.12});
  assert.equal(act(t, {t: "step"}), t); assert.equal(act(t, {t: "turn", d: 1}), t); assert.equal(tick(t, 1), t, "nothing moves once it is over");
});

test("inputs are never trusted and the state is never mutated", () => {
  const [s] = watch(fresh(2, 9)), frozen = JSON.stringify(s);
  for (const bad of [null, undefined, "step", 7, {}, {t: "win"}, {t: "round"}, {won: true}, {t: "turn"}, {t: "turn", d: 2}, {t: "on"}, {t: "on", i: -1}, {t: "on", i: 99}, {t: "on", i: 0.5}, {t: "on", i: "1"}])
    assert.equal(act(s, bad), s, JSON.stringify(bad));
  for (const ok of [{t: "turn", d: 1}, {t: "step"}, {t: "on", i: 0}]) assert.notEqual(act(s, ok), s);
  const show = fresh(2, 9); tick(show, 0.1); assert.deepEqual(show, fresh(2, 9)); assert.equal(JSON.stringify(s), frozen);
  for (const z of [0, -1, NaN]) assert.equal(tick(show, z), show);
  assert.equal(tick(show, 60).st, 0.25, "one step never takes more than a quarter of a second");
  assert.equal(act(null, {t: "step"}), null); assert.equal(result(null), null); assert.equal(lit(null), -1);
});
