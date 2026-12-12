import test from "node:test";
import assert from "node:assert/strict";
import {start, act, tick, need, WOBBLES} from "./mg_hopscotch.js";
import {rngFrom} from "./minigames.js";
import {ROW, SQ, EYE, rowV, topV, squareU, squares, hopFor, yawOf, eyeV, feetOf, cueOf, sayFor, hud, endLine} from "./mgw_hopscotch.js";

const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;
// play the rules' own right answer for the key the view would map it from
const keyFor = (m, dir) => m === "C" ? "up" : m === "B" ? "a" : m === "P" ? "x" : (m === "L") === (dir > 0) ? "left" : "right";
const play = (s, key, dir) => key === "x" ? act(s, {t: "pick"}) : act(s, {t: "hop", m: hopFor(key, dir)});
test("rows are laid one after another from the start line and the court's top is past the last", () => {
  assert.ok(near(rowV(1), 0.45 + ROW / 2) && near(rowV(2) - rowV(1), ROW) && near(topV(6), 0.45 + 6 * ROW) && rowV(6) < topV(6));
  assert.ok(near(squareU("L"), -SQ / 2) && near(squareU("R"), SQ / 2) && squareU("C") === 0 && SQ <= ROW);
});
test("a court's squares are one per single row and two per double, side by side, and the stone's square is one of them", () => {
  for (const lv of [1, 4]) for (const c of start(rngFrom(lv), lv).courts) {
    const q = squares(c); assert.equal(q.length, c.rows.reduce((a, t) => a + (t === "S" ? 1 : 2), 0));
    for (const st of c.stones) { assert.equal(c.rows[st.row - 1], "D"); assert.ok(q.some(x => x.row === st.row && x.side === st.side)); }
    c.rows.forEach((t, i) => assert.deepEqual(q.filter(x => x.row === i + 1).map(x => x.side), t === "S" ? ["C"] : ["L", "R"]));
  }
});
test("your keys are your own left and right: coming back down the court they swap", () => {
  assert.equal(hopFor("up", 1), "C"); assert.equal(hopFor("a", -1), "B"); assert.equal(hopFor("left", 1), "L"); assert.equal(hopFor("right", 1), "R");
  assert.equal(hopFor("left", -1), "R"); assert.equal(hopFor("right", -1), "L"); assert.equal(hopFor("x", 1), null); assert.equal(hopFor("down", 1), null);
  assert.equal(yawOf(1), 0); assert.ok(near(yawOf(-1), Math.PI));
});
test("playing every court to the end with keys the view maps is a win, and the shoes are on the right squares all the way", () => {
  for (const seed of [1, 2, 3, 4]) for (const lv of [1, 3, 5]) {
    let s = start(rngFrom(seed), lv), n = 0;
    while (!s.over && n++ < 400) {
      const want = need(s), dir = s.dir, key = keyFor(want, dir), before = s;
      s = play(s, key, dir); assert.notEqual(s, before, `a right key moves the rules on (${want}/${key})`); assert.equal(s.wobbles, 0);
      const c = s.courts[Math.min(s.round, 2)], feet = feetOf(c, s.pos, s.picked);
      if (want === "L" || want === "R") assert.deepEqual(feet, [squareU(want)], "one foot on the free square, never the stone's");
      if (want === "C") assert.deepEqual(feet.length === 1 ? feet : null, s.pos === 0 ? null : [0]);
    }
    assert.equal(s.over, "won", `seed ${seed} level ${lv}`);
  }
});
test("the shoes: both feet on the start line, one on a single, one on the free square beside a lying stone, both on an ordinary pair", () => {
  const c = {rows: ["S", "D", "D"], stones: [{row: 2, side: "L"}]};
  assert.equal(feetOf(c, 0).length, 2); assert.deepEqual(feetOf(c, 1), [0]); assert.deepEqual(feetOf(c, 2, [false]), [SQ / 2]); assert.deepEqual(feetOf(c, 2, [true]), [-SQ / 2, SQ / 2]); assert.deepEqual(feetOf(c, 3), [-SQ / 2, SQ / 2]);
  assert.deepEqual(feetOf({...c, stones: [{row: 2, side: "R"}]}, 2, [false]), [-SQ / 2]);
});
test("your eyes sit behind the middle of the row you face along: up the court behind it, coming back on the other side of it", () => {
  assert.ok(near(eyeV(3, 1, 6), rowV(3) - EYE.back) && near(eyeV(3, -1, 6), rowV(3) + EYE.back));
  assert.ok(near(eyeV(0, 1, 6), -EYE.back) && near(eyeV(7, -1, 6), topV(6) + EYE.back), "the top turns you round on the last row, past the court's top");
  assert.ok(EYE.pitch >= -0.6, "a head cannot look down more than the page allows (mg_world LOOK.pitchDown)");
});
test("the beat's cue: nothing off the court or early, hop then HOP as it runs out, and it is the rules' own beat", () => {
  let s = start(rngFrom(1), 2); assert.equal(cueOf(s).cue, "", "no beat until you are on the court");
  s = play(s, keyFor(need(s), 1), 1); const seen = new Set();
  for (let i = 0; i < 100 && !s.over; i++) { s = tick(s, 0.1); const c = cueOf(s); seen.add(c.cue + (c.cueDim ? "~" : "")); if (s.wobbles) break; }
  assert.ok(seen.has("") && seen.has("hop~") && seen.has("HOP"), [...seen].join("|")); assert.equal(s.last, "slow");
  assert.equal(cueOf({...s, over: "fell"}).cue, ""); assert.equal(cueOf(null).cue, "");
});
test("what the view says: a wobble (and the last one), a court done, the turn at the top, the stone", () => {
  const s = start(rngFrom(2), 1), bad = act(s, {t: "hop", m: need(s) === "C" ? "B" : "C"});
  assert.match(sayFor(s, bad), /Wrong landing: a wobble\./); const two = {...bad, wobbles: WOBBLES - 1, last: "wobble"}; assert.match(sayFor(bad, two), /One more and you are out/);
  assert.match(sayFor({...s, wobbles: 1}, {...s, wobbles: 2, last: "slow"}), /Too slow/);
  assert.match(sayFor({...s, round: 0}, {...s, round: 1, last: "court"}), /Court 1 done/); assert.match(sayFor({...s, last: "hop"}, {...s, last: "turn"}), /The top/); assert.match(sayFor({...s, last: "hop"}, {...s, last: "pick"}), /stone/);
  assert.equal(sayFor(s, s), "");
});
test("the HUD: the court, the way you are going, the wobbles", () => {
  const s = start(rngFrom(1), 1); assert.match(hud(s).left, /COURT 1 \/ 3  UP  READ IT/); assert.match(hud(s).right, /WOBBLES ○○○/); assert.match(hud(s).goal, /stone/);
  const w = act(s, {t: "hop", m: need(s) === "C" ? "B" : "C"}); assert.match(hud(w).right, /●○○/);
  assert.match(hud({...s, pos: 2, dir: -1}).left, /BACK$/); assert.match(endLine({won: true}), /Three courts/); assert.match(endLine({won: false}), /off the court/);
});
