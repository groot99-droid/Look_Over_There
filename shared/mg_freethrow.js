// Free throws: the rules (docs/MINIGAMES.md; the shape is shared/mg_lockpick.js).
//
// The game. Five shots at a hoop under a low ceiling. Each shot: choose the angle of the arc (40 to 70 degrees, 2 at a time), then start the power meter and stop
// it. The meter sweeps 0 -> 1 -> 0. Every angle needs its own power to drop the ball in the hoop (`need`), and forgives an error of `tol` either way: a steeper arc
// comes down straighter and forgives more. But the ceiling is low: an arc whose top reaches it is a miss whatever the power. So the best shot is the steepest arc
// that still clears the ceiling, and then a steady hand on the meter. Sink `goal` of the five to win. The level narrows the window, quickens the meter and lowers
// the ceiling; from level 2 the distance changes with every shot.
// It is a screen of its own: the arc is worked out here, by a formula, and nothing in the world's physics is read.
export const SHOTS = 5;
export const ANGLES = {min: 40, max: 70, step: 2, first: 50};
export const FLIGHT = 1.1;              // seconds a shot is in the air (the view draws it; nothing can be done meanwhile)
const G = 9.8, RISE = 1.05, HAND = 2, BALL = 0.12, V0 = 5, V1 = 11;          // the hoop is RISE above the hand; the meter's 0..1 is a launch speed V0..V1
const LEVELS = [
  {base: 0.10, period: 2.4, goal: 2, top: [58, 68]},
  {base: 0.085, period: 2.1, goal: 3, top: [56, 66]},
  {base: 0.07, period: 1.8, goal: 3, top: [52, 64]},
  {base: 0.06, period: 1.55, goal: 3, top: [50, 60]},
  {base: 0.05, period: 1.3, goal: 3, top: [46, 56]},
];
const lv = level => { const n = Math.round(Number(level)); return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1; };
export const config = level => ({...LEVELS[lv(level) - 1], level: lv(level)});
const r3 = v => Math.round(v * 1000) / 1000, rad = a => a * Math.PI / 180;
const tri = x => { const f = x - Math.floor(x); return f < 0.5 ? f * 2 : 2 - f * 2; };
const speed = (angle, dist) => { const c = Math.cos(rad(angle)); return Math.sqrt(G * dist * dist / (2 * c * c * (dist * Math.tan(rad(angle)) - RISE))); };
export const power = p => V0 + (V1 - V0) * p;                                            // the launch speed for a meter reading
export const need = (angle, dist) => (speed(angle, dist) - V0) / (V1 - V0);              // the meter reading that drops it in from this angle
export const tolOf = (angle, base) => base * (0.55 + 0.9 * (angle - ANGLES.min) / (ANGLES.max - ANGLES.min));
export const apex = (angle, p) => { const v = power(p) * Math.sin(rad(angle)); return HAND + v * v / (2 * G); };          // the top of the arc, in metres
// what a shot does: "ceiling" | "in" | "short" | "long"
export function judge(shot, base, angle, p) {
  if (apex(angle, p) + BALL >= shot.ceiling) return "ceiling";
  const d = p - need(angle, shot.dist);
  return Math.abs(d) <= tolOf(angle, base) ? "in" : d < 0 ? "short" : "long";
}

export function start(rng, level) {
  const c = config(level);
  const shots = Array.from({length: SHOTS}, () => {
    const dist = c.level === 1 ? 4.6 : r3(4 + rng() * 2), top = c.top[0] + 2 * Math.floor(rng() * ((c.top[1] - c.top[0]) / 2 + 1));          // the steepest angle that clears
    return {dist, ceiling: r3(apex(top, need(top, dist)) + BALL + 0.08), out: ""};
  });
  return {level: c.level, base: c.base, period: c.period, goal: c.goal, shots, n: 0, made: 0,
    phase: "aim",                       // "aim" -> "power" (the meter runs) -> "flight" (the ball is in the air) -> "aim" of the next shot
    angle: ANGLES.first, meter: 0, mt: 0, ft: 0, shotP: 0, last: "", over: null};
}

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object") return s;
  if (input.t === "angle") {
    if (s.phase !== "aim" || (input.d !== 1 && input.d !== -1)) return s;
    const angle = Math.min(ANGLES.max, Math.max(ANGLES.min, s.angle + input.d * ANGLES.step)); return angle === s.angle ? s : {...s, angle};
  }
  if (input.t === "go") {
    if (s.phase === "aim") return {...s, phase: "power", meter: 0, mt: 0, last: ""};
    if (s.phase !== "power") return s;
    const out = judge(s.shots[s.n], s.base, s.angle, s.meter);
    return {...s, phase: "flight", ft: 0, shotP: s.meter, last: out, made: s.made + (out === "in" ? 1 : 0), shots: s.shots.map((x, i) => i === s.n ? {...x, out} : x)};
  }
  return s;
}

export function tick(s, dt) {
  if (!s || s.over || !(dt > 0)) return s;
  const d = Math.min(dt, 0.25);
  if (s.phase === "power") { const mt = s.mt + d; return {...s, mt, meter: r3(tri(mt / s.period))}; }
  if (s.phase !== "flight") return s;
  const ft = s.ft + d; if (ft < FLIGHT) return {...s, ft};
  const n = s.n + 1; return n >= SHOTS ? {...s, ft: FLIGHT, over: s.made >= s.goal ? "won" : "lost"} : {...s, n, phase: "aim", ft: 0, meter: 0, mt: 0};
}

export function result(s) {
  if (!s || !s.over) return null;
  return s.over === "won" ? {won: true, score: Math.round(s.made / SHOTS * 100) / 100} : {won: false, score: Math.round(0.3 * s.made / SHOTS * 100) / 100};
}
