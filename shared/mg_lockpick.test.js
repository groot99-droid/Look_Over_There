import test from "node:test";
import assert from "node:assert/strict";
import {PICKS, NUDGE, RATE, OVER, config, start, act, tick, result, feel, inBand} from "./mg_lockpick.js";
import {rngFrom} from "./minigames.js";

const fresh = (level = 1, seed = 1) => start(rngFrom(seed), level);
// play it the way a person can: lift by taps until the pin binds, wait for the needle, set
function liftTo(s) { while (feel(s) < 1) s = act(s, {t: "nudge", d: s.lift < s.pins[s.cur].at ? 1 : -1}); return s; }
function waitBand(s) { for (let i = 0; i < 2000 && !inBand(s); i++) s = tick(s, 0.02); assert.ok(inBand(s), "the needle reaches the band"); return s; }
function solve(s) { for (let g = 0; g < 50 && !result(s); g++) s = act(waitBand(liftTo(s)), {t: "set"}); return s; }

test("the level sets the pins, and every setting gets harder with it", () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(l => config(l).pins), [3, 4, 5, 6, 7]);
  for (let l = 2; l <= 5; l++) { const a = config(l - 1), b = config(l); assert.ok(b.tol < a.tol && b.band < a.band && b.period < a.period && b.time > a.time, "level " + l); }
  for (const [bad, want] of [[0, 3], [9, 7], ["x", 3], [undefined, 3], [2.6, 5]]) assert.equal(config(bad).pins, want);
  for (let l = 1; l <= 5; l++) { const s = fresh(l); assert.equal(s.pins.length, l + 2); assert.equal(s.level, l); assert.equal(s.picks, PICKS); }
});

test("a start is seeded, JSON-able, and its set points and band are inside the lock", () => {
  assert.deepEqual(fresh(3, 42), fresh(3, 42)); assert.notDeepEqual(fresh(3, 42).pins, fresh(3, 43).pins);
  for (let seed = 1; seed <= 200; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed);
    assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
    for (const p of s.pins) assert.ok(p.at >= 0.25 && p.at <= 0.85 && !p.set);
    assert.ok(s.band.lo >= 0.1 && s.band.hi <= 0.9 && s.band.hi > s.band.lo);
    assert.equal(result(s), null);
  }
});

test("every level can be opened by lifting to the bind and setting in the band, at every seed tried", () => {
  for (let seed = 1; seed <= 60; seed++) for (let l = 1; l <= 5; l++) {
    const s = solve(fresh(l, seed)), r = result(s);
    assert.equal(s.over, "open", `level ${l} seed ${seed}`); assert.equal(r.won, true);
    assert.ok(r.score > 0.5 && r.score <= 1, "no pick lost: " + r.score); assert.equal(s.picks, PICKS);
    assert.ok(s.pins.every(p => p.set)); assert.equal(s.order.length, s.pins.length);
  }
});

test("setting a pin: it stays, the pick moves to the next free pin and drops", () => {
  let s = act(waitBand(liftTo(fresh())), {t: "set"});
  assert.equal(s.last, "set"); assert.equal(s.pins[0].set, true); assert.deepEqual(s.order, [0]); assert.equal(s.cur, 1); assert.equal(s.lift, 0);
  assert.equal(act(s, {t: "pin", i: 0}), s, "a set pin cannot be picked again");
  s = act(s, {t: "select", d: 1}); assert.equal(s.cur, 2); s = act(s, {t: "select", d: 1}); assert.equal(s.cur, 1, "it wraps past the set pin");
  s = act(s, {t: "select", d: -1}); assert.equal(s.cur, 2);
  assert.equal(act(act(s, {t: "nudge", d: 1}), {t: "pin", i: 1}).lift, 0, "the pin you leave drops");
});

test("binding but off the band: the lock slips and the pin set last drops", () => {
  let s = act(waitBand(liftTo(fresh())), {t: "set"});
  s = liftTo(s); for (let i = 0; i < 2000 && inBand(s); i++) s = tick(s, 0.02);
  assert.ok(!inBand(s) && feel(s) === 1);
  const n = act(s, {t: "set"});
  assert.equal(n.last, "slip"); assert.equal(n.pins[0].set, false); assert.deepEqual(n.order, []); assert.equal(n.picks, PICKS); assert.equal(n.lift, 0);
  assert.equal(result(n), null);
});

test("not binding: the pick bends, a bent pick snaps; far above the set point it snaps at once; no picks left loses", () => {
  let s = fresh();
  s = act(s, {t: "set"}); assert.equal(s.last, "bend"); assert.equal(s.bent, true); assert.equal(s.picks, PICKS);
  s = act(s, {t: "set"}); assert.equal(s.last, "snap"); assert.equal(s.bent, false); assert.equal(s.picks, PICKS - 1);
  let over = fresh(); while (over.lift < 1) over = act(over, {t: "nudge", d: 1});
  assert.ok(over.lift > over.pins[0].at + over.tol * OVER);
  over = act(over, {t: "set"}); assert.equal(over.last, "snap"); assert.equal(over.picks, PICKS - 1); assert.equal(over.lift, 0);
  for (let i = 0; i < 10 && !s.over; i++) s = act(s, {t: "set"});
  assert.equal(s.over, "picks"); assert.equal(s.picks, 0);
  assert.deepEqual(result(s), {won: false, score: 0});
  assert.equal(act(s, {t: "set"}), s); assert.equal(tick(s, 1), s, "nothing moves once it is over");
});

test("the clock: holding lifts at RATE, the needle sweeps, and time running out loses with a little for the pins set", () => {
  let s = act(fresh(), {t: "hold", d: 1}); s = tick(s, 0.2);
  assert.ok(Math.abs(s.lift - RATE * 0.2) < 1e-9); s = tick(act(s, {t: "hold", d: -1}), 0.1); assert.ok(Math.abs(s.lift - RATE * 0.1) < 1e-9);
  s = tick(act(s, {t: "hold", d: 0}), 0.5); assert.ok(Math.abs(s.lift - RATE * 0.1) < 1e-9, "the pick holds the pin where you left it");
  const seen = new Set(); let w = fresh(); for (let i = 0; i < 400; i++) { w = tick(w, 0.02); seen.add(Math.round(w.tension * 10)); assert.ok(w.tension >= 0 && w.tension <= 1); }
  assert.equal(seen.size, 11, "the needle covers the whole gauge");
  assert.equal(tick(fresh(), 60).t, 0.25, "one step never takes more than a quarter of a second");
  let late = act(waitBand(liftTo(fresh())), {t: "set"}); while (!late.over) late = tick(late, 0.25);
  assert.equal(late.over, "time"); assert.deepEqual(result(late), {won: false, score: 0.1});
  const z = fresh(); assert.equal(tick(z, 0), z); assert.equal(tick(z, -1), z); assert.equal(tick(z, NaN), z);
});

test("the score: a clean fast open is near 1; lost picks and lost time cost", () => {
  const clean = result(solve(fresh(1, 5)));
  let rough = fresh(1, 5); rough = act(act(rough, {t: "set"}), {t: "set"}); rough = solve(rough);
  assert.equal(rough.picks, PICKS - 1); assert.ok(result(rough).score < clean.score);
  let slow = fresh(1, 5); for (let i = 0; i < 100; i++) slow = tick(slow, 0.25); slow = solve(slow);
  assert.equal(slow.over, "open"); assert.ok(result(slow).score < clean.score);
  for (const r of [clean, result(rough), result(slow)]) assert.ok(r.won && r.score >= 0 && r.score <= 1);
});

test("inputs are never trusted and the state is never mutated", () => {
  const s = tick(fresh(2, 9), 0.1), frozen = JSON.stringify(s);
  for (const bad of [null, undefined, "set", 7, {}, {t: "win"}, {t: "open"}, {won: true}, {t: "select"}, {t: "select", d: 2}, {t: "pin", i: -1}, {t: "pin", i: 99}, {t: "pin", i: 0.5}, {t: "pin", i: 0}, {t: "hold", d: 5}, {t: "nudge", d: 0.5}, {t: "nudge"}])
    assert.equal(act(s, bad), s, JSON.stringify(bad));
  for (const ok of [{t: "select", d: 1}, {t: "pin", i: 1}, {t: "hold", d: 1}, {t: "nudge", d: 1}, {t: "set"}]) assert.notEqual(act(s, ok), s, JSON.stringify(ok));
  tick(s, 0.1);
  assert.equal(JSON.stringify(s), frozen);
  let n = s; for (let i = 0; i < 100; i++) n = act(n, {t: "nudge", d: 1}); assert.equal(n.lift, 1);
  for (let i = 0; i < 100; i++) n = act(n, {t: "nudge", d: -1}); assert.equal(n.lift, 0);
  assert.equal(act(null, {t: "set"}), null); assert.equal(result(null), null); assert.equal(NUDGE, 0.02);
});
