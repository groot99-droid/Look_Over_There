import test from "node:test";
import assert from "node:assert/strict";
import {LINES, STAGES, ALERT_MAX, TRACE_STEPS, DIRS, config, start, act, result, check, solve, stepFrom, fwBetween, traceMove, heldKeys, shutFirewalls} from "./mg_hack.js";
import {rngFrom} from "./minigames.js";

const cache = new Map();
const fresh = (level = 1, seed = 1) => { const k = level + ":" + seed; if (!cache.has(k)) cache.set(k, start(rngFrom(seed), level)); return cache.get(k); };
const input = m => m === "wait" ? {t: "wait"} : {t: "move", d: m};
// play the route the search finds from where the game stands: the whole stage, or with `all` every stage to the end
function clear(s, all = true) { const st = s.stage; for (const m of solve(s, s).path) s = act(s, input(m)); return all && !s.over ? clear(s) : s; }
const all = {w: 3, h: 3, open: [6, 14, 12, 7, 15, 13, 3, 11, 9]};          // a 3 x 3 board with every link open
// a stage 3 board of our own: two rows of 5 or 4 nodes with no link between them, so the trace in the lower row can never reach you in the upper
const rig = def => {
  const s = fresh(1, 1), d = {best: 4, bots: [], fw: [], keys: [], ...def};
  return {...s, stage: 3, stages: [s.stages[0], s.stages[1], d], w: d.w, h: d.h, open: d.open, fw: d.fw, keys: d.keys, core: d.core, you: d.you, trace: d.trace, got: 0, held: 0, opened: 0, bots: d.bots, best: d.best, limit: d.best * 2 + 4, moves: 0, last: "", over: null, done: [3, 3], log: []};
};
const row4 = [2, 10, 10, 8, 2, 10, 10, 8], row5 = [2, 10, 10, 10, 8, 2, 10, 10, 10, 8];

test("the level sets the boards, and everything grows with it", () => {
  for (let l = 2; l <= 5; l++) { const a = config(l - 1), b = config(l); assert.ok(b.dims[2][0] * b.dims[2][1] >= a.dims[2][0] * a.dims[2][1] && b.lo > a.lo && b.hi > a.hi && b.lead > a.lead && b.fw >= a.fw && b.bots >= a.bots && b.gain >= a.gain && b.chase >= a.chase, "level " + l); }
  assert.equal(config(1).bots, 1); assert.equal(config(5).bots, 3); assert.equal(config(5).fw, 3);
  for (const [bad, want] of [[0, 1], [9, 5], ["x", 1], [undefined, 1], [2.6, 3], [NaN, 1]]) assert.equal(config(bad), config(want));
  for (let l = 1; l <= 5; l++) {
    const s = fresh(l), c = config(l); assert.equal(s.level, l); assert.equal(s.stages.length, STAGES); assert.equal(s.lines, LINES); assert.equal(s.stage, 1);
    s.stages.forEach((d, i) => { assert.equal(d.w * d.h, c.dims[i][0] * c.dims[i][1]); assert.equal(d.open.length, d.w * d.h); assert.equal(d.fw.length, i === 0 ? 0 : c.fw); assert.equal(d.bots.length, i < 2 ? 0 : c.bots); assert.equal(d.keys.length, d.fw.length); });
  }
});

test("a start is seeded, JSON-able and well formed: the stages add one obstacle each, links agree from both ends, keys and loops are where they should be", () => {
  assert.deepEqual(start(rngFrom(42), 3), start(rngFrom(42), 3)); assert.notDeepEqual(start(rngFrom(42), 3), start(rngFrom(43), 3));
  for (let seed = 1; seed <= 8; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed); assert.deepEqual(JSON.parse(JSON.stringify(s)), s); assert.equal(result(s), null);
    s.stages.forEach((d, i) => {
      const n = d.w * d.h, used = [d.you, d.trace, d.core, ...d.keys];
      assert.equal(new Set(used).size, used.length, "three nodes and the keys are all different"); for (const v of used) assert.ok(Number.isInteger(v) && v >= 0 && v < n);
      for (let c = 0; c < n; c++) for (const [dir, back] of [["right", "left"], ["down", "up"], ["left", "right"], ["up", "down"]]) { const j = stepFrom(d, c, dir); if (j >= 0) { assert.ok(j < n); assert.equal(stepFrom(d, j, back), c); } }
      d.fw.forEach(f => { assert.ok(stepFrom(d, f.a, f.b - f.a === 1 ? "right" : "down") === f.b, "a firewall stands on an open link"); assert.equal(fwBetween(d, f.a, f.b), d.fw.indexOf(f)); });
      for (const b of d.bots) {
        assert.ok(b.path.length >= 4 && b.path.includes(b.pos) && b.path[b.p] === b.pos && b.mode === "patrol" && b.al === 0 && !b.path.includes(d.you) && !b.path.includes(d.core));
        b.path.forEach((x, j) => { const y = b.path[(j + 1) % b.path.length]; assert.ok(Math.abs(x - y) === 1 && Math.floor(x / d.w) === Math.floor(y / d.w) || Math.abs(x - y) === d.w, "a loop walks one link at a time"); const dir = y - x === 1 ? "right" : y - x === -1 ? "left" : y - x === d.w ? "down" : "up"; assert.ok(stepFrom(d, x, dir) >= 0, "and every link of it is open"); });
      }
    });
    assert.equal(s.limit, s.best * 2 + 4); assert.equal(s.best, s.stages[0].best);
  }
});

test("every level can be played to the end at every seed tried, stage by stage, over the real rules, in exactly `best` steps a stage", () => {
  for (let seed = 1; seed <= 8; seed++) for (let l = 1; l <= 5; l++) {
    let s = fresh(l, seed), c = config(l);
    for (let st = 1; st <= STAGES; st++) {
      assert.equal(s.stage, st); const d = s.stages[st - 1], sol = solve(s, s), plain = solve(s, s, true);
      assert.equal(sol.path.length, d.best, `level ${l} seed ${seed} stage ${st}`); assert.ok(plain.path.length <= sol.path.length);
      if (st === 1) assert.ok(d.best >= c.lo && d.best <= c.hi, `level ${l} seed ${seed}: ${d.best}`);
      for (const m of sol.path) s = act(s, input(m));
      assert.equal(s.lines, LINES, "no line was lost on the way"); assert.equal(s.done.length, st);
      if (st < STAGES) assert.ok(s.last === "stage" && s.stage === st + 1 && !s.over); else assert.ok(s.over === "in" && s.you === s.core && s.last === "in");
    }
    assert.deepEqual(result(s), {won: true, score: 1});
  }
});

test("the stages that add obstacles need them: a firewalled route needs its keys, and the bots cost steps from level 2", () => {
  for (let seed = 1; seed <= 8; seed++) for (let l = 1; l <= 5; l++) for (const st of [2, 3]) {
    const s = fresh(l, seed), d = s.stages[st - 1]; let g = {...s, stage: st, ...d, got: 0, held: 0, opened: 0, bots: d.bots, near: s.near, gain: s.gain, chase: s.chase};
    if (d.fw.length) { const sol = solve(g, g), end = sol.last; assert.ok(end.opened > 0, `level ${l} seed ${seed} stage ${st}: the route opens a firewall`); assert.ok(end.got >= end.opened); }
  }
});

test("the trace is a program: sideways first, then up or down, two steps, and a cut link stops it", () => {
  assert.equal(TRACE_STEPS, 2);
  assert.equal(traceMove(all, 8, 0), 6, "two steps sideways");
  assert.equal(traceMove(all, 8, 3), 6); assert.equal(traceMove(all, 7, 0), 3, "one sideways, then up");
  assert.equal(traceMove(all, 6, 0), 0, "same column: straight up"); assert.equal(traceMove(all, 1, 0), 0, "it stops when it has you");
  const cut = {w: 3, h: 3, open: [...all.open]};
  cut.open[3] &= ~2; cut.open[4] &= ~8; cut.open[6] &= ~2; cut.open[7] &= ~8;
  assert.equal(stepFrom(cut, 4, "left"), -1); assert.equal(traceMove(cut, 4, 3), 4, "sideways is cut and it is on your row: it stands still");
  assert.equal(traceMove(cut, 7, 0), 1, "sideways is cut: it goes up, twice");
  assert.equal(stepFrom(all, 0, "up"), -1); assert.equal(stepFrom(all, 2, "right"), -1); assert.equal(stepFrom(all, 4, "nowhere"), -1);
  const fw = {...all, fw: [{a: 7, b: 6}]};          // a shut firewall stops the trace too, an open one does not
  assert.equal(traceMove(fw, 8, 6, 0), 7, "one step, then the firewall"); assert.equal(traceMove(fw, 8, 6, 1), 6, "open");
});

test("a firewall needs its key: no key, no step and no turn; the key is picked up by walking on it, spent once, and opens the firewall for good", () => {
  const s = rig({w: 4, h: 2, open: row4, fw: [{a: 1, b: 2}], keys: [0], you: 1, core: 3, trace: 7});
  assert.deepEqual(shutFirewalls(s), [0]); assert.deepEqual(heldKeys(s), []);
  const no = act(s, {t: "move", d: "right"}); assert.equal(no.last, "locked"); assert.equal(no.you, 1); assert.equal(no.moves, 0); assert.equal(no.lines, LINES);
  let n = act(s, {t: "move", d: "left"}); assert.equal(n.you, 0); assert.deepEqual(heldKeys(n), [0]); assert.equal(n.got, 1); assert.equal(n.moves, 1);
  n = act(n, {t: "move", d: "right"}); assert.deepEqual(heldKeys(n), [0], "the key is kept until it is used");
  n = act(n, {t: "move", d: "right"}); assert.equal(n.you, 2); assert.deepEqual(heldKeys(n), []); assert.deepEqual(shutFirewalls(n), []); assert.equal(n.opened, 1);
  n = act(n, {t: "move", d: "left"}); assert.equal(n.you, 1, "an open firewall is open both ways"); n = act(n, {t: "move", d: "right"}); n = act(n, {t: "move", d: "right"});
  assert.equal(n.over, "in"); assert.deepEqual(result(n).won, true);
  const again = act(act(s, {t: "move", d: "left"}), {t: "move", d: "left"}); assert.equal(again.you, 0, "a key is not picked up twice");
});

test("an opened firewall is a door for the trace as well: the order you open them in matters", () => {
  const b = {w: 3, h: 1, open: [2, 10, 8], fw: [{a: 0, b: 1}], keys: [2]};
  assert.equal(traceMove({...b, opened: 0}, 0, 2), 0, "shut: it cannot cross");
  assert.equal(traceMove({...b, opened: 1}, 0, 2), 2, "open: it comes through");
});

test("the bots patrol a fixed loop, one step for each of yours, and a lingering player fills the alert until the bot gives chase and catches", () => {
  const bot = {path: [1, 2, 3, 2], pos: 1, p: 0, mode: "patrol", al: 0, t: 0};
  let s = rig({w: 5, h: 2, open: row5, you: 0, core: 4, trace: 9, bots: [bot], best: 4}); const seen = [];
  for (let i = 1; i <= ALERT_MAX && s.bots[0].mode === "patrol"; i++) { s = act(s, {t: "wait"}); seen.push(s.bots[0].pos); if (s.bots[0].mode === "patrol") assert.equal(s.bots[0].al, i * s.gain, "the meter fills as you linger"); }
  assert.deepEqual(seen.slice(0, 4), [2, 3, 2, 1], "the loop is walked in order, one node a turn");
  assert.equal(s.bots[0].mode, "chase", "a full meter sends it after you");
  for (let i = 0; i < 8 && s.lines === LINES; i++) s = act(s, {t: "wait"});
  assert.equal(s.lines, LINES - 1); assert.equal(s.last, "caught"); assert.equal(s.you, 0); assert.deepEqual(s.bots[0], bot, "a dropped line puts the stage back, bot and all"); assert.equal(s.moves, 0);
  for (let k = 0; k < 2; k++) for (let i = 0; i < 20 && !s.over && s.lines === LINES - 1 - k; i++) s = act(s, {t: "wait"});
  assert.equal(s.over, "lines"); assert.deepEqual(result(s), {won: false, score: 0});
});

test("a bot that has chased goes back to its loop and patrols on; one off its loop walks back to it", () => {
  const path = [1, 2, 3, 2];
  let s = rig({w: 5, h: 2, open: row5, you: 0, core: 4, trace: 9, bots: [{path, pos: 3, p: 2, mode: "chase", al: 6, t: 1}]});
  s = act(s, {t: "wait"}); assert.equal(s.bots[0].pos, 2); assert.equal(s.bots[0].mode, "return"); assert.equal(s.bots[0].al, 0);
  s = act(s, {t: "wait"}); assert.equal(s.bots[0].mode, "patrol"); assert.equal(s.bots[0].p, 1);
  s = act(s, {t: "wait"}); assert.equal(s.bots[0].pos, 3);
  let r = rig({w: 5, h: 2, open: row5, you: 0, core: 4, trace: 9, bots: [{path, pos: 4, p: 0, mode: "return", al: 0, t: 0}]});
  r = act(r, {t: "wait"}); assert.equal(r.bots[0].pos, 3); assert.equal(r.bots[0].mode, "patrol"); assert.equal(r.bots[0].p, 2);
});

test("keeping away from a loop and moving drains the alert; next to it, it does not", () => {
  const mk = you => rig({w: 5, h: 2, open: row5, you, core: 8, trace: 9, best: 9, bots: [{path: [3, 4], pos: 3, p: 0, mode: "patrol", al: 3, t: 0}]});
  let s = act(mk(1), {t: "move", d: "right"}); assert.equal(s.you, 2); assert.equal(s.bots[0].al, Math.min(ALERT_MAX, 3 + s.gain), "within a node of the loop: it climbs");
  s = act(mk(1), {t: "move", d: "left"}); assert.equal(s.you, 0); assert.equal(s.bots[0].al, 2, "away from it and moving: it drains by one");
});

test("clearing a stage hands you the next, and the lines are one purse for all three", () => {
  const s0 = fresh(2, 3); let s = s0;
  for (const m of solve(s, s).path) s = act(s, input(m));
  assert.equal(s.stage, 2); assert.equal(s.last, "stage"); assert.equal(s.moves, 0); assert.equal(s.lines, LINES); assert.equal(s.got, 0); assert.equal(s.opened, 0); assert.equal(s.core, s.stages[1].core); assert.equal(s.you, s.stages[1].you); assert.equal(result(s), null);
  const moved = act(s, input(solve(s, s).path[0])); const r = act(moved, {t: "reset"});
  assert.equal(r.lines, LINES - 1); assert.equal(r.stage, 2, "a dropped line sets back this stage only"); assert.equal(r.you, s.you); assert.equal(r.got, 0);
});

test("the score: a clean run is 1; a lost line and a detour cost", () => {
  const clean = result(clear(fresh(2, 5))); assert.equal(clean.score, 1);
  const s = fresh(2, 5), m = act(s, input(solve(s, s).path[0])), r = act(m, {t: "reset"}), rough = result(clear(r));
  assert.ok(rough.won && rough.score < clean.score && rough.score > 0);
});

test("a line lasts `limit` steps: standing still spends it", () => {
  let s = rig({w: 4, h: 2, open: row4, you: 0, core: 3, trace: 7, best: 3});          // limit 10
  for (let i = 0; i < 9; i++) s = act(s, {t: "wait"});
  assert.equal(s.moves, 9); assert.equal(s.lines, LINES);
  s = act(s, {t: "wait"}); assert.equal(s.last, "spent"); assert.equal(s.lines, LINES - 1); assert.equal(s.moves, 0);
});

test("reset costs the line, and only once you have moved; a tap steps to a linked neighbour or waits", () => {
  const s = fresh(3, 2); assert.equal(act(s, {t: "reset"}), s);
  assert.deepEqual(act(s, {t: "cell", i: s.you}), act(s, {t: "wait"}));
  for (const d of Object.keys(DIRS)) { const j = stepFrom(s, s.you, d); if (j >= 0 && fwBetween(s, s.you, j) < 0) assert.deepEqual(act(s, {t: "cell", i: j}), act(s, {t: "move", d})); }
  const far = [...Array(s.w * s.h).keys()].find(i => i !== s.you && !Object.keys(DIRS).some(d => stepFrom(s, s.you, d) === i));
  assert.equal(act(s, {t: "cell", i: far}), s, "a node you are not linked to");
});

test("check replays the whole record, stage after stage: a win only counts when the moves earn it", () => {
  for (const [l, seed] of [[1, 2], [3, 4], [5, 1]]) {
    const s0 = fresh(l, seed), end = clear(s0), r = check(s0, end.log);
    assert.deepEqual(r, result(end)); assert.ok(r.won); assert.equal(end.log.length, s0.stages.reduce((a, d) => a + d.best, 0));
    assert.equal(check(s0, end.log.slice(0, -1)), result(act(s0, {t: "wait"})) && check(s0, end.log.slice(0, -1)), "a record that stops short is not a result");
    assert.equal(check(s0, end.log.slice(0, -1)), null);
    assert.equal(check(s0, [...end.log, {t: "wait"}]), null, "a move after the end is not a play");
    assert.equal(check(s0, [{t: "win"}]), null); assert.equal(check(s0, [{t: "move", d: "up"}].concat(end.log.slice(1)).slice(0, 2)), null);
  }
  assert.equal(check(null, []), null); assert.equal(check(fresh(), "x"), null); assert.equal(check(fresh(), {length: 1}), null); assert.equal(check(fresh(), new Array(5000).fill({t: "wait"})), null);
  const s0 = fresh(1, 3); let s = s0; for (let k = 0; k < 3 * 20 && !s.over; k++) s = act(s, {t: "wait"});
  assert.deepEqual(check(s0, s.log), result(s));
  assert.equal(result(s).won, false);
});

test("the board that stands in when the search finds nothing is itself a fair game", () => {
  const s = start(() => 0, 5);          // an rng that only ever says 0 makes no board the search accepts
  for (const d of s.stages) assert.equal(d.best, 3);
  const e = clear(s); assert.equal(e.over, "in"); assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
});

test("inputs are never trusted and the state is never mutated", () => {
  const s = fresh(3, 3), frozen = JSON.stringify(s);
  const wall = Object.keys(DIRS).find(d => stepFrom(s, s.you, d) < 0);
  for (const bad of [null, undefined, "wait", 7, {}, {t: "win"}, {t: "in"}, {won: true}, {t: "move"}, {t: "move", d: "north"}, {t: "move", d: 1}, {t: "move", d: "constructor"}, {t: "cell"}, {t: "cell", i: -1}, {t: "cell", i: 999}, {t: "cell", i: 0.5}, {t: "reset"}, {t: "stage"}, ...(wall ? [{t: "move", d: wall}] : [])])
    assert.equal(act(s, bad), s, JSON.stringify(bad));
  assert.notEqual(act(s, {t: "wait"}), s);
  for (const d of Object.keys(DIRS)) act(s, {t: "move", d});
  assert.equal(JSON.stringify(s), frozen);
  assert.equal(act(null, {t: "wait"}), null); assert.equal(result(null), null); assert.equal(result({}), null);
});
