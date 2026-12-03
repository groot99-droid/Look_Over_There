// Stacking stones: the rules (docs/MINIGAMES.md; the shape is shared/mg_lockpick.js).
//
// The game. Three flat places and a handful of stones of different sizes, already in loose piles. Lift the top stone of a pile and put it on another. A stone
// stands only on a bigger one (or on the bare ground): put it on a smaller one and the pile wobbles, the stone goes back where it was and one of your three
// steady hands is gone; the third wobble topples everything. Get every stone onto the marked place, biggest at the bottom, inside the number of moves the light
// allows. `best` is the fewest moves it can be done in (worked out at the start by searching every arrangement); the limit is that plus a margin the level cuts.
// The level also adds stones and starts further from done. No clock: think as long as you like.
export const PLACES = 3;
export const STEADY = 3;                // wobbles you can afford, counting the one that topples it
const LEVELS = [
  {stones: 3, far: [3, 4], spare: 8},
  {stones: 4, far: [5, 8], spare: 7},
  {stones: 4, far: [9, 12], spare: 6},
  {stones: 5, far: [13, 19], spare: 5},
  {stones: 5, far: [20, 28], spare: 4},
];
const lv = level => { const n = Math.round(Number(level)); return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1; };
export const config = level => ({...LEVELS[lv(level) - 1], level: lv(level)});

// An arrangement is a number in base 3: digit k is the place stone k+1 is on (any such number is a legal arrangement: each pile is its stones, biggest lowest).
const pilesOf = (code, n) => { const p = [[], [], []]; for (let k = n - 1; k >= 0; k--) p[Math.floor(code / 3 ** k) % 3].push(k + 1); return p; };
const codeOf = piles => { let c = 0; piles.forEach((p, i) => { for (const size of p) c += i * 3 ** (size - 1); }); return c; };
const top = p => p.length ? p[p.length - 1] : Infinity;
function movesFrom(code, n) {                                           // every legal move: [from, to, the arrangement after it]
  const p = pilesOf(code, n), out = [];
  for (let a = 0; a < 3; a++) if (p[a].length) for (let b = 0; b < 3; b++) if (b !== a && top(p[a]) < top(p[b])) out.push([a, b, code + (b - a) * 3 ** (top(p[a]) - 1)]);
  return out;
}
function distances(n, goal) {                                           // moves to done from every arrangement (a search outwards from done; a move can be undone, so it is the same both ways)
  const done = codeOf([0, 1, 2].map(i => i === goal ? Array.from({length: n}, (_, k) => k + 1) : [])), d = new Array(3 ** n).fill(-1), q = [done]; d[done] = 0;
  for (let h = 0; h < q.length; h++) for (const [, , c] of movesFrom(q[h], n)) if (d[c] < 0) { d[c] = d[q[h]] + 1; q.push(c); }
  return d;
}
// the moves that finish it in the fewest: [[from, to], ...]. Only when nothing is held. The tests play it; the view never does.
export function plan(s) {
  if (!s || s.held) return []; const n = s.n, d = distances(n, s.goal), out = []; let c = codeOf(s.piles);
  while (d[c] > 0) { const m = movesFrom(c, n).find(x => d[x[2]] === d[c] - 1); out.push([m[0], m[1]]); c = m[2]; }
  return out;
}

export function start(rng, level) {
  const c = config(level), goal = Math.floor(rng() * PLACES), d = distances(c.stones, goal), pool = [];
  d.forEach((v, code) => { if (v >= c.far[0] && v <= c.far[1]) pool.push(code); });
  const code = pool[Math.floor(rng() * pool.length)], best = d[code];
  return {level: c.level, n: c.stones, piles: pilesOf(code, c.stones), held: null, goal, moves: 0, best, limit: best + c.spare, steady: STEADY, last: "", over: null};
}

// how many stones are already where they end: the biggest ones, in order, at the bottom of the marked place
export const settled = s => { let k = 0; while (k < s.piles[s.goal].length && s.piles[s.goal][k] === s.n - k) k++; return k; };

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object" || input.t !== "place") return s;          // {t: "place", i}: lift the top stone of place i, or put the held one there
  const i = input.i; if (!Number.isInteger(i) || i < 0 || i >= PLACES) return s;
  if (!s.held) {
    if (!s.piles[i].length) return s;
    return {...s, held: {size: top(s.piles[i]), from: i}, piles: s.piles.map((p, k) => k === i ? p.slice(0, -1) : p), last: "lift"};
  }
  const back = k => s.piles.map((p, j) => j === k ? [...p, s.held.size] : p);
  if (i === s.held.from) return {...s, held: null, piles: back(i), last: "back"};                   // put down where it came from: not a move
  if (s.held.size > top(s.piles[i])) {                                 // on a smaller stone: a wobble
    const steady = s.steady - 1; return {...s, held: null, piles: back(s.held.from), steady, last: "wobble", over: steady <= 0 ? "toppled" : null};
  }
  const n = {...s, held: null, piles: back(i), moves: s.moves + 1, last: "set"};
  return n.piles[n.goal].length === n.n ? {...n, over: "done"} : n.moves >= n.limit ? {...n, over: "dark"} : n;
}

export function result(s) {
  if (!s || !s.over) return null;
  if (s.over !== "done") return {won: false, score: Math.round(0.3 * settled(s) / s.n * 100) / 100};
  const spare = s.limit - s.best;                                      // 0.4 for doing it, 0.4 for how few moves, 0.2 for steady hands
  return {won: true, score: Math.round((0.4 + 0.4 * Math.max(0, 1 - (s.moves - s.best) / spare) + 0.2 * (s.steady - 1) / (STEADY - 1)) * 100) / 100};
}
