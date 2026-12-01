// The right mirror: the rules (docs/MINIGAMES.md has the contract; shared/mg_lockpick.js is the model).
//
// The game. A small tiled wall with marks on some of its tiles, and a row of mirrors that each show it. One mirror shows it as a mirror does: left and right
// changed over, and every mark that leans or points one way leaning or pointing the other. Each of the others has one thing wrong: it is not turned at all,
// it is turned upside down, a mark is missing, there is one too many, one has moved a tile, one is a different mark, or one still points the way it does
// on the wall. Choose the right mirror. A wrong choice cracks that mirror; the third crack ends it. Several walls, and a clock that only runs while you look.
// After a right choice the wall stays up with what was wrong in the others marked, until you go on.
export const CRACKS = 3;                // the third wrong choice loses
// the marks on a tile. 0 is a bare tile. 3/4 point right/left, 5/6 lean like / and \, 7/8 point up/down.
export const MARKS = ["", "dot", "block", "right", "left", "slash", "backslash", "up", "down"];
const FLIP_H = [0, 1, 2, 4, 3, 6, 5, 7, 8];          // what a mark looks like in a mirror
const FLIP_V = [0, 1, 2, 3, 4, 6, 5, 8, 7];          // and upside down
const LEVELS = [
  {size: 3, fill: 4, options: 3, rounds: 3, kinds: ["same", "upside", "missing"]},
  {size: 4, fill: 6, options: 4, rounds: 3, kinds: ["same", "upside", "missing", "moved"]},
  {size: 4, fill: 8, options: 4, rounds: 4, kinds: ["same", "missing", "extra", "moved", "changed"]},
  {size: 5, fill: 11, options: 5, rounds: 4, kinds: ["missing", "extra", "moved", "changed", "handed"]},
  {size: 5, fill: 14, options: 6, rounds: 5, kinds: ["moved", "changed", "handed", "missing", "extra"]},
];
export const config = level => { const n = Math.round(Number(level)), c = LEVELS[(Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1) - 1]; return {...c, time: c.rounds * (14 + c.size * 3)}; };

const pick = (rng, list) => list[Math.floor(rng() * list.length)];
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
// the wall as a true mirror shows it, and as one hung upside down would
export const reflect = (grid, size) => grid.map((_, i) => FLIP_H[grid[(size - 1 - i % size) + Math.floor(i / size) * size]]);
export const upturn = (grid, size) => grid.map((_, i) => FLIP_V[grid[i % size + (size - 1 - Math.floor(i / size)) * size]]);
// the tiles where two pictures differ: what is wrong in a mirror is diff(it, the right one)
export const diff = (a, b) => a.map((v, i) => v === b[i] ? -1 : i).filter(i => i >= 0);

// one wrong mirror of a kind, or null when this wall cannot be got wrong that way
function wrong(rng, kind, wall, truth, size) {
  const g = [...truth], marked = [], bare = [];
  g.forEach((v, i) => (v ? marked : bare).push(i));
  switch (kind) {
    case "same": return [...wall];
    case "upside": return upturn(wall, size);
    case "missing": g[pick(rng, marked)] = 0; return g;
    case "extra": if (!bare.length) return null; g[pick(rng, bare)] = 1 + Math.floor(rng() * 8); return g;
    case "changed": { const i = pick(rng, marked); g[i] = 1 + (g[i] - 1 + 1 + Math.floor(rng() * 7)) % 8; return g; }
    case "handed": { const lean = marked.filter(i => FLIP_H[g[i]] !== g[i]); if (!lean.length) return null; const i = pick(rng, lean); g[i] = FLIP_H[g[i]]; return g; }
    case "moved": {
      const moves = []; for (const i of marked) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i % size + dx, y = Math.floor(i / size) + dy; if (x >= 0 && y >= 0 && x < size && y < size && !g[x + y * size]) moves.push([i, x + y * size]); }
      if (!moves.length) return null; const [from, to] = pick(rng, moves); g[to] = g[from]; g[from] = 0; return g;
    }
    default: return null;
  }
}
function round(rng, c) {
  const n = c.size * c.size;
  for (let guard = 0; guard < 200; guard++) {
    const wall = new Array(n).fill(0), cells = [...wall.keys()];
    for (let k = 0; k < c.fill; k++) { const at = Math.floor(rng() * cells.length), i = cells.splice(at, 1)[0]; wall[i] = k < 2 ? 3 + Math.floor(rng() * 4) : 1 + Math.floor(rng() * 8); }          // at least two marks that lean
    const truth = reflect(wall, c.size); if (same(truth, wall) || same(truth, upturn(wall, c.size))) continue;
    const options = [], kinds = [], order = [...c.kinds];
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }          // each kind of wrong once before any twice
    for (let k = 0; options.length < c.options - 1 && k < 80; k++) {
      const kind = k < order.length ? order[k] : pick(rng, c.kinds), g = wrong(rng, kind, wall, truth, c.size);
      if (g && !same(g, truth) && options.every(o => !same(o, g))) { options.push(g); kinds.push(kind); }
    }
    if (options.length < c.options - 1) continue;
    for (let i = options.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [options[i], options[j]] = [options[j], options[i]]; [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    const answer = Math.floor(rng() * c.options); options.splice(answer, 0, truth); kinds.splice(answer, 0, "right");
    return {wall, options, kinds, answer, cracked: options.map(() => false)};
  }
  // never reached with a real rng; a wall that is always fair, for one that is not
  const wall = new Array(n).fill(0); wall[0] = 3; wall[1] = 1; const truth = reflect(wall, c.size), options = [truth];
  for (let i = 2; options.length < c.options; i++) { const g = [...truth]; g[i] = 2; options.push(g); }
  return {wall, options, kinds: options.map((_, i) => i ? "extra" : "right"), answer: 0, cracked: options.map(() => false)};
}

export function start(rng, level) {
  const c = config(level);
  return {
    level: LEVELS.findIndex(l => l.fill === c.fill) + 1, size: c.size,
    rounds: Array.from({length: c.rounds}, () => round(rng, c)),          // each: the wall, the mirrors, which is right, what kind of wrong the others are, which are cracked
    round: 0, cur: 0,                   // the wall being looked at, and the mirror the hand is on
    phase: "look",                      // "look": choose a mirror. "shown": the right one was found; what was wrong in the others is up until you go on
    cracks: 0, t: 0, time: c.time,
    last: "",                           // what the last choice did, for the view: "right" | "wrong" | "next" | ""
    over: null,                         // null while playing, then "done" | "cracks" | "time"
  };
}

const whole = (s, i) => { const r = s.rounds[s.round]; return Number.isInteger(i) && i >= 0 && i < r.options.length; };
function free(s, from, d) { const r = s.rounds[s.round], n = r.options.length; for (let k = 1; k <= n; k++) { const i = ((from + d * k) % n + n) % n; if (!r.cracked[i]) return i; } return from; }

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object") return s;
  const r = s.rounds[s.round];
  if (s.phase === "shown") return input.t === "choose" ? {...s, round: s.round + 1, cur: 0, phase: "look", last: "next"} : s;          // the only thing to do is go on
  switch (input.t) {
    case "select": { if (input.d !== 1 && input.d !== -1) return s; const cur = free(s, s.cur, input.d); return cur === s.cur ? s : {...s, cur}; }
    case "cursor": return whole(s, input.i) && input.i !== s.cur && !r.cracked[input.i] ? {...s, cur: input.i} : s;          // straight to a mirror (a tap, or a row up or down)
    case "choose": {
      if (r.cracked[s.cur]) return s;
      if (s.cur === r.answer) return s.round + 1 >= s.rounds.length ? {...s, phase: "shown", last: "right", over: "done"} : {...s, phase: "shown", last: "right"};
      const cracks = s.cracks + 1, rounds = s.rounds.map((q, i) => i === s.round ? {...q, cracked: q.cracked.map((v, j) => v || j === s.cur)} : q), n = {...s, rounds, cracks, last: "wrong"};
      return cracks >= CRACKS ? {...n, over: "cracks"} : {...n, cur: free(n, s.cur, 1)};
    }
    default: return s;
  }
}

export function tick(s, dt) {
  if (!s || s.over || s.phase !== "look" || !(dt > 0)) return s;                                // the clock stands while the answer is shown
  const t = s.t + Math.min(dt, 0.25);                                                           // a stalled tab does not eat the whole clock in one step
  return t >= s.time ? {...s, t: s.time, over: "time"} : {...s, t};
}

export function result(s) {
  if (!s || !s.over) return null;
  if (s.over !== "done") return {won: false, score: Math.round(0.3 * s.round / s.rounds.length * 100) / 100};
  return {won: true, score: Math.round((0.5 * (1 - s.cracks / CRACKS) + 0.5 * Math.min(1, Math.max(0, 1 - s.t / s.time))) * 100) / 100};          // half for the mirrors left whole, half for the time kept
}
