import test from "node:test";
import assert from "node:assert/strict";
import {BUMPS, LEAN, TIME, KICK, config, start, act, tick, result, level} from "./mg_pg_seesaw.js";
import {rngFrom} from "./minigames.js";

const fresh = (lvl = 1, seed = 1) => start(rngFrom(seed), lvl);
const DT = 0.02;
// play it the way a person can: sit a little further out than him when his end is down and the plank is still going, and the other way about
function ride(s, want = s => s.w + 1.2 * s.th + 0.8 * s.om) {
  for (let n = 0; n < 5000 && !result(s); n++) { const e = want(s) - s.p, d = e > 0.02 ? -1 : e < -0.02 ? 1 : 0; s = tick(act(s, {t: "lean", d}), DT); }
  return s;
}

test("the level sets the seesaw, and every setting gets harder with it", () => {
  for (let l = 2; l <= 5; l++) { const a = config(l - 1), b = config(l); assert.ok(b.zone < a.zone && b.G > a.G && b.every < a.every && b.jump > a.jump && b.slide > a.slide && b.hop >= a.hop && b.need > a.need, "level " + l); }
  for (const [bad, want] of [[0, 1], [9, 5], ["x", 1], [undefined, 1], [2.6, 3]]) assert.equal(fresh(bad).level, want);
});

test("a start is seeded, JSON-able, and his moves stay on his half and cover the whole time", () => {
  assert.deepEqual(fresh(3, 42), fresh(3, 42)); assert.notDeepEqual(fresh(3, 42).moves, fresh(3, 43).moves);
  let hops = 0;
  for (let seed = 1; seed <= 100; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed); assert.deepEqual(JSON.parse(JSON.stringify(s)), s); assert.equal(result(s), null);
    let at = 0, w = 0.5;
    for (const m of s.moves) { assert.ok(m.at > at && m.at < TIME); at = m.at; assert.ok(m.w >= 0.15 && m.w <= 0.85, "w " + m.w); assert.notEqual(m.w, w); w = m.w; assert.ok([0, KICK, -KICK].includes(m.kick)); if (m.kick) { hops++; assert.ok(l >= 3); } }
    assert.ok(at > TIME - 8); assert.ok(level(s));
  }
  assert.ok(hops > 50);
});

test("every level is won by leaning against the tilt, at every seed tried; the same seed and inputs are the same game", () => {
  for (let seed = 1; seed <= 40; seed++) for (let l = 1; l <= 5; l++) {
    const s = ride(fresh(l, seed)), r = result(s);
    assert.equal(s.over, "level", `level ${l} seed ${seed}: held ${s.held} of ${s.need}, bumps ${s.bumps}`); assert.equal(r.won, true);
    assert.ok(r.score > 0.3 && r.score <= 1); assert.equal(s.held, s.need); assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
  }
  assert.deepEqual(ride(fresh(5, 9)), ride(fresh(5, 9)));
});

test("it can be lost: sitting still, or leaning the wrong way", () => {
  for (let seed = 1; seed <= 20; seed++) for (let l = 1; l <= 5; l++) {
    let idle = fresh(l, seed); while (!result(idle)) idle = tick(idle, DT);
    assert.notEqual(idle.over, "level", `idle level ${l} seed ${seed}`); assert.equal(result(idle).won, false); assert.ok(result(idle).score <= 0.3); assert.ok(idle.bumps >= 1);
    const wrong = ride(fresh(l, seed), s => s.p - s.th - s.om - (s.w - s.p)); assert.notEqual(wrong.over, "level"); assert.equal(result(wrong).won, false);
  }
  let out = act(fresh(1, 1), {t: "lean", d: -1}); while (!result(out)) out = tick(out, DT);          // sat right out at the end, and stayed there
  assert.ok(out.over === "time" || out.over === "bumps"); assert.equal(out.th, -1); assert.equal(out.p, 1);
});

test("the plank: it turns to whoever sits further out, a bump is counted once on arrival, and the third ends it", () => {
  let s = act(fresh(), {t: "lean", d: -1}); s = tick(s, 0.2);
  assert.ok(Math.abs(s.p - (0.5 + LEAN * 0.2)) < 1e-9); assert.ok(s.th < 0 && s.om < 0, "your end goes down");
  s = act(s, {t: "lean", d: 0}); const p = s.p; s = tick(s, 0.2); assert.equal(s.p, p, "you stay where you stopped");
  while (s.bumps === 0) s = tick(s, DT); assert.equal(s.th, -1); assert.equal(s.om, 0);
  for (let i = 0; i < 20; i++) s = tick(s, DT); assert.equal(s.bumps, 1, "resting on the ground is one bump");
  // rock it end to end
  let r = fresh(); for (let n = 0; n < 5000 && !result(r); n++) r = tick(act(r, {t: "lean", d: r.th <= -1 ? 1 : r.th >= 1 ? -1 : r.hold || -1}), DT);
  assert.equal(r.over, "bumps"); assert.equal(r.bumps, BUMPS); assert.equal(result(r).won, false);
});

test("the clock: only level time counts, a long step is capped, and time running out loses with a little for the time held", () => {
  let s = fresh(); for (let i = 0; i < 25; i++) s = tick(s, DT); assert.ok(Math.abs(s.held - 0.5) < 1e-9);
  assert.ok(Math.abs(tick(fresh(), 60).t - 0.25) < 1e-9);
  const z = fresh(); assert.equal(tick(z, 0), z); assert.equal(tick(z, -1), z); assert.equal(tick(z, NaN), z);
  const a = tick(fresh(4, 4), 0.25); let b = fresh(4, 4); for (let i = 0; i < 25; i++) b = tick(b, 0.01); assert.ok(Math.abs(a.th - b.th) < 1e-6);
});

test("the score: sooner and with fewer bumps is more", () => {
  const clean = ride(fresh(2, 5));
  let rough = act(fresh(2, 5), {t: "lean", d: -1}); while (rough.bumps === 0) rough = tick(rough, DT); rough = ride(rough);
  assert.equal(rough.over, "level"); assert.ok(rough.bumps >= 1 && rough.t > clean.t); assert.ok(result(rough).score < result(clean).score);
  assert.deepEqual(result(clean), result(clean));
});

test("inputs are never trusted, the state is never mutated, and nothing moves once it is over", () => {
  const s = tick(fresh(2, 9), 0.1), frozen = JSON.stringify(s);
  for (const bad of [null, undefined, "lean", 7, {}, {t: "win"}, {won: true}, {t: "lean"}, {t: "lean", d: 2}, {t: "lean", d: 0.5}, {t: "lean", d: 0}, {t: "level"}])
    assert.equal(act(s, bad), s, JSON.stringify(bad));
  for (const ok of [{t: "lean", d: 1}, {t: "lean", d: -1}]) assert.notEqual(act(s, ok), s);
  tick(s, 0.1); assert.equal(JSON.stringify(s), frozen);
  const end = ride(fresh(1)); assert.equal(end.hold, 0); assert.equal(act(end, {t: "lean", d: 1}), end); assert.equal(tick(end, 1), end);
  assert.equal(act(null, {t: "lean", d: 1}), null); assert.equal(result(null), null);
});
