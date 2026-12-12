import test from "node:test";
import assert from "node:assert/strict";
import {start, act, MOVES} from "./mg_doorframe.js";
import {rngFrom} from "./minigames.js";
import {DIST, WIDE, FRAME, BOARD, MARKS, walkAt, sideAfter, lintelOf, boardOf, sayFor, hud, endLine, arrow} from "./mgw_doorframe.js";

const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;
test("every move starts in front of the frame and ends behind it, on the line through the middle", () => {
  for (const m of MOVES) { const a = walkAt(m, 0), b = walkAt(m, 1); assert.ok(near(a.u, 0) && near(a.v, -DIST) && near(a.yaw, 0)); assert.ok(near(b.u, 0, 1e-9) && near(b.v, DIST)); }
});
test("round the left goes out to the left and turns right to keep the frame in view; round the right is the mirror; through stays on the line", () => {
  const l = walkAt("L", 0.5), r = walkAt("R", 0.5), t = walkAt("T", 0.5);
  assert.ok(near(l.u, -WIDE) && l.yaw < 0 && near(l.yaw, -Math.PI / 2) && near(l.v, 0));
  assert.ok(near(r.u, WIDE) && near(r.yaw, Math.PI / 2) && near(r.v, 0));
  assert.ok(near(t.u, 0) && near(t.v, 0) && t.yaw === 0, "you pass the frame's plane facing straight on");
  for (const m of ["L", "R"]) assert.ok(near(Math.abs(walkAt(m, 1).yaw), Math.PI, 1e-9), "after a move you look back at the frame");
  assert.ok(near(walkAt("T", 1).yaw, Math.PI));
});
test("a move is continuous: no jumps along it, and the walk goes round the frame, not through its posts", () => {
  for (const m of MOVES) { let p = walkAt(m, 0); for (let k = 1; k <= 200; k++) { const q = walkAt(m, k / 200); assert.ok(Math.hypot(q.u - p.u, q.v - p.v) < 0.12 && Math.abs(q.yaw - p.yaw) < 0.12, `${m} at ${k}`); p = q; } }
  for (const m of ["L", "R"]) for (let k = 0; k <= 100; k++) { const p = walkAt(m, k / 100); if (Math.abs(p.v) < FRAME.depth) assert.ok(Math.abs(p.u) > FRAME.open / 2 + FRAME.post, `${m} clears the posts at ${k}`); }
  assert.ok(WIDE < BOARD.u - BOARD.w / 2, "the walk round does not go through the board");
});
test("you are on the other side after an odd number of moves", () => { assert.equal(sideAfter(1, 0), 1); assert.equal(sideAfter(1, 1), -1); assert.equal(sideAfter(-1, 3), 1); assert.equal(sideAfter(1, 4), 1); });
test("the lintel shows the row, the next mark, and what the frame answered once the walk is over", () => {
  let s = start(rngFrom(3), 2); assert.equal(s.tell, "each");
  let l = lintelOf(s, true); assert.equal(l.length, s.frame.length); assert.equal(l[0].state, "now"); assert.ok(l.slice(1).every(c => c.state === "plain")); assert.deepEqual(l.map(c => c.mark), s.frame);
  for (let i = 0; i < s.frame.length; i++) s = act(s, {t: "go", m: "T"});
  const done = lintelOf(s, true); assert.ok(done.every(c => c.state === "lit" || c.state === "dim")); assert.deepEqual(done.map(c => c.state === "lit"), s.log[0].lit);
  assert.ok(lintelOf(s, false).every(c => c.state === "plain" || c.state === "now"), "the answer waits until you have finished walking"); const next = lintelOf(act(s, {t: "go", m: "L"}), true); assert.deepEqual([next[0].state, next[1].state], ["plain", "now"], "and goes when you begin the next walk");
  assert.ok(MARKS.length >= s.marks);
});
test("at the last level the frame only counts: the lintel never says which, the board says how many", () => {
  let s = start(rngFrom(3), 5); assert.equal(s.tell, "count");
  for (let i = 0; i < s.frame.length; i++) s = act(s, {t: "go", m: "L"});
  assert.ok(lintelOf(s, true).every(c => c.state === "plain" || c.state === "now")); const b = boardOf(s); assert.equal(b[0].lit, null); assert.equal(b[0].n, s.log[0].n);
});
test("the board has a row for each walk, then the one in progress, and holds back a walk that is still being walked", () => {
  let s = start(rngFrom(4), 2); assert.equal(boardOf(s).length, 1); assert.equal(boardOf(s)[0].now, true);
  s = act(s, {t: "go", m: "L"}); assert.deepEqual(boardOf(s)[0].moves, ["L"]);
  for (let i = 1; i < s.frame.length; i++) s = act(s, {t: "go", m: "T"});
  assert.equal(boardOf(s).length, 2); assert.equal(boardOf(s)[0].moves.length, s.frame.length); assert.deepEqual(boardOf(s)[1].moves, []);
  const held = boardOf(s, 0); assert.equal(held.length, 1); assert.equal(held[0].moves.length, 0, "not shown yet");
});
test("what the view says after a walk: how many were right, how many walks are left, the frame open", () => {
  const key = start(rngFrom(8), 1); let s = key; const walk = moves => { let x = s; for (const m of moves) x = act(x, {t: "go", m}); return x; };
  const a = walk(["T", "T", "T"]); assert.match(sayFor(s, a), /\d of 3 right\. 4 walks left\./);
  let open = s; for (let i = 0; i < key.frame.length; i++) open = act(open, {t: "go", m: key.key[key.frame[i]]}); assert.equal(open.over, "open"); assert.match(sayFor(s, open), /frame is open/);
  assert.equal(sayFor(s, act(s, {t: "go", m: "L"})), "");
  assert.match(hud(s).goal, /glow/); assert.match(hud(start(rngFrom(1), 5)).goal, /hums/); assert.equal(hud(s).left, "WALK 1 / 5"); assert.equal(hud(s).right, "MARK 1 / 3");
  assert.match(endLine({won: true}), /open/); assert.match(endLine({won: false}), /shut/); assert.deepEqual(MOVES.map(arrow).length, 3);
});
