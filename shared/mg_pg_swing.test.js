import test from "node:test";
import assert from "node:assert/strict";
import {WIDE, SCUFF, FLOOR, START, config, start, act, tick, result, pos, off} from "./mg_pg_swing.js";
import {rngFrom} from "./minigames.js";

const fresh = (level = 1, seed = 1) => start(rngFrom(seed), level);
const DT = 0.01;
// play it the way a person can: watch the swing, push when it is within `within` x tol of the top of the back swing
function play(s, within = 0.5, skip = () => false) {
  for (let i = 0; i < 20000 && !result(s); i++) { if (!s.pushed && !skip(s) && Math.abs(off(s)) <= s.tol * within) s = act(s, {t: "push"}); s = tick(s, DT); }
  return s;
}

test("the level sets the swing, and every setting gets harder with it", () => {
  for (let l = 2; l <= 5; l++) { const a = config(l - 1), b = config(l); assert.ok(b.tol < a.tol && b.gain < a.gain && b.drag > a.drag && b.target > a.target && b.period < a.period && b.jitter >= a.jitter, "level " + l); }
  for (const [bad, want] of [[0, 1], [9, 5], ["x", 1], [undefined, 1], [2.6, 3]]) assert.equal(fresh(bad).level, want);
});

test("a start is seeded and JSON-able", () => {
  assert.deepEqual(fresh(4, 42), fresh(4, 42)); assert.notDeepEqual(fresh(4, 42).jit, fresh(4, 43).jit);
  for (let seed = 1; seed <= 100; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed); assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
    assert.equal(s.amp, START); assert.equal(s.swings, config(l).swings); assert.equal(result(s), null); assert.ok(s.per > 1 && s.per < 3);
  }
});

test("every level is won by pushing at the top of the back swing, at every seed tried; the same seed and inputs are the same game", () => {
  for (let seed = 1; seed <= 40; seed++) for (let l = 1; l <= 5; l++) {
    const s = play(fresh(l, seed)), r = result(s);
    assert.equal(s.over, "done", `level ${l} seed ${seed}`); assert.equal(r.won, true, `level ${l} seed ${seed} amp ${s.amp}`);
    assert.ok(r.score >= 0.4 && r.score <= 1); assert.equal(s.clean, s.of); assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
  }
  assert.deepEqual(play(fresh(5, 9)), play(fresh(5, 9)));
});

test("it can be lost: never pushing, or pushing at the wrong end, leaves you under the bar", () => {
  for (let l = 1; l <= 5; l++) {
    const idle = play(fresh(l, 3), 0.5, () => true); assert.deepEqual(result(idle).won, false); assert.ok(idle.amp < START);
    let s = fresh(l, 3); for (let i = 0; i < 20000 && !result(s); i++) { if (!s.pushed && s.ph > 0.2 && s.ph < 0.3) s = act(s, {t: "push"}); s = tick(s, DT); }
    assert.equal(result(s).won, false); assert.equal(s.amp, FLOOR); assert.equal(s.last, "scuff"); assert.ok(result(s).score < 0.3);
  }
});

test("a push: clean at the top, half near it, a scuff elsewhere, and one a swing", () => {
  let s = fresh(1); while (Math.abs(off(s)) > 0.01) s = tick(s, DT);
  const clean = act(s, {t: "push"}); assert.equal(clean.last, "clean"); assert.ok(Math.abs(clean.amp - (s.amp + s.gain)) < 1e-9); assert.equal(clean.clean, 1);
  assert.equal(act(clean, {t: "push"}), clean, "one push a swing");
  let e = fresh(1); while (!(off(e) < 0 && -off(e) < e.tol * WIDE && -off(e) > e.tol)) e = tick(e, DT);
  const early = act(e, {t: "push"}); assert.equal(early.last, "early"); assert.ok(Math.abs(early.amp - (e.amp + e.gain / 2)) < 1e-9);
  let la = fresh(1); while (!(off(la) > la.tol && off(la) < la.tol * WIDE)) la = tick(la, DT);
  assert.equal(act(la, {t: "push"}).last, "late");
  const scuff = act(fresh(1), {t: "push"}); assert.equal(scuff.last, "scuff"); assert.ok(Math.abs(scuff.amp - (START - SCUFF)) < 1e-9);
  let n = clean; while (n.k === clean.k) n = tick(n, DT);
  assert.equal(n.pushed, false); assert.equal(n.swings, clean.swings - 1); assert.ok(n.amp < clean.amp, "drag"); assert.notEqual(act(n, {t: "push"}), n);
});

test("the seat stays inside its height, the swing slows as it climbs, and a long step is capped", () => {
  let s = fresh(2, 5), lo = 0, hi = 0; for (let i = 0; i < 400; i++) { s = tick(s, DT); lo = Math.min(lo, pos(s)); hi = Math.max(hi, pos(s)); assert.ok(Math.abs(pos(s)) <= s.amp + 1e-9); }
  assert.ok(lo < -0.1 && hi > 0.1);
  const high = play(fresh(1, 2)); assert.ok(high.per > fresh(1, 2).per);
  assert.equal(tick(fresh(), 60).t, 0.25);
  const z = fresh(); assert.equal(tick(z, 0), z); assert.equal(tick(z, -1), z); assert.equal(tick(z, NaN), z);
});

test("the score: the higher you end, the more; a sloppy rider scores less than a clean one", () => {
  const clean = play(fresh(1, 7)), sloppy = play(fresh(1, 7), 2);          // pushes as soon as it is a half push
  assert.ok(result(clean).won); assert.ok(sloppy.amp < clean.amp); assert.ok(result(sloppy).score < result(clean).score);
  const few = play(fresh(1, 7), 0.5, s => s.k % 2 === 1); assert.ok(few.amp < clean.amp);
  for (const r of [result(clean), result(sloppy), result(few)]) assert.ok(r.score >= 0 && r.score <= 1);
  assert.deepEqual(result(clean), result(clean));
});

test("inputs are never trusted, the state is never mutated, and nothing moves once it is over", () => {
  const s = tick(fresh(2, 9), 0.1), frozen = JSON.stringify(s);
  for (const bad of [null, undefined, "push", 7, {}, {t: "win"}, {won: true}, {t: "set"}, {t: "PUSH"}]) assert.equal(act(s, bad), s, JSON.stringify(bad));
  assert.notEqual(act(s, {t: "push"}), s); tick(s, 0.1);
  assert.equal(JSON.stringify(s), frozen);
  const end = play(fresh(1)); assert.equal(act(end, {t: "push"}), end); assert.equal(tick(end, 1), end);
  assert.equal(act(null, {t: "push"}), null); assert.equal(result(null), null);
});
