// Hopscotch: the rules (docs/MINIGAMES.md; the shape is shared/mg_lockpick.js).
//
// The game. A chalk court of rows, each one square ("S") or two side by side ("D"), with a stone (two from level 4) lying on a square of a double row. Hop up the
// court and back, three courts in all. Each row has one right way to land on it:
//   a single square: one foot ("C");  a double row: both feet ("B");  a double row with the stone on it: one foot on the other square ("L" or "R").
// At the top you turn (that is free). Coming back, when the stone is on the row just below you, pick it up first ("pick"); its row is then an ordinary double.
// Hop off the bottom with both feet ("B"). Anything else is a wobble, and so is standing still for longer than the beat; the third wobble and you are out.
// The beat only runs once you are on the court, so there is time to read a new one. The level lengthens the court, shortens the beat and adds the second stone.
export const WOBBLES = 3;               // the third one loses
export const COURTS = 3;
export const HOPS = ["C", "B", "L", "R"];
const LEVELS = [
  {rows: 6, beat: 6, stones: 1},
  {rows: 7, beat: 4, stones: 1},
  {rows: 8, beat: 2.6, stones: 1},
  {rows: 9, beat: 1.9, stones: 2},
  {rows: 10, beat: 1.4, stones: 2},
];
const lv = level => { const n = Math.round(Number(level)); return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1; };
export const config = level => ({...LEVELS[lv(level) - 1], level: lv(level)});
const r3 = v => Math.round(v * 1000) / 1000;

function court(rng, c) {
  const rows = ["S"];                                                  // row 1 is a single square; never three rows alike running
  while (rows.length < c.rows) { const n = rows.length, t = rng() < 0.5 ? "S" : "D"; rows.push(n >= 2 && rows[n - 1] === t && rows[n - 2] === t ? (t === "S" ? "D" : "S") : t); }
  let doubles = rows.map((t, i) => t === "D" && i < c.rows - 1 ? i : -1).filter(i => i >= 0);
  for (let i = 1; doubles.length < c.stones + 1; i += 2) { if (rows[i] !== "D") rows[i] = "D"; doubles = rows.map((t, k) => t === "D" && k < c.rows - 1 ? k : -1).filter(k => k >= 0); }          // enough double rows below the top for the stones
  const stones = [];
  while (stones.length < c.stones) { const row = doubles.splice(Math.floor(rng() * doubles.length), 1)[0] + 1; stones.push({row, side: rng() < 0.5 ? "L" : "R"}); }
  return {rows, stones: stones.sort((a, b) => a.row - b.row)};
}

export function start(rng, level) {
  const c = config(level);
  return {level: c.level, beat: c.beat, courts: Array.from({length: COURTS}, () => court(rng, c)), round: 0,
    pos: 0,                             // the row you stand on: 0 is the ground before row 1
    dir: 1,                             // 1 up the court, -1 coming back
    picked: Array.from({length: c.stones}, () => false),
    bt: 0,                              // seconds since the last hop
    wobbles: 0, hops: 0, last: "", over: null};
}

// the one right thing to do now: "C" | "B" | "L" | "R" | "P" (pick the stone up)
export function need(s) {
  if (!s || s.over) return null;
  const c = s.courts[s.round], lying = row => c.stones.findIndex((st, i) => st.row === row && !s.picked[i]), to = s.pos + s.dir;
  if (s.dir < 0 && lying(to) >= 0) return "P";
  if (to === 0) return "B";
  if (c.rows[to - 1] === "S") return "C";
  const k = lying(to); return k < 0 ? "B" : c.stones[k].side === "L" ? "R" : "L";
}

const wobble = (s, last) => { const wobbles = s.wobbles + 1; return {...s, wobbles, bt: 0, last, over: wobbles >= WOBBLES ? "fell" : null}; };

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object") return s;
  const m = input.t === "pick" ? "P" : input.t === "hop" && HOPS.includes(input.m) ? input.m : null;
  if (!m) return s;
  const want = need(s), c = s.courts[s.round];
  if (m !== want) return wobble(s, "wobble");
  if (m === "P") { const k = c.stones.findIndex((st, i) => st.row === s.pos - 1 && !s.picked[i]); return {...s, picked: s.picked.map((p, i) => p || i === k), bt: 0, last: "pick"}; }
  const pos = s.pos + s.dir, n = {...s, pos, hops: s.hops + 1, bt: 0, last: "hop"};
  if (pos === c.rows.length) return {...n, dir: -1, last: "turn"};
  if (pos > 0) return n;
  const round = s.round + 1;                                           // off the bottom: this court is done
  return round >= s.courts.length ? {...n, last: "court", over: "won"} : {...n, round, dir: 1, picked: s.picked.map(() => false), last: "court"};
}

export function tick(s, dt) {
  if (!s || s.over || !(dt > 0) || (s.pos === 0 && s.dir === 1)) return s;          // no beat until you are on the court
  const bt = r3(s.bt + Math.min(dt, 0.25));
  return bt >= s.beat ? wobble(s, "slow") : {...s, bt};
}

export function result(s) {
  if (!s || !s.over) return null;
  return s.over === "won" ? {won: true, score: Math.round((0.4 + 0.6 * (WOBBLES - 1 - s.wobbles) / (WOBBLES - 1)) * 100) / 100} : {won: false, score: Math.round(0.3 * s.round / s.courts.length * 100) / 100};
}
