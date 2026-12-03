// Sandbox: the rules (docs/MINIGAMES.md has the contract; shared/mg_lockpick.js is the model).
//
// The game. The sandbox is a grid of squares, 5 x 5 to 8 x 8, with 2 to 4 things buried in it, and you have a limited number of digs. A dig that hits a thing
// finds it. A dig that hits only sand tells you how the sand sounds there: `hint` is the number of steps (across and down, no diagonals) from that square to the
// nearest thing still buried. The hints are always about what is STILL buried: when a thing comes out, the numbers on the open squares change. Find everything
// before the digs run out. No clock: it is a game of working out where the numbers cross.
// Higher levels: a bigger box, more things, fewer digs to spare.
const LEVELS = [
  {size: 5, things: 2, digs: 11},
  {size: 6, things: 3, digs: 13},
  {size: 6, things: 3, digs: 11},
  {size: 7, things: 4, digs: 13},
  {size: 8, things: 4, digs: 11},
];
// what the sandbox gives back. The view shows the name; nothing here is worth anything.
export const THINGS = ["a marble", "a spoon", "a left shoe", "a brass token", "a key to nothing in particular", "a toy car with three wheels", "a watch, stopped", "a plastic dinosaur",
  "a door handle", "a bus ticket to Farway", "a whistle", "a second spoon"];
const lv = level => { const n = Math.round(Number(level)); return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1; };
export const config = level => ({...LEVELS[lv(level) - 1]});

export function start(rng, level) {
  const L = lv(level), c = LEVELS[L - 1], cells = c.size * c.size, things = [], names = THINGS.map((_, i) => i);
  while (things.length < c.things) {
    const at = Math.min(cells - 1, Math.floor(rng() * cells)); if (things.some(t => t.at === at)) continue;
    const name = names.splice(Math.min(names.length - 1, Math.floor(rng() * names.length)), 1)[0];
    things.push({at, name, found: false});
  }
  return {
    level: L, size: c.size, things,
    dug: [],                            // the squares dug, in order (a square is row * size + column)
    digs: c.digs, max: c.digs,          // digs left, and what you started with
    cur: Math.floor(cells / 2),         // the square the trowel is over
    last: "",                           // what the last dig did, for the view: "found" | "sand" | ""
    found: -1,                          // the index in `things` of what the last dig found, or -1
    over: null,                         // null while playing, then "found" | "digs"
  };
}

// steps from a square to the nearest thing still buried (0 when nothing is)
export function hint(s, at) {
  const n = s.size, r = Math.floor(at / n), c = at % n; let best = 0, any = false;
  for (const t of s.things) if (!t.found) { const d = Math.abs(Math.floor(t.at / n) - r) + Math.abs(t.at % n - c); if (!any || d < best) { best = d; any = true; } }
  return best;
}
export const left = s => s.things.filter(t => !t.found).length;

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object") return s;
  const n = s.size, cells = n * n;
  switch (input.t) {
    case "move": {                      // the trowel one square: dx, dy in -1, 0, 1 (one of them 0); it stops at the edge
      const {dx, dy} = input; if (![-1, 0, 1].includes(dx) || ![-1, 0, 1].includes(dy) || (dx !== 0) === (dy !== 0)) return s;
      const c = s.cur % n + dx, r = Math.floor(s.cur / n) + dy; if (c < 0 || c >= n || r < 0 || r >= n) return s;
      return {...s, cur: r * n + c};
    }
    case "dig": {                       // dig under the trowel, or at a square by its index (a tap)
      const at = input.at === undefined ? s.cur : input.at;
      if (!Number.isInteger(at) || at < 0 || at >= cells || s.dug.includes(at)) return s;
      const i = s.things.findIndex(t => t.at === at), things = i < 0 ? s.things : s.things.map((t, k) => k === i ? {...t, found: true} : t);
      const digs = s.digs - 1, all = things.every(t => t.found);
      return {...s, things, dug: [...s.dug, at], digs, cur: at, last: i < 0 ? "sand" : "found", found: i, over: all ? "found" : digs <= 0 ? "digs" : null};
    }
    default: return s;
  }
}

export function result(s) {
  if (!s || !s.over) return null;
  const got = s.things.filter(t => t.found).length, n = s.things.length;
  if (s.over !== "found") return {won: false, score: Math.round(0.3 * got / n * 100) / 100};
  return {won: true, score: Math.round(Math.min(1, 0.4 + 0.9 * s.digs / (s.max - n)) * 100) / 100};          // the digs you did not need: two thirds of the spare ones kept is full marks
}
