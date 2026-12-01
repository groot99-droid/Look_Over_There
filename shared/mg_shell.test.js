import test from "node:test";
import assert from "node:assert/strict";
import {CUPS, PAYS, LEAD, config, paceOf, cleanStake, peaSlot, start, act, tick, result} from "./mg_shell.js";
import {rngFrom, game} from "./minigames.js";

const fresh = (level = 1, seed = 1, stake = 1) => start(rngFrom(seed), level, stake);
const go = s => act(s, {t: "go"});
function mix(s, dt = 0.02) { for (let i = 0; i < 5000 && s.phase === "mix"; i++) s = tick(s, dt); assert.equal(s.phase, "pick", "the mixing ends"); return s; }
// what a perfect eye does: start from the cup that was shown and follow every real swap
function follow(s) { let slot = s.pea; for (const st of s.steps) if (!st.feint) slot = slot === st.a ? st.b : slot === st.b ? st.a : slot; return slot; }

test("the pace is the level plus the stake, and every pace is more swaps, each one shorter", () => {
  assert.deepEqual([1, 2, 4, 5, 9, 10].map(st => paceOf(1, st)), [1, 2, 2, 3, 3, 4]); assert.equal(paceOf(5, 10), 8); assert.equal(paceOf(5, 1), 5);
  for (let l = 2; l <= 5; l++) for (const st of [1, 2, 5, 10]) { const a = config(l - 1, st), b = config(l, st); assert.ok(b.swaps > a.swaps && b.dur < a.dur && b.feint >= a.feint, `level ${l} at $${st}`); }
  for (let l = 1; l <= 5; l++) { const a = config(l, 1), b = config(l, 10); assert.ok(b.swaps > a.swaps && b.dur < a.dur, "a bigger stake is a quicker hand"); }
  for (const [bad, want] of [[0, 1], [9, 5], ["x", 1], [undefined, 1], [2.6, 3]]) assert.equal(fresh(bad).level, want);
  for (const [bad, want] of [[0, 1], [-5, 1], [99, 10], ["x", 1], [undefined, 1], [5.9, 5]]) { assert.equal(cleanStake(bad), want); assert.equal(start(rngFrom(1), 1, bad).stake, want); }
  for (let l = 1; l <= 5; l++) { const s = fresh(l, 3, 1); assert.equal(s.steps.length, config(l, 1).swaps); assert.equal(s.dur, config(l, 1).dur); assert.equal(s.pace, l); }
  assert.equal(config(1, 1).feint, 0, "no feints at the easiest pace"); assert.equal(game("shell").pay.maxWin, PAYS, "the catalog's top pay is what a right pick pays");
});

test("a start is seeded, JSON-able, shows the pea, and its swaps are real swaps", () => {
  assert.deepEqual(fresh(3, 42), fresh(3, 42)); assert.notDeepEqual(fresh(3, 42).steps, fresh(3, 43).steps);
  const peas = [0, 0, 0]; let feints = 0, steps = 0;
  for (let seed = 1; seed <= 3000; seed++) {
    const s = fresh(1 + seed % 5, seed, [1, 2, 5, 10][seed % 4]);
    assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
    assert.equal(s.phase, "show"); assert.deepEqual(s.order, [0, 1, 2]); assert.equal(peaSlot(s), s.pea); assert.equal(result(s), null); peas[s.pea]++;
    s.steps.forEach((st, i) => {
      assert.ok(st.a >= 0 && st.b < CUPS && st.a < st.b && typeof st.feint === "boolean"); steps++; if (st.feint) feints++;
      const p = s.steps[i - 1]; if (p && !p.feint && !st.feint) assert.ok(p.a !== st.a || p.b !== st.b, "a swap is never undone by the next");
    });
  }
  for (const n of peas) assert.ok(n > 900 && n < 1100, "the pea starts under each cup about as often: " + peas);
  assert.ok(feints > steps * 0.08 && feints < steps * 0.25, `feints: ${feints} of ${steps}`);
});

test("show, mix, pick: nothing moves until you say go, the swaps take their time, and you cannot pick before they are done", () => {
  let s = fresh(1, 5);
  assert.equal(tick(s, 0.1), s, "the clock waits for go"); assert.equal(act(s, {t: "pick"}), s, "no pick while the pea is on show");
  s = go(s); assert.equal(s.phase, "mix"); assert.equal(act(s, {t: "go"}), s);
  assert.equal(act(s, {t: "pick"}), s, "no pick while the cups move"); assert.equal(act(s, {t: "pick", i: 0}), s);
  let n = tick(s, 0.2); assert.equal(n.i, 0); assert.equal(n.u, 0); assert.ok(Math.abs(n.lead - (LEAD - 0.2)) < 1e-9, "first the lead");
  n = tick(tick(tick(n, LEAD - 0.2), s.dur / 4), s.dur / 4); assert.equal(n.lead, 0); assert.equal(n.i, 0); assert.ok(Math.abs(n.u - 0.5) < 1e-6, "half through the first swap"); assert.deepEqual(n.order, [0, 1, 2], "the cups change places when the swap is done");
  n = tick(tick(n, s.dur / 4), s.dur / 4 + 0.001); assert.equal(n.i, 1); const st = s.steps[0], want = [0, 1, 2]; [want[st.a], want[st.b]] = [want[st.b], want[st.a]]; assert.deepEqual(n.order, want);
  assert.equal(tick(s, 60).t, 0.25, "one step never takes more than a quarter of a second");
  const total = LEAD + s.steps.length * s.dur; let m = s, time = 0; while (m.phase === "mix") { m = tick(m, 0.05); time += 0.05; }
  assert.ok(Math.abs(time - total) < 0.06, `the mixing takes ${total.toFixed(2)} s: ${time.toFixed(2)}`); assert.equal(m.i, s.steps.length);
  assert.equal(tick(m, 1), m, "the clock stops when it is your turn");
  const z = go(fresh()); assert.equal(tick(z, 0), z); assert.equal(tick(z, -1), z); assert.equal(tick(z, NaN), z);
  for (const dt of [0.001, 0.016, 0.05, 0.25, 3]) assert.deepEqual(mix(go(fresh(4, 9, 10)), dt).order, mix(go(fresh(4, 9, 10)), 0.01).order, "the same end whatever the frame rate: dt " + dt);
});

test("the pea is where the swaps put it: a perfect eye wins every hand at every level and stake, and any other cup loses", () => {
  for (let seed = 1; seed <= 400; seed++) for (let l = 1; l <= 5; l++) {
    const stake = [1, 2, 5, 10][seed % 4], s = mix(go(fresh(l, seed, stake))), slot = follow(s);
    assert.equal(peaSlot(s), slot, `level ${l} seed ${seed}`);
    assert.deepEqual([...s.order].sort(), [0, 1, 2], "three cups still");
    const won = act(s, {t: "pick", i: slot}); assert.equal(won.over, "right"); assert.equal(won.phase, "done"); assert.equal(won.picked, slot);
    assert.deepEqual(result(won), {won: true, score: 1, net: PAYS * stake});
    const lost = act(s, {t: "pick", i: (slot + 1 + seed % 2) % CUPS}); assert.equal(lost.over, "wrong"); assert.deepEqual(result(lost), {won: false, score: 0, net: -stake});
    assert.equal(act(won, {t: "pick", i: 0}), won); assert.equal(tick(won, 1), won); assert.equal(act(lost, {t: "move", d: 1}), lost, "nothing after the pick");
  }
});

test("a feint moves nothing", () => {
  let seen = 0;
  for (let seed = 1; seed <= 300 && seen < 40; seed++) {
    let s = go(fresh(5, seed, 10)); const k = s.steps.findIndex(st => st.feint); if (k < 0) continue; seen++;
    while (s.i < k) s = tick(s, 0.01); const before = s.order; while (s.i === k) s = tick(s, 0.01); assert.deepEqual(s.order, before);
  }
  assert.ok(seen >= 40);
});

test("the pointer: left and right walk the three cups and stop at the ends, at any time; confirm picks the cup pointed at", () => {
  let s = fresh(1, 7); assert.equal(s.cur, 1);
  s = act(s, {t: "move", d: -1}); assert.equal(s.cur, 0); assert.equal(act(s, {t: "move", d: -1}), s, "no further left");
  s = act(go(s), {t: "move", d: 1}); s = act(s, {t: "move", d: 1}); assert.equal(s.cur, 2); assert.equal(act(s, {t: "move", d: 1}), s);
  s = act(s, {t: "point", i: 0}); assert.equal(s.cur, 0); assert.equal(act(s, {t: "point", i: 0}), s);
  s = mix(s); const p = act(s, {t: "pick"}); assert.equal(p.picked, 0); assert.equal(p.over, peaSlot(s) === 0 ? "right" : "wrong");
});

test("the house edge: a blind guess is worth exactly nothing, by the sum and by 60,000 seeded hands a pace; the net is never below the stake", () => {
  assert.equal(1 / CUPS * PAYS - (CUPS - 1) / CUPS, 0, "1/3 x 2 - 2/3 x 1");
  for (const [level, stake] of [[1, 1], [1, 2], [1, 5], [1, 10], [3, 2], [5, 10]]) {
    const N = 60000, guess = rngFrom(1000 + level * 16 + stake); let sum = 0, wins = 0, low = 0, high = 0;
    for (let seed = 1; seed <= N; seed++) {
      let s = go(start(rngFrom(seed * 7919 + level), level, stake)); while (s.phase === "mix") s = tick(s, 0.25);
      const r = result(act(s, {t: "pick", i: Math.floor(guess() * CUPS)}));
      assert.ok(Number.isInteger(r.net) && (r.net === -stake || r.net === PAYS * stake)); assert.equal(r.won, r.net > 0);
      sum += r.net; if (r.won) wins++; low = Math.min(low, r.net); high = Math.max(high, r.net);
    }
    // one hand's spread is 1.41 stakes, so 60,000 hands are good to about 0.6 cents a dollar: 3 cents is five of those
    assert.ok(Math.abs(sum / N / stake) < 0.03, `level ${level} at $${stake}: a blind guess nets ${(sum / N / stake * 100).toFixed(2)}%`);
    assert.ok(Math.abs(wins / N - 1 / 3) < 0.01, "right one time in three: " + (wins / N).toFixed(4));
    assert.equal(low, -stake); assert.equal(high, PAYS * stake);
  }
  // pointing at the cup the pea started under is no better than a guess once the cups have moved a few times
  let stay = 0; for (let seed = 1; seed <= 30000; seed++) { const s = mix(go(fresh(3, seed, 5)), 0.25); if (peaSlot(s) === s.pea) stay++; }
  assert.ok(Math.abs(stay / 30000 - 1 / 3) < 0.02, "the pea ends where it began one time in three: " + (stay / 30000).toFixed(3));
});

test("inputs are never trusted and the state is never mutated", () => {
  const s = mix(go(fresh(2, 9, 2))), frozen = JSON.stringify(s);
  for (const bad of [null, undefined, "pick", 7, {}, {t: "win"}, {t: "right"}, {won: true}, {t: "move"}, {t: "move", d: 2}, {t: "pick", i: -1}, {t: "pick", i: 3}, {t: "pick", i: 0.5}, {t: "pick", i: "1"}, {t: "pick", i: null}, {t: "point", i: 7}, {t: "point"}, {t: "go"}, {t: "pea", i: 1}, {t: "lift"}])
    assert.equal(act(s, bad), s, JSON.stringify(bad));
  for (const ok of [{t: "move", d: -1}, {t: "point", i: 0}, {t: "pick"}, {t: "pick", i: 2}]) assert.notEqual(act(s, ok), s, JSON.stringify(ok));
  const m = go(fresh(2, 9, 2)), mf = JSON.stringify(m); tick(m, 0.2); tick(tick(m, 0.25), 0.25); assert.equal(JSON.stringify(m), mf, "tick does not touch the state it is given");
  assert.equal(JSON.stringify(s), frozen);
  assert.equal(act(null, {t: "pick"}), null); assert.equal(tick(null, 1), null); assert.equal(result(null), null); assert.equal(result(s), null);
});
