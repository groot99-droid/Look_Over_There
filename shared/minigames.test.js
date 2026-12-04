import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {GAMES, ARCADE, ROTATION, STAKE, game, isWager, placements, newMg, cleanMg, rollDay, settle, canPlay, stakes, capLeft, earnedToday, isCleared, arcadePage, hash, rngFrom, clampLevel} from "./minigames.js";

const IDS = ["lockpick", "padlock", "vent_grille", "cell_door", "hack", "wires", "safe", "cards", "dice", "shell", "arcade_corridor", "arcade_sweep", "arcade_filing",
  "pg_swing", "pg_slide", "pg_seesaw", "pg_merry_go_round", "pg_monkey_bars", "pg_sandbox", "pg_spring_riders", "pg_climbing_frame",
  "freethrow", "rally", "lap", "stones", "ring", "doorframe", "hopscotch", "mirror"];
const world = new URL("../world/", import.meta.url);
const docs = fs.readdirSync(world).filter(f => f.endsWith(".json")).map(f => [f.slice(0, -5), JSON.parse(fs.readFileSync(new URL(f, world), "utf8"))]);
const all = docs.flatMap(([id, doc]) => placements(id, doc).map(p => ({scene: id, ...p})));

test("the catalog is the 29 games of the plan, each fully described", () => {
  assert.deepEqual(GAMES.map(g => g.id), IDS);
  assert.equal(new Set(GAMES.map(g => g.title)).size, 29);
  for (const g of GAMES) {
    assert.ok(/^[a-z][a-z0-9_]*$/.test(g.id) && g.title && g.what && g.verb && g.where, g.id);
    assert.ok(["skill", "puzzle", "lock", "hack", "wager"].includes(g.kind), g.id);
    assert.equal(game(g.id), g);
    if (isWager(g)) assert.ok(g.pay.maxWin >= 1 && g.pay.maxWin <= 2 && g.pay.cap > 0 && g.pay.cap <= 30, g.id);
    else {
      assert.ok(g.pay.min >= 2 && g.pay.max <= 12 && g.pay.min < g.pay.max, g.id + " pays about $2 to $12 by score");
      assert.ok(g.pay.cap >= g.pay.max && g.pay.cap <= 30, g.id);
      if (g.pay.first) assert.ok(g.pay.first > g.pay.max && g.pay.first <= g.pay.cap, g.id + ": a first clear pays more than a repeat and fits the cap");
    }
  }
  assert.deepEqual(GAMES.filter(isWager).map(g => g.id), ["cards", "dice", "shell"]);
  assert.deepEqual(ARCADE.map(g => g.id), ["arcade_corridor", "arcade_sweep", "arcade_filing"]);
  assert.equal(game("nope"), null);
  for (const id of ROTATION) assert.equal(game(id).kind, "puzzle", id);
});

test("every game has a place in the real world files (the arcade games: the computer)", () => {
  const placed = new Set(all.map(p => p.game));
  for (const g of GAMES) {
    if (g.arcade) { assert.ok(!placed.has(g.id), g.id + " is on the computer, not in the world"); assert.match(g.where, /computer/); }
    else assert.ok(placed.has(g.id), g.id + " has no placement in world/*.json");
  }
  assert.ok(all.length >= 80, "placements: " + all.length);
});

test("the placements are where the plan says", () => {
  const of = (scene, game) => all.filter(p => p.scene === scene && (!game || p.game === game));
  assert.equal(of("lobby", "cards").length, 3);
  assert.equal(of("market", "dice").length, 1); assert.equal(of("market", "shell").length, 1); assert.equal(of("market").length, 2);
  assert.equal(of("rdwe_finale", "hack").length, 4); assert.equal(of("control_room", "hack").length, 3);
  assert.equal(of("key_room", "lockpick").length, 1); assert.equal(of("mirror_bathroom", "mirror").length, 1);
  assert.deepEqual(of("endless_hills").map(p => p.game).sort(), ["doorframe", "hopscotch", "ring", "stones"]);
  assert.equal(of("playground").filter(p => p.game.startsWith("pg_")).length, 8);
  assert.deepEqual(of("sports").map(p => p.game).sort(), ["freethrow", "rally"]); assert.deepEqual(of("racetrack").map(p => p.game), ["lap"]);
  assert.equal(of("roof", "safe").length, 1); assert.ok(all.filter(p => p.game === "safe" && p.scene.startsWith("gbi_")).length >= 4);
  assert.equal(all.filter(p => p.game === "vent_grille" && p.scene.startsWith("gbi_")).length, 4, "the four vents of Going back in are vent grilles");
  assert.deepEqual(all.filter(p => p.game === "lockpick").map(p => p.spot), ["key_room/Spot_puzzle_1"], "the plain lock pick keeps the key room");
  assert.deepEqual(all.filter(p => p.game === "padlock").map(p => p.spot), ["meadow/Shed_padlock"]);
  assert.deepEqual(all.filter(p => p.game === "cell_door").map(p => p.spot), ["control_room/DoorLeaf_cell"]);
  assert.ok(all.filter(p => p.game === "hack" && /^(checkpoint|labs|corridors|breaker_room)/.test(p.scene)).length >= 6, "the card readers");
  assert.ok(of("breaker_room", "wires").length === 3 && of("basement", "wires").length === 1);
  for (const p of all.filter(p => p.scene.startsWith("gbi_") && /Spot_puzzle/.test(p.spot))) assert.equal(p.game, "wires");
  for (const s of ["sub_pool_01", "sub_pool_11", "maze_01", "maze_07", "tree_house", "bookstore_desk"]) { const p = of(s); assert.equal(p.length, 1, s); assert.ok(ROTATION.includes(p[0].game), s); }
  assert.equal(of("lobby").filter(p => ROTATION.includes(p.game)).length, 2);
  const rotating = new Set(all.filter(p => /^(sub_pool|maze)_/.test(p.scene)).map(p => p.game));
  assert.ok(rotating.size >= 4, "the pools and mazes do not all get the same game: " + [...rotating]);
  for (const p of of("rdwe_finale")) assert.equal(p.flag, "cameras_off:rdwe_finale");
});

test("the lock placements outside the spots: the cell door is the scene file's own door, the shed's padlock an explicit coordinate on open ground beside its door", async () => {
  const {MEADOW, meadowDoc} = await import("./forest.js");
  const cd = all.find(p => p.game === "cell_door"), door = docs.find(([id]) => id === "control_room")[1].doors.find(d => d.puzzle === "cell");
  assert.deepEqual(cd.at, [door.hinge[0] + 0.7, door.hinge[1], door.hinge[2]], "derived from the door, not typed in"); assert.equal(cd.level, 3); assert.equal(cd.reach, 1.5);
  const cr = placements("control_room", docs.find(([id]) => id === "control_room")[1]), others = cr.filter(p => p.game !== "cell_door");
  assert.equal(cr[0].game, "cell_door", "listed first, so it wins where it stands");
  for (const o of others) assert.ok(Math.hypot(o.at[0] - cd.at[0], o.at[2] - cd.at[2]) > cd.reach, "the hack's own spot " + o.spot + " is not under the cell door's reach");
  assert.equal(placements("control_room", {doors: [{name: "x", puzzle: "cell", hinge: [1, 2]}, {name: "y", hinge: [1, 2, 3]}, null]}).length, 0, "a malformed or other door is left out");
  const pd = all.find(p => p.game === "padlock"), m = meadowDoc(), d = MEADOW.shed.door;
  assert.equal(pd.scene, "meadow"); assert.equal(pd.at[1], 0);
  assert.ok(Math.hypot(pd.at[0] - MEADOW.shed.at[0], pd.at[2] - MEADOW.shed.at[1]) < 6, "at the shed");
  assert.ok(Math.hypot(pd.at[0] - d.at[0], pd.at[2] - d.at[1]) > d.reach + 0.2, "the shed door's own locked prompt still has its spot");
  assert.ok(Math.hypot(pd.at[0] - d.at[0], pd.at[2] - d.at[1]) < 4, "but it is the shed's");
  assert.equal(m.colliders.some(c => c.max[1] > 0.2 && pd.at[0] > c.min[0] - 0.3 && pd.at[0] < c.max[0] + 0.3 && pd.at[2] > c.min[2] - 0.3 && pd.at[2] < c.max[2] + 0.3), false, "nothing solid stands on it");
  assert.equal(placements("meadow", {}).length, 1, "the meadow's file has no spots: the padlock does not depend on one");
  assert.equal(pd.prompt, "Press F to pick the padlock");
});

test("a placement is complete and stable; a malformed spot is left out", () => {
  const keys = new Set();
  for (const p of all) {
    assert.ok(game(p.game), p.game); assert.ok(p.at.length === 3 && p.at.every(Number.isFinite), p.spot);
    assert.ok(p.reach >= 1.5 && p.reach <= 3, p.spot); assert.equal(p.level, clampLevel(p.level)); assert.ok(p.level >= 1 && p.level <= 5);
    assert.equal(p.prompt, `Press F to ${game(p.game).verb}`); assert.ok(p.spot.startsWith(p.scene + "/"));
    assert.ok(!keys.has(p.spot), "one game per spot: " + p.spot); keys.add(p.spot);
  }
  const [id, doc] = docs.find(([id]) => id === "lobby");
  assert.deepEqual(placements(id, doc), placements(id, JSON.parse(JSON.stringify(doc))), "the same every time");
  assert.deepEqual(placements("nowhere", {}), []); assert.deepEqual(placements("nowhere", null), []); assert.deepEqual(placements(7, doc), []);
  assert.deepEqual(placements("lobby", {spots: [null, 4, {kind: "dealer"}, {kind: "dealer", name: "x", position: [1, "2", 3]}, {kind: "dealer", name: "x", position: [1, 2]}, {kind: "nope", name: "x", position: [0, 0, 0]}]}), []);
  const dice = all.find(p => p.game === "dice"); assert.deepEqual(dice.at, [-19, 0, -15], "in front of the stall's counter, not on its keeper");
  assert.equal(all.find(p => p.spot === "gbi_B1_3/Spot_vent_1").game, "vent_grille"); assert.equal(all.find(p => p.spot === "gbi_B1_3/Spot_vent_1").level, 5); assert.equal(all.find(p => p.spot === "gbi_L4_1/Spot_vent_1").level, 1);
  assert.equal(all.find(p => p.spot === "checkpoint_3/Spot_reader_registrar_hall").level, 4);
});

test("a skill game pays by score, only on a win, and never more than its cap in a day", () => {
  for (const g of GAMES.filter(g => !isWager(g))) {
    let mg = newMg(), total = 0;
    assert.equal(settle(mg, g.id, {won: false, score: 1}, 1).pay, 0, g.id + ": a loss pays nothing");
    const lo = settle(mg, g.id, {won: true, score: 0}, 1).pay, hi = settle(mg, g.id, {won: true, score: 1}, 1).pay;
    assert.equal(lo, g.pay.min); assert.equal(hi, g.pay.max);
    for (let i = 0; i < 200; i++) { const r = settle(mg, g.id, {won: true, score: 1}, 1, {spot: "s/" + i}); assert.ok(r.pay >= 0 && r.pay <= (g.pay.first || g.pay.max)); total += r.pay; mg = r.mgState; }
    assert.equal(total, g.pay.cap, g.id + " paid exactly its cap over 200 perfect games at 200 fresh spots");
    assert.equal(earnedToday(mg, g.id, 1), g.pay.cap); assert.equal(capLeft(mg, g.id, 1), 0); assert.equal(mg.plays[g.id], 200);
    const more = settle(mg, g.id, {won: true, score: 1}, 1); assert.equal(more.pay, 0); assert.equal(more.capped, true);
    assert.equal(settle(mg, g.id, {won: true, score: 1}, 2).pay, g.pay.max, "the next day it pays again");
  }
});

test("the first clear of a spot pays more, once; a repeat pays by score", () => {
  let r = settle(newMg(), "lockpick", {won: true, score: 0.5}, 1, {spot: "key_room/Spot_puzzle_1"});
  assert.equal(r.pay, 15); assert.equal(r.first, true); assert.ok(isCleared(r.mgState, "key_room/Spot_puzzle_1"));
  const again = settle(r.mgState, "lockpick", {won: true, score: 0.5}, 1, {spot: "key_room/Spot_puzzle_1"});
  assert.equal(again.pay, 7); assert.equal(again.first, false);
  assert.equal(settle(r.mgState, "lockpick", {won: true, score: 0.5}, 9, {spot: "key_room/Spot_puzzle_1"}).first, false, "not again on another day");
  assert.equal(settle(newMg(), "lockpick", {won: false, score: 1}, 1, {spot: "a/b"}).mgState.cleared["a/b"], undefined, "a loss clears nothing");
  assert.equal(settle(newMg(), "pg_swing", {won: true, score: 1}, 1, {spot: "playground/x"}).first, false, "a game without a first-clear pay has none");
  assert.equal(settle(newMg(), "lockpick", {won: true, score: 1}, 1, {spot: "bad key!"}).first, false);
  r = settle(newMg(), "hack", {won: true, score: 1}, 1, {spot: "rdwe_finale/Spot_computer_1", flag: "cameras_off:rdwe_finale"});
  assert.equal(r.mgState.flags["cameras_off:rdwe_finale"], true);
  assert.deepEqual(settle(newMg(), "hack", {won: false, score: 1}, 1, {flag: "cameras_off:rdwe_finale"}).mgState.flags, {});
});

test("a wager settles by net: never more than the stake lost, never more than stake x maxWin won, never more than the cap in a day", () => {
  for (const g of GAMES.filter(isWager)) {
    for (const stake of [1, 2, 5, 10]) {
      for (const net of [-1e9, -stake - 1, -stake, -1, 0, 1, stake, stake * 2, 1e9, NaN, "x", undefined]) for (const won of [true, false, "yes", undefined]) {
        const r = settle(newMg(), g.id, {won, score: 1, net}, 1, {stake, money: 50});
        assert.ok(r.pay >= -stake, `${g.id}: lost ${r.pay} on a stake of ${stake}`);
        assert.ok(r.pay <= Math.floor(stake * g.pay.maxWin), `${g.id}: won ${r.pay} on a stake of ${stake}`);
        if (won !== true) assert.ok(r.pay <= 0, "only a win pays");
      }
      assert.equal(settle(newMg(), g.id, null, 1, {stake, money: 50}).pay, -stake, "no result: the stake is gone (leaving mid-hand)");
      assert.equal(settle(newMg(), g.id, {won: true, score: 1}, 1, {stake, money: 50}).pay, -stake, "a win without a net is not trusted");
    }
    assert.equal(settle(newMg(), g.id, {won: false, score: 0, net: -10}, 1, {stake: 10, money: 3}).pay, -3, "a loss never takes more than you have");
    assert.equal(settle(newMg(), g.id, {won: false, score: 0, net: -500}, 1, {stake: 500, money: 900}).pay, -STAKE.max, "a stake above the limit is cut to it");
    let mg = newMg(), total = 0, best = 0;
    for (let i = 0; i < 300; i++) { const r = settle(mg, g.id, {won: true, score: 1, net: 1e6}, 1, {stake: 10, money: 1000}); total += r.pay; best = Math.max(best, total); mg = r.mgState; }
    assert.equal(total, g.pay.cap); assert.equal(best, g.pay.cap);
    assert.equal(canPlay(mg, g.id, 1, 1000).ok, false, "at the cap the table is shut"); assert.equal(canPlay(mg, g.id, 2, 1000).ok, true);
    // losing and winning in turn is not a pump either: the day's total never passes the cap
    mg = newMg(); total = 0;
    for (let i = 0; i < 400; i++) { const win = i % 3 !== 0, r = settle(mg, g.id, {won: win, score: 1, net: win ? 20 : -10}, 1, {stake: 10, money: 1000}); total += r.pay; mg = r.mgState; assert.ok(total <= g.pay.cap, `${g.id}: ${total} after ${i + 1} hands`); }
  }
  assert.deepEqual(canPlay(newMg(), "cards", 1, 0), {ok: false, reason: "You need at least $1 to play."});
  assert.deepEqual(stakes(0), []); assert.deepEqual(stakes(4), [1, 2]); assert.deepEqual(stakes(99), [1, 2, 5, 10]); assert.deepEqual(stakes("x"), []);
  assert.equal(canPlay(newMg(), "lockpick", 1, 0).ok, true); assert.equal(canPlay(newMg(), "nope", 1, 9).ok, false);
});

test("settle never trusts its input and never mutates it", () => {
  const mg = settle(newMg(), "lockpick", {won: true, score: 1}, 3, {spot: "a/b"}).mgState, frozen = JSON.stringify(mg);
  for (const bad of [null, undefined, "win", 1, [], {won: "true", score: 1}, {won: 1}, {score: 1}]) assert.equal(settle(mg, "lockpick", bad, 3).pay, 0, JSON.stringify(bad));
  assert.equal(settle(mg, "lockpick", {won: true, score: 99}, 3).pay, 10); assert.equal(settle(mg, "lockpick", {won: true, score: -5}, 3).pay, 3); assert.equal(settle(mg, "lockpick", {won: true, score: NaN}, 3).pay, 3);
  assert.equal(JSON.stringify(mg), frozen);
  const u = settle(mg, "nope", {won: true, score: 1}, 3); assert.equal(u.pay, 0); assert.equal(JSON.stringify(u.mgState), frozen);
  assert.equal(settle(null, "lockpick", {won: true, score: 1}, 1).pay, 10); assert.equal(settle(undefined, "cards", {won: true, score: 1, net: 5}, "x", {stake: 5}).pay, 5);
  assert.equal(settle(mg, "lockpick", {won: true, score: 1}, 3).note, "Lock pick");
});

test("the state: a new day starts the counts again, what is cleared stays; a stored state is cleaned", () => {
  let mg = settle(newMg(), "lockpick", {won: true, score: 1}, 2, {spot: "a/b"}).mgState;
  assert.deepEqual(mg, {day: 2, plays: {lockpick: 1}, earned: {lockpick: 15}, cleared: {"a/b": true}, flags: {}});
  assert.equal(rollDay(mg, 2), mg); assert.deepEqual(rollDay(mg, 3), {day: 3, plays: {}, earned: {}, cleared: {"a/b": true}, flags: {}});
  assert.deepEqual(rollDay(mg, 1).earned, {}, "a day that went backwards (New Game) starts again too");
  assert.deepEqual(cleanMg(JSON.parse(JSON.stringify(mg))), mg);
  for (const bad of [null, undefined, 4, "x", []]) assert.deepEqual(cleanMg(bad), newMg());
  const c = cleanMg({day: -4, plays: {lockpick: 2.4, nope: 9, hack: -1, cards: "x"}, earned: {lockpick: 9999, cards: -12, nope: 5, dice: "x"}, cleared: {"a/b": true, "c/d": "yes", "bad key!": true}, flags: {"cameras_off:rdwe_finale": true, x: 1}, extra: 1});
  assert.deepEqual(c, {day: 1, plays: {lockpick: 2}, earned: {lockpick: 30, cards: -12}, cleared: {"a/b": true}, flags: {"cameras_off:rdwe_finale": true}});
  assert.equal(settle(c, "lockpick", {won: true, score: 1}, 1).pay, 0, "a tampered save cannot raise today's earnings past the cap, or lower the cap's count below what was earned");
});

test("the computer's GAMES page lists the three arcade games with today's earnings", () => {
  const mg = settle(newMg(), "arcade_sweep", {won: true, score: 1}, 1).mgState, pg = arcadePage(mg, 1);
  assert.equal(pg.title, "GAMES"); assert.equal(pg.lines.filter(l => /Pays \$/.test(l)).length, 3);
  assert.ok(pg.lines.some(l => /^Anomaly sweep: .*today \$10 of \$20\.$/.test(l)), pg.lines.join("\n"));
  assert.ok(arcadePage(mg, 2).lines.some(l => /^Anomaly sweep: .*today \$0 of \$20\.$/.test(l)));
});

test("helpers: the hash is stable, the seeded random source repeats and stays in [0, 1)", () => {
  assert.equal(hash("lobby/Spot_puzzle_1"), hash("lobby/Spot_puzzle_1")); assert.notEqual(hash("a"), hash("b"));
  const a = rngFrom(7), b = rngFrom(7), c = rngFrom(8), xs = Array.from({length: 50}, a);
  assert.deepEqual(xs, Array.from({length: 50}, b)); assert.notDeepEqual(xs, Array.from({length: 50}, c));
  assert.ok(xs.every(x => x >= 0 && x < 1));
  assert.deepEqual([0, 1, 3.4, 9, "x", -2].map(clampLevel), [1, 1, 3, 5, 1, 1]);
});

test("docs/MINIGAMES.md lists every game with its title, kind and cap", () => {
  const md = fs.readFileSync(new URL("../docs/MINIGAMES.md", import.meta.url), "utf8");
  const rows = md.split("\n").filter(l => /^\| `[a-z_0-9]+` \|/.test(l)).map(l => l.split("|").map(c => c.trim())).filter(r => r.length === 9);          // the catalog table: seven columns
  assert.deepEqual(rows.map(r => r[1].replace(/`/g, "")), GAMES.map(g => g.id));
  for (const [i, g] of GAMES.entries()) {
    const r = rows[i]; assert.equal(r[2], g.title, g.id); assert.equal(r[3], g.kind, g.id); assert.equal(r[6], "$" + g.pay.cap, g.id);
    if (isWager(g)) assert.ok(r[5].includes("+" + g.pay.maxWin + " x stake"), g.id + ": " + r[5]);
    else assert.ok(r[5].startsWith("$" + g.pay.min + " to $" + g.pay.max) && (!g.pay.first || r[5].endsWith("first clear $" + g.pay.first)), g.id + ": " + r[5]);
    assert.match(r[7], /^(\*\*built\*\*|not built)$/, g.id);
  }
});

test("a game marked world: true names its scene and has its in-world view and geometry on disk", async () => {
  const {WORLD} = await import("./minigames.js"), {existsSync} = await import("node:fs"), here = new URL("./", import.meta.url);
  assert.ok(WORLD.length >= 1 && WORLD.every(g => g.world === true));
  for (const g of WORLD) {
    assert.equal(typeof g.scene, "string", g.id + " names the scene it stands in");
    assert.notEqual(g.kind, "wager", "a wager is not an in-world activity");
    assert.ok(existsSync(new URL(`../mg/w_${g.id}.js`, here)), g.id + " has mg/w_" + g.id + ".js");
    assert.ok(existsSync(new URL(`../mg/${g.id}.js`, here)), g.id + " keeps its overlay view");
    assert.ok(existsSync(new URL(`mg_${g.id}.js`, here)));
  }
  assert.ok(WORLD.some(g => g.id === "pg_swing"), "the swing is the reference");
  assert.deepEqual(GAMES.filter(g => !g.world).every(g => g.scene === undefined), true, "scene is only for in-world games");
});
