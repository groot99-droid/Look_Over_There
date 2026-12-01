import test from "node:test";
import assert from "node:assert/strict";
import {TOP, EDGE, MARKS, config, cleanStake, sum, canTake, canMark, held, start, act, result} from "./mg_dice.js";
import {rngFrom, game} from "./minigames.js";

const fresh = (level = 1, seed = 1, stake = 5) => start(rngFrom(seed), level, stake);
const likelier = s => sum(s.mark) <= 7 ? 1 : -1;          // the side with more ways (from 7 both are the same)
const callAndThrow = (s, d) => act(act(s, {t: "call", d}), {t: "throw"});
function find(ok, level = 1, stake = 5) { for (let seed = 1; seed < 20000; seed++) { const s = fresh(level, seed, stake); if (ok(s)) return s; } assert.fail("no such start in 20000 seeds"); }

// ---- the maths of the header, done again: the value of every position with perfect play, and the play itself
const WAYS = [0, 0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1];
function solve(cfg) {
  const memo = new Map();
  const side = (r, m, k, dir) => {      // the value of calling `dir` from rung r, mark m, k new marks left
    const tl = cfg.tieLose[r], all = tl ? 36 : 36 - WAYS[m]; let e = 0;
    for (let n = 2; n <= 12; n++) { if (n === m) { if (tl) e -= WAYS[n] / all; continue; } e += WAYS[n] / all * ((n - m) * dir > 0 ? V(r + 1, n, k).v : -1); }
    return e;
  };
  const V = (r, m, k) => {
    if (r === TOP) return {v: cfg.pay[TOP], best: "top"};
    const key = r * 1000 + m * 10 + k; if (memo.has(key)) return memo.get(key);
    const opts = [["up", side(r, m, k, 1)], ["down", side(r, m, k, -1)]];
    if (r >= 1 && cfg.pay[r] != null) opts.push(["take", cfg.pay[r]]);
    if (k > 0) { let e = 0; for (let n = 2; n <= 12; n++) e += WAYS[n] / 36 * V(r, n, k - 1).v; opts.push(["mark", e]); }
    opts.sort((a, b) => b[1] - a[1]); const out = {v: opts[0][1], best: opts[0][0]}; memo.set(key, out); return out;
  };
  let ev = 0; for (let m = 2; m <= 12; m++) ev += WAYS[m] / 36 * V(0, m, cfg.marks).v;
  const play = s => { const b = V(s.rung, sum(s.mark), s.marks).best; return b === "up" ? callAndThrow(s, 1) : b === "down" ? callAndThrow(s, -1) : act(s, {t: b}); };
  return {ev, play, V};
}
function playOut(s, play) { for (let g = 0; g < 500 && !s.over; g++) s = play(s); assert.ok(s.over, "the hand ends"); return s; }
const mean = (level, stake, play, N, salt = 0) => { let total = 0, low = 0, high = 0; for (let seed = 1; seed <= N; seed++) { const r = result(playOut(start(rngFrom(seed * 7919 + salt), level, stake), play)); total += r.net; low = Math.min(low, r.net); high = Math.max(high, r.net); } return {mean: total / N / stake, low, high}; };

test("the level sets where a tie loses and what may be taken, and a bad level or stake is clamped", () => {
  assert.deepEqual(config(1), {pay: [0, 0, 0, 1, 2], tieLose: [true, false, true, false], marks: 1});
  assert.equal(config(2).pay[1], null, "level 2: the first rung cannot be taken");
  for (let l = 1; l <= 5; l++) { const c = config(l); assert.equal(c.pay.length, TOP + 1); assert.equal(c.tieLose.length, TOP); assert.equal(c.pay[TOP], 2); assert.equal(c.pay[TOP - 1], 1); }
  for (const [bad, want] of [[0, 1], [9, 5], ["x", 1], [undefined, 1], [2.6, 3]]) assert.equal(fresh(bad).level, want);
  for (const [bad, want] of [[0, 1], [-5, 1], [99, 10], ["x", 1], [undefined, 1], [5.9, 5]]) { assert.equal(cleanStake(bad), want); assert.equal(start(rngFrom(1), 1, bad).stake, want); }
  assert.equal(game("dice").pay.maxWin, 2, "the catalog's top pay is the ladder's top");
  for (let l = 2; l <= 5; l++) assert.ok(EDGE[l - 1] < EDGE[l - 2] && EDGE[l - 1] < 0, "every level is a little dearer than the one before");
});

test("a start is seeded, JSON-able, and shows a mark of two fair dice", () => {
  assert.deepEqual(fresh(3, 42), fresh(3, 42)); assert.notDeepEqual(fresh(3, 42).mark, fresh(3, 45).mark);
  const count = Array(13).fill(0), N = 36000;
  for (let seed = 1; seed <= N; seed++) {
    const s = fresh(1 + seed % 5, seed, [1, 2, 5, 10][seed % 4]);
    if (seed <= 500) assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
    assert.ok(s.mark.every(d => Number.isInteger(d) && d >= 1 && d <= 6)); count[sum(s.mark)]++;
    assert.equal(s.rung, 0); assert.equal(s.call, 0); assert.equal(s.marks, MARKS); assert.equal(result(s), null);
  }
  for (let m = 2; m <= 12; m++) assert.ok(Math.abs(count[m] / N - WAYS[m] / 36) < 0.01, `a sum of ${m}: ${count[m]} in ${N}`);
});

test("call, then throw: right climbs a rung and the throw is the new mark, wrong loses the stake", () => {
  const s = fresh(1, 3);
  assert.equal(act(s, {t: "throw"}), s, "no throw before a call");
  const called = act(s, {t: "call", d: 1}); assert.equal(called.call, 1); assert.equal(act(called, {t: "call", d: 1}), called); assert.equal(act(called, {t: "call", d: -1}).call, -1);
  let right = 0, wrong = 0, ties = 0, tieLost = 0;
  for (let seed = 1; seed <= 3000; seed++) {
    const a = fresh(1 + seed % 5, seed), d = seed % 3 ? likelier(a) : -likelier(a), n = callAndThrow(a, d), diff = sum(n.thrown.dice) - sum(a.mark);
    assert.deepEqual(n.thrown.mark, a.mark); assert.equal(n.thrown.call, d); assert.equal(n.throws, 1);
    if (diff === 0) { if (a.tieLose[0]) { tieLost++; assert.equal(n.last, "tielost"); assert.equal(n.over, "lost"); } else { ties++; assert.equal(n.last, "tie"); assert.equal(n.over, null); assert.equal(n.rung, 0); assert.deepEqual(n.mark, a.mark); assert.equal(n.call, d, "the call stands for the next throw"); } }
    else if (diff * d > 0) { right++; assert.equal(n.last, "right"); assert.equal(n.rung, 1); assert.deepEqual(n.mark, n.thrown.dice); assert.equal(n.call, 0); assert.equal(n.over, null); }
    else { wrong++; assert.equal(n.last, "wrong"); assert.equal(n.over, "lost"); assert.deepEqual(result(n), {won: false, score: 0, net: -5}); assert.equal(act(n, {t: "throw"}), n); assert.equal(act(n, {t: "take"}), n); }
  }
  assert.ok(right > 1200 && wrong > 600 && ties > 5 && tieLost > 100, JSON.stringify({right, wrong, ties, tieLost}));
});

test("every level can be won to the top and taken on every rung that may be taken, at many seeds", () => {
  for (let l = 1; l <= 5; l++) {
    const rungs = new Set(); let tops = 0;
    for (let seed = 1; seed <= 3000; seed++) {
      let s = fresh(l, seed, 10);
      const stopAt = 1 + seed % TOP;
      for (let g = 0; g < 200 && !s.over; g++) { if (s.rung >= stopAt && canTake(s)) s = act(s, {t: "take"}); else s = callAndThrow(s, likelier(s)); }
      const r = result(s); assert.ok(r, "it ends");
      if (s.over === "top") { tops++; assert.deepEqual(r, {won: true, score: 1, net: 20}); assert.equal(s.rung, TOP); }
      if (s.over === "take") { rungs.add(s.rung); assert.equal(r.net, s.pay[s.rung] * 10); assert.equal(r.won, s.rung === 3); assert.equal(r.score, s.rung === 3 ? 0.67 : 0.33); }
    }
    assert.ok(tops > 50, `level ${l}: the top is reached (${tops})`); assert.deepEqual([...rungs].sort(), l === 2 ? [2, 3] : [1, 2, 3], "level " + l);
  }
});

test("taking and the new mark: only when the table allows, the new mark once, free, and the rung stays", () => {
  const s = fresh(1, 3); assert.ok(!canTake(s)); assert.equal(act(s, {t: "take"}), s, "nothing to take before a right call"); assert.equal(held(s), 0);
  const up = find(s => callAndThrow(s, likelier(s)).rung === 1), one = callAndThrow(up, likelier(up));
  assert.ok(canTake(one)); assert.equal(act(one, {t: "take"}).over, "take"); assert.deepEqual(result(act(one, {t: "take"})), {won: false, score: 0.33, net: 0});
  const two = find(s => callAndThrow(s, likelier(s)).rung === 1, 2), l2 = callAndThrow(two, likelier(two));
  assert.ok(!canTake(l2)); assert.equal(act(l2, {t: "take"}), l2, "level 2: not on the first rung");
  assert.ok(canMark(one)); const m = act(act(one, {t: "call", d: 1}), {t: "mark"});
  assert.equal(m.last, "mark"); assert.equal(m.marks, 0); assert.equal(m.rung, 1); assert.equal(m.call, 0, "a new mark wants a new call"); assert.equal(m.throws, 2); assert.equal(m.over, null);
  assert.ok(!canMark(m)); assert.equal(act(m, {t: "mark"}), m, "once a hand");
  let changed = 0; for (let seed = 1; seed <= 200; seed++) { const a = fresh(1, seed), b = act(a, {t: "mark"}); if (sum(a.mark) !== sum(b.mark)) changed++; assert.deepEqual(b.thrown, null); }
  assert.ok(changed > 150);
  const three = find(s => { let n = s; for (let i = 0; i < 3 && !n.over; i++) n = callAndThrow(n, likelier(n)); return n.rung === 3 && !n.over; });
  let n = three; while (n.rung < 3) n = callAndThrow(n, likelier(n));
  assert.equal(held(n), 5); assert.deepEqual(result(act(n, {t: "take"})), {won: true, score: 0.67, net: 5});
});

test("the net is never below the stake, never above twice it, and whole dollars, whatever is played", () => {
  for (let seed = 1; seed <= 5000; seed++) {
    const stake = [1, 2, 5, 10][seed % 4], rng = rngFrom(seed + 99); let s = fresh(1 + seed % 5, seed, stake);
    for (let g = 0; g < 300 && !s.over; g++) s = act(s, {t: ["call", "throw", "throw", "take", "mark"][Math.floor(rng() * 5)], d: rng() < 0.5 ? 1 : -1});
    if (!s.over) continue;
    const r = result(s);
    assert.ok(Number.isInteger(r.net) && r.net >= -stake && r.net <= 2 * stake, `seed ${seed}: ${r.net} on $${stake}`);
    assert.equal(r.won, r.net > 0); assert.ok(r.score >= 0 && r.score <= 1); assert.deepEqual(JSON.parse(JSON.stringify(s)), s); assert.deepEqual(result(s), r);
  }
});

test("the house edge: the header's table is what the tree gives, and what 200,000 seeded hands a level give", () => {
  for (let l = 1; l <= 5; l++) {
    const {ev, play} = solve(config(l));
    assert.ok(Math.abs(ev * 100 - EDGE[l - 1]) < 0.006, `level ${l}: the tree gives ${(ev * 100).toFixed(3)}%, the table says ${EDGE[l - 1]}%`);
    // played: one hand's spread is about 1.2 stakes, so 200,000 hands are good to about 0.27%: 1% is nearly four of those
    const got = mean(l, [10, 1, 5, 2, 10][l - 1], play, 200000, l);
    assert.ok(Math.abs(got.mean - ev) < 0.01, `level ${l}: played ${(got.mean * 100).toFixed(2)}%, exact ${(ev * 100).toFixed(2)}%`);
    assert.ok(got.mean < 0 && got.mean > -0.075, `the stall has an edge and a fair one: ${(got.mean * 100).toFixed(2)}%`);
    assert.equal(got.low, -[10, 1, 5, 2, 10][l - 1], "the worst hand lost the stake and nothing more"); assert.equal(got.high, 2 * [10, 1, 5, 2, 10][l - 1]);
  }
  // the header's other figures
  assert.ok(Math.abs(solve({...config(1), marks: 0}).ev * 100 + 19.58) < 0.006, "level 1 with no new mark");
  assert.ok(Math.abs(solve({...config(1), tieLose: [false, false, false, false]}).ev * 100 - 21.04) < 0.006, "level 1 with ties never losing");
});

test("it is a game of decisions: perfect play beats plain play by a wide margin, and the perfect play uses every choice", () => {
  const {play, V} = solve(config(1));
  const plain = s => canTake(s) && s.rung === 3 ? act(s, {t: "take"}) : callAndThrow(s, likelier(s));          // the likelier side, no new mark, take the +1
  const never = s => callAndThrow(s, likelier(s));                                                              // always for the top
  const a = mean(1, 10, play, 100000, 11).mean, b = mean(1, 10, plain, 100000, 11).mean, c = mean(1, 10, never, 100000, 11).mean;
  assert.ok(a > b + 0.1 && a > c + 0.1, JSON.stringify({perfect: a, plain: b, never: c}));
  assert.ok(b < -0.29 && b > -0.37, "plain play costs about 33%: " + (b * 100).toFixed(1));
  assert.equal(V(0, 7, 1).best, "mark", "a first mark of 7 is thrown again"); assert.equal(V(0, 3, 1).best, "up", "a mark of 3 is called higher");
  assert.equal(V(0, 11, 1).best, "down"); assert.equal(V(3, 7, 0).best, "take", "the +1 is taken from a 7"); assert.equal(V(3, 2, 0).best, "up", "but not from a 2");
  assert.equal(V(1, 7, 0).best, "take", "a 7 on the first rung with no new mark left: the stake is taken back");
});

test("inputs are never trusted and the state is never mutated", () => {
  const up = find(s => callAndThrow(s, likelier(s)).rung === 1), s = callAndThrow(up, likelier(up)), frozen = JSON.stringify(s);
  for (const bad of [null, undefined, "throw", 7, {}, {t: "win"}, {t: "top"}, {won: true}, {net: 20}, {t: "call"}, {t: "call", d: 2}, {t: "call", d: 0}, {t: "throw"}, {t: "roll", dice: [6, 6]}, {t: "rung", n: 4}])
    assert.equal(act(s, bad), s, JSON.stringify(bad));
  for (const ok of [{t: "call", d: 1}, {t: "call", d: -1}, {t: "take"}, {t: "mark"}]) assert.notEqual(act(s, ok), s, JSON.stringify(ok));
  assert.notEqual(act(act(s, {t: "call", d: 1}), {t: "throw"}), s);
  assert.equal(JSON.stringify(s), frozen);
  assert.equal(act(null, {t: "throw"}), null); assert.equal(result(null), null); assert.equal(result(s), null);
});
