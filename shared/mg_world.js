// In-world activities (docs/MINIGAMES.md, "In-world activities"): the pure helpers under mg/world.js. No DOM, no three.js, no clock.
// An activity is a short sequence of phases the player is carried through: "board" (the camera goes from where you stand to the equipment), "play" (the rules run),
// "result" (the rules are over, the pay is settled, the card is up), "leave" (the camera goes back to where you stood). Nothing here knows a game.
export const PHASES = ["board", "play", "result", "leave"];
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => { const k = clamp(Number(t) || 0, 0, 1); return k * k * (3 - 2 * k); };
export const wrapPi = a => { const t = (a + Math.PI) % (2 * Math.PI); return (t < 0 ? t + 2 * Math.PI : t) - Math.PI; };
export const lerpAngle = (a, b, t) => a + wrapPi(b - a) * t;
export const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// how long the walk from where you stand to the equipment takes: about a walking pace, never under 0.6 s or over 1.8 s (0.01 s with reduced motion: you are just there)
export const boardSeconds = (distance, reduced = false) => reduced ? 0.01 : clamp((Number(distance) || 0) / 2.8, 0.6, 1.8);
export const LEAVE_S = 0.6;

// a camera pose: {eye: [x, y, z], yaw, pitch, roll}. The page's convention: yaw 0 looks down -z, positive turns left; pitch positive looks up.
export function blendPose(a, b, k) {
  const t = smooth(k);
  return {eye: lerp3(a.eye, b.eye, t), yaw: lerpAngle(a.yaw, b.yaw, t), pitch: lerp(a.pitch, b.pitch, t), roll: lerp(a.roll || 0, b.roll || 0, t)};
}
// free look from the rider's seat: the head turns this far from the way the equipment faces, no further
export const LOOK = {yaw: 1.25, pitchUp: 0.7, pitchDown: 0.6};
export const clampLook = (yaw, base, pitch) => ({yaw: base + clamp(wrapPi(yaw - base), -LOOK.yaw, LOOK.yaw), pitch: clamp(pitch, -LOOK.pitchDown, LOOK.pitchUp)});

// the phases. act = {phase, t (s in this phase), dur (s this phase lasts; 0 = until it is ended), run (which game of the visit, from 1)}.
export const newActivity = (dur, run = 1) => ({phase: "board", t: 0, dur, run});
export function advance(a, dt) {
  if (!a || !(dt > 0)) return a;
  const t = a.t + Math.min(dt, 0.25);
  if (a.dur > 0 && t >= a.dur && a.phase === "board") return {...a, phase: "play", t: 0, dur: 0};
  if (a.dur > 0 && t >= a.dur && a.phase === "leave") return {...a, phase: "done", t: 0, dur: 0};
  return {...a, t};
}
export const toResult = a => a && a.phase === "play" ? {...a, phase: "result", t: 0, dur: 0} : a;
export const toLeave = a => a && a.phase !== "leave" && a.phase !== "done" ? {...a, phase: "leave", t: 0, dur: LEAVE_S} : a;
export const again = a => a && a.phase === "result" ? {...a, phase: "play", t: 0, dur: 0, run: a.run + 1} : a;
// 0..1 through a timed phase (1 for a phase with no length)
export const progress = a => a && a.dur > 0 ? clamp(a.t / a.dur, 0, 1) : 1;

// the host's eight actions -> a rules input. `map` is a view's plain table, {a: {t: "push"}, up: {t: "push"}}: an action it does not list is nothing.
export function inputFor(map, action, down) {
  if (!down || !map || typeof map !== "object" || !Object.prototype.hasOwnProperty.call(map, action)) return null;
  const v = map[action]; return v && typeof v === "object" ? {...v} : null;
}
