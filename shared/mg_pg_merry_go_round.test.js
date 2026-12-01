import test from "node:test";
import assert from "node:assert/strict";
import {BARS, GRIPS, FUMBLE, SLOWEST, DIRS, SPIN_TIME, config, start, act, tick, result, bar, canHold} from "./mg_pg_merry_go_round.js";
import {rngFrom} from "./minigames.js";

const fresh = (level = 1, seed = 1) => start(rngFrom(seed), level);
const DT = 0.01;
// play it the way a person can: push as a bar passes, get on once it is fast enough (or `extra` faster), grab the handhold that comes up
function spin(s, extra = 0, within = 0.3) {
  for (let n = 0; n < 10000 && s.phase === "spin" && !s.over; n++) {
    if (canHold(s) && s.v >= Math.min(0.97, s.vmin + extra)) { s = act(s, {t: "hold"}); break; }
    if (!s.pushed && Math.abs(bar(s)) <= s.tol * within) s = act(s, {t: "push"});
    s = tick(s, DT);
  }
  return s;
}
function hold(s, pick = s => s.lurches[s.i].dir) { for (let n = 0; n < 10000 && !result(s); n++) { if (s.open > 0) s = act(s, {t: "grab", d: pick(s)}); else s = tick(s, DT); } return s; }
const play = (s, extra) => hold(spin(s, extra));
const other = s => DIRS[(DIRS.indexOf(s.lurches[s.i].dir) + 2) % 4];

test("the level sets the wheel, and every setting gets harder with it", () => {
  for (let l = 2; l <= 5; l++) { const a = config(l - 1), b = config(l); assert.ok(b.tol < a.tol && b.gain < a.gain && b.vmin > a.vmin && b.window < a.window && b.lurches > a.lurches, "level " + l); }
  for (const [bad, want] of [[0, 1], [9, 5], ["x", 1], [undefined, 1], [2.6, 3]]) assert.equal(fresh(bad).level, want);
});

test("a start is seeded, JSON-able, and no two lurches in a row come from the same side", () => {
  assert.deepEqual(fresh(3, 42), fresh(3, 42)); assert.notDeepEqual(fresh(3, 42).lurches, fresh(3, 43).lurches);
  const seen = new Set();
  for (let seed = 1; seed <= 100; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed); assert.deepEqual(JSON.parse(JSON.stringify(s)), s); assert.equal(result(s), null);
    assert.equal(s.lurches.length, config(l).lurches); assert.equal(s.phase, "spin"); assert.equal(s.grip, GRIPS); assert.ok(!canHold(s));
    s.lurches.forEach((u, i) => { seen.add(u.dir); assert.ok(DIRS.includes(u.dir) && u.gap >= 0.8 && u.gap <= 1.6); if (i) assert.notEqual(u.dir, s.lurches[i - 1].dir); });
    assert.ok(Math.abs(bar(s)) > s.tol, "no bar is at you at the start: the first push has to be timed");
  }
  assert.equal(seen.size, 4);
});

test("every level is won by pushing as the bars pass and grabbing each handhold, at every seed tried; the same seed and inputs are the same game", () => {
  for (let seed = 1; seed <= 40; seed++) for (let l = 1; l <= 5; l++) {
    const on = spin(fresh(l, seed)), s = hold(on), r = result(s);
    assert.equal(on.phase, "hold"); assert.ok(on.t < SPIN_TIME * 0.75, `on with spin time to spare: level ${l} seed ${seed} at ${on.t}`);
    assert.equal(s.over, "rode", `level ${l} seed ${seed}`); assert.equal(r.won, true); assert.equal(s.grip, GRIPS);
    assert.ok(r.score >= 0.6 && r.score <= 1); assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
  }
  assert.deepEqual(play(fresh(5, 9)), play(fresh(5, 9)));
});

test("spinning: a push at a bar speeds it up, one a bar; between bars is a fumble; it slows by itself; getting on needs the speed", () => {
  let s = fresh(); assert.equal(act(s, {t: "hold"}), s, "too slow to get on");
  const fum = act(s, {t: "push"}); assert.equal(fum.last, "fumble"); assert.ok(Math.abs(fum.v - (s.v - FUMBLE)) < 1e-9); assert.equal(act(fum, {t: "push"}), fum);
  while (Math.abs(bar(s)) > 0.02) s = tick(s, DT);
  const p = act(s, {t: "push"}); assert.equal(p.last, "push"); assert.ok(p.v > s.v + s.gain * 0.9); assert.equal(act(p, {t: "push"}), p, "one push a bar");
  let n = p; while (n.pushed) n = tick(n, DT); assert.ok(n.v < p.v, "friction"); assert.ok(bar(n) < 0, "the next bar is on its way"); assert.notEqual(act(n, {t: "push"}), n);
  let low = fresh(); for (let i = 0; i < 6; i++) { while (low.pushed || Math.abs(bar(low)) <= low.tol) low = tick(low, DT); low = act(low, {t: "push"}); assert.equal(low.last, "fumble"); }
  assert.equal(low.v, SLOWEST, "it never quite stops"); assert.equal(result(low), null);
  const on = spin(fresh()); assert.equal(on.phase, "hold"); assert.equal(on.last, "on"); assert.ok(on.v >= on.vmin); assert.equal(act(on, {t: "push"}), on); assert.equal(act(on, {t: "hold"}), on);
});

test("it can be lost: never pushing winds down; getting on and grabbing wrong, or nothing, throws you", () => {
  for (let l = 1; l <= 5; l++) {
    let idle = fresh(l, 3); while (!result(idle)) idle = tick(idle, 0.05);
    assert.equal(idle.over, "slow"); assert.equal(idle.t, SPIN_TIME); assert.equal(result(idle).won, false); assert.ok(result(idle).score <= 0.1);
    const wrong = hold(spin(fresh(l, 3)), other); assert.equal(wrong.over, "thrown"); assert.equal(wrong.grip, 0); assert.equal(wrong.i, GRIPS); assert.equal(wrong.last, "wrong"); assert.equal(result(wrong).won, false);
    let limp = spin(fresh(l, 3)); while (!result(limp)) limp = tick(limp, DT); assert.equal(limp.over, "thrown"); assert.equal(limp.last, "missed");
    assert.ok(result(limp).score > 0 && result(limp).score < 0.3);
  }
});

test("holding on: a grab only counts while a handhold is up, the window is shorter the faster it goes, and time decides if you never get on", () => {
  const on = spin(fresh(2, 4)); assert.equal(on.open, 0);
  for (const d of DIRS) assert.equal(act(on, {t: "grab", d}), on, "nothing is up yet");
  let s = on; while (!(s.open > 0)) s = tick(s, DT);
  assert.ok(Math.abs(s.open - s.window) < 1e-9); const ok = act(s, {t: "grab", d: s.lurches[0].dir}); assert.equal(ok.last, "held"); assert.equal(ok.grip, GRIPS); assert.equal(ok.i, 1); assert.equal(ok.open, 0);
  const bad = act(s, {t: "grab", d: other(s)}); assert.equal(bad.last, "wrong"); assert.equal(bad.grip, GRIPS - 1); assert.equal(bad.i, 1);
  const fast = spin(fresh(2, 4), 0.3); assert.ok(fast.v > on.v + 0.2); assert.ok(fast.window < on.window * 0.8); assert.ok(on.window <= config(2).window);
  // push until the time is up and never press "hold": it puts you on by itself
  let auto = fresh(1, 2); for (let n = 0; n < 10000 && auto.phase === "spin" && !auto.over; n++) { if (!auto.pushed && auto.v < 0.7 && Math.abs(bar(auto)) <= auto.tol * 0.3) auto = act(auto, {t: "push"}); auto = tick(auto, DT); }
  assert.equal(auto.phase, "hold"); assert.equal(auto.t, SPIN_TIME); assert.equal(hold(auto).over, "rode");
  assert.equal(tick(fresh(), 60).t, 0.25);
  const z = fresh(); assert.equal(tick(z, 0), z); assert.equal(tick(z, -1), z); assert.equal(tick(z, NaN), z);
});

test("the score: more speed dared and more grips kept is more", () => {
  const safe = play(fresh(2, 5)), bold = play(fresh(2, 5), 0.3);
  assert.equal(bold.over, "rode"); assert.ok(result(bold).score > result(safe).score);
  let once = false; const slip = hold(spin(fresh(2, 5)), s => { if (!once) { once = true; return other(s); } return s.lurches[s.i].dir; });
  assert.equal(slip.over, "rode"); assert.equal(slip.grip, GRIPS - 1); assert.ok(result(slip).score < result(safe).score);
  for (const r of [result(safe), result(bold), result(slip)]) assert.ok(r.won && r.score >= 0 && r.score <= 1);
  assert.deepEqual(result(safe), result(safe));
});

test("inputs are never trusted, the state is never mutated, and nothing moves once it is over", () => {
  const s = tick(fresh(2, 9), 0.1), frozen = JSON.stringify(s);
  for (const bad of [null, undefined, "push", 7, {}, {t: "win"}, {won: true}, {t: "hold"}, {t: "grab", d: "up"}, {t: "rode"}, {t: "PUSH"}]) assert.equal(act(s, bad), s, JSON.stringify(bad));
  assert.notEqual(act(s, {t: "push"}), s); tick(s, 0.1); assert.equal(JSON.stringify(s), frozen);
  let h = spin(fresh(2, 9)); while (!(h.open > 0)) h = tick(h, DT); const hf = JSON.stringify(h);
  for (const bad of [null, {}, {t: "grab"}, {t: "grab", d: "north"}, {t: "grab", d: 1}, {t: "push"}, {t: "hold"}, {t: "win"}]) assert.equal(act(h, bad), h, JSON.stringify(bad));
  act(h, {t: "grab", d: "up"}); tick(h, 0.1); assert.equal(JSON.stringify(h), hf);
  const end = play(fresh(1)); assert.equal(act(end, {t: "grab", d: "up"}), end); assert.equal(act(end, {t: "push"}), end); assert.equal(tick(end, 1), end);
  assert.equal(act(null, {t: "push"}), null); assert.equal(result(null), null);
});
