// Rooms behind doors (docs/renders/floor_1_lower/README.md, "For the coordinator" item 2; floor_2_lower item 2). A hotel corridor's room door carries
// `room_layout`, `room_x`, `room_z` and `room_yaw_deg`: the room `world/rooms/<room_layout>.glb` (its colliders and spots in `world/rooms/<room_layout>.json`) is drawn at
// (room_x, the door's floor, room_z), turned room_yaw_deg. The room's door wall sits exactly on the corridor's, so it is part of the corridor scene, not a scene of its own.
// Turning follows three.js (Object3D.rotation.y): a turn of t takes local (x, z) to (x cos t + z sin t, -x sin t + z cos t).

const DEG = Math.PI / 180;
const clean = v => Math.abs(v) < 1e-9 ? 0 : v;

export function turn(x, z, deg) {
  const t = deg * DEG, c = clean(Math.cos(t)), s = clean(Math.sin(t));
  return [clean(x * c + z * s), clean(-x * s + z * c)];
}

// a box {s, min, max} turned by deg about the origin, then moved to `at` ([x, y, z]): still axis-aligned for a quarter turn, the smallest box round it otherwise
export function placeBox(c, at, deg) {
  const xs = [], zs = [];
  for (const x of [c.min[0], c.max[0]]) for (const z of [c.min[2], c.max[2]]) { const [wx, wz] = turn(x, z, deg); xs.push(wx); zs.push(wz); }
  const r = v => Math.round(v * 1e6) / 1e6;
  return {s: c.s, min: [r(at[0] + Math.min(...xs)), r(at[1] + c.min[1]), r(at[2] + Math.min(...zs))], max: [r(at[0] + Math.max(...xs)), r(at[1] + c.max[1]), r(at[2] + Math.max(...zs))]};
}

export function placePoint(p, at, deg) {
  const [x, z] = turn(p[0], p[2], deg);
  return [at[0] + x, at[1] + p[1], at[2] + z];
}

// the doors of a scene file that have a room behind them
export const roomDoors = doc => (doc.doors || []).filter(d => typeof d.room_layout === "string" && Number.isFinite(d.room_x) && Number.isFinite(d.room_z));

// one room placed behind its door: where its art goes (at, yaw in radians for rotation.y) and its colliders and spots in scene space
export function placeRoom(door, room) {
  const deg = door.room_yaw_deg || 0, at = [door.room_x, door.hinge ? door.hinge[1] : 0, door.room_z];
  return {
    door: door.name, room: door.room || null, layout: door.room_layout, at, yaw: deg * DEG,
    colliders: (room.colliders || []).map(c => ({...placeBox(c, at, deg), s: `${door.room_layout}:${door.room || door.name}:${c.s}`})),
    spots: (room.spots || []).map(s => ({...s, room: door.room || null, position: placePoint(s.position, at, deg), face: s.face ? turn(s.face[0], s.face[1], deg) : s.face})),
  };
}
