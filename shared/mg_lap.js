// Timed lap: the rules (docs/MINIGAMES.md; the shape is shared/mg_lockpick.js).
//
// The game. One lap against the clock, seen as a strip of road: straights and bends. The pedal is one of three things: accelerate (1), coast (0), brake (-1).
// Every bend has a speed it can be taken at (`limit`). Arrive at a bend faster than that and you run wide: the speed drops to WIDE x the limit and PENALTY seconds go on the clock.
// Inside a bend the car holds the limit however hard you accelerate, so the whole of it is the braking: as late as you dare before the bend, flat out of it.
// Finish inside `target` to win. `par` is what a careful driver does (the `bot` below, which start() runs once to set the clock); the level adds bends, tightens
// them and cuts the margin over par. A lap that takes more than SLOWEST x the target is called off.
// It is a screen of its own: nothing here is the world's physics, only speed = speed + pedal x dt.
export const TOP = 75, ACCEL = 14, BRAKE = 30, DRAG = 4;              // m/s and m/s2: the pull fades to nothing at TOP
export const WIDE = 0.4;                // run wide: you leave the bend's mouth at this share of its limit
export const PENALTY = 4;               // and this many seconds are added to the lap
export const SLOWEST = 1.6;
const STEP = 0.02;                      // the rules always integrate in steps of this, whatever dt they are given
const LEVELS = [
  {bends: 3, lim: [30, 40], slack: 1.4},
  {bends: 4, lim: [26, 38], slack: 1.33},
  {bends: 5, lim: [22, 36], slack: 1.26},
  {bends: 6, lim: [19, 34], slack: 1.2},
  {bends: 7, lim: [16, 32], slack: 1.14},
];
const lv = level => { const n = Math.round(Number(level)); return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1; };
export const config = level => ({...LEVELS[lv(level) - 1], level: lv(level)});
const r3 = v => Math.round(v * 1000) / 1000;

// where a position is on the track: {i, seg, into (metres into it), left (metres of it left)}; next: the next bend ahead and how far its mouth is (or null)
export function where(s, pos = s.pos) {
  let a = 0, i = 0;
  while (i < s.track.length - 1 && pos >= a + s.track[i].len) a += s.track[i++].len;
  const seg = s.track[i], out = {i, seg, into: pos - a, left: a + seg.len - pos, next: null};
  for (let j = i + 1, d = out.left; j < s.track.length; d += s.track[j++].len) if (s.track[j].limit) { out.next = {limit: s.track[j].limit, dist: d, i: j}; break; }
  return out;
}
// a careful driver: flat out, brake early enough for the next bend with room to spare. The tests win with it; start() times it for par.
export function bot(s, care = 1.2) {
  const w = where(s); if (!w.next || w.seg.limit) return 1;
  const aim = w.next.limit * 0.92, room = (s.v * s.v - aim * aim) / (2 * BRAKE) * care + s.v * 0.08;
  return s.v > aim && room >= w.next.dist ? -1 : 1;
}
function advance(s, d) {                                                // one step of d seconds (d <= STEP)
  let v = s.v + (s.pedal > 0 ? ACCEL * (1 - s.v / TOP) : s.pedal < 0 ? -BRAKE : -DRAG) * d; v = Math.max(0, v);
  const at = where(s), pos = s.pos + v * d; let offs = s.offs, last = s.last, t = s.t + d;
  if (at.seg.limit) v = Math.min(v, at.seg.limit);
  if (pos >= s.total) return {...s, pos: s.total, v: r3(v), t: r3(t)};
  const now = where(s, pos);
  if (now.i !== at.i && now.seg.limit) { if (v > now.seg.limit) { v = now.seg.limit * WIDE; offs++; last = "wide"; t += PENALTY; } else last = "clean"; }
  else if (now.i !== at.i) last = "";
  return {...s, pos: r3(pos), v: r3(v), t: r3(t), offs, last};
}

export function start(rng, level) {
  const c = config(level), track = [{len: 150 + Math.round(rng() * 60), limit: 0}];
  for (let i = 0; i < c.bends; i++) {
    track.push({len: 60 + Math.round(rng() * 60), limit: Math.round(c.lim[0] + rng() * (c.lim[1] - c.lim[0]))});
    track.push({len: (i === c.bends - 1 ? 160 : 150) + Math.round(rng() * 170), limit: 0});
  }
  const base = {level: c.level, track, total: track.reduce((a, x) => a + x.len, 0), pos: 0, v: 0, pedal: 0, t: 0, par: 0, target: 0, offs: 0, last: "", over: null};
  let b = base; for (let i = 0; i < 20000 && b.pos < b.total; i++) b = advance({...b, pedal: bot(b)}, STEP);
  const par = Math.round(b.t * 10) / 10;
  return {...base, par, target: Math.round(par * c.slack * 10) / 10};
}

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object") return s;
  if (input.t !== "pedal" || (input.d !== 1 && input.d !== 0 && input.d !== -1) || input.d === s.pedal) return s;
  return {...s, pedal: input.d};
}

export function tick(s, dt) {
  if (!s || s.over || !(dt > 0)) return s;
  let n = s, left = Math.min(dt, 0.25);
  while (left > 1e-9 && n.pos < n.total) { const d = Math.min(STEP, left); n = advance(n, d); left -= d; }
  if (n.pos >= n.total) return {...n, pedal: 0, over: n.t <= n.target ? "won" : "slow"};
  return n.t > n.target * SLOWEST ? {...n, pedal: 0, over: "time"} : n;
}

export function result(s) {
  if (!s || !s.over) return null;
  if (s.over !== "won") return {won: false, score: Math.round(0.25 * s.pos / s.total * 100) / 100};
  return {won: true, score: Math.round(Math.min(1, 0.3 + 0.7 * Math.max(0, (s.target - s.t) / (s.target - s.par))) * 100) / 100};          // on par or better is 1
}
