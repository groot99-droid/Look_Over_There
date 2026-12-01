import test from "node:test";
import assert from "node:assert/strict";
import {BALLS, LANES, COOLDOWN, QUICKEN, config, start, act, tick, result, due} from "./mg_rally.js";
import {rngFrom} from "./minigames.js";

const fresh = (level = 1, seed = 1) => start(rngFrom(seed), level);
const DT = 0.01;
const goTo = (s, lane) => { while (s.lane !== lane) s = act(s, {t: "move", d: lane > s.lane ? 1 : -1}); return s; };
// return one ball the way a person can: serve if needed, walk to the lane, wait until it is within `slack` of arriving, swing
function ret(s, slack = 0.02) {
  if (s.phase === "serve") s = act(s, {t: "swing"});
  s = goTo(s, s.lanes[s.k]);
  for (let i = 0; i < 5000 && !(s.phase === "in" && due(s) <= slack); i++) s = tick(s, DT);
  return act(s, {t: "swing"});
}
const letPass = s => { if (s.phase === "serve") s = act(s, {t: "swing"}); const b = s.balls; for (let i = 0; i < 5000 && s.balls === b; i++) s = tick(s, DT); return s; };

test("the level quickens the ball, narrows the window and lengthens the rally; odd levels are clamped", () => {
  for (let l = 2; l <= 5; l++) { const a = config(l - 1), b = config(l); assert.ok(b.leg < a.leg && b.win < a.win && b.goal > a.goal, "level " + l); }
  for (const [bad, want] of [[0, 1], [9, 5], ["x", 1], [undefined, 1], [2.6, 3]]) assert.equal(config(bad).level, want);
  assert.equal(fresh(4).goal, 16); assert.equal(fresh(4).level, 4);
});

test("a start is seeded and JSON-able; the lanes are on the court and never three the same running", () => {
  assert.deepEqual(fresh(3, 42), fresh(3, 42)); assert.notDeepEqual(fresh(3, 42).lanes, fresh(3, 43).lanes);
  for (let seed = 1; seed <= 200; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed); assert.deepEqual(JSON.parse(JSON.stringify(s)), s); assert.equal(result(s), null);
    assert.equal(s.lanes.length, s.goal + BALLS); assert.equal(s.balls, BALLS); assert.equal(s.phase, "serve");
    s.lanes.forEach((x, i) => { assert.ok(Number.isInteger(x) && x >= 0 && x < LANES); if (i >= 2) assert.ok(!(x === s.lanes[i - 1] && x === s.lanes[i - 2])); });
  }
});

test("every level can be won by standing in the lane and swinging on time, at every seed tried", () => {
  for (let seed = 1; seed <= 40; seed++) for (let l = 1; l <= 5; l++) {
    let s = fresh(l, seed); for (let i = 0; i < 60 && !s.over; i++) s = ret(s);
    assert.equal(s.over, "won", `level ${l} seed ${seed}`); assert.equal(s.hits, s.goal); assert.equal(s.balls, BALLS);
    assert.deepEqual(result(s), {won: true, score: 1}, "every return clean, no ball lost");
  }
});

test("a rally: nothing moves before the serve, the ball goes out and comes in, a return sends it out again a little quicker", () => {
  let s = fresh(2, 5); assert.equal(tick(s, 0.2), s); assert.equal(due(s), null);
  s = act(s, {t: "swing"}); assert.equal(s.phase, "out"); assert.equal(s.last, "serve"); assert.equal(due(s), null);
  for (let i = 0; i < 500 && s.phase === "out"; i++) s = tick(s, DT);
  assert.equal(s.phase, "in"); assert.ok(due(s) > s.leg - 0.05);
  const leg = s.leg; s = ret(s); assert.equal(s.hits, 1); assert.equal(s.phase, "out"); assert.equal(s.k, 1); assert.ok(Math.abs(s.leg - leg * QUICKEN) < 1e-3); assert.equal(s.last, "clean");
  s = ret(s, s.win * 0.8); assert.equal(s.last, "hit", "inside the window but not clean"); assert.equal(s.clean, 1); assert.equal(s.hits, 2);
});

test("a whiff: too early, or in the wrong lane, and the racket is slow to come back", () => {
  let s = act(fresh(1, 5), {t: "swing"}); for (let i = 0; i < 500 && s.phase === "out"; i++) s = tick(s, DT);
  const early = act(goTo(s, s.lanes[s.k]), {t: "swing"}); assert.equal(early.last, "whiff"); assert.equal(early.cool, COOLDOWN); assert.equal(early.hits, 0);
  assert.equal(act(early, {t: "swing"}), early, "no second swing during the cooldown");
  let w = early; for (let i = 0; i < 40; i++) w = tick(w, DT); assert.equal(w.cool, 0);
  let wrong = goTo(s, (s.lanes[s.k] + 1) % LANES); for (let i = 0; i < 5000 && due(wrong) > 0.01; i++) wrong = tick(wrong, DT);
  wrong = act(wrong, {t: "swing"}); assert.equal(wrong.last, "whiff"); assert.equal(wrong.hits, 0);
});

test("it can be lost: three balls past you; a ball past is a new serve; a loss scores a little for the returns made", () => {
  let s = letPass(fresh(1, 3)); assert.equal(s.balls, BALLS - 1); assert.equal(s.phase, "serve"); assert.equal(s.last, "miss"); assert.equal(s.k, 1); assert.equal(result(s), null);
  s = letPass(letPass(s)); assert.equal(s.over, "lost"); assert.deepEqual(result(s), {won: false, score: 0});
  assert.equal(act(s, {t: "swing"}), s); assert.equal(tick(s, 1), s, "nothing moves once it is over");
  let t = fresh(1, 3); for (let i = 0; i < 5; i++) t = ret(t); t = letPass(letPass(letPass(t)));
  assert.deepEqual(result(t), {won: false, score: 0.15});
  let u = letPass(fresh(1, 3)); for (let i = 0; i < 60 && !u.over; i++) u = ret(u);
  assert.equal(u.over, "won"); assert.deepEqual(result(u), {won: true, score: 0.85}, "a ball lost costs");
});

test("inputs are never trusted and the state is never mutated", () => {
  const s = tick(act(fresh(2, 9), {t: "swing"}), 0.1), frozen = JSON.stringify(s);
  for (const bad of [null, undefined, "swing", 7, {}, {t: "win"}, {t: "hit"}, {won: true}, {t: "move"}, {t: "move", d: 2}, {t: "lane", i: -1}, {t: "lane", i: 3}, {t: "lane", i: 0.5}, {t: "lane", i: 1}])
    assert.equal(act(s, bad), s, JSON.stringify(bad));
  for (const ok of [{t: "move", d: 1}, {t: "move", d: -1}, {t: "lane", i: 0}, {t: "swing"}]) assert.notEqual(act(s, ok), s);
  tick(s, 0.1); assert.equal(JSON.stringify(s), frozen);
  assert.equal(act(act(s, {t: "lane", i: 2}), {t: "move", d: 1}).lane, 2, "the court has an edge");
  for (const z of [0, -1, NaN]) assert.equal(tick(s, z), s);
  assert.equal(tick(s, 60).u, 0.35, "one step never takes more than a quarter of a second");
  assert.equal(act(null, {t: "swing"}), null); assert.equal(result(null), null);
});
