import test from "node:test";
import assert from "node:assert/strict";
import {WOBBLES, COURTS, HOPS, config, start, act, tick, result, need} from "./mg_hopscotch.js";
import {rngFrom} from "./minigames.js";

const fresh = (level = 1, seed = 1) => start(rngFrom(seed), level);
const input = m => m === "P" ? {t: "pick"} : {t: "hop", m};
const right = s => act(s, input(need(s)));
const wrongOf = s => input(["C", "B", "L", "R", "P"].find(m => m !== need(s)));
// play it the way a person does: read what the row wants, take a moment (well inside the beat), do it
function solve(s, think = 0.3) { for (let i = 0; i < 400 && !s.over; i++) { for (let t = 0; t < think; t += 0.05) s = tick(s, 0.05); s = right(s); } return s; }

test("the level lengthens the court, shortens the beat and adds a stone; odd levels are clamped", () => {
  for (let l = 2; l <= 5; l++) { const a = config(l - 1), b = config(l); assert.ok(b.rows > a.rows && b.beat < a.beat && b.stones >= a.stones, "level " + l); }
  for (const [bad, want] of [[0, 1], [9, 5], ["x", 1], [undefined, 1], [2.6, 3]]) assert.equal(config(bad).level, want);
});

test("a start is seeded and JSON-able: three courts, row 1 single, never three rows alike, the stones on double rows below the top", () => {
  assert.deepEqual(fresh(3, 42), fresh(3, 42)); assert.notDeepEqual(fresh(3, 42).courts, fresh(3, 43).courts);
  for (let seed = 1; seed <= 200; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed), c = config(l); assert.deepEqual(JSON.parse(JSON.stringify(s)), s); assert.equal(result(s), null); assert.equal(s.courts.length, COURTS);
    for (const ct of s.courts) {
      assert.equal(ct.rows.length, c.rows); assert.equal(ct.rows[0], "S"); assert.ok(ct.rows.every(t => t === "S" || t === "D"));
      assert.equal(ct.stones.length, c.stones); assert.equal(new Set(ct.stones.map(x => x.row)).size, c.stones);
      for (const st of ct.stones) { assert.equal(ct.rows[st.row - 1], "D"); assert.ok(st.row >= 2 && st.row < c.rows); assert.ok(st.side === "L" || st.side === "R"); }
    }
  }
});

test("every level can be won by doing what each row wants, at every seed tried, with no wobble", () => {
  for (let seed = 1; seed <= 50; seed++) for (let l = 1; l <= 5; l++) {
    const s = solve(fresh(l, seed)); assert.equal(s.over, "won", `level ${l} seed ${seed}`); assert.equal(s.wobbles, 0); assert.deepEqual(result(s), {won: true, score: 1});
    assert.equal(s.hops, COURTS * 2 * config(l).rows);
  }
});

test("a court, there and back: one foot, both feet, round the stone, turn at the top, pick the stone up coming back, off with both feet", () => {
  let s = fresh(1, 2); const c = s.courts[0], st = c.stones[0], seen = [];
  assert.equal(need(s), "C", "row 1 is a single square");
  for (let i = 0; i < 40 && s.round === 0; i++) { const m = need(s), from = s.pos, dir = s.dir; seen.push(m); s = right(s);
    if (m === "P") { assert.equal(from, st.row + 1); assert.equal(dir, -1); assert.equal(s.pos, from, "picking up is not a hop"); assert.deepEqual(s.picked, [true]); assert.equal(need(s), "B", "its row is an ordinary double now"); }
    else if (dir === 1 && from + 1 === st.row) assert.equal(m, st.side === "L" ? "R" : "L", "the other square from the stone");
    else if (from + dir >= 1) assert.equal(m, c.rows[from + dir - 1] === "S" ? "C" : "B");
    if (from === c.rows.length - 1 && dir === 1) { assert.equal(s.dir, -1); assert.equal(s.last, "turn"); }
  }
  assert.equal(seen.filter(m => m === "P").length, 1); assert.equal(seen.at(-1), "B"); assert.equal(seen.length, 2 * c.rows.length + 1);
  assert.equal(s.round, 1); assert.equal(s.pos, 0); assert.equal(s.dir, 1); assert.deepEqual(s.picked, [false]); assert.equal(s.last, "court");
});

test("a wobble: the wrong landing, forgetting the stone, or standing still past the beat; you stay where you were", () => {
  let s = right(fresh(2, 3)); const w = act(s, wrongOf(s)); assert.equal(w.last, "wobble"); assert.equal(w.wobbles, 1); assert.equal(w.pos, s.pos); assert.equal(w.bt, 0); assert.equal(result(w), null);
  let t = fresh(2, 3); while (need(t) !== "P") t = right(t);
  assert.equal(act(t, {t: "hop", m: "B"}).last, "wobble", "hopping on without the stone");
  let slow = s; for (let i = 0; i < 400 && slow.wobbles === 0; i++) slow = tick(slow, 0.05);
  assert.equal(slow.last, "slow"); assert.equal(slow.wobbles, 1); assert.equal(slow.bt, 0);
  const wait = fresh(5, 3); assert.equal(tick(wait, 0.25), wait, "no beat before the first hop of a court");
  assert.equal(tick(s, 60).bt, 0.25, "one step never takes more than a quarter of a second");
});

test("it can be lost: the third wobble; a loss scores a little for the courts done, a wobble costs a win some of its score", () => {
  let s = fresh(1, 4); for (let i = 0; i < WOBBLES; i++) { assert.equal(s.over, null); s = act(s, wrongOf(s)); }
  assert.equal(s.over, "fell"); assert.deepEqual(result(s), {won: false, score: 0}); assert.equal(act(s, input("C")), s); assert.equal(tick(s, 1), s, "nothing moves once it is over");
  let idle = right(fresh(4, 4)); for (let i = 0; i < 4000 && !idle.over; i++) idle = tick(idle, 0.05); assert.equal(idle.over, "fell", "standing on the court loses too");
  let t = fresh(1, 4); while (t.round < 1) t = right(t); for (let i = 0; i < WOBBLES; i++) t = act(t, wrongOf(t)); assert.deepEqual(result(t), {won: false, score: 0.1});
  let u = fresh(1, 4); u = act(u, wrongOf(u)); u = solve(u); assert.deepEqual(result(u), {won: true, score: 0.7});
});

test("inputs are never trusted and the state is never mutated", () => {
  const s = tick(right(fresh(2, 9)), 0.1), frozen = JSON.stringify(s);
  for (const bad of [null, undefined, "hop", 7, {}, {t: "win"}, {t: "court"}, {won: true}, {t: "hop"}, {t: "hop", m: "X"}, {t: "hop", m: "P"}, {t: "hop", m: 1}, {t: "hop", m: "c"}, {t: "goto", row: 9}])
    assert.equal(act(s, bad), s, JSON.stringify(bad));
  for (const m of [...HOPS, "P"]) assert.notEqual(act(s, input(m)), s, m + " is a real input: right or a wobble");
  tick(s, 0.1); assert.equal(JSON.stringify(s), frozen);
  for (const z of [0, -1, NaN]) assert.equal(tick(s, z), s);
  assert.equal(act(null, input("C")), null); assert.equal(result(null), null); assert.equal(need(null), null);
});
