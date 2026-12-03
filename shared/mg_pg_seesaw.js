// Seesaw: the rules (docs/MINIGAMES.md has the contract; shared/mg_lockpick.js is the model).
//
// The game. You sit on the left end of a seesaw, a groundskeeper on the right. Each of you can slide along your half: `p` is how far out you sit and `w` how far
// out he sits (0 = in by the pivot, 1 = out at the end). The plank turns towards whoever sits further out, and it has some weight to it, so it keeps going after
// you have matched him and has to be caught. He shifts every few seconds (the moves are in the state from the start), further and more often with the level, and
// from level 3 he sometimes hops, which kicks the plank. The plank counts as level inside `zone`; keep it level for `need` seconds in all before the time is up
// (time off level comes back off the count, so a plank that only passes through level gets nowhere).
// Each time an end hits the ground is a bump, and the third bump ends it.
// No physics engine: turn rate += (G x (w - p) - D x turn rate) x dt, tilt += turn rate x dt, in steps of a fiftieth of a second.
export const BUMPS = 3;                 // the bump that ends it
export const LEAN = 0.9;                // how fast you slide, per second
export const DAMP = 1.6;
export const KICK = 0.35;               // what a hop adds to the turn rate
export const DRAIN = 1;                // seconds of level time lost per second off level
export const TIME = 45;
const LEVELS = [
  {zone: 0.24, G: 4, every: 3.4, jump: 0.25, slide: 0.5, hop: 0, need: 12},
  {zone: 0.22, G: 4.2, every: 3.1, jump: 0.3, slide: 0.55, hop: 0, need: 13},
  {zone: 0.2, G: 4.4, every: 2.8, jump: 0.35, slide: 0.6, hop: 0.2, need: 14},
  {zone: 0.18, G: 4.6, every: 2.5, jump: 0.4, slide: 0.7, hop: 0.3, need: 15},
  {zone: 0.16, G: 4.8, every: 2.2, jump: 0.45, slide: 0.8, hop: 0.4, need: 16},
];
const lv = level => { const n = Math.round(Number(level)); return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1; };
export const config = level => ({...LEVELS[lv(level) - 1]});
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), clamp01 = v => clamp(v, 0, 1);
const r3 = v => Math.round(v * 1000) / 1000, r2 = v => Math.round(v * 100) / 100;

export function start(rng, level) {
  const c = config(level), moves = [];
  let at = 1.2, side = rng() < 0.5 ? -1 : 1, w = 0.5;
  while (at < TIME) {                   // his moves: when, where he slides to, and whether he hops as he goes (a kick to the plank, his end down or up)
    if (rng() < 0.7) side = -side;      // mostly to the other side of the middle of his half, never to the middle itself
    let to = r3(0.5 + side * (0.08 + c.jump * 0.5 * (0.4 + 0.6 * rng()))); if (to === w) to = r3(to - side * 0.03);
    w = to;
    moves.push({at: r3(at), w, kick: rng() < c.hop ? (rng() < 0.5 ? -KICK : KICK) : 0});
    at += c.every * (0.7 + 0.6 * rng());
  }
  return {
    level: lv(level), zone: c.zone, G: c.G, slide: c.slide, need: c.need, time: TIME, moves,
    m: 0,                               // his next move
    th: 0, om: 0,                       // the tilt, -1 (your end on the ground) .. 1 (his end on the ground), and how fast it turns
    p: 0.5, w: 0.5, goal: 0.5,          // where you sit, where he sits, where he is sliding to
    hold: 0,                            // -1 while you slide out, 1 while you slide in
    held: 0,                            // seconds the plank has been level
    bumps: 0, t: 0,
    over: null,                         // null while playing, then "level" | "bumps" | "time"
  };
}

export const level = s => Math.abs(s.th) <= s.zone;

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object") return s;
  if (input.t !== "lean" || (input.d !== -1 && input.d !== 0 && input.d !== 1) || input.d === s.hold) return s;
  return {...s, hold: input.d};
}

export function tick(s, dt) {
  if (!s || s.over || !(dt > 0)) return s;
  let left = Math.min(dt, 0.25), {m, th, om, p, w, goal, held, bumps, t} = s, over = null;
  while (left > 1e-9 && !over) {
    const h = Math.min(left, 0.02); left -= h; t += h;
    while (m < s.moves.length && s.moves[m].at <= t) { goal = s.moves[m].w; om += s.moves[m].kick; m++; }
    w += clamp(goal - w, -s.slide * h, s.slide * h);
    p = clamp01(p - s.hold * LEAN * h);                                 // left (-1) slides you out
    om += (s.G * (w - p) - DAMP * om) * h;
    const was = th; th += om * h;
    if (Math.abs(th) >= 1) { th = Math.sign(th); om = 0; if (Math.abs(was) < 1) bumps++; }
    held = Math.abs(th) <= s.zone ? held + h : Math.max(0, held - DRAIN * h);
    over = held >= s.need ? "level" : bumps >= BUMPS ? "bumps" : t >= s.time ? "time" : null;
  }
  return {...s, m, th, om, p, w, goal, held: over === "level" ? s.need : held, bumps, t: over === "time" ? s.time : t, hold: over ? 0 : s.hold, over};
}

export function result(s) {
  if (!s || !s.over) return null;
  if (s.over !== "level") return {won: false, score: r2(0.3 * clamp01(s.held / s.need))};
  return {won: true, score: r2(0.3 + 0.5 * clamp01((s.time - s.t) / (s.time - s.need)) + 0.2 * (1 - s.bumps / (BUMPS - 1)))};          // the sooner and the fewer bumps, the more
}
