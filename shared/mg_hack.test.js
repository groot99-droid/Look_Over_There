import test from "node:test";
import assert from "node:assert/strict";
import {LINES, TRACE_STEPS, DIRS, config, start, act, result, solve, stepFrom, traceMove} from "./mg_hack.js";
import {rngFrom} from "./minigames.js";

const fresh = (level = 1, seed = 1) => start(rngFrom(seed), level);
const input = m => m === "wait" ? {t: "wait"} : {t: "move", d: m};
// play the route the search finds from where the game stands
function win(s) { for (const m of solve(s, s.you, s.trace, s.core)) s = act(s, input(m)); return s; }
// a move that gets a line dropped: found by trying every sequence of up to `depth` inputs
function loseLine(s, depth = 8) {
  let frontier = [s];
  for (let d = 0; d < depth; d++) { const next = []; for (const f of frontier) for (const m of [...Object.keys(DIRS), "wait"]) { const n = act(f, input(m)); if (n === f || n.over === "in") continue; if (n.lines < s.lines) return n; next.push(n); } frontier = next.slice(0, 4000); }
  return null;
}
const all = {w: 3, h: 3, open: [6, 14, 12, 7, 15, 13, 3, 11, 9]};          // a 3 x 3 board with every link open

test("the level sets the board, and it gets bigger and longer with it", () => {
  for (let l = 2; l <= 5; l++) { const a = config(l - 1), b = config(l); assert.ok(b.w * b.h > a.w * a.h && b.lo > a.lo && b.hi > a.hi && b.lead > a.lead, "level " + l); }
  for (const [bad, want] of [[0, 1], [9, 5], ["x", 1], [undefined, 1], [2.6, 3], [NaN, 1]]) assert.equal(config(bad), config(want));
  for (let l = 1; l <= 5; l++) { const s = fresh(l), c = config(l); assert.equal(s.level, l); assert.equal(s.w, c.w); assert.equal(s.h, c.h); assert.equal(s.lines, LINES); assert.equal(s.open.length, c.w * c.h); }
  const avg = l => { let t = 0; for (let seed = 1; seed <= 40; seed++) t += fresh(l, seed).best; return t / 40; };
  const a = [1, 2, 3, 4, 5].map(avg); for (let l = 1; l < 5; l++) assert.ok(a[l] > a[l - 1] + 1, "the route is longer at level " + (l + 1) + ": " + a);
});

test("a start is seeded, JSON-able and well formed: three different nodes, links that agree from both ends", () => {
  assert.deepEqual(fresh(3, 42), fresh(3, 42)); assert.notDeepEqual(fresh(3, 42), fresh(3, 43));
  for (let seed = 1; seed <= 120; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed), n = s.w * s.h;
    assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
    assert.equal(new Set([s.you, s.trace, s.core]).size, 3); for (const v of [s.you, s.trace, s.core]) assert.ok(Number.isInteger(v) && v >= 0 && v < n);
    for (let i = 0; i < n; i++) for (const [d, back] of [["right", "left"], ["down", "up"], ["left", "right"], ["up", "down"]]) { const j = stepFrom(s, i, d); if (j >= 0) { assert.ok(j < n); assert.equal(stepFrom(s, j, back), i); } }
    assert.deepEqual(s.home, {you: s.you, trace: s.trace}); assert.equal(s.limit, s.best * 2 + 4); assert.equal(result(s), null);
  }
});

test("every level can be won at every seed tried, in exactly `best` steps, and from level 2 the plain shortest path is not the answer", () => {
  for (let seed = 1; seed <= 120; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed), c = config(l), path = solve(s, s.you, s.trace, s.core), plain = solve(s, s.you, s.trace, s.core, false);
    assert.equal(path.length, s.best); assert.ok(s.best >= c.lo && s.best <= c.hi, `level ${l} seed ${seed}: ${s.best}`);
    assert.ok(path.length - plain.length >= c.lead);
    const e = win(s), r = result(e);
    assert.equal(e.over, "in", `level ${l} seed ${seed}`); assert.equal(e.you, e.core); assert.equal(e.moves, s.best); assert.deepEqual(r, {won: true, score: 1});
  }
});

test("the trace is a program: sideways first, then up or down, two steps, and a cut link stops it", () => {
  assert.equal(TRACE_STEPS, 2);
  assert.equal(traceMove(all, 8, 0), 6, "two steps sideways");
  assert.equal(traceMove(all, 8, 3), 6); assert.equal(traceMove(all, 7, 0), 3, "one sideways, then up");
  assert.equal(traceMove(all, 6, 0), 0, "same column: straight up"); assert.equal(traceMove(all, 1, 0), 0, "it stops when it has you");
  const cut = {w: 3, h: 3, open: [...all.open]};          // the links 3-4 and 6-7 are cut
  cut.open[3] &= ~2; cut.open[4] &= ~8; cut.open[6] &= ~2; cut.open[7] &= ~8;
  assert.equal(stepFrom(cut, 4, "left"), -1); assert.equal(traceMove(cut, 4, 3), 4, "sideways is cut and it is on your row: it stands still");
  assert.equal(traceMove(cut, 7, 0), 1, "sideways is cut: it goes up, twice");
  assert.equal(stepFrom(all, 0, "up"), -1); assert.equal(stepFrom(all, 2, "right"), -1); assert.equal(stepFrom(all, 4, "nowhere"), -1);
});

test("a caught line sets the board back; the third loses, with nothing", () => {
  for (let seed = 1; seed <= 30; seed++) for (const l of [2, 4]) {
    const s = fresh(l, seed); let n = loseLine(s);
    assert.ok(n, `level ${l} seed ${seed}: the trace can catch you`);
    assert.equal(n.lines, LINES - 1); assert.ok(n.last === "caught" || n.last === "spent"); assert.equal(n.you, s.home.you); assert.equal(n.trace, s.home.trace); assert.equal(n.moves, 0); assert.equal(result(n), null);
    n = loseLine(n); n = loseLine(n);
    assert.equal(n.over, "lines"); assert.equal(n.lines, 0); assert.deepEqual(result(n), {won: false, score: 0});
    assert.equal(act(n, {t: "wait"}), n); assert.equal(act(n, {t: "move", d: "up"}), n, "nothing moves once it is over");
  }
});

test("a line lasts `limit` steps: standing still spends it", () => {
  const s = {...fresh(1, 1), w: 3, h: 3, open: [4, 0, 0, 5, 0, 0, 1, 0, 0], you: 0, trace: 8, core: 2, home: {you: 0, trace: 8}, best: 2, limit: 4};          // a column, the trace walled off
  let n = s; for (let i = 0; i < 3; i++) n = act(n, {t: "wait"});
  assert.equal(n.moves, 3); assert.equal(n.lines, LINES); assert.equal(n.last, "wait");
  n = act(n, {t: "wait"}); assert.equal(n.last, "spent"); assert.equal(n.lines, LINES - 1); assert.equal(n.moves, 0);
  for (let i = 0; i < 8; i++) n = act(n, {t: "wait"});
  assert.equal(n.over, "lines");
});

test("reset costs the line, and only once you have moved; a tap steps to a linked neighbour or waits", () => {
  const s = fresh(3, 7); assert.equal(act(s, {t: "reset"}), s);
  const path = solve(s, s.you, s.trace, s.core), a = act(s, input(path[0]));
  assert.equal(a.moves, 1); const r = act(a, {t: "reset"}); assert.equal(r.lines, LINES - 1); assert.equal(r.last, "reset"); assert.equal(r.you, s.you); assert.equal(r.moves, 0);
  assert.deepEqual(act(s, {t: "cell", i: s.you}), act(s, {t: "wait"}));
  for (const d of Object.keys(DIRS)) { const j = stepFrom(s, s.you, d); if (j >= 0) assert.deepEqual(act(s, {t: "cell", i: j}), act(s, {t: "move", d})); }
  const far = [...Array(s.w * s.h).keys()].find(i => i !== s.you && !Object.keys(DIRS).some(d => stepFrom(s, s.you, d) === i));
  assert.equal(act(s, {t: "cell", i: far}), s, "a node you are not linked to");
});

test("the score: the shortest route on the first line is 1; a lost line and a detour cost", () => {
  const s = fresh(2, 5), clean = result(win(s));
  const rough = result(win(loseLine(s))); assert.ok(rough.won && rough.score < clean.score);
  for (const r of [clean, rough]) assert.ok(r.won && r.score > 0 && r.score <= 1);
  assert.equal(clean.score, 1);
  let found = false;
  for (let seed = 1; seed <= 40 && !found; seed++) { const g = fresh(3, seed), w = act(g, {t: "wait"}); if (w.lines !== LINES || !solve(w, w.you, w.trace, w.core)) continue; const e = win(w); if (e.moves > g.best) { assert.ok(result(e).score < 1); found = true; } }
  assert.ok(found, "a longer route scores less");
});

test("the board that stands in when the search finds nothing is itself a fair game", () => {
  const s = start(() => 0, 5);          // an rng that only ever says 0 makes no board the search accepts
  assert.equal(s.w, 4); assert.equal(s.best, 3); assert.equal(solve(s, s.you, s.trace, s.core).length, 3); assert.equal(win(s).over, "in");
  assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
});

test("inputs are never trusted and the state is never mutated", () => {
  const s = fresh(3, 9), frozen = JSON.stringify(s);
  const wall = Object.keys(DIRS).find(d => stepFrom(s, s.you, d) < 0);
  for (const bad of [null, undefined, "wait", 7, {}, {t: "win"}, {t: "in"}, {won: true}, {t: "move"}, {t: "move", d: "north"}, {t: "move", d: 1}, {t: "move", d: "constructor"}, {t: "cell"}, {t: "cell", i: -1}, {t: "cell", i: 999}, {t: "cell", i: 0.5}, {t: "reset"}, ...(wall ? [{t: "move", d: wall}] : [])])
    assert.equal(act(s, bad), s, JSON.stringify(bad));
  assert.notEqual(act(s, {t: "wait"}), s);
  for (const d of Object.keys(DIRS)) act(s, {t: "move", d});
  assert.equal(JSON.stringify(s), frozen);
  assert.equal(act(null, {t: "wait"}), null); assert.equal(result(null), null); assert.equal(result({}), null);
});
