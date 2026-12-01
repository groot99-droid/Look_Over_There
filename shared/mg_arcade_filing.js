// Filing: the rules (docs/MINIGAMES.md has the contract; shared/mg_lockpick.js is the model).
//
// The game. Forms come in to the pile, one every `every` seconds. The form at the front goes into a tray: {t: "file", d: "left" | "up" | "right"} for the tray of
// its department, or, from level 2, {t: "file", d: "down"} for the shredder if it is stamped VOID (whatever its department). The right tray: it is filed. The
// wrong one: it stays where it is and a correction slip joins the pile. More than `limit` forms in the pile and it falls over. File them all and the desk is clear.
// From level 3 a memo comes round part of the way through: two trays change places, and nothing comes in for a moment while you read it.
// An empty pile brings the next form at once, so a quick clerk is done sooner. What arrives is decided by the state's own seed (taken from rng at the start).
export const DEPTS = ["RECORDS", "PERMITS", "LOST+FOUND"];
export const SLOTS = ["left", "up", "right"];
export const START = 3;                 // forms on the desk when you sit down
export const MEMO = 1.5;                // seconds nothing arrives after a memo
const LEVELS = [
  {total: 24, every: 1.5, limit: 8, voids: 0, memos: 0},
  {total: 30, every: 1.25, limit: 8, voids: 0.18, memos: 0},
  {total: 36, every: 1.05, limit: 8, voids: 0.18, memos: 1},
  {total: 44, every: 0.9, limit: 8, voids: 0.2, memos: 2},
  {total: 52, every: 0.78, limit: 7, voids: 0.2, memos: 3},
];
export const clampLevel = level => { const n = Math.round(Number(level)); return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1; };
export const config = level => ({...LEVELS[clampLevel(level) - 1]});
const r2 = v => Math.round(v * 100) / 100;
const next = seed => (Math.imul(seed, 1664525) + 1013904223) >>> 0;

// one more form on the pile, by the seed; the pile falls when it is over the limit
function arrive(s) {
  const a = next(s.seed), b = next(a), form = {d: Math.floor(a / 4294967296 * DEPTS.length), v: b / 4294967296 < s.voids ? 1 : 0};
  const pile = [...s.pile, form];
  return {...s, seed: b, pile, peak: Math.max(s.peak, pile.length), over: pile.length > s.limit ? "fell" : null};
}
// where the form at the front belongs, or null when the pile is empty
export function want(s) { const f = s.pile[0]; return !f ? null : f.v ? "down" : SLOTS[s.trays.indexOf(f.d)]; }

export function start(rng, level) {
  const lv = clampLevel(level), c = config(lv);
  let s = {
    level: lv, total: c.total, every: c.every, limit: c.limit, voids: c.voids,
    memoAt: Array.from({length: c.memos}, (_, k) => Math.floor(c.total * (k + 1) / (c.memos + 1))),          // a memo after this many forms filed
    trays: [0, 1, 2],                   // the department of the left, the up and the right tray
    swapped: [],                        // the two trays the last memo changed, as indexes into SLOTS
    pile: [], arrived: 0,               // the forms waiting, the front first; how many of `total` have come in
    filed: 0, wrong: 0, peak: 0,
    t: 0, next: c.every + 1, hold: 0,   // seconds to the next form; seconds left of a memo's pause
    seed: Math.floor(rng() * 4294967296) >>> 0,
    last: "",                           // what the last input did, for the view: "filed" | "wrong" | "memo" | ""
    over: null,                         // null while playing, then "clear" | "fell"
  };
  for (let i = 0; i < START; i++) s = {...arrive(s), arrived: s.arrived + 1};
  return s;
}

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object" || input.t !== "file") return s;
  const d = input.d, f = s.pile[0];
  if (!f || !(SLOTS.includes(d) || (d === "down" && s.voids > 0))) return s;
  if (d !== want(s)) return {...arrive(s), total: s.total + 1, arrived: s.arrived + 1, wrong: s.wrong + 1, last: "wrong"};          // the form stays; a correction slip joins the pile, and is one more to file
  let n = {...s, pile: s.pile.slice(1), filed: s.filed + 1, last: "filed"};
  if (n.filed >= n.total) return {...n, over: "clear"};
  if (n.memoAt.includes(n.filed)) {                                                           // the memo: two trays change places
    const a = next(n.seed), i = Math.floor(a / 4294967296 * 3), j = (i + 1 + (a & 1)) % 3, trays = n.trays.slice();
    [trays[i], trays[j]] = [trays[j], trays[i]];
    n = {...n, seed: a, trays, swapped: [i, j].sort(), hold: MEMO, last: "memo"};
  }
  if (!n.pile.length && n.arrived < n.total) n = {...n, next: Math.min(n.next, 0.15)};        // nothing to do: the next one comes at once
  return n;
}

export function tick(s, dt) {
  if (!s || s.over || !(dt > 0)) return s;
  const d = Math.min(dt, 0.25);                                                               // a stalled tab does not bury the desk
  let n = {...s, t: s.t + d};
  if (n.hold > 0) { n.hold = Math.max(0, n.hold - d); return n; }
  if (n.arrived >= n.total) return n;
  n.next -= d;
  if (n.next > 0) return n;
  return {...arrive(n), arrived: n.arrived + 1, next: n.every};
}

export function result(s) {
  if (!s || !s.over) return null;
  if (s.over !== "clear") return {won: false, score: r2(0.3 * s.filed / s.total)};
  return {won: true, score: r2(0.4 + 0.35 * Math.max(0, 1 - s.wrong / 4) + 0.25 * (1 - Math.max(0, s.peak - START) / (s.limit - START)))};
}
