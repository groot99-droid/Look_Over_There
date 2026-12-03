// Climbing frame: the rules (docs/MINIGAMES.md has the contract; shared/mg_lockpick.js is the model).
//
// The game. The frame is a lattice of holds, 5 to 7 across and 16 to 32 rows up, the ground at row 0 and the deck at the top. From the hold you are on you can
// take one of the three above it: up-left, straight up, up-right. Each move is a choice, and the holds are not all the same:
//   "firm"   takes your weight.
//   "none"   there is no hold there. A way up can run out: then you go back down the way you came and try beside it.
//   "loose"  looks nearly like a firm one (the view draws it tilted). Take it and it comes off in your hand: the hold is gone and you hang for a while.
//   "slick"  holds, but the reach after it is slow.
// The other climber starts a moment after you and goes up the pole beside the frame at a steady rate. First to the deck. There is always a way up on firm holds.
// No physics: a move is a step on a grid and a wait before the next.
// Higher levels: a taller and wider frame, more gaps and loose holds, a quicker rival.
export const REACH = 0.16;              // seconds a move takes before the next
export const SLICK = 0.55;              // the same after taking a slick hold
export const HANG = 1.1;                // seconds you hang when a loose hold comes off
export const HEAD = 1.5;                // the rival's late start, in seconds
const LEVELS = [
  {rows: 16, cols: 5, gap: 0.14, loose: 0.07, slick: 0.05, rival: 0.48},
  {rows: 20, cols: 5, gap: 0.19, loose: 0.10, slick: 0.07, rival: 0.60},
  {rows: 24, cols: 6, gap: 0.24, loose: 0.13, slick: 0.09, rival: 0.74},
  {rows: 28, cols: 6, gap: 0.28, loose: 0.16, slick: 0.11, rival: 0.88},
  {rows: 32, cols: 7, gap: 0.32, loose: 0.19, slick: 0.13, rival: 1.02},
];
const lv = level => { const n = Math.round(Number(level)); return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1; };
export const config = level => ({...LEVELS[lv(level) - 1]});
const clamp01 = v => Math.min(1, Math.max(0, v));
const KIND = {f: "firm", n: "none", l: "loose", s: "slick"};

export function start(rng, level) {
  const L = lv(level), c = LEVELS[L - 1], col0 = Math.floor(c.cols / 2);
  // the grid, one string a row, a letter a hold (f, n, l, s). Row 0 (the ground) and the top row (the deck) are firm all the way across.
  // First a sure way up on firm holds, wandering a column at a time; then everything else by chance.
  const way = [col0]; for (let r = 1; r < c.rows; r++) way.push(Math.min(c.cols - 1, Math.max(0, way[r - 1] + Math.floor(rng() * 3) - 1)));
  const grid = [];
  for (let r = 0; r <= c.rows; r++) {
    let row = "";
    for (let k = 0; k < c.cols; k++) {
      const a = rng();
      row += r === 0 || r === c.rows || way[r] === k ? "f" : a < c.gap ? "n" : a < c.gap + c.loose ? "l" : a < c.gap + c.loose + c.slick ? "s" : "f";
    }
    grid.push(row);
  }
  return {
    level: L, rows: c.rows, cols: c.cols, grid,
    row: 0, col: col0,                  // where you are
    path: [],                           // the columns of the holds below you that you came by, oldest first (for going back down)
    wait: 0,                            // seconds until the next move
    slips: 0,                           // loose holds taken
    rival: 0, rate: c.rival,            // the other climber's height in rows, and rows a second
    t: 0,
    last: "",                           // what the last move did, for the view: "up" | "slick" | "loose" | "down" | ""
    over: null,                         // null while playing, then "deck" | "beaten"
  };
}

// the hold at a row and column: "firm" | "none" | "loose" | "slick" ("none" outside the frame)
export const holdAt = (s, row, col) => row < 0 || row > s.rows || col < 0 || col >= s.cols ? "none" : KIND[s.grid[row][col]];
export const canMove = s => !s.over && s.wait <= 0;

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object" || s.wait > 0) return s;
  if (input.t === "down") {             // back to the hold you came from
    if (!s.path.length) return s;
    return {...s, row: s.row - 1, col: s.path[s.path.length - 1], path: s.path.slice(0, -1), wait: REACH, last: "down"};
  }
  if (input.t !== "up" || ![-1, 0, 1].includes(input.d)) return s;          // d: -1 up-left, 0 straight up, 1 up-right
  const row = s.row + 1, col = s.col + input.d, kind = holdAt(s, row, col);
  if (kind === "none") return s;
  if (kind === "loose") {               // it comes off: the hold is gone, you stay where you are and hang
    const grid = s.grid.map((g, r) => r === row ? g.slice(0, col) + "n" + g.slice(col + 1) : g);
    return {...s, grid, wait: HANG, slips: s.slips + 1, last: "loose"};
  }
  return {...s, row, col, path: [...s.path, s.col], wait: kind === "slick" ? SLICK : REACH, last: kind === "slick" ? "slick" : "up", over: row >= s.rows ? "deck" : null};
}

export function tick(s, dt) {
  if (!s || s.over || !(dt > 0)) return s;
  const d = Math.min(dt, 0.25), t = s.t + d, rival = Math.min(s.rows, Math.max(0, t - HEAD) * s.rate);          // a stalled tab does not lose the race in one step
  return {...s, t, wait: Math.max(0, s.wait - d), rival, over: rival >= s.rows ? "beaten" : null};
}

export function result(s) {
  if (!s || !s.over) return null;
  if (s.over !== "deck") return {won: false, score: Math.round(0.3 * s.row / s.rows * 100) / 100};
  const lead = (s.rows - s.rival) / s.rows;                             // how much of the frame the rival still had to climb
  return {won: true, score: Math.round(clamp01(0.4 + 0.6 * clamp01(lead / 0.5) - 0.05 * s.slips) * 100) / 100};
}
