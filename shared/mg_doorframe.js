// Lone door frame: the rules (docs/MINIGAMES.md; the shape is shared/mg_lockpick.js).
//
// The game. A door frame stands by itself, with a row of marks cut into its lintel. Each mark is one thing to do at the frame: walk round it by the left ("L"),
// round it by the right ("R"), or straight through it ("T"). The same mark always means the same thing, but nobody says which. A walk is one move for every mark,
// in order. After a walk the frame answers: at levels 1 to 4 the marks you got right glow (`tell` "each"); at level 5 it only hums once for each mark you got
// right, without saying which (`tell` "count"). Work out what the marks mean and walk the whole row right before your walks run out.
// With "each", two wrong tries at a mark leave only the third; with "count", change one mark's move at a time and the hum tells you about that mark.
// No clock: it is deduction, and the frame's earlier answers stay on screen.
export const MOVES = ["L", "R", "T"];
const LEVELS = [
  {slots: 3, marks: 2, walks: 5, tell: "each"},
  {slots: 4, marks: 3, walks: 5, tell: "each"},
  {slots: 5, marks: 3, walks: 4, tell: "each"},
  {slots: 6, marks: 4, walks: 3, tell: "each"},
  {slots: 6, marks: 4, walks: 6, tell: "count"},
];
const lv = level => { const n = Math.round(Number(level)); return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1; };
export const config = level => ({...LEVELS[lv(level) - 1], level: lv(level)});

export function start(rng, level) {
  const c = config(level), frame = Array.from({length: c.slots}, (_, i) => i < c.marks ? i : Math.floor(rng() * c.marks));          // every mark is on the lintel at least once
  for (let i = frame.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [frame[i], frame[j]] = [frame[j], frame[i]]; }
  return {level: c.level, tell: c.tell, walks: c.walks, marks: c.marks, frame,
    key: Array.from({length: c.marks}, () => MOVES[Math.floor(rng() * MOVES.length)]),          // what each mark means: the hidden answer
    log: [],                            // the walks made: {moves: [...], lit: [true, false, ...], n: how many were right}
    now: [],                            // the walk in progress
    last: "", over: null};
}

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object") return s;
  if (input.t === "undo") return s.now.length ? {...s, now: s.now.slice(0, -1), last: "undo"} : s;          // take the last step of this walk back
  if (input.t !== "go" || !MOVES.includes(input.m)) return s;
  const now = [...s.now, input.m];
  if (now.length < s.frame.length) return {...s, now, last: "go"};
  const lit = s.frame.map((mark, i) => s.key[mark] === now[i]), n = lit.filter(Boolean).length, log = [...s.log, {moves: now, lit, n}];
  return {...s, now: [], log, last: n === lit.length ? "open" : "walk", over: n === lit.length ? "open" : log.length >= s.walks ? "shut" : null};
}

export function result(s) {
  if (!s || !s.over) return null;
  if (s.over !== "open") return {won: false, score: Math.round(0.3 * Math.max(0, ...s.log.map(w => w.n)) / s.frame.length * 100) / 100};
  return {won: true, score: Math.round((0.4 + 0.6 * (s.walks - s.log.length) / (s.walks - 1)) * 100) / 100};          // the walks you did not need
}
