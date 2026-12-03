import test from "node:test";
import assert from "node:assert/strict";
import {PERFECT, STUN, FAR, GAIN, config, start, act, tick, result, need, canReach} from "./mg_pg_monkey_bars.js";
import {rngFrom} from "./minigames.js";

const fresh = (level = 1, seed = 1) => start(rngFrom(seed), level);
const REACH = {t: "reach"};
// play it the way a person can: wait for the swing to come far enough forward (or to its top), then reach
function waitFor(s, at) { for (let i = 0; i < 4000 && !s.over && s.swing < at; i++) s = tick(s, 0.01); return s; }
function cross(s, top = false) { for (let g = 0; g < 100 && !result(s); g++) { s = waitFor(s, top ? PERFECT : need(s)); if (!s.over) s = act(s, REACH); } return s; }

test("the level sets the rungs, and every setting gets harder with it", () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(l => config(l).rungs), [18, 21, 24, 27, 30]);
  for (let l = 2; l <= 5; l++) { const a = config(l - 1), b = config(l); assert.ok(b.period < a.period && b.need > a.need && b.drain > a.drain && b.miss > a.miss && b.far > a.far, "level " + l); }
  for (const [bad, want] of [[0, 18], [9, 30], ["x", 18], [undefined, 18], [2.6, 24]]) assert.equal(config(bad).rungs, want);
  for (let l = 1; l <= 5; l++) { const s = fresh(l); assert.equal(s.rungs.length, config(l).rungs); assert.equal(s.level, l); assert.equal(s.grip, 1); }
});

test("a start is seeded, JSON-able, and every rung can be reached", () => {
  assert.deepEqual(fresh(4, 42), fresh(4, 42)); assert.notDeepEqual(fresh(4, 42).rungs, fresh(4, 43).rungs);
  const kinds = new Set();
  for (let seed = 1; seed <= 200; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed), c = config(l);
    assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
    assert.equal(s.rungs[0].kind, "plain"); assert.equal(s.rungs[s.rungs.length - 1].kind, "plain");
    for (const r of s.rungs.slice(1)) {
      kinds.add(r.kind); assert.ok(r.need < PERFECT - 0.05, "a far rung is still below a perfect reach"); assert.ok(r.period > 0.7 && r.period < 2);
      assert.equal(r.need, Math.round((c.need + (r.kind === "far" ? FAR : 0)) * 1000) / 1000);
    }
    assert.equal(result(s), null); assert.equal(s.swing, -1);
  }
  assert.deepEqual([...kinds].sort(), ["far", "plain", "slick"]);
  assert.ok(fresh(1, 3).rungs.every(r => r.kind !== "slick"), "level 1 has no slick rung");
  assert.ok(new Set(fresh(1, 3).rungs.map(r => r.period)).size === 1 && new Set(fresh(5, 3).rungs.map(r => r.period)).size > 5, "the beat changes only from level 3");
});

test("every level can be crossed by reaching as soon as the swing allows, at every seed tried; reaching at the top scores more", () => {
  for (let seed = 1; seed <= 60; seed++) for (let l = 1; l <= 5; l++) {
    const s = cross(fresh(l, seed)), r = result(s);
    assert.equal(s.over, "across", `level ${l} seed ${seed}`); assert.equal(r.won, true); assert.equal(s.at, s.rungs.length - 1); assert.equal(s.misses, 0);
    assert.ok(r.score >= 0.3 && r.score <= 1);
    const best = cross(fresh(l, seed), true), rb = result(best);
    assert.equal(best.over, "across"); assert.equal(best.perfect, best.rungs.length - 1); assert.ok(rb.score > r.score && rb.score > 0.9, `perfect ${rb.score} over ${r.score}`);
  }
});

test("a rung taken: you hang from the next, the swing starts again from the back, a little grip comes back", () => {
  let s = waitFor(fresh(), need(fresh())); assert.ok(canReach(s) && s.swing < PERFECT);
  const g = s.grip; s = act(s, REACH);
  assert.equal(s.at, 1); assert.equal(s.swing, -1); assert.equal(s.phase, 0); assert.equal(s.last, "grab"); assert.equal(s.perfect, 0);
  assert.ok(Math.abs(s.grip - Math.min(1, g + GAIN)) < 0.002);
  s = act(waitFor(s, PERFECT), REACH); assert.equal(s.last, "perfect"); assert.equal(s.perfect, 1); assert.equal(s.at, 2);
});

test("reaching too early: the hand closes on nothing, grip goes, and a hand cannot reach again for a moment", () => {
  let s = tick(fresh(), 0.05); assert.ok(!canReach(s));
  const n = act(s, REACH);
  assert.equal(n.last, "early"); assert.equal(n.at, 0); assert.equal(n.misses, 1); assert.equal(n.stun, STUN); assert.ok(Math.abs(n.grip - (s.grip - config(1).miss)) < 0.002);
  assert.equal(act(n, REACH), n, "nothing while the hand recovers");
  let w = n; for (let i = 0; i < 100 && w.stun > 0; i++) w = tick(w, 0.02);
  assert.equal(w.stun, 0); assert.notEqual(act(w, REACH), w);
  assert.equal(result(n), null);
});

test("the drop: hanging on, or grabbing at nothing, runs the grip out and loses, with a little for the rungs crossed", () => {
  let s = fresh(); while (!s.over) s = tick(s, 0.25);
  assert.equal(s.over, "drop"); assert.equal(s.grip, 0); assert.deepEqual(result(s), {won: false, score: 0});
  assert.equal(act(s, REACH), s); assert.equal(tick(s, 1), s, "nothing moves once it is over");
  let m = tick(fresh(), 0.02), reaches = 0; while (!m.over) { const n = act(m, REACH); if (n !== m) reaches++; m = tick(n, 0.01); if (m.swing > -0.2) m = {...m, phase: 0, swing: -1}; }
  assert.equal(m.over, "drop"); assert.ok(reaches <= 5 && m.misses === reaches, "five wild grabs is the most the grip takes");
  let part = fresh(1, 2); for (let i = 0; i < 6; i++) part = act(waitFor(part, need(part)), REACH); while (!part.over) part = tick(part, 0.25);
  const r = result(part); assert.equal(r.won, false); assert.equal(r.score, Math.round(0.3 * 6 / 17 * 100) / 100); assert.deepEqual(result(part), r);
});

test("the clock: the swing is a pendulum between -1 and 1, a slick rung drains twice as fast, one step is never more than a quarter of a second", () => {
  let s = fresh(), lo = 1, hi = -1; const seen = new Set();
  for (let i = 0; i < 170; i++) { s = tick(s, 0.01); lo = Math.min(lo, s.swing); hi = Math.max(hi, s.swing); seen.add(Math.round(s.swing * 5)); assert.ok(s.swing >= -1 && s.swing <= 1); }
  assert.ok(lo < -0.99 && hi > 0.99 && seen.size === 11, "one whole swing in one period");
  assert.ok(Math.abs(tick(fresh(), 60).t - 0.25) < 1e-9);
  const base = fresh(5, 3), i = base.rungs.findIndex(r => r.kind === "slick"); assert.ok(i > 0);
  const plain = tick({...base, at: 0}, 0.2), slick = tick({...base, at: i}, 0.2);
  assert.ok(Math.abs((1 - slick.grip) - 2 * (1 - plain.grip)) < 1e-9);
  const z = fresh(); assert.equal(tick(z, 0), z); assert.equal(tick(z, -1), z); assert.equal(tick(z, NaN), z);
});

test("inputs are never trusted and the state is never mutated", () => {
  const s = tick(fresh(2, 9), 0.1), frozen = JSON.stringify(s);
  for (const bad of [null, undefined, "reach", 7, {}, {t: "win"}, {t: "across"}, {won: true}, {t: "grab"}, {t: "rung", i: 20}]) assert.equal(act(s, bad), s, JSON.stringify(bad));
  assert.notEqual(act(s, REACH), s); tick(s, 0.1);
  assert.equal(JSON.stringify(s), frozen);
  assert.equal(act(null, REACH), null); assert.equal(tick(null, 1), null); assert.equal(result(null), null);
});
