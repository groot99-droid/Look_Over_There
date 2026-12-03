import test from "node:test";
import assert from "node:assert/strict";
import {config, start, act, result, around, count} from "./mg_arcade_sweep.js";
import {rngFrom} from "./minigames.js";

const fresh = (level = 1, seed = 1) => start(rngFrom(seed), level);
const at = (s, i) => { const n = act(s, {t: "at", x: i % s.w, y: Math.floor(i / s.w)}); return n; };
const open = (s, i) => act(at(s, i), {t: "open"});
// play it by the numbers alone: flag what must be an anomaly, open what cannot be one; when the numbers say nothing, scan; when there is no scan left, guess (and say so)
function play(s) {
  let guessed = 0; s = act(s, {t: "open"});
  for (let g = 0; g < 500 && !result(s); g++) {
    let did = false;
    for (let i = 0; i < s.open.length && !did && !result(s); i++) {
      if (!s.open[i]) continue;
      const ring = around(s, i), closed = ring.filter(j => !s.open[j]), flags = closed.filter(j => s.flag[j]), rest = closed.filter(j => !s.flag[j]), c = count(s, i);
      if (!rest.length) continue;
      if (c === closed.length) { s = act(at(s, rest[0]), {t: "flag"}); did = true; }
      else if (c === flags.length) { s = act(at(s, i), {t: "open"}); did = true; }
    }
    if (did || result(s)) continue;
    const i = s.open.findIndex((o, k) => !o && !s.flag[k]);
    if (s.left > 0) s = act(at(s, i), {t: "scan"}); else { guessed++; s = open(s, s.open.findIndex((o, k) => !o && !s.mines[k])); }
  }
  return {s, guessed};
}
// or knowing where they are: open every room that has none
function solve(s) { s = act(s, {t: "open"}); for (let i = 0; i < s.open.length && !result(s); i++) if (!s.mines[i] && !s.open[i]) s = open(s, i); return s; }

test("the level sets the floor and the anomalies, and it gets harder with it", () => {
  for (let l = 2; l <= 5; l++) { const a = config(l - 1), b = config(l); assert.ok(b.n > a.n && b.w * b.h > a.w * a.h && b.n / (b.w * b.h) > a.n / (a.w * a.h) && b.scans <= a.scans, "level " + l); }
  for (const [bad, want] of [[0, 4], [9, 18], ["x", 4], [undefined, 4], [2.6, 10]]) assert.equal(config(bad).n, want);
  for (let l = 1; l <= 5; l++) { const s = fresh(l); assert.equal(s.level, l); assert.equal(s.open.length, s.w * s.h); assert.equal(s.left, s.scans); }
});

test("a start is seeded and JSON-able; the anomalies are laid at the first open, never in that room or round it", () => {
  assert.deepEqual(fresh(3, 42), fresh(3, 42)); assert.notDeepEqual(fresh(3, 42), fresh(3, 43));
  for (let seed = 1; seed <= 150; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed), cell = seed * 7 % s.open.length;
    assert.deepEqual(JSON.parse(JSON.stringify(s)), s); assert.equal(result(s), null); assert.equal(s.mines.reduce((a, b) => a + b), 0);
    const n = open(s, cell);
    assert.deepEqual(JSON.parse(JSON.stringify(n)), n);
    assert.equal(n.mines.reduce((a, b) => a + b), s.n); assert.equal(n.mines[cell], 0); assert.equal(count(n, cell), 0, "the first room has nothing round it");
    assert.ok(n.opened >= Math.min(9, around(s, cell).length + 1) - 5 && n.open[cell] === 1);
    assert.equal(n.opened, n.open.reduce((a, b) => a + b));
    assert.deepEqual(open(fresh(l, seed), cell), n, "the same seed and the same inputs are the same floor");
  }
});

test("every level can be cleared at every seed tried, and by the numbers and the scans alone at most of them", () => {
  let clean = 0, all = 0;
  for (let seed = 1; seed <= 60; seed++) for (let l = 1; l <= 5; l++) {
    const s = solve(fresh(l, seed)), r = result(s);
    assert.equal(s.over, "clear", `level ${l} seed ${seed}`); assert.deepEqual(r, {won: true, score: 1});
    assert.equal(s.opened, s.w * s.h - s.n);
    const p = play(fresh(l, seed)); all++;
    assert.equal(p.s.over, "clear", `by the numbers, level ${l} seed ${seed}`);
    assert.ok(result(p.s).score >= 0.6 && result(p.s).score <= 1);
    if (!p.guessed) clean++;
    if (l === 1) assert.equal(p.guessed, 0, `level 1 needs no guess, seed ${seed}`);
  }
  assert.ok(clean / all > 0.5, `no guess needed in ${clean} of ${all}`);
});

test("opening a room with an anomaly loses, with a little for the rooms opened", () => {
  let s = act(fresh(2, 5), {t: "open"}); const before = s.opened, bad = s.mines.indexOf(1);
  s = open(s, bad);
  assert.equal(s.over, "anomaly"); assert.equal(s.hit, bad); assert.equal(s.last, "hit"); assert.equal(s.opened, before);
  const r = result(s); assert.equal(r.won, false); assert.ok(r.score > 0 && r.score <= 0.3); assert.deepEqual(result(s), r);
  for (const input of [{t: "open"}, {t: "flag"}, {t: "scan"}, {t: "move", dx: 1, dy: 0}, {t: "at", x: 0, y: 0}]) assert.equal(act(s, input), s, "nothing moves once it is over");
});

test("flags, the scan and opening round a number", () => {
  let s = act(fresh(3, 8), {t: "open"}); const bad = s.mines.indexOf(1), free = s.open.findIndex((o, k) => !o && !s.mines[k] && k !== bad);
  let f = act(at(s, bad), {t: "flag"}); assert.equal(f.flag[bad], 1); assert.equal(f.last, "flag");
  assert.equal(act(f, {t: "open"}), f, "a flagged room does not open"); assert.equal(act(f, {t: "scan"}), f);
  assert.equal(act(f, {t: "flag"}).flag[bad], 0);
  const sc = act(at(s, bad), {t: "scan"}); assert.equal(sc.flag[bad], 1); assert.equal(sc.left, s.left - 1); assert.equal(sc.last, "scan-found"); assert.equal(sc.over, null);
  const se = act(at(s, free), {t: "scan"}); assert.equal(se.open[free], 1); assert.equal(se.left, s.left - 1); assert.equal(se.last, "scan-empty");
  let out = s; while (out.left > 0) out = act(at(out, out.open.findIndex((o, k) => !o && !out.flag[k] && out.mines[k])), {t: "scan"});
  const more = at(out, out.open.findIndex((o, k) => !o && !out.flag[k])); assert.equal(act(more, {t: "scan"}), more, "no scans left");
  const z = fresh(); assert.equal(act(z, {t: "scan"}), z, "nothing to scan before the first room");
  // opening round a number: flag every anomaly round an open numbered room, then open on it
  const num = s.open.findIndex((o, k) => o && count(s, k) > 0 && around(s, k).some(j => !s.open[j] && !s.mines[j]));
  if (num >= 0) {
    let c = at(s, num); assert.equal(act(c, {t: "open"}), c, "not until its number is flagged");
    for (const j of around(s, num)) if (s.mines[j]) c = act(at(c, j), {t: "flag"});
    c = act(at(c, num), {t: "open"}); assert.ok(around(s, num).every(j => c.open[j] || c.mines[j])); assert.equal(c.over === "anomaly", false);
    let w = act(at(s, around(s, num).find(j => !s.open[j] && !s.mines[j])), {t: "flag"});          // a wrong flag, and the count made up with it
    const mines = around(s, num).filter(j => s.mines[j]); for (const j of mines.slice(1)) w = act(at(w, j), {t: "flag"});
    w = act(at(w, num), {t: "open"}); assert.equal(w.over, "anomaly", "a wrong flag opens the anomaly");
  }
});

test("the cursor stays on the floor; bad input changes nothing and the state given is never changed", () => {
  const s = fresh(1, 3);
  for (const bad of [null, undefined, 3, "open", {}, {t: "win"}, {t: "clear"}, {t: "move"}, {t: "move", dx: 2, dy: 0}, {t: "move", dx: 1, dy: 1}, {t: "move", dx: 0, dy: 0}, {t: "at", x: -1, y: 0}, {t: "at", x: 0.5, y: 0}, {t: "at", x: 99, y: 0}, {t: "at", x: s.cx, y: s.cy}]) assert.equal(act(s, bad), s);
  let c = s; for (let i = 0; i < 20; i++) c = act(c, {t: "move", dx: -1, dy: 0}); assert.equal(c.cx, 0); assert.equal(act(c, {t: "move", dx: -1, dy: 0}), c);
  for (let i = 0; i < 20; i++) c = act(c, {t: "move", dx: 0, dy: 1}); assert.equal(c.cy, s.h - 1); assert.equal(act(c, {t: "move", dx: 0, dy: 1}), c);
  const frozen = JSON.stringify(s); act(s, {t: "open"}); act(s, {t: "flag"}); assert.equal(JSON.stringify(s), frozen);
  const o = act(s, {t: "open"}); assert.equal(act(o, {t: "flag"}), o, "an open room takes no flag");
});
