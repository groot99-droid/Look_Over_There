import test from "node:test";
import assert from "node:assert/strict";
import {W, H, DIRS, config, start, act, tick, result} from "./mg_arcade_corridor.js";
import {rngFrom} from "./minigames.js";

const fresh = (level = 1, seed = 1) => start(rngFrom(seed), level);
const xy = i => [i % W, Math.floor(i / W)];
const to = (i, d) => { const [x, y] = xy(i), [dx, dy] = DIRS[d], ny = y + dy; return ny < 0 || ny >= H ? -1 : ny * W + (x + dx + W) % W; };
const OPP = {up: "down", down: "up", left: "right", right: "left"};
// play it the way a careful person can: before every square, look for the shortest way to the fuse round the pillars and the trail; if there is none, step where there is most room
function choose(s) {
  const blocked = new Set([...s.pillars, ...s.body.slice(0, -1)]), ways = Object.keys(DIRS).filter(d => d !== OPP[s.dir] && to(s.body[0], d) >= 0 && !blocked.has(to(s.body[0], d)));
  if (!ways.length) return s.dir;
  const dist = new Map([[s.fuse, 0]]), q = [s.fuse];
  for (let k = 0; k < q.length; k++) for (const d in DIRS) { const j = to(q[k], d); if (j >= 0 && !blocked.has(j) && !dist.has(j)) { dist.set(j, dist.get(q[k]) + 1); q.push(j); } }
  const room = d => { const seen = new Set([to(s.body[0], d)]), f = [...seen]; for (let k = 0; k < f.length; k++) for (const e in DIRS) { const j = to(f[k], e); if (j >= 0 && !blocked.has(j) && !seen.has(j)) { seen.add(j); f.push(j); } } return seen.size; };
  const good = ways.filter(d => room(d) > s.body.length);
  return (good.length ? good : ways).sort((a, b) => (dist.get(to(s.body[0], a)) ?? 1e9) - (dist.get(to(s.body[0], b)) ?? 1e9) || room(b) - room(a))[0];
}
function solve(s) {
  s = act(s, {t: "go"});
  for (let g = 0; g < 5000 && !result(s); g++) { const d = choose(s); if (d !== s.dir) s = act(s, {t: "turn", d}); s = tick(s, 1 / s.rate); }
  return s;
}

test("the level sets the fuses, the pace and the pillars, and every one gets harder with it", () => {
  for (let l = 2; l <= 5; l++) { const a = config(l - 1), b = config(l); assert.ok(b.goal > a.goal && b.rate > a.rate && b.pillars > a.pillars, "level " + l); }
  for (const [bad, want] of [[0, 6], [9, 14], ["x", 6], [undefined, 6], [2.6, 10]]) assert.equal(config(bad).goal, want);
  for (let l = 1; l <= 5; l++) { const s = fresh(l); assert.equal(s.level, l); assert.equal(s.pillars.length, config(l).pillars); assert.equal(s.goal, config(l).goal); }
});

test("a start is seeded, JSON-able, and stands still until the first turn", () => {
  assert.deepEqual(fresh(3, 42), fresh(3, 42)); assert.notDeepEqual(fresh(3, 42), fresh(3, 43));
  for (let seed = 1; seed <= 200; seed++) for (let l = 1; l <= 5; l++) {
    const s = fresh(l, seed);
    assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
    assert.equal(s.body.length, 3); assert.equal(result(s), null);
    assert.ok(s.fuse >= 0 && s.fuse < W * H && !s.body.includes(s.fuse) && !s.pillars.includes(s.fuse));
    for (const p of s.pillars) { const y = Math.floor(p / W); assert.ok(y !== H >> 1 && y > 0 && y < H - 1, "no pillar in the row you start in or against a wall"); }
    for (const p of s.pillars) for (const q of s.pillars) if (p !== q) { const [a, b] = xy(p), [c, d] = xy(q), dx = Math.abs(a - c); assert.ok(Math.min(dx, W - dx) > 1 || Math.abs(b - d) > 1, "pillars stand alone"); }
    assert.equal(tick(s, 0.2), s, "nothing moves before the first turn");
  }
});

test("every level can be won by walking to each fuse, at every seed tried", () => {
  for (let seed = 1; seed <= 60; seed++) for (let l = 1; l <= 5; l++) {
    const s = solve(fresh(l, seed)), r = result(s);
    assert.equal(s.over, "done", `level ${l} seed ${seed}: ${s.over} with ${s.got}`); assert.equal(r.won, true);
    assert.ok(r.score >= 0.4 && r.score <= 1); assert.equal(s.got, s.goal); assert.equal(s.body.length, 3 + s.goal);
  }
});

test("the same seed and the same inputs are the same game", () => {
  assert.deepEqual(solve(fresh(4, 9)), solve(fresh(4, 9)));
  assert.notDeepEqual(solve(fresh(4, 9)).body, solve(fresh(4, 10)).body);
});

test("walking: one square per 1/rate, the corridor has no ends, a fuse makes the trail longer", () => {
  let s = act(fresh(), {t: "go"}); const head = s.body[0];
  s = tick(s, 0.19); assert.equal(s.body[0], head, "not yet"); s = tick(s, 0.02); assert.equal(s.body[0], head + 1); assert.equal(s.body.length, 3);
  let w = {...fresh(), fuse: 0, go: true}; for (let i = 0; i < W; i++) w = tick(w, 1 / w.rate);
  assert.equal(w.over, null); assert.equal(w.body[0], fresh().body[0], "off the right edge and back in on the left");
  let f = {...fresh(), go: true}; f = {...f, fuse: f.body[0] + 1}; f = tick(f, 1 / f.rate);
  assert.equal(f.got, 1); assert.equal(f.last, "fuse"); assert.equal(f.body.length, 4); assert.ok(f.fuse >= 0 && !f.body.includes(f.fuse));
});

test("it can be lost: the wall, a pillar, your own trail, the clock; a loss carries a little for the fuses", () => {
  let s = act(fresh(), {t: "turn", d: "up"}); while (!s.over) s = tick(s, 0.05);
  assert.equal(s.over, "wall"); assert.deepEqual(result(s), {won: false, score: 0});
  let p = {...fresh(), go: true}; p = {...p, pillars: [p.body[0] + 1], fuse: 0}; p = tick(p, 1 / p.rate); assert.equal(p.over, "pillar");
  let t = {...fresh(), go: true, fuse: 0}; t = {...t, body: [t.body[0], t.body[0] - 1, t.body[0] - 2, t.body[0] - 3, t.body[0] - 4, t.body[0] - 5]};
  for (const d of ["up", "left", "down"]) t = tick(act(t, {t: "turn", d}), 1 / t.rate);
  assert.equal(t.over, "trail");
  let c = {...fresh(), go: true, fuse: 0, got: 3}; while (!c.over) c = tick(c, 0.25);
  assert.equal(c.over, "time"); assert.deepEqual(result(c), {won: false, score: 0.15});
  assert.equal(act(c, {t: "turn", d: "up"}), c); assert.equal(tick(c, 1), c, "nothing moves once it is over");
  assert.deepEqual(result(c), result(c));
});

test("turns: no turning back, two may wait, the first press starts the walk; bad input changes nothing", () => {
  const s = fresh();
  for (const bad of [null, undefined, 3, "turn", {}, {t: "win"}, {t: "turn"}, {t: "turn", d: "north"}, {t: "turn", d: "constructor"}, {t: "set"}]) assert.equal(act(s, bad), s);
  const back = act(s, {t: "turn", d: "left"}); assert.equal(back.go, true); assert.deepEqual(back.queue, [], "left while walking right only starts the walk");
  let g = act(s, {t: "go"}); assert.equal(act(g, {t: "go"}), g); assert.equal(act(g, {t: "turn", d: "left"}), g); assert.equal(act(g, {t: "turn", d: "right"}), g);
  g = act(act(g, {t: "turn", d: "up"}), {t: "turn", d: "left"}); assert.deepEqual(g.queue, ["up", "left"]);
  assert.equal(act(g, {t: "turn", d: "down"}), g, "a third turn does not wait");
  const frozen = JSON.stringify(g); act(g, {t: "turn", d: "down"}); tick(g, 0.2); assert.equal(JSON.stringify(g), frozen, "the state given is never changed");
  const z = act(s, {t: "go"}); assert.equal(tick(z, 0), z); assert.equal(tick(z, -1), z); assert.equal(tick(z, NaN), z);
  assert.equal(tick(z, 60).t, 0.25, "one step never takes more than a quarter of a second");
});
