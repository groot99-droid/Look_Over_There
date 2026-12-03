// Anomaly sweep: the rules (docs/MINIGAMES.md has the contract; shared/mg_lockpick.js is the model).
//
// The game. A floor plan of w x h rooms, `n` of them with an anomaly in it. Open a room and it shows how many of the rooms round it (up to eight) have one; a
// room with none round it opens its neighbours too. Open every room that has no anomaly and the floor is clear; open one that has and it is not.
// - The anomalies are placed at the first open, never in that room or round it, by the state's own seed (taken from rng at the start).
// - A flag marks a room you will not open. A flagged room cannot be opened until the flag is taken off.
// - Opening an open room whose number equals the flags round it opens the rest round it (and loses if a flag was wrong).
// - A scan looks into a closed room without going in: it opens it if it is empty and flags it if it is not. There are few; the ones you keep are your score.
// The cursor (cx, cy) is in the state, as the lock pick's pin is: the seven actions move it, a tap sets it.
const LEVELS = [
  {w: 6, h: 5, n: 4, scans: 3},
  {w: 7, h: 6, n: 7, scans: 3},
  {w: 8, h: 6, n: 10, scans: 2},
  {w: 9, h: 7, n: 14, scans: 2},
  {w: 10, h: 7, n: 18, scans: 2},
];
export const clampLevel = level => { const n = Math.round(Number(level)); return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1; };
export const config = level => ({...LEVELS[clampLevel(level) - 1]});
const r2 = v => Math.round(v * 100) / 100;
const next = seed => (Math.imul(seed, 1664525) + 1013904223) >>> 0;

export function around(s, i) {
  const x = i % s.w, y = Math.floor(i / s.w), out = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const nx = x + dx, ny = y + dy;
    if ((dx || dy) && nx >= 0 && nx < s.w && ny >= 0 && ny < s.h) out.push(ny * s.w + nx);
  }
  return out;
}
// the number an open room shows
export const count = (s, i) => around(s, i).reduce((a, j) => a + s.mines[j], 0);

export function start(rng, level) {
  const lv = clampLevel(level), c = config(lv), cells = c.w * c.h;
  return {
    level: lv, w: c.w, h: c.h, n: c.n, scans: c.scans, left: c.scans,          // left: scans left
    seed: Math.floor(rng() * 4294967296) >>> 0, placed: false,
    mines: new Array(cells).fill(0), open: new Array(cells).fill(0), flag: new Array(cells).fill(0),
    cx: c.w >> 1, cy: c.h >> 1,
    opened: 0, hit: -1,                 // rooms opened; the room that ended it, or -1
    last: "",                           // what the last input did, for the view: "open" | "flag" | "unflag" | "scan-empty" | "scan-found" | "hit" | ""
    over: null,                         // null while playing, then "clear" | "anomaly"
  };
}

function lay(s, first) {
  const keep = new Set([first, ...around(s, first)]), free = [];
  for (let i = 0; i < s.mines.length; i++) if (!keep.has(i)) free.push(i);
  const mines = s.mines.slice(); let seed = s.seed;
  for (let k = 0; k < s.n && free.length; k++) { seed = next(seed); mines[free.splice(Math.floor(seed / 4294967296 * free.length), 1)[0]] = 1; }
  return {...s, mines, seed, placed: true};
}
// open these rooms and whatever empty ground spreads from them; a flagged room is never opened by the spread
function openAll(s, list, last) {
  const open = s.open.slice(), todo = list.slice(); let opened = s.opened;
  for (const i of todo) if (s.mines[i] && !open[i]) { open[i] = 1; return {...s, open, hit: i, last: "hit", over: "anomaly"}; }
  while (todo.length) {
    const i = todo.pop(); if (open[i] || s.flag[i]) continue;
    open[i] = 1; opened++;
    if (count(s, i) === 0) for (const j of around(s, i)) if (!open[j] && !s.flag[j]) todo.push(j);
  }
  return {...s, open, opened, last, over: opened >= s.mines.length - s.n ? "clear" : null};
}

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object") return s;
  const i = s.cy * s.w + s.cx;
  switch (input.t) {
    case "move": {
      const {dx, dy} = input; if (![dx, dy].every(v => v === -1 || v === 0 || v === 1) || (dx !== 0) === (dy !== 0)) return s;
      const cx = Math.min(s.w - 1, Math.max(0, s.cx + dx)), cy = Math.min(s.h - 1, Math.max(0, s.cy + dy));
      return cx === s.cx && cy === s.cy ? s : {...s, cx, cy, last: ""};
    }
    case "at": {
      const {x, y} = input; if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= s.w || y >= s.h || (x === s.cx && y === s.cy)) return s;
      return {...s, cx: x, cy: y, last: ""};
    }
    case "open": {
      if (s.flag[i]) return s;
      if (!s.open[i]) return openAll(s.placed ? s : lay(s, i), [i], "open");
      const ring = around(s, i), rest = ring.filter(j => !s.open[j] && !s.flag[j]);          // an open room: open the rest round it when its number is flagged
      if (!rest.length || count(s, i) === 0 || ring.reduce((a, j) => a + s.flag[j], 0) !== count(s, i)) return s;
      return openAll(s, rest, "open");
    }
    case "flag": {
      if (s.open[i]) return s;
      const flag = s.flag.slice(); flag[i] = flag[i] ? 0 : 1;
      return {...s, flag, last: flag[i] ? "flag" : "unflag"};
    }
    case "scan": {
      if (!s.placed || s.open[i] || s.flag[i] || s.left <= 0) return s;
      if (s.mines[i]) { const flag = s.flag.slice(); flag[i] = 1; return {...s, flag, left: s.left - 1, last: "scan-found"}; }
      return openAll({...s, left: s.left - 1}, [i], "scan-empty");
    }
    default: return s;
  }
}

export function result(s) {
  if (!s || !s.over) return null;
  if (s.over !== "clear") return {won: false, score: r2(0.3 * s.opened / (s.mines.length - s.n))};
  return {won: true, score: r2(0.6 + 0.4 * s.left / s.scans)};
}
