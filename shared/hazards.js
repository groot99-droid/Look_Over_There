// Going back in's hazards (docs/ROUND.md GBI-4; the owner, 2026-12-01: they always run, each touch costs a monster hit, and they kill monsters too).
// A chamber's json (world/gbi_*.json) carries each hazard as two `hazard` spots, `Spot_hazard_<kind>_<n>_a` and `_b` (its moving part rests at `a`, `b` is the far
// end of its travel, `period_s` its cycle), and a `Zone_hazard_<kind>_<n>` box it works inside. Pure: the page draws and applies them in solo, the server applies them
// in a room, both from the same clock (the chamber's age, which the server sends with the wave), so a hazard is where it hurts on every screen.
//
// The five kinds and how each moves, by its `motion`:
//   blade "track"    a chainsaw blade runs from a to b and back, steadily: it hurts within BLADE_R of the blade, along its lane
//   crush "close"    a wall slides from a toward b (the middle) and back, easing: it hurts everywhere it has swept, so at full close the whole gap
//   lava  "advance"  the floor turns to lava from a toward b over LAVA_ON of the cycle, then cools all at once: it hurts on the floor it has covered
//   gas   "drift"    a cloud drifts from a to b and back: it hurts within GAS_R of the cloud
//   gas   "fill"     the cloud swells to fill its zone, holds, and clears: it hurts in the whole zone while it is full (GAS_FULL of the cycle)
//   tide  "rise"     the water rises from y_from to y_to and falls: you can swim in it, and it hurts (the current drags you) while it is in its top half
// Each touch is a monster hit (HIT_DMG, no more often than HIT_GAP for one player). A monster touched by one is dead, unless it is patrolling: a monster going its rounds
// knows the room and steps round them, so a wave does not clear itself; one chasing you, searching for a noise or drawn by a lure runs straight in.

export const BLADE_R = 0.9, GAS_R = 2.0, LAVA_ON = 0.75, GAS_FULL = [0.35, 0.75], TIDE_HURT = 0.5, CRUSH_ON = 0.1, BODY_R = 0.3, FEET_UP = 0.6;
export const HAZARD_KINDS = ["blade", "crush", "lava", "gas", "tide"];
export const hazardKills = m => !!m && m.state !== "patrol";          // a monster a hazard can kill: one that is not going its rounds

const kindOf = name => (/^Hazard_([a-z]+)_\d+$/.exec(name) || [])[1];
const axisOf = (a, b) => (Math.abs(b[0] - a[0]) >= Math.abs(b[2] - a[2]) ? 0 : 2);

// the hazards of a chamber's json: one per `Hazard_<kind>_<n>`, with its travel, cycle and zone. Spots missing a half, or with no zone, are left out.
export function hazardsOf(doc) {
  const spots = [...(doc.spots || []), ...(doc.markers || [])].filter(s => s && s.kind === "hazard" && s.hazard);
  const zones = new Map((doc.zones || []).filter(z => z && z.kind === "hazard").map(z => [z.name, z]));
  const out = [];
  for (const name of [...new Set(spots.map(s => s.hazard))].sort()) {
    const kind = kindOf(name), a = spots.find(s => s.hazard === name && s.end === "a"), b = spots.find(s => s.hazard === name && s.end === "b");
    const zone = zones.get(name.replace(/^Hazard_/, "Zone_hazard_"));
    if (!HAZARD_KINDS.includes(kind) || !a || !b || !zone || !(a.period_s > 0)) continue;
    const ax = axisOf(a.position, b.position), dir = Math.sign(b.position[ax] - a.position[ax]) || 1;
    out.push({name, kind, motion: a.motion, period: a.period_s, a: [...a.position], b: [...b.position], ax, dir, len: Math.abs(b.position[ax] - a.position[ax]),
      zone: {min: [...zone.min], max: [...zone.max]}, y_from: a.y_from ?? null, y_to: a.y_to ?? null, what: a.what || "", pair: a.pair || null});
  }
  return out;
}

// where a hazard is at time t (seconds on the chamber's clock): `e` how far along its travel (0 at a, 1 at b), `on` whether it hurts at all right now, and for the tide its
// water level. The phase starts at 0 when the chamber's clock does, so every screen and the server agree.
export function hazardAt(h, t) {
  const u = (((t % h.period) + h.period) % h.period) / h.period, wave = 0.5 - 0.5 * Math.cos(2 * Math.PI * u);
  switch (h.kind) {
    case "blade": return {u, e: u < 0.5 ? u * 2 : 2 - u * 2, on: true};
    case "crush": return {u, e: wave, on: wave > CRUSH_ON};                     // a wall at rest does not hurt you for leaning on it
    case "lava": return {u, e: u < LAVA_ON ? u / LAVA_ON : 0, on: u < LAVA_ON};
    case "gas": return h.motion === "fill" ? {u, e: wave, on: u >= GAS_FULL[0] && u < GAS_FULL[1]} : {u, e: wave, on: true};
    case "tide": { const lo = h.y_from ?? h.zone.min[1], hi = h.y_to ?? h.zone.max[1]; return {u, e: wave, level: lo + (hi - lo) * wave, on: wave >= TIDE_HURT}; }
  }
  return {u, e: 0, on: false};
}

// does the hazard touch a body standing with its feet at p = {x, y, z} at time t? (the zone holds it across and up, then the kind decides)
export function touches(h, p, t, st = hazardAt(h, t)) {
  if (!st.on) return false;
  const z = h.zone, r = BODY_R;
  if (p.x < z.min[0] - r || p.x > z.max[0] + r || p.z < z.min[2] - r || p.z > z.max[2] + r) return false;
  if (Number.isFinite(p.y) && (p.y > z.max[1] + 0.2 || p.y < z.min[1] - 0.6)) return false;
  const s = ((h.ax === 0 ? p.x : p.z) - h.a[h.ax]) * h.dir, front = st.e * h.len;          // how far along the travel the body stands, and how far the moving part has come
  switch (h.kind) {
    case "blade": return Math.abs(s - front) <= BLADE_R;
    case "crush": return s <= front + r;
    case "lava": return s <= front && (!Number.isFinite(p.y) || p.y < z.min[1] + FEET_UP);
    case "gas": return h.motion === "fill" ? true : Math.abs(s - front) <= GAS_R;
    case "tide": return !Number.isFinite(p.y) || p.y < st.level - 0.1;
  }
  return false;
}

// the moving part's place at time t, for the page: its node rests at `a` and moves along its travel; lava stretches from a to its front, a filling cloud swells, the tide
// rises. Returns {pos: [x, y, z], scale: [x, y, z], visible}.
export function partAt(h, t, st = hazardAt(h, t)) {
  const pos = [...h.a], scale = [1, 1, 1];
  if (h.kind === "tide") { pos[1] = st.level; return {pos, scale, visible: true}; }
  if (h.kind === "lava") {
    const len = st.e * h.len; if (!st.on || len < 0.05) return {pos, scale, visible: false};
    pos[h.ax] = h.a[h.ax] + h.dir * len / 2; scale[h.ax] = len / 0.2; return {pos, scale, visible: true};          // the lava strip's model is 0.2 m across its travel
  }
  if (h.kind === "gas" && h.motion === "fill") {
    const k = 0.25 + 0.75 * st.e, c = [(h.zone.min[0] + h.zone.max[0]) / 2, h.a[1], (h.zone.min[2] + h.zone.max[2]) / 2];
    for (const i of [0, 2]) pos[i] = h.a[i] + (c[i] - h.a[i]) * st.e;
    scale[0] = Math.max(1, (h.zone.max[0] - h.zone.min[0]) / 4 * k); scale[2] = Math.max(1, (h.zone.max[2] - h.zone.min[2]) / 4 * k);          // the cloud's model is 4 m across
    return {pos, scale, visible: st.e > 0.05};
  }
  pos[h.ax] = h.a[h.ax] + h.dir * st.e * h.len;
  return {pos, scale, visible: true};
}
