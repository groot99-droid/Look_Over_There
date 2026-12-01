// Swimming (the owner, 2026-11-28: a breath meter). A scene's `water` zones (shared/worlddoc.js) are boxes of water: inside one deeper than a wade, you swim instead of
// walk. Space rises, crouch sinks, and with neither you sink slowly; you move at SWIM_K of your walking pace. Under the surface you hold your breath: BREATH_S seconds of it,
// back REFILL_K times as fast once your head is out. With none left, the water hurts you every DROWN_EVERY_S seconds (a hit, as a monster's: shared/health.js), until you
// surface or swim on into the next pool, which you reach with the breath you have.

export const BREATH_S = 30, REFILL_K = 3, DROWN_EVERY_S = 2, SWIM_K = 0.6, SWIM_UP = 2.6, SWIM_DOWN = 2.6, SINK = 0.5, MIN_DEPTH = 0.5;

// the deep water of a scene: a zone thinner than MIN_DEPTH (a wet deck) is walked through
export const waterZones = zones => (zones || []).filter(z => z && z.kind === "water" && z.max[1] - z.min[1] >= MIN_DEPTH);

// the deep water you are in (feet at p = {x, y, z}): its box holds you across, its surface is above your feet, and your feet are not far under its floor
export function waterAt(zones, p) {
  for (const z of waterZones(zones)) {
    if (p.x < z.min[0] || p.x > z.max[0] || p.z < z.min[2] || p.z > z.max[2]) continue;
    if (p.y < z.max[1] - 0.05 && p.y > z.min[1] - 0.6) return z;
  }
  return null;
}
export const headUnder = (zone, p, eye) => !!zone && p.y + eye < zone.max[1];

export const newBreath = () => ({air: BREATH_S, hurt: 0});
// a step of breathing: under water the air runs down, then the hurt clock runs; out of it the air comes back. Returns the new breath and how many hits this step costs.
export function breathe(b, under, dt) {
  if (!under) return {b: {air: Math.min(BREATH_S, b.air + dt * REFILL_K), hurt: 0}, hits: 0};
  const air = b.air - dt;
  if (air > 0) return {b: {air, hurt: 0}, hits: 0};
  const hurt = b.hurt + Math.min(dt, -air), hits = Math.floor(hurt / DROWN_EVERY_S) - Math.floor(b.hurt / DROWN_EVERY_S);
  return {b: {air: 0, hurt}, hits};
}

// the vertical speed in water: eased toward rising, sinking, or a slow sink
export function swimVy(vy, {up = false, down = false} = {}, dt) {
  const target = up ? SWIM_UP : down ? -SWIM_DOWN : -SINK;
  return vy + (target - vy) * Math.min(1, dt * 4);
}
