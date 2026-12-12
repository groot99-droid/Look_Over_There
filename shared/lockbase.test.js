import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as B from "./lockbase.js";
import * as door from "./mg_lockpick.js";
import * as pad from "./mg_padlock.js";
import * as vent from "./mg_vent_grille.js";
import * as cell from "./mg_cell_door.js";
import {rngFrom, GAMES, game} from "./minigames.js";

const LOCKS = {lockpick: door, padlock: pad, vent_grille: vent, cell_door: cell};
const play = M => {                                  // play it the way a person can: lift by taps until the pin binds, wait for the needle, set
  const liftTo = s => { while (M.feel(s) < 1) s = M.act(s, {t: "nudge", d: s.lift < s.pins[s.cur].at ? 1 : -1}); return s; };
  const waitBand = s => { for (let i = 0; i < 2000 && !M.inBand(s); i++) s = M.tick(s, 0.02); assert.ok(M.inBand(s)); return s; };
  return s => { for (let g = 0; g < 50 && !M.result(s); g++) s = M.act(waitBand(liftTo(s)), {t: "set"}); return s; };
};

test("every lock-picking game is a catalog game whose rules come from the base and whose id is its lock's", () => {
  for (const [id, M] of Object.entries(LOCKS)) {
    assert.equal(game(id).kind, "lock", id); assert.equal(M.start(rngFrom(1), 1).lock, id);
    assert.equal(fs.existsSync(new URL(`../mg/${id}.js`, import.meta.url)), true, id + " has a view");
  }
  assert.equal(GAMES.filter(g => g.kind === "lock").map(g => g.id).sort().join(), ["cell_door", "lockpick", "padlock", "safe", "vent_grille"].join());
});

test("a lock type is cleaned: a nonsense description plays as the door lock, and the door lock is the base's own numbers", () => {
  const plain = B.lockType({});
  assert.deepEqual([1, 2, 3, 4, 5].map(l => B.config(plain, l)), [1, 2, 3, 4, 5].map(l => door.config(l)));
  assert.deepEqual(door.config(3), {pins: 5, tol: 0.07, band: 0.32, period: 2.4, time: 90});
  const odd = B.lockType({pins: [1, 2], tol: "x", band: 99, period: -4, picks: 0, timeBase: NaN, snap: 7, skin: 4, id: 5});
  assert.deepEqual(odd.pins, [3, 4, 5, 6, 7]); assert.equal(odd.tol, 1); assert.equal(odd.band, 1.5); assert.equal(odd.period, 0.4); assert.equal(odd.picks, 1); assert.equal(odd.snap, 0.9);
  assert.equal(odd.skin, "door"); assert.equal(odd.id, "lock"); assert.equal(B.lockType(null).picks, 3);
  for (let l = 1; l <= 5; l++) { const c = B.config({band: 1.5}, l); assert.ok(c.band <= 0.6, "a band never covers most of the gauge"); }
});

test("each lock feels different: pins, picks, time, tolerance, band and needle all differ from the door lock, and every level is harder than the last", () => {
  const sig = M => JSON.stringify([1, 2, 3, 4, 5].map(l => M.config(l)));
  assert.equal(new Set(Object.values(LOCKS).map(sig)).size, 4);
  const pickc = Object.fromEntries(Object.entries(LOCKS).map(([id, M]) => [id, M.start(rngFrom(1), 1).picks]));
  assert.deepEqual(pickc, {lockpick: 3, padlock: 3, vent_grille: 2, cell_door: 4});
  for (const [id, M] of Object.entries(LOCKS)) for (let l = 2; l <= 5; l++) {
    const a = M.config(l - 1), b = M.config(l);
    assert.ok(b.pins >= a.pins && b.tol < a.tol && b.band < a.band && b.period < a.period && b.time >= a.time - 1, id + " level " + l);
  }
  assert.ok(pad.config(1).pins < door.config(1).pins && cell.config(5).time > door.config(5).time && vent.config(1).time < door.config(1).time);
});

test("a start is seeded, JSON-able, inside the lock; the door lock keeps its exact state shape, the vent grille keeps a seeded stream", () => {
  for (const [id, M] of Object.entries(LOCKS)) for (let seed = 1; seed <= 60; seed++) for (let l = 1; l <= 5; l++) {
    const s = M.start(rngFrom(seed), l);
    assert.deepEqual(M.start(rngFrom(seed), l), s); assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
    assert.equal(s.pins.length, M.config(l).pins, id); assert.ok(s.band.lo >= 0.1 && s.band.hi <= 0.9 && s.band.hi > s.band.lo, id + " band");
    for (const p of s.pins) assert.ok(p.at >= 0.25 && p.at <= 0.85 && !p.set);
    assert.equal(M.result(s), null); assert.equal("rs" in s, id === "vent_grille");
  }
  assert.notDeepEqual(vent.start(rngFrom(1), 2).pins, vent.start(rngFrom(2), 2).pins);
});

test("every lock at every level can be opened by lifting to the bind and setting in the band, inside its clock, at every seed tried", () => {
  for (const [id, M] of Object.entries(LOCKS)) for (let seed = 1; seed <= 40; seed++) for (let l = 1; l <= 5; l++) {
    const s = play(M)(M.start(rngFrom(seed), l)), r = M.result(s);
    assert.equal(s.over, "open", `${id} level ${l} seed ${seed}`); assert.equal(r.won, true); assert.ok(r.score > 0.5 && r.score <= 1, id + " " + r.score);
    assert.equal(s.picks, s.maxPicks); assert.ok(s.pins.every(p => p.set));
  }
});

test("the score counts the picks you kept out of the lock's own picks, and a lock with more picks forgives more", () => {
  for (const [id, M] of Object.entries(LOCKS)) {
    const clean = M.result(play(M)(M.start(rngFrom(5), 1)));
    let rough = M.start(rngFrom(5), 1); rough = M.act(M.act(rough, {t: "set"}), {t: "set"});          // a bend, then a snap
    if (rough.over) continue;                                                                           // (a brittle pick may snap twice in a row and lose: the snap test covers it)
    rough = play(M)(rough); assert.equal(rough.picks, rough.maxPicks - 1, id); assert.ok(M.result(rough).score < clean.score, id);
  }
  const s = vent.start(rngFrom(1), 1); assert.equal(s.maxPicks, 2);
  let lost = {...s, picks: 1}; lost = play(vent)(lost); assert.equal(vent.result(lost).score <= 0.75, true, "half the picks kept is half of half the score");
});

test("running out of picks or time loses with a little for the pins set; the door lock loses as it always did", () => {
  for (const [id, M] of Object.entries(LOCKS)) {
    let s = M.start(rngFrom(3), 1); for (let i = 0; i < 40 && !s.over; i++) s = M.act(s, {t: "set"});
    assert.equal(s.over, "picks", id); assert.equal(s.picks, 0); assert.deepEqual(M.result(s), {won: false, score: 0}); assert.equal(M.act(s, {t: "set"}), s);
    let t = M.start(rngFrom(3), 1); while (!t.over) t = M.tick(t, 0.25);
    assert.equal(t.over, "time", id); assert.deepEqual(M.result(t), {won: false, score: 0});
  }
});

test("snap chance: a brittle pick may snap the first time it bends, by its own seeded stream; a door lock's pick never does", () => {
  const outcomes = new Set();
  for (let seed = 1; seed <= 200; seed++) { const n = vent.act(vent.start(rngFrom(seed), 1), {t: "set"}); outcomes.add(n.last); assert.equal(n.last === "snap", n.picks === 1); assert.equal(n.last === "bend", n.bent); }
  assert.deepEqual([...outcomes].sort(), ["bend", "snap"]);
  let snaps = 0; for (let seed = 1; seed <= 2000; seed++) if (vent.act(vent.start(rngFrom(seed), 1), {t: "set"}).last === "snap") snaps++;
  assert.ok(snaps > 2000 * 0.14 && snaps < 2000 * 0.26, "about one in five: " + snaps);
  const s = vent.start(rngFrom(9), 1), a = vent.act(s, {t: "set"}), b = vent.act(s, {t: "set"}); assert.deepEqual(a, b, "the same state answers the same way: act() is pure");
  assert.notEqual(a.rs, s.rs, "a draw moves the stream on");
  for (let seed = 1; seed <= 100; seed++) for (const M of [door, pad, cell]) assert.equal(M.act(M.start(rngFrom(seed), 1), {t: "set"}).last, "bend");
  assert.equal(B.lockType({snap: 0}).snap, 0);
});

test("inputs are never trusted and the state is never mutated, in every lock", () => {
  for (const M of Object.values(LOCKS)) {
    const s = M.tick(M.start(rngFrom(9), 2), 0.1), frozen = JSON.stringify(s);
    for (const bad of [null, undefined, "set", 7, {}, {t: "win"}, {won: true}, {t: "select", d: 2}, {t: "pin", i: -1}, {t: "pin", i: 99}, {t: "pin", i: 0}, {t: "hold", d: 5}, {t: "nudge", d: 0.5}]) assert.equal(M.act(s, bad), s, JSON.stringify(bad));
    for (const ok of [{t: "select", d: 1}, {t: "pin", i: 1}, {t: "hold", d: 1}, {t: "nudge", d: 1}, {t: "set"}]) assert.notEqual(M.act(s, ok), s);
    M.tick(s, 0.1); M.act(s, {t: "set"}); assert.equal(JSON.stringify(s), frozen);
  }
});

test("the lock views exist, are one line of glue each, and name a skin the base draws", () => {
  const base = fs.readFileSync(new URL("../mg/lockbase.js", import.meta.url), "utf8");
  for (const [id, M] of Object.entries(LOCKS)) {
    const v = fs.readFileSync(new URL(`../mg/${id}.js`, import.meta.url), "utf8");
    assert.match(v, /mountLock\(el, api, rules, rules\.[A-Z_]+\.skin\)/, id); assert.ok(v.split("\n").filter(l => l && !l.startsWith("//")).length <= 5, id + " is glue only");
    assert.ok(new RegExp(`\\b${M.start(rngFrom(1), 1) && (id === "lockpick" ? "door" : id === "padlock" ? "padlock" : id === "vent_grille" ? "vent" : "cell")}: \\{`).test(base), id + " skin");
  }
});
