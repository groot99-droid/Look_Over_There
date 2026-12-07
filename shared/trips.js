// The four trips (docs/ITEMS.md 7.1 to 7.4): Green Leaf, Trippy Paper, Munchy Mushies and Sugar Rush. The effects, downsides and durations are the owner's
// (docs/WORLD.md section 5); the numbers are the document's proposals, which the owner chose to build as written (2026-12-07). Pure rules; no graphics.
// Times are seconds on whatever clock the caller keeps.
//   One trip at a time: taking one while another runs ends the first; if the first has a crash, the crash starts at once and runs under the new trip.
//   Green Leaf, 5 min: every speed 0.75, hunger drains twice as fast, and the monsters are passive toward you (hurt one and it, and every one within 16 m of
//     it, is hostile again for the rest of the trip). The wave filter.
//   Trippy Paper, 5 min: every speed 1.25, Munchy Mushies' outlines and its off-target throws, the wave filter. Then a 2 min crash: speed 0.7, no running, and
//     your walking is heard as running.
//   Munchy Mushies, 3 min: monsters within 12 m outlined through walls, loot glowing from 20 m; throws leave up to 15 degrees off your aim and land up to 20%
//     short or long. Eaten: +10 hunger.
//   Sugar Rush, 60 s: speed 1.3, the run does not drain, melee 1.5 times, a lift in 2 s. Then a 60 s crash: speed 0.75, melee half, walking heard as running
//     and crouching as walking.
// Drinks (shared/effects.js) stack on top of a trip; their speed multiplies with it under the same 1.6 cap.
export const TRIPS = ["leaf", "paper", "mush", "sugar"];
export const NAMES = {leaf: "Green Leaf", paper: "Trippy Paper", mush: "Munchy Mushies", sugar: "Sugar Rush"};
export const PRICE = {leaf: 10, paper: 12, mush: 8, sugar: 15};
export const CARRY = 2, USE_S = 1;
export const TRIP_S = {leaf: 300, paper: 300, mush: 180, sugar: 60};
export const CRASH_S = {paper: 120, sugar: 60};
export const SPEED = {leaf: 0.75, paper: 1.25, sugar: 1.3}, CRASH_SPEED = {paper: 0.7, sugar: 0.75};
export const LEAF_HUNGER = 2, CALM_R = 16, OUTLINE_R = 12, GLOW_R = 20, MUSH_FOOD = 10;
export const SCATTER_DEG = 15, SCATTER_RANGE = 0.2;
export const SUGAR_MELEE = 1.5, CRASH_MELEE = 0.5, SUGAR_LIFT_S = 2;
export const newTrip = () => ({kind: null, until: 0, crash: null, crashUntil: 0});
// time passing: a trip that ran out ends, and its crash (if it has one) starts where it ended; a crash that ran out ends
export function tick(t, now) {
  let n = t;
  if (n.kind && now >= n.until) n = CRASH_S[n.kind] ? {...n, kind: null, until: 0, crash: n.kind, crashUntil: n.until + CRASH_S[n.kind]} : {...n, kind: null, until: 0};
  if (n.crash && now >= n.crashUntil) n = {...n, crash: null, crashUntil: 0};
  return n;
}
// one taken at `now`: the one running ends (its crash, if any, starts now, under the new one)
export function take(t, kind, now) {
  if (!TRIPS.includes(kind)) return t;
  let n = tick(t, now);
  if (n.kind && CRASH_S[n.kind]) n = {...n, crash: n.kind, crashUntil: now + CRASH_S[n.kind]};
  return {...n, kind, until: now + TRIP_S[kind]};
}
// what runs now: the trip and the crash (either may be null)
export const phase = (t, now) => { const n = tick(t, now); return {trip: n.kind, crash: n.crash}; };
const on = (t, now, kind) => phase(t, now).trip === kind;
const crashing = (t, now, kind) => phase(t, now).crash === kind;
// every speed of yours is multiplied by this (pass it to shared/effects.js speedMul as `other`, which caps the whole at 1.6)
export function speed(t, now) { const p = phase(t, now); return (p.trip ? SPEED[p.trip] || 1 : 1) * (p.crash ? CRASH_SPEED[p.crash] : 1); }
export const canRun = (t, now) => !crashing(t, now, "paper");                                   // Trippy Paper's crash: no running at all
export const runFree = (t, now) => on(t, now, "sugar");                                          // Sugar Rush: the run does not drain
// how you are heard: walking as running (either crash), crouching as walking (Sugar Rush's crash). `f` is {crouch, moving, run}; returns the heard flags.
export function heard(t, now, f) {
  const p = phase(t, now); if (!p.crash || !f.moving) return f;
  if (f.crouch) return p.crash === "sugar" ? {...f, crouch: false} : f;
  return {...f, run: true};
}
export const melee = (t, now) => (on(t, now, "sugar") ? SUGAR_MELEE : 1) * (crashing(t, now, "sugar") ? CRASH_MELEE : 1);
export const liftS = (t, now, usual) => on(t, now, "sugar") ? Math.min(usual, SUGAR_LIFT_S) : usual;
export const passive = (t, now) => on(t, now, "leaf");                                          // Green Leaf: the monsters leave you alone
export const hungerMul = (t, now) => on(t, now, "leaf") ? LEAF_HUNGER : 1;                      // of the normal drain only
export const outlines = (t, now) => on(t, now, "mush") || on(t, now, "paper");                  // Trippy Paper has Munchy Mushies' effects
export const scatters = outlines;
export const wave = (t, now) => on(t, now, "leaf") || on(t, now, "paper");
// a throw, a roll or a launch under the mushrooms: [yaw offset (radians), range factor] from two numbers in [0, 1)
export const scatter = (t, now, r1, r2) => scatters(t, now) ? [(r1 * 2 - 1) * SCATTER_DEG * Math.PI / 180, 1 + (r2 * 2 - 1) * SCATTER_RANGE] : [0, 1];
// Green Leaf's calm: the monsters (anything with `pos` {x, z}) that a hurt one at (x, z) makes hostile again
export const calmBroken = (monsters, x, z) => monsters.filter(m => Math.hypot(m.pos.x - x, m.pos.z - z) <= CALM_R);
