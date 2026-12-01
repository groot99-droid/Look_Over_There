import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {turn, placeBox, placeRoom, roomDoors} from "./rooms.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const json = p => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));

test("turning follows three.js rotation.y", () => {
  assert.deepEqual(turn(1, 0, 0), [1, 0]);
  assert.deepEqual(turn(1, 2, 180), [-1, -2]);
  assert.deepEqual(turn(1, 0, 90), [0, -1]);              // rotation.y = +90 degrees takes +x to -z
  assert.deepEqual(turn(0, 1, 90), [1, 0]);
});

test("a box turned half round stays the same size and lands on the other side", () => {
  const b = placeBox({s: "w", min: [-1, 0, -6], max: [3, 2.8, 0]}, [10, 3.2, 5], 180);
  assert.deepEqual(b, {s: "w", min: [7, 3.2, 5], max: [11, 6, 11]});
});

// the real hotel floors: every room door with a room file gets that room, and the room's own doorway lines up with the corridor's door, on either side of the corridor
for (const scene of ["floor_1_lower", "floor_1_upper", "floor_2_lower", "floor_2_upper"]) {
  test(`${scene}: each room's doorway is the door's doorway`, () => {
    const doc = json(`world/${scene}.json`), rd = roomDoors(doc);
    assert.equal(rd.length, 10, "ten rooms on each corridor");
    for (const d of rd) {
      const room = json(`world/rooms/${d.room_layout}.json`), r = placeRoom(d, room);
      // the door wall's three pieces: left of the doorway, over it, right of it; the gap between left and right is the doorway
      const wall = r.colliders.filter(c => /Room_Wall_S_/.test(c.s)), lintel = wall.find(c => c.min[1] > 2);
      assert.ok(lintel, `${d.name}: a lintel over the doorway`);
      const th = d.closed_yaw_deg * Math.PI / 180, far = [d.hinge[0] + Math.cos(th) * d.width, d.hinge[2] - Math.sin(th) * d.width];
      const [x0, x1] = [Math.min(d.hinge[0], far[0]), Math.max(d.hinge[0], far[0])];
      assert.ok(Math.abs(lintel.min[0] - x0) < 0.05 && Math.abs(lintel.max[0] - x1) < 0.05, `${d.name}: doorway ${lintel.min[0]}..${lintel.max[0]} vs door ${x0}..${x1}`);
      assert.ok(lintel.min[2] <= d.hinge[2] + 0.21 && lintel.max[2] >= d.hinge[2] - 0.21, `${d.name}: the room's door wall is on the corridor's wall`);
      // the room lies away from the corridor (whose middle is z = 0)
      const zs = r.colliders.map(c => (c.min[2] + c.max[2]) / 2), mid = zs.reduce((a, b) => a + b) / zs.length;
      assert.ok(Math.sign(mid) === Math.sign(d.hinge[2]) && Math.abs(mid) > Math.abs(d.hinge[2]), `${d.name}: the room is behind the door`);
      for (const s of r.spots) assert.equal(s.room, d.room);
    }
  });
}
