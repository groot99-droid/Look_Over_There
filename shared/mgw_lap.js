// The timed lap in the world: the geometry of mg/w_lap.js, kept pure so node can test it. The rules (shared/mg_lap.js) stay the source of truth: a lap is a strip of straights and bends
// with a speed limit each, and `pos` (metres along it) and `v` are the rules' own. The racetrack of the world has two bends and a 353 m lap, the rules' strip has three to seven bends and
// is 700 to 1400 m, so the view lays the rules' strip out as a road of its own across the asphalt: from the start line, the straights as straights and each bend a turn to the right (the
// sharper the speed limit, the more it turns), the whole of it scaled by one number `k` until it fits the track's ground. A rules-metre is `k` world metres.
import {where} from "./mg_lap.js";
export {result} from "./mg_lap.js";
export const ROAD_W = 8;                        // the start line is 8 m wide (Paint_Black z -37 to -29)
export const TURN_TOTAL = 270 * Math.PI / 180;  // all the bends together turn this far to the right
export const MIN_R = 6;                         // the tightest world radius of a bend's middle: a road 8 m wide cannot turn on a smaller one
export const EYE = 0.95;                        // a kart driver's eye over the road
export const BOARDS = [150, 100, 50];           // the boards before each bend, in rules-metres (the 2D view's own)
export const yawOf = face => Math.atan2(-face[0] + 0, -face[1] + 0);
export const kmh = v => Math.round(v * 3.6);
const FWD = yaw => [-Math.sin(yaw), -Math.cos(yaw)], LEFT = yaw => [-Math.cos(yaw), Math.sin(yaw)];
export {FWD, LEFT};

// the turn each bend makes (radians, to the right), for a scale k: in proportion to 1/limit, and never so much that the bend's middle is tighter than MIN_R
export function turns(track, k) {
  const bends = track.map((x, i) => x.limit ? i : -1).filter(i => i >= 0), w = bends.map(i => 1 / track[i].limit), sum = w.reduce((a, b) => a + b, 0), out = track.map(() => 0);
  bends.forEach((i, j) => { out[i] = Math.min(TURN_TOTAL * w[j] / sum, track[i].len * k / MIN_R); });
  return out;
}
// the road as points, one per rules-metre: {x, z, yaw} for pos 0..total. start: [x, z], yaw0: the way it first runs. bounds: where the middle of the road may go.
export function walk(track, k, start, yaw0) {
  const tn = turns(track, k), xs = [start[0]], zs = [start[1]], yaws = [yaw0]; let x = start[0], z = start[1], yaw = yaw0;
  track.forEach((seg, i) => {
    const per = tn[i] / seg.len;
    for (let m = 0; m < seg.len; m++) { const mid = yaw - per / 2, f = FWD(mid); x += f[0] * k; z += f[1] * k; yaw -= per; xs.push(x); zs.push(z); yaws.push(yaw); }
  });
  return {xs, zs, yaws};
}
export const inside = (p, b) => p.xs.every((x, i) => x >= b.minX && x <= b.maxX && p.zs[i] >= b.minZ && p.zs[i] <= b.maxZ);
export function layout(track, start, yaw0, bounds) {
  const total = track.reduce((a, x) => a + x.len, 0);
  let k = 0.5, p = walk(track, k, start, yaw0);
  for (let i = 0; i < 40 && !inside(p, bounds); i++) { k *= 0.93; p = walk(track, k, start, yaw0); }
  return {k, total, ...p, turns: turns(track, k)};
}
// where the car is for a position (rules-metres): {x, z, yaw, curv (1/m of the world, negative to the right)}
export function poseAt(L, pos) {
  const n = L.xs.length - 1, p = Math.min(n, Math.max(0, pos)), i = Math.min(n - 1, Math.floor(p)), f = p - i;
  const yaw = L.yaws[i] + (L.yaws[i + 1] - L.yaws[i]) * f;
  return {x: L.xs[i] + (L.xs[i + 1] - L.xs[i]) * f, z: L.zs[i] + (L.zs[i + 1] - L.zs[i]) * f, yaw, curv: (L.yaws[i + 1] - L.yaws[i]) / L.k};
}
// a point `side` metres to the left of the road's middle at `pos` (negative: to the right)
export function edgeAt(L, pos, side) { const q = poseAt(L, pos), l = LEFT(q.yaw); return [q.x + l[0] * side, q.z + l[1] * side]; }
// the boards: three before each bend at 150, 100 and 50 m, saying its limit; and the bends' mouths. {pos, bend (index into the track), limit (m/s), dist (150 | 100 | 50)}
export function boards(track) {
  const out = []; let a = 0;
  track.forEach((seg, i) => { if (seg.limit) for (const d of BOARDS) if (a - d >= 0) out.push({pos: a - d, bend: i, limit: seg.limit, dist: d}); a += seg.len; });
  return out;
}
export const mouths = track => { const out = []; let a = 0; track.forEach((seg, i) => { if (seg.limit) out.push({pos: a, end: a + seg.len, bend: i, limit: seg.limit}); a += seg.len; }); return out; };

// the HUD: the clock against the target, the speed, the next bend
export function hud(s) {
  const w = where(s), nxt = w.seg.limit ? {limit: w.seg.limit, dist: 0} : w.next;
  return {goal: `Beat ${s.target.toFixed(1)} s. Be at each bend's speed at its mouth, then flat out.`,
    left: `${s.t.toFixed(1)} / ${s.target.toFixed(1)} s   ${kmh(s.v)} km/h`,
    right: (w.seg.limit ? `IN THE BEND ${kmh(w.seg.limit)} km/h` : nxt ? `NEXT ${kmh(nxt.limit)} km/h in ${Math.max(0, Math.round(nxt.dist))} m` : "FINISH") + (s.offs ? `   WIDE x${s.offs}` : "")};
}
export const endLine = (r, s) => r && r.won ? "Under the target. The clock does not mind how." : "Over the target. The clock is unmoved.";
