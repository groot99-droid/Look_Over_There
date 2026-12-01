import test from "node:test";
import assert from "node:assert/strict";
import {BUTTONS, EDGE, config, cleanStake, bonus, value, rank, suit, total, natural, canDouble, start, act, result} from "./mg_cards.js";
import {rngFrom, game} from "./minigames.js";

const fresh = (level = 1, seed = 1, stake = 10) => start(rngFrom(seed), level, stake);
// the first seed (from `from`) whose opening hand passes the test
function find(ok, level = 1, stake = 10, from = 1) { for (let seed = from; seed < from + 20000; seed++) { const s = fresh(level, seed, stake); if (ok(s)) return s; } assert.fail("no such hand in 20000 seeds"); }
const live = s => !s.over;
// cards by name, for hands built by hand: "A" "2".."10" "J" "Q" "K"
const C = name => ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"].indexOf(name);
const hand = (...names) => names.map(C);

// ---- the maths of the header, done again: the exact value of a hand with perfect play, every card drawn from all 52 (rank chances 1/13, ten-count 4/13)
const P = [0, 1 / 13, 1 / 13, 1 / 13, 1 / 13, 1 / 13, 1 / 13, 1 / 13, 1 / 13, 1 / 13, 4 / 13];
const add = (t, soft, v) => { let n = t + v, s = soft; if (v === 1 && n + 10 <= 21) { n += 10; s = true; } if (n > 21 && s) { n -= 10; s = false; } return [n, s]; };
function solve(cfg, pay, dbl) {         // pay: what a natural and a won double pay per $1; dbl: is the double offered at all
  const tables = {}; let ev = 0;
  for (let up = 1; up <= 10; up++) {
    const dm = new Map();
    const dealer = (t, soft) => {       // the dealer's final total from here: {bust, 17..21}
      const k = t + (soft ? "s" : "h"); if (dm.has(k)) return dm.get(k);
      let out = {};
      if (t > 21) out = {bust: 1}; else if (t > 17 || (t === 17 && !(soft && cfg.h17))) out = {[t]: 1};
      else for (let v = 1; v <= 10; v++) { const d = dealer(...add(t, soft, v)); for (const key in d) out[key] = (out[key] || 0) + P[v] * d[key]; }
      dm.set(k, out); return out;
    };
    const dd = {}; let norm = 0;         // given that the dealer has no two-card 21 (that hand is settled before the player acts)
    for (let v = 1; v <= 10; v++) { if ((up === 1 && v === 10) || (up === 10 && v === 1)) continue; norm += P[v]; const d = dealer(...add(up === 1 ? 11 : up, up === 1, v)); for (const key in d) dd[key] = (dd[key] || 0) + P[v] * d[key]; }
    for (const key in dd) dd[key] /= norm;
    const stand = (t, win = 1) => { let e = 0; for (const key in dd) { const d = Number(key); e += dd[key] * (key === "bust" || t > d ? win : t < d ? -1 : cfg.tie17 && d === 17 ? -1 : 0); } return e; };
    const hm = new Map();
    const hit = (t, soft) => { const k = t + (soft ? "s" : "h"); if (hm.has(k)) return hm.get(k); let e = 0; for (let v = 1; v <= 10; v++) { const [n, s] = add(t, soft, v); e += P[v] * (n > 21 ? -1 : Math.max(stand(n), hit(n, s))); } hm.set(k, e); return e; };
    const double = (t, soft) => { let e = 0; for (let v = 1; v <= 10; v++) { const [n] = add(t, soft, v); e += P[v] * (n > 21 ? -1 : stand(n, pay)); } return e; };
    tables[up] = {stand, hit, double};
    const dealer21 = up === 1 ? P[10] : up === 10 ? P[1] : 0;
    for (let a = 1; a <= 10; a++) for (let b = 1; b <= 10; b++) {
      const p = P[up] * P[a] * P[b], [t, soft] = add(a === 1 ? 11 : a, a === 1, b);
      if (t === 21) { ev += p * (1 - dealer21) * pay; continue; }
      let best = Math.max(stand(t), hit(t, soft));
      if (dbl && !soft && t >= cfg.dbl[0] && t <= cfg.dbl[1]) best = Math.max(best, double(t, soft));
      ev += p * (dealer21 * -1 + (1 - dealer21) * best);
    }
  }
  const choose = s => {                 // the perfect play for a live state
    const T = tables[value(s.dealer[0])], {t, soft} = total(s.player);
    const st = T.stand(t), h = T.hit(t, soft);
    if (canDouble(s) && T.double(t, soft) > Math.max(st, h)) return "double";
    return h > st ? "hit" : "stand";
  };
  return {ev, choose};
}
const payOf = stake => bonus(stake) / stake;
function playOut(s, choose) { for (let g = 0; g < 40 && !s.over; g++) s = act(s, {t: choose(s)}); assert.ok(s.over, "the hand ends"); return s; }

test("the level sets the table's rules, and a bad level or stake is clamped", () => {
  assert.deepEqual(config(1), {h17: false, dbl: [10, 11], tie17: false}); assert.deepEqual(config(5), {h17: true, dbl: [11, 11], tie17: true});
  for (const [bad, want] of [[0, 1], [9, 5], ["x", 1], [undefined, 1], [2.6, 3]]) assert.equal(fresh(bad).level, want);
  for (const [bad, want] of [[0, 1], [-5, 1], [99, 10], ["x", 1], [undefined, 1], [5.9, 5]]) { assert.equal(cleanStake(bad), want); assert.equal(start(rngFrom(1), 1, bad).stake, want); }
  assert.deepEqual([1, 2, 5, 10].map(bonus), [1, 3, 7, 15]);
  assert.equal(game("cards").pay.maxWin, 1.5, "the catalog's top pay is the 3:2 this file pays");
  for (let l = 2; l <= 5; l++) assert.ok(EDGE[l - 1] < EDGE[l - 2] && EDGE[l - 1] < 0, "every level is a little dearer than the one before");
});

test("cards: values, soft and hard totals, a two-card 21", () => {
  assert.deepEqual(hand("A", "5", "10", "J", "Q", "K").map(value), [1, 5, 10, 10, 10, 10]);
  assert.deepEqual(total(hand("A", "6")), {t: 17, soft: true}); assert.deepEqual(total(hand("A", "6", "9")), {t: 16, soft: false});
  assert.deepEqual(total(hand("A", "A")), {t: 12, soft: true}); assert.deepEqual(total(hand("K", "Q", "5")), {t: 25, soft: false});
  assert.ok(natural(hand("A", "K")) && natural(hand("10", "A")) && !natural(hand("7", "7", "7")) && !natural(hand("K", "Q")));
  assert.equal(rank(51), 12); assert.equal(suit(51), 3); assert.equal(suit(13), 1); assert.equal(value(13), 1);
});

test("a start is seeded, JSON-able, deals two and two, and settles a two-card 21 at once", () => {
  assert.deepEqual(fresh(2, 42), fresh(2, 42)); assert.notDeepEqual(fresh(2, 42), fresh(2, 43));
  let live21 = 0, seen = new Set();
  for (let seed = 1; seed <= 3000; seed++) {
    const s = fresh(1 + seed % 5, seed, [1, 2, 5, 10][seed % 4]);
    assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
    assert.equal(s.player.length, 2); assert.equal(s.dealer.length, 2);
    for (const c of [...s.player, ...s.dealer]) { assert.ok(Number.isInteger(c) && c >= 0 && c < 52); seen.add(c); }
    const p = natural(s.player), d = natural(s.dealer);
    if (p || d) { live21++; assert.equal(s.over, p && d ? "push" : p ? "natural" : "dealer21"); assert.equal(s.net, p && d ? 0 : p ? bonus(s.stake) : -s.stake); assert.equal(s.open, true); }
    else { assert.equal(s.over, null); assert.equal(result(s), null); assert.equal(s.open, false); }
  }
  assert.equal(seen.size, 52, "every card of the 52 turns up"); assert.ok(live21 > 150 && live21 < 450, "about one start in eleven has a two-card 21: " + live21);
});

test("a hand can be won and lost: stand on a good hand, hit until it breaks", () => {
  let wins = 0, losses = 0, pushes = 0;
  for (let seed = 1; seed <= 400; seed++) {
    let s = fresh(1, seed); if (s.over) continue;
    const stood = act(s, {t: "stand"}); assert.ok(stood.over && stood.open); assert.equal(stood.player.length, 2);
    const d = total(stood.dealer); assert.ok(d.t >= 17, "the dealer draws to 17: " + d.t);
    const r = result(stood); if (r.won) { wins++; assert.equal(r.net, 10); } else if (r.net === 0) pushes++; else { losses++; assert.equal(r.net, -10); }
    for (let g = 0; g < 30 && !s.over; g++) s = act(s, {t: "hit"});          // never standing: over 21, or stopped by a 21
    assert.ok(s.over); if (s.over === "bust") { assert.ok(total(s.player).t > 21); assert.deepEqual(result(s), {won: false, score: 0, net: -10}); assert.equal(s.dealer.length, 2, "the dealer does not draw against a broken hand"); }
    else assert.equal(total(s.player).t, 21);
  }
  assert.ok(wins > 80 && losses > 80 && pushes > 5, JSON.stringify({wins, losses, pushes}));
});

test("the result: won only with money gained, the score follows the net, and it never changes", () => {
  const s = playOut(find(live), () => "stand"), r = result(s);
  assert.deepEqual(result(s), r); assert.equal(r.won, r.net > 0);
  assert.equal(act(s, {t: "hit"}), s); assert.equal(act(s, {t: "stand"}), s); assert.equal(act(s, {t: "move", d: 1}), s);
  const nat = find(s => s.over === "natural"); assert.deepEqual(result(nat), {won: true, score: 1, net: 15});
  assert.deepEqual(result(find(s => s.over === "natural", 1, 5)), {won: true, score: 1, net: 7});
  assert.deepEqual(result(find(s => s.over === "natural", 1, 1)), {won: true, score: 1, net: 1});
  assert.deepEqual(result(find(s => s.over === "dealer21")), {won: false, score: 0, net: -10});
  assert.deepEqual(result(find(s => s.over === "push")), {won: false, score: 0.4, net: 0});
});

test("the double: only on the named two-card totals, one card, a win pays 3:2, a loss costs the stake and no more", () => {
  const ten = find(s => live(s) && [10, 11].includes(total(s.player).t));
  assert.ok(canDouble(ten));
  let won = 0, lost = 0;
  for (let seed = 1, n = 0; n < 300; seed++) {
    const s = fresh(1, seed); if (!live(s) || !canDouble(s)) continue;
    const d = act(s, {t: "double"}); n++;
    assert.ok(d.over && d.doubled); assert.equal(d.player.length, 3);
    const r = result(d); assert.ok([15, 0, -10].includes(r.net), "a doubled hand nets +15, 0 or -10: " + r.net);
    if (r.net > 0) { won++; assert.equal(r.score, 1); } else if (r.net < 0) lost++;
  }
  assert.ok(won > 100 && lost > 50, JSON.stringify({won, lost}));
  const twelve = find(s => live(s) && total(s.player).t === 12); assert.ok(!canDouble(twelve)); assert.equal(act(twelve, {t: "double"}), twelve, "not on 12");
  const hitOnce = find(s => { if (!live(s)) return false; const n = act(s, {t: "hit"}); return !n.over && [10, 11].includes(total(n.player).t); });
  const after = act(hitOnce, {t: "hit"}); assert.ok(!canDouble(after)); assert.equal(act(after, {t: "double"}), after, "not after a hit");
  const one = find(s => live(s) && [10, 11].includes(total(s.player).t), 1, 1); assert.ok(!canDouble(one), "3:2 of $1 is $1: no double at $1"); assert.equal(act(one, {t: "double"}), one);
  const l3 = find(s => live(s) && total(s.player).t === 10, 3); assert.ok(!canDouble(l3), "level 3 doubles on 11 only");
  assert.ok(canDouble(find(s => live(s) && total(s.player).t === 11, 3)));
});

test("the cursor: left and right walk HIT, STAND, DOUBLE, skip a double that is not offered, and confirm plays it", () => {
  assert.deepEqual(BUTTONS, ["hit", "stand", "double"]);
  const plain = find(s => live(s) && total(s.player).t === 13);
  let s = act(plain, {t: "move", d: 1}); assert.equal(s.cur, 1); s = act(s, {t: "move", d: 1}); assert.equal(s.cur, 0, "DOUBLE is skipped"); s = act(s, {t: "move", d: -1}); assert.equal(s.cur, 1);
  assert.deepEqual(act(s, {t: "go"}), {...act(plain, {t: "stand"}), cur: 1}, "confirm on STAND stands");
  assert.deepEqual(act(plain, {t: "go"}), act(plain, {t: "hit"}), "the cursor starts on HIT");
  const ten = find(s => live(s) && total(s.player).t === 10);
  s = act(act(ten, {t: "move", d: 1}), {t: "move", d: 1}); assert.equal(s.cur, 2); assert.deepEqual(act(s, {t: "go"}), {...act(ten, {t: "double"}), cur: 2});
  const small = find(s => { if (!live(s) || total(s.player).t !== 10) return false; return !act(s, {t: "hit"}).over; });
  assert.equal(act(act(small, {t: "move", d: -1}), {t: "hit"}).cur, 0, "after a hit the cursor leaves DOUBLE");
});

test("the dealer: stands on every 17 at level 1, hits a soft 17 from level 2, and takes the ties at 17 from level 4", () => {
  const base = find(s => live(s) && total(s.player).t === 17);
  const versus = (level, dealer, player = base.player) => act({...base, ...config(level), level, player, dealer}, {t: "stand"});
  assert.equal(versus(1, hand("A", "6")).dealer.length, 2); assert.equal(versus(1, hand("A", "6")).over, "push");
  assert.ok(versus(2, hand("A", "6")).dealer.length > 2, "a soft 17 is hit");
  assert.equal(versus(2, hand("10", "7")).dealer.length, 2, "a hard 17 is not"); assert.equal(versus(2, hand("10", "7")).over, "push");
  assert.equal(versus(4, hand("10", "7")).over, "lose"); assert.equal(versus(4, hand("10", "7")).net, -10);
  assert.equal(versus(4, hand("10", "8"), hand("10", "8")).over, "push", "only the ties at 17 are the dealer's");
  assert.equal(versus(1, hand("10", "6", "K")).over, "dealerbust"); assert.equal(versus(1, hand("10", "9")).over, "lose"); assert.equal(versus(1, hand("10", "6", "A")).dealer.length, 3);
  for (let seed = 1; seed <= 500; seed++) for (const l of [1, 2]) {
    const s = act(fresh(l, seed), {t: "stand"}); if (!s || s.dealer.length === 2) continue;
    const before = total(s.dealer.slice(0, -1)); assert.ok(before.t < 17 || (l === 2 && before.t === 17 && before.soft), "the dealer drew only when the rule said so");
  }
});

test("the net is never below the stake, never above 3:2, and whole dollars, whatever is played", () => {
  for (let seed = 1; seed <= 4000; seed++) {
    const stake = [1, 2, 5, 10][seed % 4], rng = rngFrom(seed + 77); let s = fresh(1 + seed % 5, seed, stake);
    for (let g = 0; g < 60 && !s.over; g++) s = act(s, {t: ["hit", "stand", "double", "go", "move"][Math.floor(rng() * 5)], d: rng() < 0.5 ? 1 : -1});
    if (!s.over) s = act(s, {t: "stand"});
    const r = result(s);
    assert.ok(Number.isInteger(r.net) && r.net >= -stake && r.net <= bonus(stake) && r.net <= stake * 1.5, `seed ${seed}: ${r.net} on $${stake}`);
    assert.equal(r.won, r.net > 0); assert.ok(r.score >= 0 && r.score <= 1); assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
  }
});

test("the house edge: the header's table is what the sums give, and what 200,000 seeded hands a setting give", () => {
  // exact: the same dynamic programme as the header describes
  for (let l = 1; l <= 5; l++) assert.ok(Math.abs(solve(config(l), 1.5, true).ev * 100 - EDGE[l - 1]) < 0.006, `level ${l}: ${(solve(config(l), 1.5, true).ev * 100).toFixed(3)} against ${EDGE[l - 1]}`);
  const five = [1, 2, 3, 4, 5].map(l => solve(config(l), 1.4, true).ev * 100), one = [1, 2, 3, 4, 5].map(l => solve(config(l), 1, false).ev * 100);
  for (const [got, want] of [[five, [-1.28, -1.49, -2.20, -3.00, -3.72]], [one, [-4.68, -4.90, -4.90, -6.43, -6.43]]]) got.forEach((v, i) => assert.ok(Math.abs(v - want[i]) < 0.006, `level ${i + 1}: ${v.toFixed(3)} against ${want[i]}`));
  assert.ok(Math.abs(solve({...config(1), dbl: [99, 99]}, 1.5, true).ev * 100 + 2.42) < 0.006, "no double at all: 2.42%");
  assert.ok(Math.abs(solve({...config(1), dbl: [4, 21]}, 1.5, true).ev * 100 - 4.06) < 0.006, "a double on any hard two cards would favour the player by 4%");
  // played: perfect play over a seeded rng lands on the exact value (one hand's spread is about 1.1 stakes, so 200,000 hands are good to about 0.25%: 1% is four of those)
  const N = 200000;
  for (const [level, stake] of [[1, 10], [1, 5], [1, 2], [1, 1], [3, 10], [5, 10]]) {
    const {ev, choose} = solve(config(level), payOf(stake), bonus(stake) > stake);
    let sum = 0, low = 0;
    for (let seed = 1; seed <= N; seed++) { const r = result(playOut(start(rngFrom(seed * 7919 + level), level, stake), choose)); sum += r.net; if (r.net < low) low = r.net; }
    const mean = sum / N / stake;
    assert.ok(Math.abs(mean - ev) < 0.01, `level ${level} at $${stake}: played ${(mean * 100).toFixed(2)}%, exact ${(ev * 100).toFixed(2)}%`);
    assert.ok(mean < 0.006 && mean > -0.08, `the house has an edge and a fair one: ${(mean * 100).toFixed(2)}%`);
    assert.equal(low, -stake, "the worst hand of them all lost the stake and nothing more");
  }
  // played badly it costs more: always standing, and hitting to 17 like the dealer
  for (const [name, choose, lo, hi] of [["always stand", () => "stand", -0.20, -0.10], ["hit to 17", s => total(s.player).t < 17 ? "hit" : "stand", -0.09, -0.03]]) {
    let sum = 0; for (let seed = 1; seed <= 100000; seed++) sum += result(playOut(start(rngFrom(seed * 31 + 5), 1, 10), choose)).net;
    const mean = sum / 100000 / 10; assert.ok(mean > lo && mean < hi, `${name}: ${(mean * 100).toFixed(2)}%`);
  }
});

test("inputs are never trusted and the state is never mutated", () => {
  const s = find(s => live(s) && total(s.player).t === 10), frozen = JSON.stringify(s);
  for (const bad of [null, undefined, "hit", 7, {}, {t: "win"}, {t: "natural"}, {won: true}, {net: 15}, {t: "move"}, {t: "move", d: 2}, {t: "move", d: 0}, {t: "deal"}, {t: "bet", stake: 100}])
    assert.equal(act(s, bad), s, JSON.stringify(bad));
  for (const ok of [{t: "hit"}, {t: "stand"}, {t: "double"}, {t: "go"}, {t: "move", d: 1}, {t: "move", d: -1}]) assert.notEqual(act(s, ok), s, JSON.stringify(ok));
  assert.equal(JSON.stringify(s), frozen);
  assert.equal(act(null, {t: "hit"}), null); assert.equal(result(null), null); assert.equal(result(s), null);
});
