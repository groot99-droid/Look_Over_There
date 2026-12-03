import test from "node:test";
import assert from "node:assert/strict";
import {DEPTS, SLOTS, START, MEMO, config, start, act, tick, result, want} from "./mg_arcade_filing.js";
import {rngFrom} from "./minigames.js";

const fresh = (level = 1, seed = 1) => start(rngFrom(seed), level);
// play it the way a clerk can: one form every `pace` seconds, each into the tray it belongs in
function solve(s, pace = 0.3) {
  let wait = 0;
  for (let g = 0; g < 20000 && !result(s); g++) { s = tick(s, 0.05); wait += 0.05; if (wait >= pace && s.pile.length && s.hold === 0) { s = act(s, {t: "file", d: want(s)}); wait = 0; } }
  return s;
}

test("the level sets the forms, the pace, the shredder and the memos, and it gets harder with it", () => {
  for (let l = 2; l <= 5; l++) { const a = config(l - 1), b = config(l); assert.ok(b.total > a.total && b.every < a.every && b.limit <= a.limit && b.memos >= a.memos && b.voids >= a.voids, "level " + l); }
  assert.equal(config(1).voids, 0); assert.equal(config(1).memos, 0); assert.ok(config(2).voids > 0); assert.equal(config(5).memos, 3);
  for (const [bad, want] of [[0, 24], [9, 52], ["x", 24], [undefined, 24], [2.6, 36]]) assert.equal(config(bad).total, want);
  for (let l = 1; l <= 5; l++) { const s = fresh(l); assert.equal(s.level, l); assert.equal(s.memoAt.length, config(l).memos); assert.ok(s.memoAt.every(m => m > 0 && m < s.total)); }
});

test("a start is seeded, JSON-able, with three forms on the desk", () => {
  assert.deepEqual(fresh(3, 42), fresh(3, 42)); assert.notDeepEqual(fresh(3, 42), fresh(3, 43));
  for (let seed = 1; seed <= 200; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed);
    assert.deepEqual(JSON.parse(JSON.stringify(s)), s); assert.equal(result(s), null);
    assert.equal(s.pile.length, START); assert.equal(s.arrived, START); assert.deepEqual(s.trays, [0, 1, 2]);
    for (const f of s.pile) { assert.ok(f.d >= 0 && f.d < DEPTS.length); assert.ok(f.v === 0 || (f.v === 1 && l > 1)); }
    assert.ok([...SLOTS, "down"].includes(want(s)));
  }
});

test("every level can be cleared by a clerk who makes no mistake, at every seed tried; the same seed is the same game", () => {
  for (let seed = 1; seed <= 60; seed++) for (let l = 1; l <= 5; l++) {
    const s = solve(fresh(l, seed)), r = result(s);
    assert.equal(s.over, "clear", `level ${l} seed ${seed}`); assert.equal(r.won, true);
    assert.equal(s.filed, config(l).total); assert.equal(s.wrong, 0); assert.equal(s.pile.length, 0);
    assert.ok(r.score >= 0.75 && r.score <= 1, "score " + r.score);
  }
  assert.deepEqual(solve(fresh(5, 9)), solve(fresh(5, 9)));
  const slow = result(solve(fresh(1, 3), 1.2)), quick = result(solve(fresh(1, 3), 0.2)); assert.ok(slow.won && quick.won && quick.score >= slow.score);
  assert.ok(solve(fresh(5, 3), 0.2).t < config(5).total * config(5).every * 0.6, "a quick clerk is done sooner: an empty desk brings the next form at once");
});

test("doing nothing loses: the pile falls over, and a loss carries a little for the forms filed", () => {
  for (let l = 1; l <= 5; l++) {
    let s = fresh(l, 4); while (!s.over) s = tick(s, 0.05);
    assert.equal(s.over, "fell"); assert.equal(s.pile.length, s.limit + 1); assert.deepEqual(result(s), {won: false, score: 0});
    assert.ok(s.t > 4.5, "there is time to read the first form");
    assert.equal(act(s, {t: "file", d: "left"}), s); assert.equal(tick(s, 1), s, "nothing moves once it is over");
  }
  let s = fresh(1, 4); for (let i = 0; i < 8; i++) s = act(s, {t: "file", d: want(s)}); assert.equal(s.filed, START, "only what is on the desk can be filed"); while (!s.over) s = tick(s, 0.05);
  assert.deepEqual(result(s), {won: false, score: 0.04}); assert.deepEqual(result(s), result(s));
});

test("the wrong tray: the form stays, a correction slip joins the pile and is one more to file; enough of them and the pile falls", () => {
  const s = fresh(1, 2), bad = SLOTS.find(d => d !== want(s)), n = act(s, {t: "file", d: bad});
  assert.equal(n.last, "wrong"); assert.equal(n.wrong, 1); assert.equal(n.filed, 0); assert.equal(n.pile.length, START + 1); assert.deepEqual(n.pile[0], s.pile[0]); assert.equal(n.total, s.total + 1);
  let w = s; while (!w.over) w = act(w, {t: "file", d: SLOTS.find(d => d !== want(w))});
  assert.equal(w.over, "fell"); assert.equal(result(w).won, false);
  const sloppy = solve(n); assert.equal(sloppy.over, "clear"); assert.equal(sloppy.filed, s.total + 1); assert.ok(result(sloppy).score < result(solve(s)).score);
});

test("VOID goes to the shredder from level 2; there is no shredder on level 1", () => {
  const one = fresh(1, 6); assert.equal(act(one, {t: "file", d: "down"}), one);
  let seen = 0;
  for (let seed = 1; seed <= 40; seed++) { const s = fresh(2, seed); if (!s.pile[0].v) { assert.equal(act(s, {t: "file", d: "down"}).last, "wrong"); continue; } seen++; assert.equal(want(s), "down"); assert.equal(act(s, {t: "file", d: "down"}).last, "filed"); assert.equal(act(s, {t: "file", d: SLOTS[s.trays.indexOf(s.pile[0].d)]}).last, "wrong", "not its department's tray"); }
  assert.ok(seen > 0);
});

test("the memo: two trays change places, nothing arrives while it is read, and the forms follow the new trays", () => {
  let s = fresh(3, 7); const at = s.memoAt[0];
  while (s.filed < at) { s = tick(s, 0.05); if (s.pile.length) s = act(s, {t: "file", d: want(s)}); }
  assert.equal(s.last, "memo"); assert.equal(s.hold, MEMO); assert.equal(s.swapped.length, 2); assert.notDeepEqual(s.trays, [0, 1, 2]); assert.deepEqual([...s.trays].sort(), [0, 1, 2]);
  assert.equal(s.trays[s.swapped[0]], s.swapped[1]); assert.equal(s.trays[s.swapped[1]], s.swapped[0]);
  const arrived = s.arrived; let h = s; for (let i = 0; i < 20; i++) h = tick(h, 0.05); assert.equal(h.arrived, arrived, "nothing comes in during the memo"); assert.ok(h.hold > 0);
  for (let i = 0; i < 80; i++) h = tick(h, 0.05); assert.ok(h.arrived > arrived);
  const f = {...h, pile: [{d: h.trays[0], v: 0}]}; assert.equal(want(f), "left"); assert.equal(act(f, {t: "file", d: "left"}).last === "wrong", false);
});

test("bad input changes nothing, the state given is never changed, and a long tick is capped", () => {
  const s = fresh(2, 3);
  for (const bad of [null, undefined, 3, "file", {}, {t: "win"}, {t: "clear"}, {t: "file"}, {t: "file", d: "north"}, {t: "file", d: 0}, {t: "set"}]) assert.equal(act(s, bad), s);
  const empty = {...s, pile: []}; assert.equal(act(empty, {t: "file", d: "left"}), empty); assert.equal(want(empty), null);
  const frozen = JSON.stringify(s); act(s, {t: "file", d: "left"}); act(s, {t: "file", d: "up"}); tick(s, 0.2); assert.equal(JSON.stringify(s), frozen);
  assert.equal(tick(s, 0), s); assert.equal(tick(s, -1), s); assert.equal(tick(s, NaN), s);
  assert.equal(tick(s, 60).t, 0.25); assert.ok(tick(s, 60).pile.length <= START + 1);
});
