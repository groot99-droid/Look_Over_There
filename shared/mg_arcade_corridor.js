// Corridor: the rules (docs/MINIGAMES.md has the contract; shared/mg_lockpick.js is the model).
//
// The game. A corridor W wide and H high on the apartment computer. It has a wall along the top and the bottom and no ends: walking off the left edge brings you
// back in on the right. You walk on your own, one square at a time, and leave a trail behind you that grows by one square with every fuse you pick up. Turn with
// {t: "turn", d}. Pick up `goal` fuses before the lights go out and you have won; walk into a wall, a pillar or your own trail and you have not. Nothing moves
// until the first turn (or {t: "go"}), so the first second is yours.
// The fuses are placed by the state's own seed (taken from rng at the start), so a game is its seed and its inputs and nothing else.
export const W = 16, H = 10;
export const DIRS = {up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0]};
const OPP = {up: "down", down: "up", left: "right", right: "left"};
const LEVELS = [
  {goal: 6, rate: 5, pillars: 0},
  {goal: 8, rate: 6, pillars: 4},
  {goal: 10, rate: 7, pillars: 8},
  {goal: 12, rate: 8, pillars: 12},
  {goal: 14, rate: 9, pillars: 16},
];
export const clampLevel = level => { const n = Math.round(Number(level)); return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1; };
export const config = level => { const c = LEVELS[clampLevel(level) - 1]; return {...c, time: 20 + c.goal * 6}; };
const r2 = v => Math.round(v * 100) / 100;
const next = seed => (Math.imul(seed, 1664525) + 1013904223) >>> 0;
const ix = (x, y) => y * W + x;

// a free square for the next fuse, by the seed: not a pillar, not the trail
function place(body, pillars, seed) {
  const taken = new Set([...body, ...pillars]), free = [];
  for (let i = 0; i < W * H; i++) if (!taken.has(i)) free.push(i);
  const sd = next(seed);
  return {fuse: free.length ? free[Math.floor(sd / 4294967296 * free.length)] : -1, seed: sd};
}

export function start(rng, level) {
  const lv = clampLevel(level), c = config(lv), row = H >> 1, body = [ix(4, row), ix(3, row), ix(2, row)], pillars = [];
  // pillars stand alone (no pillar next to another, also not diagonally, also not across the seam), never against a wall and never in the row you start in:
  // every free square has two ways out, so no fuse lies in a dead end
  for (let tries = 0; pillars.length < c.pillars && tries < 4000; tries++) {
    const x = Math.floor(rng() * W), y = 1 + Math.floor(rng() * (H - 2));
    if (y === row || pillars.some(p => { const dx = Math.abs(p % W - x), dy = Math.abs(Math.floor(p / W) - y); return Math.min(dx, W - dx) <= 1 && dy <= 1; })) continue;
    pillars.push(ix(x, y));
  }
  pillars.sort((a, b) => a - b);
  const f = place(body, pillars, Math.floor(rng() * 4294967296) >>> 0);
  return {
    level: lv, w: W, h: H, goal: c.goal, rate: c.rate, time: c.time, pillars,
    body,                               // the squares of the trail, the head first
    dir: "right", queue: [],            // the way you walk, and up to two turns waiting for the next squares
    fuse: f.fuse, seed: f.seed, got: 0,
    go: false, t: 0, acc: 0,            // go: the first turn was made; acc: time towards the next square
    last: "",                           // what the last square did, for the view: "fuse" | ""
    over: null,                         // null while playing, then "done" | "wall" | "pillar" | "trail" | "time"
  };
}

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object") return s;
  if (input.t === "go") return s.go ? s : {...s, go: true};
  if (input.t !== "turn" || !Object.hasOwn(DIRS, input.d)) return s;
  const from = s.queue.length ? s.queue[s.queue.length - 1] : s.dir;
  if (input.d === from || input.d === OPP[from] || s.queue.length >= 2) return s.go ? s : {...s, go: true};          // no turning back on yourself; the first press still starts the walk
  return {...s, go: true, queue: [...s.queue, input.d]};
}

function stepOnce(s) {
  const dir = s.queue.length ? s.queue[0] : s.dir, queue = s.queue.slice(1), [dx, dy] = DIRS[dir];
  const hx = s.body[0] % W, hy = Math.floor(s.body[0] / W), y = hy + dy, x = (hx + dx + W) % W;
  if (y < 0 || y >= H) return {...s, dir, queue, over: "wall"};
  const head = ix(x, y);
  if (s.pillars.includes(head)) return {...s, dir, queue, over: "pillar"};
  const grow = head === s.fuse, rest = grow ? s.body : s.body.slice(0, -1);          // the end of the trail moves on unless a fuse was picked up
  if (rest.includes(head)) return {...s, dir, queue, over: "trail"};
  const body = [head, ...rest];
  if (!grow) return {...s, dir, queue, body, last: ""};
  const got = s.got + 1;
  if (got >= s.goal) return {...s, dir, queue, body, got, fuse: -1, last: "fuse", over: "done"};
  return {...s, dir, queue, body, got, last: "fuse", ...place(body, s.pillars, s.seed)};
}

export function tick(s, dt) {
  if (!s || s.over || !s.go || !(dt > 0)) return s;
  const d = Math.min(dt, 0.25), per = 1 / s.rate;                                   // a stalled tab does not walk you into a wall
  let n = {...s, t: s.t + d, acc: s.acc + d};
  while (!n.over && n.acc >= per) n = stepOnce({...n, acc: n.acc - per});
  return !n.over && n.t >= n.time ? {...n, t: n.time, over: "time"} : n;
}

export function result(s) {
  if (!s || !s.over) return null;
  if (s.over !== "done") return {won: false, score: r2(0.3 * s.got / s.goal)};
  return {won: true, score: r2(0.4 + 0.6 * Math.max(0, 1 - s.t / s.time))};       // the rest is for the time you kept
}
