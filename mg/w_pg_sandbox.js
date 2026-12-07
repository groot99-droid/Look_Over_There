// The sandbox in the world (docs/MINIGAMES.md, "In-world activities"): the view of shared/mg_pg_sandbox.js played over the box. The rules stay the source of truth (a grid, the trowel's
// square, the squares dug and what they said); this reads the state each frame and lays the grid on the scene's own sand (Sandbox_Sand, 5.6 m square), draws a pit in every square
// dug (with its number, or what came out), moves a frame over the trowel's square, and turns the scene's digger (`Play_sandbox_digger_seat` and `_arm`) to face it and dip
// its arm at every dig. The camera is a framed one: you kneel at the west board and look across the box. The geometry is shared/mgw_pg_sandbox.js. Where the scene has no digger
// (a scene that is not the playground) it builds a box of its own in front of the player, the same size and in the same place from where you stood.
import {FACE, SAND, HALF, LIFT, PITCH, cellSize, centreFromSpot, centreFromDigger, cellAt, eyeAt, feetAt, yawOf, aimOf, hud as hudOf, digLine, endLine} from "../shared/mgw_pg_sandbox.js";
import {hint, left} from "../shared/mg_pg_sandbox.js";
import {inputFor} from "../shared/mg_world.js";

const MAP = {up: {t: "move", dx: 0, dy: -1}, down: {t: "move", dx: 0, dy: 1}, left: {t: "move", dx: -1, dy: 0}, right: {t: "move", dx: 1, dy: 0}, a: {t: "dig"}};          // the trowel one square; A digs
const HEAT = ["#7dd07a", "#f0c060", "#e0a040", "#c08a50", "#9a8a6c", "#8a8a7c"];                   // the colour of a number: 1 is nearly on it (the overlay's)
export const SEAT_NAME = "Play_sandbox_digger_seat", ARM_NAME = "Play_sandbox_digger_arm";

export function build(THREE, scene, site) {
  const added = [], mats = [], geos = [], texs = [], saved = [];
  const mat = (c, o = {}) => { const m = new THREE.MeshLambertMaterial({color: c, ...o}); mats.push(m); return m; };
  const geo = g => { geos.push(g); return g; };
  const seatObj = site.find(SEAT_NAME), armObj = site.find(ARM_NAME);
  let centre, own = null, seatP = null, armP = null, arm0 = null, seatO = null, armO = null;
  if (seatObj && armObj) {
    const v = new THREE.Vector3(); seatObj.updateWorldMatrix(true, false); seatObj.getWorldPosition(v); seatP = [v.x, v.y, v.z]; armObj.getWorldPosition(v); armP = [v.x, v.y, v.z];
    centre = centreFromDigger(seatP);
    saved.push({o: seatObj, p: seatObj.position.clone(), q: seatObj.quaternion.clone()}, {o: armObj, p: armObj.position.clone(), q: armObj.quaternion.clone()});
    arm0 = {off: [armP[0] - seatP[0], armP[1] - seatP[1], armP[2] - seatP[2]]};
  } else {
    centre = centreFromSpot(site.at);                                   // a box of our own, where the scene's would be from where you stood
    own = new THREE.Group(); own.name = "Sandbox_fallback"; scene.add(own); added.push(own);
    const wood = mat(0x7a5a38), sand = mat(0xe3cf9a), yellow = mat(0xe8c43c), steel = mat(0x8a8d93), red = mat(0xd04a4a);
    const slab = (w, h, d, m, x, y, z, parent = own) => { const o = new THREE.Mesh(geo(new THREE.BoxGeometry(w, h, d)), m); o.position.set(x, y, z); parent.add(o); return o; };
    slab(SAND, 0.02, SAND, sand, centre[0], 0.01, centre[1]);
    slab(6, 0.25, 0.2, wood, centre[0], 0.125, centre[1] - 2.9); slab(6, 0.25, 0.2, wood, centre[0], 0.125, centre[1] + 2.9);
    slab(0.2, 0.25, 5.6, wood, centre[0] - 2.9, 0.125, centre[1]); slab(0.2, 0.25, 5.6, wood, centre[0] + 2.9, 0.125, centre[1]);
    seatP = [centre[0] + 1.4, 0.5, centre[1] - 1.2]; armP = [seatP[0], 0.75, seatP[2] - 0.25];
    slab(0.4, 0.5, 0.4, yellow, seatP[0], 0.25, seatP[2]);
    const seat = new THREE.Group(); seat.position.set(seatP[0], seatP[1], seatP[2]); own.add(seat); slab(0.5, 0.08, 0.5, yellow, 0, 0.04, 0, seat); slab(0.5, 0.42, 0.05, yellow, 0, 0.29, 0.225, seat);
    const arm = new THREE.Group(); arm.position.set(armP[0], armP[1], armP[2]); own.add(arm); slab(0.08, 0.08, 1.2, steel, 0, 0, -0.6, arm); slab(0.3, 0.45, 0.3, red, 0, -0.33, -1.25, arm);
    saved.length = 0; arm0 = {off: [0, 0.25, -0.25]};
    seatO = seat; armO = arm;
  }
  const SEAT = seatObj || seatO, ARM = armObj || armO;
  const seatQ0 = SEAT.quaternion.clone(), armQ0 = ARM.quaternion.clone(), armPos0 = ARM.position.clone();
  // the grid: a flat tile for every square, laid on the sand. Row 0 is the far edge, so the text on a tile reads upright from the west board.
  const grid = new THREE.Group(); grid.name = "Sandbox_grid"; scene.add(grid); added.push(grid);
  const tileGeo = geo(new THREE.PlaneGeometry(1, 1)), tileA = mat(0xf3e2a8, {transparent: true, opacity: 0.42}), tileB = mat(0xc9ad6a, {transparent: true, opacity: 0.42});
  const redMat = mat(0xe0705a, {transparent: true, opacity: 0.7}), pitMat = mat(0x3a2c1a), foundMat = mat(0x16301c), goldMat = mat(0xf0c040, {emissive: 0x6a4a00}), goldBack = mat(0xf0c040);
  const flat = (o, x, y, z) => { o.rotation.order = "YXZ"; o.rotation.set(-Math.PI / 2, -Math.PI / 2, 0); o.position.set(x, y, z); return o; };
  let built = 0, tiles = [], labels = [], gems = [], cursor = null, beam = null, cs = 0, cell = null;
  const numTex = new Map();
  const texOf = d => {
    if (numTex.has(d)) return numTex.get(d);
    const cv = document.createElement("canvas"); cv.width = cv.height = 128; const g = cv.getContext("2d");
    g.font = "800 92px ui-monospace, Menlo, monospace"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 12; g.strokeStyle = "#1a1409"; g.strokeText(String(d), 64, 70);
    g.fillStyle = HEAT[Math.min(HEAT.length, d) - 1]; g.fillText(String(d), 64, 70);
    const t = new THREE.CanvasTexture(cv); texs.push(t); numTex.set(d, t); return t;
  };
  function makeGrid(size) {
    built = size; cs = cellSize(size); tiles = []; labels = []; gems = [];
    for (let at = 0; at < size * size; at++) {
      const [x, z] = cellAt(centre, size, at), r = Math.floor(at / size), c = at % size;
      const t = flat(new THREE.Mesh(tileGeo, (r + c) % 2 ? tileA : tileB), x, LIFT, z); t.scale.set(cs * 0.96, cs * 0.96, 1); grid.add(t); tiles.push(t);
      const lb = flat(new THREE.Mesh(tileGeo, new THREE.MeshBasicMaterial({transparent: true, depthWrite: false})), x, LIFT + 0.012, z); mats.push(lb.material); lb.scale.set(cs * 0.7, cs * 0.7, 1); lb.visible = false; grid.add(lb); labels.push(lb);
      const gem = new THREE.Mesh(geo(new THREE.OctahedronGeometry(Math.min(0.3, cs * 0.28))), goldMat); gem.position.set(x, 0.22, z); gem.visible = false; grid.add(gem); gems.push(gem);
    }
    const edge = mat(0xf2a53a, {emissive: 0x6a3a00}), th = Math.max(0.045, cs * 0.06); cursor = new THREE.Group(); cursor.name = "Sandbox_trowel";
    for (const [w, d, x, z] of [[cs, th, 0, -cs / 2], [cs, th, 0, cs / 2], [th, cs, -cs / 2, 0], [th, cs, cs / 2, 0]]) { const o = new THREE.Mesh(geo(new THREE.BoxGeometry(w, 0.05, d)), edge); o.position.set(x, 0, z); cursor.add(o); }
    const cone = new THREE.Mesh(geo(new THREE.ConeGeometry(Math.min(0.14, cs * 0.14), 0.4, 8)), edge); cone.rotation.x = Math.PI; cone.position.y = 0.9; cursor.add(cone); cursor.userData.cone = cone;
    grid.add(cursor);
  }
  // sand thrown by a dig: a handful of grains that fall
  const grains = [], grainGeo = geo(new THREE.BoxGeometry(0.07, 0.07, 0.07)), grainMat = mat(0xd8c080);
  let flash = null, dips = 0, prevDug = 0, aim = 0, over = false, clock = 0, seenFound = [];
  const facing = yawOf(FACE), reduced = !!site.reduced;
  function burst(x, z, found) {
    if (reduced) return;
    for (let k = 0; k < (found ? 14 : 9); k++) {
      const m = new THREE.Mesh(grainGeo, found && k % 2 ? goldMat : grainMat); m.position.set(x, 0.1, z); grid.add(m);
      const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 1.2; grains.push({m, v: [Math.cos(a) * sp, 2 + Math.random() * 1.6, Math.sin(a) * sp], life: 0.7});
    }
  }
  let curXZ = null;
  function update(state, dt) {
    if (!state) return;
    dt = Math.max(0, dt || 0); clock += dt; over = !!state.over;
    if (!built) makeGrid(state.size);
    const size = state.size;
    for (let at = 0; at < size * size; at++) {                           // every square: sand, or a pit with its number, or a pit with what came out
      const dug = state.dug.includes(at), thing = state.things.find(t => t.at === at), t = tiles[at], lb = labels[at], gem = gems[at];
      if (dug) {
        t.material = thing ? foundMat : pitMat; t.position.y = LIFT + 0.004;
        if (thing) { lb.visible = false; gem.material = goldMat; gem.visible = true; gem.rotation.y = clock * 2 + at; gem.position.y = 0.26 + (reduced ? 0 : Math.sin(clock * 3 + at) * 0.04); }
        else { gem.visible = false; const d = hint(state, at); lb.visible = d > 0; if (d > 0) { const tx = texOf(d); if (lb.material.map !== tx) { lb.material.map = tx; lb.material.needsUpdate = true; } } }
      } else {
        t.material = (Math.floor(at / size) + at % size) % 2 ? tileA : tileB; t.position.y = LIFT; lb.visible = false;
        gem.visible = !!(state.over && thing); if (gem.visible) { gem.material = redMat; gem.rotation.y = clock; gem.position.y = 0.2; }          // when it is over: where the rest was
      }
    }
    if (state.dug.length > prevDug) { const at = state.dug[state.dug.length - 1], xz = cellAt(centre, size, at); burst(xz[0], xz[1], state.last === "found"); dips = 1; }
    prevDug = state.dug.length;
    for (const g of [...grains]) { g.life -= dt; g.v[1] -= 9 * dt; g.m.position.x += g.v[0] * dt; g.m.position.y += g.v[1] * dt; g.m.position.z += g.v[2] * dt; if (g.life <= 0 || g.m.position.y < 0.03) { grid.remove(g.m); grains.splice(grains.indexOf(g), 1); } }
    curXZ = cellAt(centre, size, state.cur);
    cursor.visible = !state.over; cursor.position.set(curXZ[0], LIFT + 0.03, curXZ[1]); cursor.userData.cone.position.y = 0.9 + (reduced ? 0 : Math.sin(clock * 5) * 0.06);
    // the digger turns to face the trowel's square, and its arm dips when a dig is made
    aim += (aimOf(seatP, curXZ) - aim) * (reduced ? 1 : 1 - Math.exp(-dt * 6)); dips = Math.max(0, dips - dt * 2.5);
    const dip = Math.sin(Math.PI * Math.min(1, 1 - dips)) * (dips > 0 ? 1 : 0) * 0.5;
    SEAT.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), aim).multiply(seatQ0);
    const qa = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), aim), off = new THREE.Vector3(...arm0.off).applyQuaternion(qa);
    ARM.position.set(seatP[0] + off.x, seatP[1] + off.y, seatP[2] + off.z);
    ARM.quaternion.copy(qa).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -dip)).multiply(armQ0);
  }
  function destroy() {
    for (const s of saved) { s.o.position.copy(s.p); s.o.quaternion.copy(s.q); }                    // the scene's own digger goes back as it was
    if (!own) { SEAT.quaternion.copy(seatQ0); ARM.quaternion.copy(armQ0); ARM.position.copy(armPos0); }
    for (const o of added) { if (o.parent) o.parent.remove(o); }
    for (const g of geos) g.dispose(); for (const m of mats) m.dispose(); for (const t of texs) t.dispose();
  }
  return {
    update, destroy, facing, help: "Arrows or WASD: the trowel · A: dig", intro: "Dig (A). A number is the steps, across and down, to the nearest thing still buried. The numbers change when something comes out.",
    get fallback() { return !!own; }, get centre() { return centre.slice(); }, get cell() { return cs; }, get size() { return built; }, get cursor() { return cursor; }, get grid() { return grid; }, get seat() { return SEAT; }, get arm() { return ARM; },
    get shown() { return {labels: labels.filter(l => l.visible).length, gems: gems.filter(g => g.visible).length, pits: tiles.filter(t => t.material === pitMat || t.material === foundMat).length}; },
    get aim() { return aim; }, get dips() { return dips; }, get over() { return over; },
    pose: (state, look) => ({eye: eyeAt(centre, curXZ), yaw: look.yaw, pitch: look.pitch === 0 ? PITCH : look.pitch, roll: 0, feet: feetAt(centre)}),
    input: (action, down, state) => {
      const inp = inputFor(MAP, action, down);
      if (inp && inp.t === "dig" && state && state.dug.includes(state.cur)) flash = {text: "ALREADY DUG", until: clock + 0.9};          // the rules refuse it and say nothing: the view does
      return inp;
    },
    feedback: (prev, next) => digLine(prev, next),
    hud: s => { const h = hudOf(s); return flash && clock < flash.until ? {...h, cue: flash.text, cueDim: true} : h; }, endLine,
  };
}
