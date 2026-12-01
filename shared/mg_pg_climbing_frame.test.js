import test from "node:test";
import assert from "node:assert/strict";
import {REACH, SLICK, HANG, HEAD, config, start, act, tick, result, holdAt, canMove} from "./mg_pg_climbing_frame.js";
import {rngFrom} from "./minigames.js";

const fresh = (level = 1, seed = 1) => start(rngFrom(seed), level);
const up = (s, d) => act(s, {t: "up", d});
const rest = s => { for (let i = 0; i < 400 && !s.over && !canMove(s); i++) s = tick(s, 0.01); return s; };
// a way from the ground to the deck: for each row the column to be on. `take` says which holds may be used.
function wayUp(s, take = k => k === "firm") {
  const from = [new Map([[s.col, -1]])];
  for (let r = 1; r <= s.rows; r++) {
    const m = new Map(); for (const c of from[r - 1].keys()) for (const d of [0, -1, 1]) { const k = c + d; if (!m.has(k) && take(holdAt(s, r, k))) m.set(k, c); }
    if (!m.size) return null; from.push(m);
  }
  const cols = [[...from[s.rows].keys()][0]]; for (let r = s.rows; r > 0; r--) cols.unshift(from[r].get(cols[0]));
  return cols;
}
// climb it: `think` seconds of looking before each move, as a person needs
function climb(s, cols, think = 0) {
  for (let r = 1; r < cols.length && !s.over; r++) { s = rest(s); for (let w = 0; w < think - 1e-9 && !s.over; w += 0.01) s = tick(s, 0.01); if (!s.over) s = up(s, cols[r] - cols[r - 1]); }
  return s;
}

test("the level sets the frame, and every setting gets harder with it", () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(l => config(l).rows), [16, 20, 24, 28, 32]);
  assert.deepEqual([1, 2, 3, 4, 5].map(l => config(l).cols), [5, 5, 6, 6, 7]);
  for (let l = 2; l <= 5; l++) { const a = config(l - 1), b = config(l); assert.ok(b.gap > a.gap && b.loose > a.loose && b.slick > a.slick && b.rival > a.rival && b.rows / b.rival <= a.rows / a.rival + 1e-9, "level " + l); }
  for (const [bad, want] of [[0, 16], [9, 32], ["x", 16], [undefined, 16], [2.6, 24]]) assert.equal(config(bad).rows, want);
  for (let l = 1; l <= 5; l++) { const s = fresh(l), c = config(l); assert.equal(s.level, l); assert.equal(s.grid.length, c.rows + 1); assert.ok(s.grid.every(g => g.length === c.cols)); assert.equal(s.rate, c.rival); }
});

test("a start is seeded, JSON-able, the ground and the deck are firm, and there is always a way up on firm holds", () => {
  assert.deepEqual(fresh(3, 42), fresh(3, 42)); assert.notDeepEqual(fresh(3, 42).grid, fresh(3, 43).grid);
  const kinds = new Set();
  for (let seed = 1; seed <= 300; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed);
    assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
    assert.ok(/^f+$/.test(s.grid[0]) && /^f+$/.test(s.grid[s.rows])); assert.ok(s.grid.every(g => /^[fnls]+$/.test(g)));
    for (const g of s.grid) for (const ch of g) kinds.add(ch);
    assert.equal(s.row, 0); assert.equal(s.col, Math.floor(s.cols / 2)); assert.equal(result(s), null);
    assert.ok(wayUp(s), `level ${l} seed ${seed}`);
  }
  assert.equal(kinds.size, 4);
  assert.equal(holdAt(fresh(), -1, 0), "none"); assert.equal(holdAt(fresh(), 3, -1), "none"); assert.equal(holdAt(fresh(), 3, 5), "none"); assert.equal(holdAt(fresh(), 17, 0), "none"); assert.equal(holdAt(fresh(), 0, 0), "firm");
});

test("every level can be won on firm holds, also with time to look before each move, at every seed tried", () => {
  for (let seed = 1; seed <= 60; seed++) for (let l = 1; l <= 5; l++) for (const think of [0, 0.5]) {
    const s0 = fresh(l, seed), s = climb(s0, wayUp(s0), think), r = result(s);
    assert.equal(s.over, "deck", `level ${l} seed ${seed} think ${think}`); assert.equal(r.won, true); assert.equal(s.row, s.rows); assert.equal(s.slips, 0);
    assert.ok(r.score >= 0.4 && r.score <= 1); if (!think) assert.equal(r.score, 1, "straight up a known way is full marks");
  }
});

test("a move: up-left, up or up-right onto a hold, then a moment before the next; no hold, no move", () => {
  const s = {...fresh(), grid: ["fffff", "nfsln", ...fresh().grid.slice(2)]};          // above the middle: firm up-left, slick straight up, loose up-right
  const edge = {...s, col: 0}; assert.equal(up(edge, -1), edge, "off the frame is no move"); assert.equal(up(edge, 0), edge, "a gap is no move");
  const a = up(s, -1); assert.equal(a.row, 1); assert.equal(a.col, 1); assert.deepEqual(a.path, [2]); assert.equal(a.wait, REACH); assert.equal(a.last, "up");
  assert.equal(up(a, 0), a, "not while the hand is still moving"); assert.equal(canMove(a), false); assert.equal(canMove(rest(a)), true);
  const b = up(s, 0); assert.equal(b.last, "slick"); assert.equal(b.wait, SLICK); assert.equal(b.col, 2);
  const c = up(s, 1); assert.equal(c.last, "loose"); assert.equal(c.row, 0); assert.equal(c.col, 2); assert.equal(c.wait, HANG); assert.equal(c.slips, 1);
  assert.equal(holdAt(c, 1, 3), "none", "the loose hold is gone"); assert.equal(holdAt(s, 1, 3), "loose"); const hung = rest(c); assert.equal(up(hung, 1), hung);
});

test("going back down: to the hold you came from, as far as the ground", () => {
  const s0 = fresh(2, 7), cols = wayUp(s0); let s = s0;
  assert.equal(act(s, {t: "down"}), s, "the ground is as low as it goes");
  for (let r = 1; r <= 3; r++) s = up(rest(s), cols[r] - cols[r - 1]);
  assert.equal(s.row, 3); assert.deepEqual(s.path, cols.slice(0, 3));
  s = act(rest(s), {t: "down"}); assert.equal(s.row, 2); assert.equal(s.col, cols[2]); assert.equal(s.last, "down"); assert.equal(s.wait, REACH); assert.deepEqual(s.path, cols.slice(0, 2));
  s = act(rest(s), {t: "down"}); s = act(rest(s), {t: "down"}); assert.equal(s.row, 0); assert.equal(s.col, s0.col); assert.deepEqual(s.path, []);
  assert.equal(climb(s, cols).over, "deck", "and up again");
});

test("the rival: a late start, a steady climb, and it wins a race you do not finish; a loss keeps a little for the height", () => {
  let s = fresh(); s = tick(tick(s, 0.25), 0.25); assert.equal(s.rival, 0, "it waits");
  for (let i = 0; i < 20; i++) s = tick(s, 0.25); assert.ok(Math.abs(s.rival - (s.t - HEAD) * s.rate) < 1e-9);
  while (!s.over) s = tick(s, 0.25);
  assert.equal(s.over, "beaten"); assert.equal(s.rival, s.rows); assert.ok(Math.abs(s.t - (HEAD + s.rows / s.rate)) < 0.26); assert.deepEqual(result(s), {won: false, score: 0});
  assert.equal(up(s, 0), s); assert.equal(tick(s, 1), s, "nothing moves once it is over");
  const s0 = fresh(1, 2), cols = wayUp(s0); let h = climb(s0, cols.slice(0, 9)); while (!h.over) h = tick(h, 0.25);
  assert.deepEqual(result(h), {won: false, score: 0.15}); assert.deepEqual(result(h), result(h));
  assert.ok(Math.abs(tick(fresh(), 60).t - 0.25) < 1e-9, "one step never takes more than a quarter of a second");
  const z = fresh(); assert.equal(tick(z, 0), z); assert.equal(tick(z, -1), z); assert.equal(tick(z, NaN), z);
});

test("the score: the further ahead of the rival the better; every loose hold taken costs", () => {
  const s0 = fresh(3, 5), cols = wayUp(s0), fast = result(climb(s0, cols)), slow = result(climb(s0, cols, 0.8));
  assert.ok(fast.won && slow.won && slow.score < fast.score, `${slow.score} < ${fast.score}`);
  const g = {...s0, grid: s0.grid.map((row, r) => r === 1 ? row.split("").map((ch, k) => k === cols[1] ? ch : "l").join("") : row)};          // a loose hold beside the first step
  let slip = up(g, cols[1] - s0.col === 0 ? 1 : 0); assert.equal(slip.last, "loose");
  slip = climb(slip, cols); assert.equal(slip.over, "deck"); assert.equal(slip.slips, 1); assert.ok(result(slip).score <= fast.score - 0.05 + 1e-9);
});

test("inputs are never trusted and the state is never mutated", () => {
  const s = tick(fresh(2, 9), 0.1), frozen = JSON.stringify(s);
  for (const bad of [null, undefined, "up", 7, {}, {t: "win"}, {t: "deck"}, {won: true}, {t: "up"}, {t: "up", d: 2}, {t: "up", d: 0.5}, {t: "up", d: "0"}, {t: "down"}, {t: "row", n: 20}, {t: "jump", row: 20}])
    assert.equal(act(s, bad), s, JSON.stringify(bad));
  const way = wayUp(s); assert.notEqual(up(s, way[1] - way[0]), s);
  tick(s, 0.1); assert.equal(JSON.stringify(s), frozen);
  assert.equal(act(null, {t: "up", d: 0}), null); assert.equal(tick(null, 1), null); assert.equal(result(null), null);
});
