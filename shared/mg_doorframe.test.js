import test from "node:test";
import assert from "node:assert/strict";
import {MOVES, config, start, act, result} from "./mg_doorframe.js";
import {rngFrom} from "./minigames.js";

const fresh = (level = 1, seed = 1) => start(rngFrom(seed), level);
const go = (s, m) => act(s, {t: "go", m});
const walk = (s, moves) => { for (const m of moves) s = go(s, m); return s; };
// what the frame has told you so far, read only from the log the way the screen shows it
const shown = s => s.log.map(w => s.tell === "each" ? {moves: w.moves, lit: w.lit} : {moves: w.moves, n: w.n});
// every meaning of the marks that fits all the frame's answers
function fits(s) {
  const out = [], total = MOVES.length ** s.marks;
  for (let c = 0; c < total; c++) {
    const key = Array.from({length: s.marks}, (_, k) => MOVES[Math.floor(c / MOVES.length ** k) % MOVES.length]);
    if (shown(s).every(w => { const lit = s.frame.map((mark, i) => key[mark] === w.moves[i]); return w.lit ? lit.every((x, i) => x === w.lit[i]) : lit.filter(Boolean).length === w.n; })) out.push(key);
  }
  return out;
}
// play by deduction: marks whose meaning is settled get it; the first unsettled mark gets a move not tried for it yet; the rest get "T"
function solve(s) {
  for (let g = 0; g < 20 && !s.over; g++) {
    const f = fits(s), known = Array.from({length: s.marks}, (_, k) => f.every(key => key[k] === f[0][k]) ? f[0][k] : null); const probe = s.log.length ? known.indexOf(null) : -1;          // "count": the first walk is all "T", to have something to compare with
    const guess = known.map((m, k) => m || (s.tell === "each" ? f[0][k] : k === probe ? f.find(key => key[k] !== "T")[k] : "T"));
    s = walk(s, s.frame.map(mark => guess[mark]));
  }
  return s;
}

test("the level lengthens the lintel and adds marks; level 5 only counts; odd levels are clamped", () => {
  for (let l = 2; l <= 5; l++) { const a = config(l - 1), b = config(l); assert.ok(b.slots >= a.slots && b.marks >= a.marks, "level " + l); }
  assert.deepEqual([1, 2, 3, 4, 5].map(l => config(l).tell), ["each", "each", "each", "each", "count"]);
  for (const [bad, want] of [[0, 1], [9, 5], ["x", 1], [undefined, 1], [2.6, 3]]) assert.equal(config(bad).level, want);
});

test("a start is seeded and JSON-able: every mark is on the lintel, and each means one of the three moves", () => {
  assert.deepEqual(fresh(3, 42), fresh(3, 42)); let differ = 0; for (let k = 1; k < 20; k++) if (JSON.stringify(fresh(3, k)) !== JSON.stringify(fresh(3, k + 1))) differ++; assert.ok(differ > 15);
  for (let seed = 1; seed <= 200; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed), c = config(l); assert.deepEqual(JSON.parse(JSON.stringify(s)), s); assert.equal(result(s), null);
    assert.equal(s.frame.length, c.slots); assert.equal(s.key.length, c.marks); assert.ok(s.key.every(m => MOVES.includes(m)));
    for (let k = 0; k < c.marks; k++) assert.ok(s.frame.includes(k)); assert.ok(s.frame.every(k => Number.isInteger(k) && k >= 0 && k < c.marks));
  }
});

test("every level can be opened by deduction from what the frame shows, inside its walks, at every seed tried", () => {
  for (let seed = 1; seed <= 120; seed++) for (let l = 1; l <= 5; l++) {
    const s = solve(fresh(l, seed)); assert.equal(s.over, "open", `level ${l} seed ${seed}: ${s.log.length} walks`); assert.ok(s.log.length <= s.walks);
    const r = result(s); assert.ok(r.won && r.score >= 0.4 && r.score <= 1);
  }
});

test("a walk: one move for each mark, undo takes a step back, the frame answers when the row is full", () => {
  let s = fresh(2, 3); const right = s.frame.map(mark => s.key[mark]), other = m => MOVES[(MOVES.indexOf(m) + 1) % 3];
  let n = go(s, right[0]); assert.deepEqual(n.now, [right[0]]); assert.equal(n.log.length, 0);
  assert.deepEqual(act(n, {t: "undo"}).now, []); assert.equal(act(s, {t: "undo"}), s, "nothing to take back");
  const miss = walk(s, right.map((m, i) => i === 1 ? other(m) : m));
  assert.equal(miss.log.length, 1); assert.deepEqual(miss.now, []); assert.equal(miss.log[0].n, right.length - 1); assert.deepEqual(miss.log[0].lit, right.map((_, i) => i !== 1)); assert.equal(miss.last, "walk"); assert.equal(result(miss), null);
  const open = walk(miss, right); assert.equal(open.over, "open"); assert.equal(open.log[1].n, right.length);
  assert.deepEqual(result(open), {won: true, score: 0.85}); assert.deepEqual(result(walk(s, right)), {won: true, score: 1}, "first walk right is the whole score");
  assert.equal(go(open, "T"), open, "nothing moves once it is over");
});

test("it can be lost: the walks run out, and a loss scores a little for the best walk", () => {
  let s = fresh(3, 5); const wrong = s.frame.map(mark => MOVES.find(m => m !== s.key[mark]));
  for (let i = 0; i < s.walks; i++) { assert.equal(s.over, null); s = walk(s, wrong); }
  assert.equal(s.over, "shut"); assert.deepEqual(result(s), {won: false, score: 0}); assert.equal(go(s, "T"), s); assert.equal(act(s, {t: "undo"}), s);
  let t = fresh(3, 5); const near = t.frame.map((mark, i) => i ? t.key[mark] : wrong[0]); for (let i = 0; i < t.walks; i++) t = walk(t, near);
  assert.deepEqual(result(t), {won: false, score: 0.24});
});

test("inputs are never trusted and the state is never mutated", () => {
  const s = go(fresh(2, 9), "L"), frozen = JSON.stringify(s);
  for (const bad of [null, undefined, "go", 7, {}, {t: "win"}, {t: "open"}, {won: true}, {t: "go"}, {t: "go", m: "X"}, {t: "go", m: 1}, {t: "go", m: "l"}, {t: "walk", moves: ["T", "T", "T", "T"]}, {t: "key"}])
    assert.equal(act(s, bad), s, JSON.stringify(bad));
  for (const ok of [{t: "go", m: "L"}, {t: "go", m: "R"}, {t: "go", m: "T"}, {t: "undo"}]) assert.notEqual(act(s, ok), s);
  walk(s, ["T", "T", "T"]); assert.equal(JSON.stringify(s), frozen);
  assert.equal(act(null, {t: "go", m: "T"}), null); assert.equal(result(null), null);
});
