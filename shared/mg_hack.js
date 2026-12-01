// Hack terminal: the rules (docs/MINIGAMES.md has the contract; shared/mg_lockpick.js is the model).
//
// The game. The terminal is a small grid of nodes. You are a cursor on one of them, the core is another, and a guarding program, the trace, sits on a third.
// It is a duel of turns, not of speed: you take one step (or hold still), then the trace takes two. The trace is a program and always does the same thing:
// each of its steps goes sideways towards your column if that link is open, otherwise up or down towards your row if that link is open, otherwise nowhere.
// Some links between nodes are cut; a cut link stops you and it alike. So the trace can be read, and led into a corner it cannot leave.
// Reach the core: in. The trace lands on you, or you spend the whole step budget: the line drops, and the board is set back. Three lines.
// Every board is checked by a search when it is made: there is a route, `best` steps long, and from level 2 up it is never the plain shortest path.
export const LINES = 3;                 // lines (tries) you start with
export const TRACE_STEPS = 2;           // steps the trace takes after each of yours
export const DIRS = {up: [0, -1, 1], right: [1, 0, 2], down: [0, 1, 4], left: [-1, 0, 8]};          // dx, dy, the bit of that link in `open`
const LEVELS = [
  {w: 4, h: 4, cut: 0.22, lo: 3, hi: 6, lead: 0},
  {w: 5, h: 4, cut: 0.26, lo: 5, hi: 9, lead: 1},
  {w: 5, h: 5, cut: 0.28, lo: 7, hi: 12, lead: 2},
  {w: 6, h: 5, cut: 0.30, lo: 9, hi: 16, lead: 3},
  {w: 6, h: 6, cut: 0.32, lo: 12, hi: 24, lead: 4},
];
export const config = level => { const n = Math.round(Number(level)); return LEVELS[(Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1) - 1]; };
const TRIES = 4000;

// one step from cell i in direction d on a board {w, h, open}: the cell reached, or -1 when the link is cut or it is the edge
export function stepFrom(b, i, d) {
  const v = DIRS[d]; if (!v || !(b.open[i] & v[2])) return -1;
  return i + v[0] + v[1] * b.w;
}
// where the trace ends up after its steps, given where you stand. The whole of the guarding program.
export function traceMove(b, trace, you) {
  for (let k = 0; k < TRACE_STEPS && trace !== you; k++) {
    const dx = you % b.w - trace % b.w, dy = Math.floor(you / b.w) - Math.floor(trace / b.w);
    let n = dx ? stepFrom(b, trace, dx > 0 ? "right" : "left") : -1;
    if (n < 0 && dy) n = stepFrom(b, trace, dy > 0 ? "down" : "up");
    if (n < 0) break;
    trace = n;
  }
  return trace;
}
// the shortest route to the core as a list of moves ("up" ... "wait"), or null. guarded = false ignores the trace (the plain shortest path).
export function solve(b, you, trace, core, guarded = true) {
  const n = b.w * b.h, key = (y, t) => guarded ? y * n + t : y, seen = new Map([[key(you, trace), null]]), moves = [...Object.keys(DIRS), "wait"];
  let frontier = [[you, trace]];
  while (frontier.length) {
    const next = [];
    for (const [y, t] of frontier) for (const m of moves) {
      const ny = m === "wait" ? y : stepFrom(b, y, m); if (ny < 0 || (guarded && ny === t)) continue;
      const done = ny === core, nt = guarded && !done ? traceMove(b, t, ny) : t;
      if (!done && guarded && nt === ny) continue;
      const k = done ? -1 : key(ny, nt); if (seen.has(k)) continue;
      seen.set(k, [key(y, t), m]);
      if (done) { const path = []; for (let c = seen.get(-1); c; c = seen.get(c[0])) path.unshift(c[1]); return path; }
      next.push([ny, nt]);
    }
    frontier = next;
  }
  return null;
}

function board(rng, c) {
  const n = c.w * c.h, open = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    const x = i % c.w, y = Math.floor(i / c.w);
    if (x + 1 < c.w && rng() >= c.cut) { open[i] |= 2; open[i + 1] |= 8; }
    if (y + 1 < c.h && rng() >= c.cut) { open[i] |= 4; open[i + c.w] |= 1; }
  }
  return {w: c.w, h: c.h, open};
}
// a board that always works, for the day the search finds none in TRIES (the test shows it never does for the seeds tried)
const FALLBACK = {w: 4, h: 4, open: [6, 14, 14, 12, 7, 15, 15, 13, 7, 15, 15, 13, 3, 11, 11, 9], you: 0, trace: 15, core: 3, best: 3};

export function start(rng, level) {
  const c = config(level), n = c.w * c.h; let made = null;
  for (let k = 0; k < TRIES && !made; k++) {
    const b = board(rng, c), you = Math.floor(rng() * n), core = Math.floor(rng() * n), trace = Math.floor(rng() * n);
    if (you === core || you === trace || trace === core) continue;
    const plain = solve(b, you, trace, core, false); if (!plain || plain.length < Math.min(c.lo, 3)) continue;
    const path = solve(b, you, trace, core); if (!path || path.length < c.lo || path.length > c.hi || path.length - plain.length < c.lead) continue;
    made = {...b, you, trace, core, best: path.length};
  }
  if (!made) made = {...FALLBACK, open: [...FALLBACK.open]};
  return {
    level: LEVELS.indexOf(c) + 1, w: made.w, h: made.h, open: made.open, core: made.core,
    home: {you: made.you, trace: made.trace},          // where a dropped line puts the two of you back
    you: made.you, trace: made.trace,
    best: made.best, limit: made.best * 2 + 4,          // the shortest route, and the steps a line lasts
    moves: 0, lines: LINES,
    last: "",                           // what the last input did, for the view: "step" | "wait" | "caught" | "spent" | "reset" | "in" | ""
    over: null,                         // null while playing, then "in" | "lines"
  };
}

const drop = (s, last) => { const lines = s.lines - 1; return lines <= 0 ? {...s, lines: 0, last, over: "lines"} : {...s, lines, you: s.home.you, trace: s.home.trace, moves: 0, last}; };
function turn(s, you, last) {           // you have moved (or not); the core, the trace, the budget, in that order
  const moves = s.moves + 1;
  if (you === s.core) return {...s, you, moves, last: "in", over: "in"};
  const trace = traceMove(s, s.trace, you);
  if (trace === you) return drop({...s, you, trace, moves}, "caught");
  if (moves >= s.limit) return drop({...s, you, trace, moves}, "spent");
  return {...s, you, trace, moves, last};
}

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object") return s;
  switch (input.t) {
    case "move": {
      const n = typeof input.d === "string" && Object.hasOwn(DIRS, input.d) ? stepFrom(s, s.you, input.d) : -1;
      if (n < 0) return s;
      return n === s.trace ? drop({...s, you: n, moves: s.moves + 1}, "caught") : turn(s, n, "step");          // walking into it counts
    }
    case "wait": return turn(s, s.you, "wait");
    case "cell": {                      // a tap: your own node waits, a linked neighbour is a step
      const i = input.i; if (!Number.isInteger(i) || i < 0 || i >= s.w * s.h) return s;
      if (i === s.you) return act(s, {t: "wait"});
      const d = Object.keys(DIRS).find(k => stepFrom(s, s.you, k) === i);
      return d ? act(s, {t: "move", d}) : s;
    }
    case "reset": return s.moves > 0 ? drop(s, "reset") : s;          // pull out and start the line again: it costs the line
    default: return s;
  }
}

export function result(s) {
  if (!s || !s.over) return null;
  if (s.over !== "in") return {won: false, score: 0};
  return {won: true, score: Math.round((0.5 * s.lines / LINES + 0.5 * Math.min(1, s.best / s.moves)) * 100) / 100};          // half for the lines kept, half for how direct the route was
}
