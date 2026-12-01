import test from "node:test";
import assert from "node:assert/strict";
import {CRACKS, MARKS, config, start, act, tick, result, reflect, upturn, diff} from "./mg_mirror.js";
import {rngFrom} from "./minigames.js";

const fresh = (level = 1, seed = 1) => start(rngFrom(seed), level);
const now = s => s.rounds[s.round];
// play it the way a person can: work out the reflection of the wall, find the mirror that shows it, move the hand there one step at a time, choose, go on
function answer(s) { const r = now(s), want = reflect(r.wall, s.size), i = r.options.findIndex(o => diff(o, want).length === 0); assert.equal(i, r.answer, "the mirror that shows the reflection is the one the rules call right"); return i; }
function handTo(s, i) { for (let g = 0; g < 12 && s.cur !== i; g++) s = act(s, {t: "select", d: 1}); assert.equal(s.cur, i); return s; }
function solve(s) { for (let g = 0; g < 12 && !result(s); g++) s = s.phase === "shown" ? act(s, {t: "choose"}) : act(handTo(s, answer(s)), {t: "choose"}); return s; }
const wrongOne = s => now(s).options.findIndex((_, i) => i !== now(s).answer && !now(s).cracked[i]);

test("the level sets the wall, the mirrors and the kinds of wrong, and every setting gets harder with it", () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(l => config(l).options), [3, 4, 4, 5, 6]);
  for (let l = 2; l <= 5; l++) { const a = config(l - 1), b = config(l); assert.ok(b.size >= a.size && b.fill > a.fill && b.options >= a.options && b.rounds >= a.rounds && b.time > a.time, "level " + l); }
  assert.ok(config(1).kinds.includes("same") && !config(5).kinds.includes("same") && config(5).kinds.includes("handed") && !config(1).kinds.includes("handed"), "the plain mistakes go, the fine ones come");
  for (const [bad, want] of [[0, 3], [9, 6], ["x", 3], [undefined, 3], [2.6, 4]]) assert.equal(config(bad).options, want);
  for (let l = 1; l <= 5; l++) { const s = fresh(l), c = config(l); assert.equal(s.level, l); assert.equal(s.size, c.size); assert.equal(s.rounds.length, c.rounds); assert.equal(s.time, c.time); assert.equal(now(s).options.length, c.options); }
});

test("a reflection changes left and right over and turns every mark that points or leans; twice is the wall again", () => {
  const wall = [3, 0, 1, 5, 2, 0, 0, 7, 4];          // right . dot / slash block . / . up left
  assert.deepEqual(reflect(wall, 3), [1, 0, 4, 0, 2, 6, 3, 7, 0]);
  assert.deepEqual(upturn(wall, 3), [0, 8, 4, 6, 2, 0, 3, 0, 1]);
  for (let seed = 1; seed <= 30; seed++) { const s = fresh(5, seed), w = now(s).wall; assert.deepEqual(reflect(reflect(w, 5), 5), w); assert.deepEqual(upturn(upturn(w, 5), 5), w); }
  assert.deepEqual(diff([1, 2, 3], [1, 0, 4]), [1, 2]); assert.deepEqual(diff([1, 2], [1, 2]), []); assert.equal(MARKS.length, 9);
});

test("a start is seeded, JSON-able and fair: exactly one mirror is the reflection, every other is wrong in its own way, none twice", () => {
  assert.deepEqual(fresh(3, 42), fresh(3, 42)); assert.notDeepEqual(fresh(3, 42).rounds, fresh(3, 43).rounds);
  const where = new Set(), seen = new Set();
  for (let seed = 1; seed <= 150; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed), c = config(l);
    assert.deepEqual(JSON.parse(JSON.stringify(s)), s); assert.equal(result(s), null); assert.equal(s.phase, "look");
    for (const r of s.rounds) {
      const truth = reflect(r.wall, s.size); where.add(r.answer);
      assert.equal(r.wall.filter(Boolean).length, c.fill); assert.ok(r.wall.every(v => Number.isInteger(v) && v >= 0 && v <= 8));
      assert.ok(diff(truth, r.wall).length > 0, "the wall is not its own reflection");
      assert.equal(r.options.filter(o => diff(o, truth).length === 0).length, 1); assert.deepEqual(r.options[r.answer], truth); assert.equal(r.kinds[r.answer], "right");
      assert.equal(new Set(r.options.map(o => o.join())).size, c.options, "no two mirrors alike");
      r.options.forEach((o, i) => {
        if (i === r.answer) return; const k = r.kinds[i], d = diff(o, truth); seen.add(k);
        assert.ok(c.kinds.includes(k)); assert.ok(d.length >= 1 && o.length === truth.length);
        if (k === "missing" || k === "extra" || k === "changed" || k === "handed") assert.equal(d.length, 1, k + " is one tile");
        if (k === "moved") assert.equal(d.length, 2, "moved is the tile left and the tile taken");
        if (k === "same") assert.deepEqual(o, r.wall); if (k === "upside") assert.deepEqual(o, upturn(r.wall, s.size));
        if (k === "missing") assert.equal(o.filter(Boolean).length, c.fill - 1); if (k === "extra") assert.equal(o.filter(Boolean).length, c.fill + 1);
      });
      assert.ok(r.cracked.every(v => v === false));
    }
  }
  assert.equal(where.size, 6, "the right mirror hangs anywhere"); assert.deepEqual([...seen].sort(), ["changed", "extra", "handed", "missing", "moved", "same", "upside"]);
});

test("every level can be finished by finding the reflection each time, at every seed tried", () => {
  for (let seed = 1; seed <= 80; seed++) for (let l = 1; l <= 5; l++) {
    const e = solve(fresh(l, seed));
    assert.equal(e.over, "done", `level ${l} seed ${seed}`); assert.equal(e.cracks, 0); assert.equal(e.round, e.rounds.length - 1); assert.deepEqual(result(e), {won: true, score: 1});
  }
});

test("a right choice shows what was wrong and waits; going on is the next wall", () => {
  let s = fresh(2, 3); s = act(handTo(s, answer(s)), {t: "choose"});
  assert.equal(s.phase, "shown"); assert.equal(s.last, "right"); assert.equal(s.round, 0); assert.equal(result(s), null);
  assert.equal(act(s, {t: "select", d: 1}), s); assert.equal(act(s, {t: "cursor", i: 0}), s); assert.equal(tick(s, 1), s, "the clock stands while the answer is shown");
  const n = act(s, {t: "choose"}); assert.equal(n.round, 1); assert.equal(n.phase, "look"); assert.equal(n.cur, 0); assert.equal(n.last, "next");
});

test("a wrong choice cracks that mirror: it cannot be chosen again, the hand moves on, and the third crack loses", () => {
  let s = fresh(4, 2); const w = wrongOne(s);
  s = act(handTo(s, w), {t: "choose"});
  assert.equal(s.last, "wrong"); assert.equal(s.cracks, 1); assert.equal(now(s).cracked[w], true); assert.notEqual(s.cur, w); assert.equal(s.phase, "look"); assert.equal(result(s), null);
  assert.equal(act(s, {t: "cursor", i: w}), s, "the hand does not go back to a cracked mirror");
  for (let i = 0; i < 12; i++) { s = act(s, {t: "select", d: 1}); assert.notEqual(s.cur, w); }
  assert.equal(act({...s, cur: w}, {t: "choose"}).cracks, 1);
  s = act(handTo(s, wrongOne(s)), {t: "choose"}); assert.equal(s.cracks, 2); assert.equal(result(s), null);
  const won = solve(s); assert.equal(won.over, "done"); assert.ok(result(won).score < 0.7 && result(won).won);
  s = act(handTo(s, wrongOne(s)), {t: "choose"});
  assert.equal(s.over, "cracks"); assert.equal(s.cracks, CRACKS); assert.deepEqual(result(s), {won: false, score: 0});
  assert.equal(act(s, {t: "choose"}), s); assert.equal(tick(s, 1), s, "nothing moves once it is over");
  let mid = fresh(3, 2); mid = act(act(handTo(mid, answer(mid)), {t: "choose"}), {t: "choose"}); for (let i = 0; i < CRACKS; i++) mid = act(handTo(mid, wrongOne(mid)), {t: "choose"});
  assert.equal(mid.over, "cracks"); assert.ok(result(mid).score > 0 && result(mid).score <= 0.3, "a little for the walls done");
});

test("the hand: left and right go round the mirrors, a tap goes straight to one", () => {
  let s = fresh(5, 1); const n = now(s).options.length;
  assert.equal(act(s, {t: "select", d: -1}).cur, n - 1, "it wraps"); assert.equal(act(s, {t: "select", d: 1}).cur, 1);
  s = act(s, {t: "cursor", i: 4}); assert.equal(s.cur, 4); assert.equal(act(s, {t: "cursor", i: 4}), s);
});

test("the clock: it runs out and loses; one step never takes more than a quarter of a second", () => {
  assert.equal(tick(fresh(), 60).t, 0.25);
  let s = fresh(1, 2); while (!s.over) s = tick(s, 0.25);
  assert.equal(s.over, "time"); assert.equal(s.t, s.time); assert.deepEqual(result(s), {won: false, score: 0});
  const z = fresh(); assert.equal(tick(z, 0), z); assert.equal(tick(z, -1), z); assert.equal(tick(z, NaN), z);
  let slow = fresh(1, 5); for (let i = 0; i < 100; i++) slow = tick(slow, 0.25); slow = solve(slow);
  assert.equal(slow.over, "done"); assert.ok(result(slow).score < 1 && result(slow).score > 0.5);
});

test("a source that only ever says 0 still makes a fair game", () => {
  for (let l = 1; l <= 5; l++) { const s = start(() => 0, l); assert.deepEqual(JSON.parse(JSON.stringify(s)), s); assert.equal(solve(s).over, "done"); for (const r of s.rounds) assert.equal(new Set(r.options.map(o => o.join())).size, r.options.length); }
});

test("inputs are never trusted and the state is never mutated", () => {
  const s = tick(fresh(4, 9), 0.1), frozen = JSON.stringify(s);
  for (const bad of [null, undefined, "choose", 7, {}, {t: "win"}, {t: "done"}, {won: true}, {t: "select"}, {t: "select", d: 2}, {t: "select", d: 0}, {t: "cursor"}, {t: "cursor", i: -1}, {t: "cursor", i: 99}, {t: "cursor", i: 0.5}, {t: "cursor", i: 0}, {t: "answer", i: now(s).answer}])
    assert.equal(act(s, bad), s, JSON.stringify(bad));
  for (const ok of [{t: "select", d: 1}, {t: "cursor", i: 2}, {t: "choose"}]) assert.notEqual(act(s, ok), s, JSON.stringify(ok));
  tick(s, 0.1);
  assert.equal(JSON.stringify(s), frozen);
  assert.equal(act(null, {t: "choose"}), null); assert.equal(result(null), null); assert.equal(tick(null, 1), null);
});
