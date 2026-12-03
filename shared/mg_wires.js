// Wire splice: the rules (docs/MINIGAMES.md has the contract; shared/mg_lockpick.js is the model).
//
// The game. A panel is a grid. Each wire has two terminals of its own colour somewhere on it. Pick a wire up at a terminal and run it, square by square, to its
// other terminal: then it is joined, and live. Two wires never share a square. Running into a wire that is not joined yet knocks that one loose from there on;
// running into a live one shorts the panel and blows a fuse. Three fuses, and a clock. Every wire live: done.
// Every panel is made by laying the wires down first and keeping only their ends, so there is always a way to join them all (`sol` is that way).
export const FUSES = 3;
export const DIRS = {up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0]};
const LEVELS = [
  {w: 4, h: 4, pairs: 3, min: 3, max: 5, cover: 0.6},
  {w: 5, h: 5, pairs: 4, min: 3, max: 7, cover: 0.65},
  {w: 5, h: 5, pairs: 5, min: 3, max: 8, cover: 0.75},
  {w: 6, h: 6, pairs: 6, min: 3, max: 10, cover: 0.75},
  {w: 7, h: 7, pairs: 7, min: 4, max: 12, cover: 0.8},
];
export const config = level => { const n = Math.round(Number(level)), c = LEVELS[(Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1) - 1]; return {...c, time: 40 + c.pairs * 15}; };
const TRIES = 600;

// the square next to i in direction d on a w x h panel, or -1 at the edge
export function next(s, i, d) {
  const v = DIRS[d]; if (!v) return -1;
  const x = i % s.w + v[0], y = Math.floor(i / s.w) + v[1];
  return x < 0 || y < 0 || x >= s.w || y >= s.h ? -1 : x + y * s.w;
}
const around = (c, i) => Object.keys(DIRS).map(d => next(c, i, d)).filter(j => j >= 0);

// lay the wires: each a walk that never touches itself, not even side by side, so no wire is a knot
function lay(rng, c) {
  const used = new Set(), sol = [];
  for (let k = 0; k < c.pairs; k++) {
    let got = null;
    for (let a = 0; a < 24 && !got; a++) {
      const free = []; for (let i = 0; i < c.w * c.h; i++) if (!used.has(i)) free.push(i);
      if (!free.length) break;
      const path = [free[Math.floor(rng() * free.length)]], want = c.min + Math.floor(rng() * (c.max - c.min + 1));
      while (path.length < want) {
        const head = path[path.length - 1], opts = around(c, head).filter(j => !used.has(j) && !path.includes(j) && around(c, j).every(q => q === head || !path.includes(q)));
        if (!opts.length) break;
        path.push(opts[Math.floor(rng() * opts.length)]);
      }
      if (path.length >= c.min) got = path;
    }
    if (!got) return null;
    for (const i of got) used.add(i); sol.push(got);
  }
  return used.size >= c.cover * c.w * c.h ? sol : null;
}

export function start(rng, level) {
  const c = config(level); let sol = null;
  for (let k = 0; k < TRIES && !sol; k++) sol = lay(rng, c);
  if (!sol) sol = Array.from({length: c.pairs}, (_, k) => Array.from({length: c.w}, (_, x) => x + k * c.w));          // straight rows: always a fair panel
  return {
    level: LEVELS.findIndex(l => l.w === c.w && l.pairs === c.pairs) + 1, w: c.w, h: c.h,
    pairs: sol.map(p => ({a: p[0], b: p[p.length - 1]})),          // the two terminals of each wire
    sol,                                // one way to join them all
    paths: sol.map(() => []),           // what the player has run: for each wire the squares from one terminal on, or none
    held: -1, cur: sol[0][0],           // the wire in hand (or -1) and the square the cursor is on
    fuses: FUSES, t: 0, time: c.time,
    last: "",                           // what the last input did, for the view: "live" | "short" | "cut" | ""
    over: null,                         // null while playing, then "done" | "fuses" | "time"
  };
}

export const isLive = (s, k) => { const p = s.paths[k], e = s.pairs[k]; return p.length > 1 && ((p[0] === e.a && p[p.length - 1] === e.b) || (p[0] === e.b && p[p.length - 1] === e.a)); };
export const liveCount = s => s.pairs.filter((_, k) => isLive(s, k)).length;
export const terminalAt = (s, i) => s.pairs.findIndex(e => e.a === i || e.b === i);          // whose terminal this square is, or -1
export function wireAt(s, i) { for (let k = 0; k < s.paths.length; k++) { const at = s.paths[k].indexOf(i); if (at >= 0) return {k, at}; } return null; }
const setPath = (s, k, p) => s.paths.map((q, j) => j === k ? p : q);

function run(s, d) {                    // a wire is in hand: run it one square, or take the last square back
  const k = s.held, p = s.paths[k], head = p[p.length - 1], n = next(s, head, d);
  if (n < 0) return s;
  if (p.length > 1 && n === p[p.length - 2]) return {...s, paths: setPath(s, k, p.slice(0, -1)), cur: n, last: ""};
  const own = p.indexOf(n); if (own >= 0) return {...s, paths: setPath(s, k, p.slice(0, own + 1)), cur: n, last: ""};          // back onto itself: the loop comes off
  const term = terminalAt(s, n);
  if (term >= 0 && term !== k) return s;                                                           // another wire's terminal: no way through
  if (term === k) {                     // its own other terminal: joined
    const n1 = {...s, paths: setPath(s, k, [...p, n]), cur: n, held: -1, last: "live"};
    return liveCount(n1) === n1.pairs.length ? {...n1, over: "done"} : n1;
  }
  const other = wireAt(s, n);
  if (other && isLive(s, other.k)) { const fuses = s.fuses - 1; return {...s, fuses, last: "short", ...(fuses <= 0 ? {held: -1, over: "fuses"} : {})}; }
  if (other) { const paths = setPath(s, other.k, other.at < 2 ? [] : s.paths[other.k].slice(0, other.at)); paths[k] = [...p, n]; return {...s, paths, cur: n, last: "cut"}; }
  return {...s, paths: setPath(s, k, [...p, n]), cur: n, last: ""};
}
function grab(s) {                      // pick up the wire under the cursor: at a terminal it starts again from there, on a wire it is cut back to here
  const term = terminalAt(s, s.cur);
  if (term >= 0) return {...s, paths: setPath(s, term, [s.cur]), held: term, last: ""};
  const on = wireAt(s, s.cur); if (!on) return s;
  return {...s, paths: setPath(s, on.k, s.paths[on.k].slice(0, on.at + 1)), held: on.k, last: ""};
}
const drop = s => ({...s, paths: s.paths[s.held].length < 2 ? setPath(s, s.held, []) : s.paths, held: -1, last: ""});

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object") return s;
  switch (input.t) {
    case "move": {
      if (typeof input.d !== "string" || !Object.hasOwn(DIRS, input.d)) return s;
      if (s.held >= 0) return run(s, input.d);
      const n = next(s, s.cur, input.d); return n < 0 ? s : {...s, cur: n, last: ""};
    }
    case "cell": {                      // a touch: with nothing in hand the cursor goes there; with a wire in hand a square next to its end is a step
      const i = input.i; if (!Number.isInteger(i) || i < 0 || i >= s.w * s.h) return s;
      if (s.held < 0) return i === s.cur ? s : {...s, cur: i, last: ""};
      const p = s.paths[s.held], d = Object.keys(DIRS).find(k => next(s, p[p.length - 1], k) === i);
      return d ? run(s, d) : s;
    }
    case "grab": return s.held < 0 ? grab(s) : s;
    case "drop": return s.held >= 0 ? drop(s) : s;
    case "toggle": return s.held >= 0 ? drop(s) : grab(s);
    case "clear": {                     // take a wire off the panel: the one in hand, or the one under the cursor
      const k = s.held >= 0 ? s.held : (wireAt(s, s.cur) || {k: -1}).k;
      return k < 0 || (!s.paths[k].length && s.held < 0) ? s : {...s, paths: setPath(s, k, []), held: -1, last: ""};
    }
    default: return s;
  }
}

export function tick(s, dt) {
  if (!s || s.over || !(dt > 0)) return s;
  const t = s.t + Math.min(dt, 0.25);                                                              // a stalled tab does not eat the whole clock in one step
  return t >= s.time ? {...s, t: s.time, held: -1, over: "time"} : {...s, t};
}

export function result(s) {
  if (!s || !s.over) return null;
  if (s.over !== "done") return {won: false, score: Math.round(0.3 * liveCount(s) / s.pairs.length * 100) / 100};
  return {won: true, score: Math.round((0.5 * s.fuses / FUSES + 0.5 * Math.min(1, Math.max(0, 1 - s.t / s.time))) * 100) / 100};          // half for the fuses kept, half for the time kept
}
