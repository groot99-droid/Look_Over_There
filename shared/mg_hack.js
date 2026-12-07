// Hack terminal: the rules (docs/MINIGAMES.md has the contract; shared/mg_lockpick.js is the model).
//
// One game of three boards in a row. Each stage adds one kind of obstacle to the ones before it:
//   stage 1  the TRACE.   You are a cursor on a grid of nodes, the core is another, the trace a third. You take one step (or hold still), then the trace takes two:
//            each of its steps goes sideways towards your column if that link is open, otherwise up or down towards your row if that is open, otherwise nowhere.
//            Some links are cut; a cut link stops you and it alike, so the trace can be read and led into a corner.
//   stage 2  + FIREWALLS. A firewalled link is shut until you hold its key. A coloured key lies on a node of the grid and opens the one firewall of its colour, once, for you and
//            for the trace alike. So the order in which you fetch the keys matters, and every firewall you open is a door the trace can use.
//   stage 3  + SECURITY BOTS. Each walks a fixed, visible loop, one step for each of yours, so where it will be is known. A bot you catch the eye of is not a patrol any more:
//            every turn you hold still, or stand within a node of its loop, raises its alert (the meter fills `gain` a turn, and drains by one when you are away from it);
//            when the meter is full it leaves its loop and chases you for a few turns (one step a turn, sideways first like the trace), then walks back to its loop and patrols on.
// The trace, a bot that lands on you, or a spent step budget: the line drops, and the stage is set back to its start. Three lines for the whole hack. A stage cleared hands you the next.
// Every board is checked by a search over the real rules when it is made: there is a route (keys, trace, bots and alert included), `best` steps long.
export const LINES = 3;                 // lines (tries) you start with, for the whole hack
export const STAGES = 3;
export const TRACE_STEPS = 2;           // steps the trace takes after each of yours
export const ALERT_MAX = 6;             // a full meter
export const DIRS = {up: [0, -1, 1], right: [1, 0, 2], down: [0, 1, 4], left: [-1, 0, 8]};          // dx, dy, the bit of that link in `open`
// per level: cut = share of links cut; lo/hi/lead = the route's length and how much longer than the plain path it is (stage 1; stages 2 and 3 add to lo/hi);
// dims = the grid of each stage; fw = firewalls (stages 2, 3); bots; gain = alert a turn when you linger; chase = turns a bot chases; near = reach of a loop (nodes)
const LEVELS = [
  {cut: 0.22, lo: 3, hi: 6, lead: 0, dims: [[4, 4], [4, 4], [5, 4]], fw: 1, bots: 1, gain: 1, chase: 3, near: 1},
  {cut: 0.26, lo: 5, hi: 9, lead: 1, dims: [[5, 4], [5, 4], [5, 5]], fw: 1, bots: 1, gain: 1, chase: 3, near: 1},
  {cut: 0.28, lo: 7, hi: 12, lead: 2, dims: [[5, 5], [5, 5], [6, 5]], fw: 2, bots: 2, gain: 2, chase: 4, near: 1},
  {cut: 0.30, lo: 9, hi: 16, lead: 3, dims: [[6, 5], [6, 5], [6, 6]], fw: 2, bots: 2, gain: 2, chase: 4, near: 1},
  {cut: 0.32, lo: 12, hi: 24, lead: 4, dims: [[6, 6], [6, 6], [7, 6]], fw: 3, bots: 3, gain: 3, chase: 5, near: 1},
];
export const config = level => { const n = Math.round(Number(level)); return LEVELS[(Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1) - 1]; };
const TRIES = 20000, SOLVES = 1500, BOT_SOLVES = 150, CAP = 14000;         // boards tried per tier, and the states a search may visit before the board is given up
const bit = k => 1 << k;
const sideways = (w, a, b) => a % w !== b % w;

// one step from cell i in direction d on a board {w, h, open}: the cell reached, or -1 when the link is cut or it is the edge (firewalls are not looked at here)
export function stepFrom(b, i, d) {
  const v = DIRS[d]; if (!v || !(b.open[i] & v[2])) return -1;
  return i + v[0] + v[1] * b.w;
}
// the firewall (its index = its key's) on the link between neighbours i and j, or -1
export function fwBetween(b, i, j) {
  const f = b.fw; if (!f) return -1;
  for (let k = 0; k < f.length; k++) if ((f[k].a === i && f[k].b === j) || (f[k].a === j && f[k].b === i)) return k;
  return -1;
}
// a program's step (the trace's, a bot's): through an open link that no shut firewall stands on. `opened` is the mask of firewalls that are open
function pass(b, opened, i, d) {
  const n = stepFrom(b, i, d); if (n < 0) return -1;
  const f = fwBetween(b, i, n); return f >= 0 && !(opened & bit(f)) ? -1 : n;
}
// one greedy step of a program towards `you`: sideways when that link is open, otherwise up or down, otherwise nowhere
function greedy(b, opened, from, you) {
  const dx = you % b.w - from % b.w, dy = Math.floor(you / b.w) - Math.floor(from / b.w);
  let n = dx ? pass(b, opened, from, dx > 0 ? "right" : "left") : -1;
  if (n < 0 && dy) n = pass(b, opened, from, dy > 0 ? "down" : "up");
  return n;
}
// where the trace ends up after its steps, given where you stand. The whole of the guarding program.
export function traceMove(b, trace, you, opened = b.opened || 0) {
  for (let k = 0; k < TRACE_STEPS && trace !== you; k++) {
    const n = greedy(b, opened, trace, you);
    if (n < 0) break;
    trace = n;
  }
  return trace;
}
// the next node on the way from `from` to the nearest node of `path`, over open links and open firewalls (-1 when there is none)
function toward(b, opened, from, path) {
  const prev = new Map([[from, -1]]); let frontier = [from];
  while (frontier.length) {
    const next = [];
    for (const c of frontier) for (const d of Object.keys(DIRS)) {
      const n = pass(b, opened, c, d); if (n < 0 || prev.has(n)) continue;
      prev.set(n, c);
      if (path.includes(n)) { let x = n; while (prev.get(x) !== from) x = prev.get(x); return x; }
      next.push(n);
    }
    frontier = next;
  }
  return -1;
}
const lingers = (W, bot, you) => bot.path.some(p => Math.abs(p % W.w - you % W.w) + Math.abs(Math.floor(p / W.w) - Math.floor(you / W.w)) <= W.near);
// a bot's turn: its alert, then its move. mode: "patrol" | "chase" | "return"
function botTurn(W, opened, bot, you, still) {
  let {pos, p, mode, al, t} = bot;
  if (mode === "patrol" || mode === "return") al = still || lingers(W, bot, you) ? Math.min(ALERT_MAX, al + W.gain) : Math.max(0, al - 1);
  if (mode !== "chase" && al >= ALERT_MAX) { mode = "chase"; t = W.chase; }
  if (mode === "chase") {
    const n = greedy(W, opened, pos, you); if (n >= 0) pos = n;
    if (--t <= 0) { mode = "return"; al = 0; t = 0; }
  } else if (mode === "return") {
    const i = bot.path.indexOf(pos);
    if (i >= 0) { mode = "patrol"; p = i; }
    else { const n = toward(W, opened, pos, bot.path); if (n >= 0) pos = n; if (bot.path.includes(pos)) { mode = "patrol"; p = bot.path.indexOf(pos); } }
  } else { p = (p + 1) % bot.path.length; pos = bot.path[p]; }
  return {path: bot.path, pos, p, mode, al, t};
}

// one turn of the rules on the live part of a board. W is the board (links, firewalls, keys, core, the settings), L the live part
// {you, trace, got, held, opened, bots}; mv a direction or "wait". Returns null for a move that is not one, else {ev, L}: ev is "locked" (a shut firewall and no key: no turn
// is taken), "step", "wait", "in" or "caught"
function stepSim(W, L, mv) {
  let you = L.you, {got, held, opened} = L;
  if (mv !== "wait") {
    const n = stepFrom(W, you, mv); if (n < 0) return null;
    const f = fwBetween(W, you, n);
    if (f >= 0 && !(opened & bit(f))) { if (!(held & bit(f))) return {ev: "locked", L}; held &= ~bit(f); opened |= bit(f); }
    you = n;
    for (let k = 0; k < W.keys.length; k++) if (W.keys[k] === you && !(got & bit(k))) { got |= bit(k); held |= bit(k); }
  }
  const after = {you, trace: L.trace, got, held, opened, bots: L.bots};
  if (you === W.core) return {ev: "in", L: after};
  if (you === L.trace || L.bots.some(b => b.pos === you)) return {ev: "caught", L: after};
  after.trace = traceMove(W, L.trace, you, opened);
  if (after.trace === you) return {ev: "caught", L: after};
  after.bots = L.bots.map(b => botTurn(W, opened, b, you, mv === "wait"));
  if (after.bots.some((b, k) => b.pos === you || (b.pos === L.you && L.bots[k].pos === you && mv !== "wait"))) return {ev: "caught", L: after};
  return {ev: mv === "wait" ? "wait" : "step", L: after};
}
const liveOf = d => ({you: d.you, trace: d.trace, got: 0, held: 0, opened: 0, bots: d.bots});
const botKey = b => b.mode[0] + b.pos + "." + b.p + "." + b.al + "." + b.t;
const liveKey = L => L.you + "," + L.trace + "," + L.got + "," + L.held + "," + L.opened + "|" + L.bots.map(botKey).join("|");

// the shortest route as a list of moves ("up" ... "wait") over the real rules, or null (none, or more than CAP states to look through). `plain` ignores the trace, the bots
// and the firewalls (the shortest way on the links). Returns {path, last} with `last` the live part where it ends.
export function solve(W, L = liveOf(W), plain = false) {
  const moves = [...Object.keys(DIRS), "wait"];
  if (plain) {
    const seen = new Map([[L.you, null]]); let frontier = [L.you];
    while (frontier.length) {
      const next = [];
      for (const y of frontier) for (const m of Object.keys(DIRS)) {
        const ny = stepFrom(W, y, m); if (ny < 0 || seen.has(ny)) continue;
        seen.set(ny, [y, m]);
        if (ny === W.core) { const path = []; for (let c = seen.get(ny); c; c = seen.get(c[0])) path.unshift(c[1]); return {path}; }
        next.push(ny);
      }
      frontier = next;
    }
    return null;
  }
  const seen = new Map([[liveKey(L), null]]); let frontier = [[L, liveKey(L)]], count = 0;
  while (frontier.length) {
    const next = [];
    for (const [l, k0] of frontier) for (const m of moves) {
      const r = stepSim(W, l, m); if (!r || r.ev === "locked" || r.ev === "caught") continue;
      const k = r.ev === "in" ? "in" : liveKey(r.L); if (seen.has(k)) continue;
      if (++count > CAP) return null;
      seen.set(k, [k0, m]);
      if (r.ev === "in") { const path = []; for (let c = seen.get("in"); c; c = seen.get(c[0])) path.unshift(c[1]); return {path, last: r.L}; }
      next.push([r.L, k]);
    }
    frontier = next;
  }
  return null;
}

function board(rng, w, h, cut) {
  const n = w * h, open = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    const x = i % w, y = Math.floor(i / w);
    if (x + 1 < w && rng() >= cut) { open[i] |= 2; open[i + 1] |= 8; }
    if (y + 1 < h && rng() >= cut) { open[i] |= 4; open[i + w] |= 1; }
  }
  return {w, h, open};
}
const dirOf = (w, d) => d === 1 ? "right" : d === -1 ? "left" : d === w ? "down" : "up";
function joinLink(open, w, a, b) {
  const d = b - a; open[a] |= d === 1 ? 2 : d === -1 ? 8 : d === w ? 4 : 1; open[b] |= d === 1 ? 8 : d === -1 ? 2 : d === w ? 1 : 4;
}
// a loop for a bot: the rim of a 2 x 2 up to 3 x 3 block, or a straight run of 3 or 4 nodes walked there and back. Returns the cycle of nodes.
function loopPath(rng, w, h) {
  let cyc = [];
  if (rng() < 0.5 && w >= 2 && h >= 2) {
    const rw = 2 + (w >= 3 && rng() < 0.35 ? 1 : 0), rh = 2 + (h >= 3 && rng() < 0.35 ? 1 : 0), x0 = Math.floor(rng() * (w - rw + 1)), y0 = Math.floor(rng() * (h - rh + 1));
    for (let x = 0; x < rw; x++) cyc.push(x0 + x + y0 * w);
    for (let y = 1; y < rh; y++) cyc.push(x0 + rw - 1 + (y0 + y) * w);
    for (let x = rw - 2; x >= 0; x--) cyc.push(x0 + x + (y0 + rh - 1) * w);
    for (let y = rh - 2; y >= 1; y--) cyc.push(x0 + (y0 + y) * w);
  } else {
    const horiz = rng() < 0.5, len = Math.min(horiz ? w : h, 3 + (rng() < 0.4 ? 1 : 0)), a = Math.floor(rng() * ((horiz ? w : h) - len + 1)), o = Math.floor(rng() * (horiz ? h : w));
    const run = []; for (let k = 0; k < len; k++) run.push(horiz ? a + k + o * w : o + (a + k) * w);
    cyc = run.concat(run.slice(1, -1).reverse());
  }
  if (rng() < 0.5) cyc.reverse();
  return cyc;
}

// one stage's board from the rng: obstacles per the stage, then kept only if the search finds a route of the right length that really needs what the stage adds
function makeStage(rng, level, stage, tier) {
  const c = config(level), [w, h] = c.dims[stage - 1], n = w * h, lo = Math.round(c.lo * (stage === 3 ? 0.7 : 1)) + (stage === 2 ? 1 : 0) - (tier > 0 ? 99 : 0), hi = c.hi + (stage - 1) * 3 + (tier > 0 ? 99 : 0), lead = tier > 0 ? 0 : c.lead;
  for (let k = 0, solves = 0, heavy = 0; k < TRIES; k++) {
    const b = board(rng, w, h, c.cut), you = Math.floor(rng() * n), core = Math.floor(rng() * n), trace = Math.floor(rng() * n);
    if (you === core || you === trace || trace === core) continue;
    if (stage >= 2 && tier === 0 && Math.abs(you % w - core % w) + Math.abs(Math.floor(you / w) - Math.floor(core / w)) < Math.floor((w + h) / 2)) continue;          // the core is across the board
    const used = new Set([you, core, trace]), bots = [], paths = [];
    for (let i = 0, spare = 8; stage >= 3 && i < c.bots && spare > 0; spare--) {
      const path = loopPath(rng, w, h); if (path.includes(you) || path.includes(core)) continue;
      if (path.filter((x, j) => stepFrom(b, x, dirOf(w, path[(j + 1) % path.length] - x)) < 0).length > 1) continue;          // a loop that needs more than one cut link mended is not drawn
      i++;
      for (let j = 0; j < path.length; j++) joinLink(b.open, w, path[j], path[(j + 1) % path.length]);
      const p = Math.floor(rng() * path.length); bots.push({path, pos: path[p], p, mode: "patrol", al: 0, t: 0}); paths.push(path);
    }
    if (stage >= 3 && bots.length < c.bots) continue;
    const fw = [], keys = [];
    if (stage >= 2) {
      const onPath = (a, z) => paths.some(p => p.some((x, j) => (x === a && p[(j + 1) % p.length] === z) || (x === z && p[(j + 1) % p.length] === a))), links = [];
      for (let i = 0; i < n; i++) for (const d of ["right", "down"]) { const j = stepFrom(b, i, d); if (j >= 0 && !onPath(i, j)) links.push([i, j]); }
      for (let i = 0; i < c.fw && links.length; i++) { const [a, z] = links.splice(Math.floor(rng() * links.length), 1)[0]; fw.push({a, b: z}); }
      if (fw.length < c.fw) continue;
      for (let i = 0; i < fw.length; i++) { const free = []; for (let j = 0; j < n; j++) if (!used.has(j)) free.push(j); const at = free[Math.floor(rng() * free.length)]; used.add(at); keys.push(at); }
    }
    const W = {...b, fw, keys, core, near: c.near, gain: c.gain, chase: c.chase};
    const L = liveOf({you, trace, bots}), plain = solve(W, L, true); if (!plain || plain.path.length < Math.min(lo, 3)) continue;
    if (++solves > SOLVES) break;
    const need = Math.min(fw.length, 1), opened = r => r.last.opened.toString(2).split("1").length - 1;
    const free = stage >= 2 ? solve(W, {...L, bots: []}) : solve(W, L);          // with the bots away: cheap, and a board that fails here fails with them
    if (!free || free.path.length < lo || free.path.length > hi || free.path.length - plain.path.length < lead) continue;
    if (stage >= 2 && opened(free) < need) continue;          // it has to need the keys
    if (stage >= 3 && ++heavy > BOT_SOLVES) break;
    const sol = stage >= 3 ? solve(W, L) : free;
    if (!sol || sol.path.length < lo || sol.path.length > hi || (stage >= 2 && opened(sol) < need)) continue;
    if (stage >= 3 && tier === 0 && level >= 2 && sol.path.length <= free.path.length) continue;          // and the bots have to cost something
    return {w, h, open: b.open, fw, keys, core, you, trace, bots, best: sol.path.length};
  }
  return null;
}
// a board that always works, for the day the search finds none (the test shows it never does for the seeds tried): the stage-1 board with no obstacle added
const FALLBACK = {w: 4, h: 4, open: [6, 14, 14, 12, 7, 15, 15, 13, 7, 15, 15, 13, 3, 11, 11, 9], fw: [], keys: [], bots: [], you: 0, trace: 15, core: 3, best: 3};
function stage(rng, level, st) {
  for (let tier = 0; tier < 2; tier++) { const m = makeStage(rng, level, st, tier); if (m) return m; }
  return {...FALLBACK, open: [...FALLBACK.open]};
}

// the live fields of a state for the board of stage `def`
const setBoard = (s, d) => ({...s, w: d.w, h: d.h, open: d.open, fw: d.fw, keys: d.keys, core: d.core, you: d.you, trace: d.trace, got: 0, held: 0, opened: 0, bots: d.bots,
  best: d.best, limit: d.best * 2 + 4, moves: 0, near: s.near, gain: s.gain, chase: s.chase});

export function start(rng, level) {
  const c = config(level), stages = [];
  for (let st = 1; st <= STAGES; st++) stages.push(stage(rng, level, st));
  const s = {level: LEVELS.indexOf(c) + 1, stage: 1, stages, near: c.near, gain: c.gain, chase: c.chase, lines: LINES, done: [], log: [],
    last: "",                           // what the last input did, for the view: "step" | "wait" | "locked" | "stage" | "caught" | "spent" | "reset" | "in" | ""
    over: null};                        // null while playing, then "in" | "lines"
  return setBoard(s, stages[0]);
}

const drop = (s, last) => { const lines = s.lines - 1; return lines <= 0 ? {...s, lines: 0, last, over: "lines"} : {...setBoard(s, s.stages[s.stage - 1]), lines, last}; };
const merge = (s, r, mv, last) => ({...s, ...r.L, moves: s.moves + 1, last, log: [...s.log, mv === "wait" ? {t: "wait"} : {t: "move", d: mv}]});
function play(s, mv) {                 // you have moved (or not); the core, the catch, the trace, the bots, the budget, in that order
  const r = stepSim(s, s, mv); if (!r) return s;
  if (r.ev === "locked") return {...s, last: "locked", log: [...s.log, {t: "move", d: mv}]};
  const n = merge(s, r, mv, r.ev);
  if (r.ev === "in") {
    const done = [...s.done, n.moves];
    if (s.stage >= STAGES) return {...n, done, last: "in", over: "in"};
    return {...setBoard({...n, stage: s.stage + 1, done}, s.stages[s.stage]), last: "stage"};
  }
  if (r.ev === "caught") return drop(n, "caught");
  if (n.moves >= s.limit) return drop(n, "spent");
  return n;
}

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object") return s;
  switch (input.t) {
    case "move": return typeof input.d === "string" && Object.hasOwn(DIRS, input.d) ? play(s, input.d) : s;
    case "wait": return play(s, "wait");
    case "cell": {                      // a tap: your own node waits, a linked neighbour is a step
      const i = input.i; if (!Number.isInteger(i) || i < 0 || i >= s.w * s.h) return s;
      if (i === s.you) return act(s, {t: "wait"});
      const d = Object.keys(DIRS).find(k => stepFrom(s, s.you, k) === i);
      return d ? act(s, {t: "move", d}) : s;
    }
    case "reset": return s.moves > 0 ? drop({...s, log: [...s.log, {t: "reset"}]}, "reset") : s;          // pull out and start the stage again: it costs the line
    default: return s;
  }
}

// the keys you hold, as a list of key ids; the firewalls still shut
export const heldKeys = s => s.keys.map((_, k) => k).filter(k => s.held & bit(k));
export const shutFirewalls = s => s.fw.map((_, k) => k).filter(k => !(s.opened & bit(k)));

export function result(s) {
  if (!s || !s.over) return null;
  if (s.over !== "in") return {won: false, score: 0};
  const best = s.stages.reduce((a, d) => a + d.best, 0), moves = s.done.reduce((a, m) => a + m, 0) || 1;
  return {won: true, score: Math.round((0.5 * s.lines / LINES + 0.5 * Math.min(1, best / moves)) * 100) / 100};          // half for the lines kept, half for how direct the three routes were
}

// the record of a play, replayed from a fresh state: the whole of it, stage after stage. Never a bare win: nothing but the inputs the rules accepted gets a win, and an input
// after the end, or one the rules would not take, makes the record false. Returns the result, or null for a record that is not a clean play to its end.
export function check(s0, log) {
  if (!s0 || !Array.isArray(log) || log.length > 3000) return null;
  let s = s0;
  for (const input of log) {
    if (s.over || !input || typeof input !== "object") return null;
    const n = act(s, input); if (n === s) return null; s = n;
  }
  return result(s);
}
