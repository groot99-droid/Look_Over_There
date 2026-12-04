// The climbing frame in the world (docs/MINIGAMES.md, "In-world activities"): the view of shared/mg_pg_climbing_frame.js played on a wall of holds. The rules stay the source of truth
// (a lattice of firm, missing, loose and slick holds; the one you are on; the wait before the next move; the other climber's height). The scene's own frame is 2.5 m high and the game's
// is 16 to 32 rows, so the view builds the wall: a plastic panel behind the holds, west of where you stood, a hold for every cell of the rules' grid (a loose one drawn tilted, a slick one
// pale and shiny, a missing one not there), a pole beside it with the other climber going up, and the deck at the top. A loose hold that comes off in your hand falls. The camera is
// yours on the wall: the eyes follow the hold you are on, you drop and swing when one comes away. The scene's ship's wheel (`Play_climbing_frame_wheel`) turns as you steer.
// The geometry is shared/mgw_pg_climbing_frame.js.
import {FACE, ROW_H, COL_W, PITCH, LOOSE_TILT, SMOOTH, yawOf, wallOf, holdXYZ, poleZ, wallHeight, eyeAt, feetAt, droopOf, swayOf, wheelOf, hud as hudOf, endLine, SAY} from "../shared/mgw_pg_climbing_frame.js";
import {inputFor} from "../shared/mg_world.js";
import {holdAt, canMove} from "../shared/mg_pg_climbing_frame.js";

const MAP = {up: {t: "up", d: 0}, a: {t: "up", d: 0}, left: {t: "up", d: -1}, right: {t: "up", d: 1}, down: {t: "down"}};          // up-left, up, up-right; down goes back
export const WHEEL_NAME = "Play_climbing_frame_wheel";

export function build(THREE, scene, site) {
  const added = [], mats = [], geos = [], saved = [];
  const mat = (c, o = {}) => { const m = new THREE.MeshLambertMaterial({color: c, ...o}); mats.push(m); return m; };
  const geo = g => { geos.push(g); return g; };
  const wheel = site.find(WHEEL_NAME); if (wheel) saved.push({o: wheel, q: wheel.quaternion.clone()});
  const root = new THREE.Group(); root.name = "Climbing_wall"; scene.add(root); added.push(root);
  const green = mat(0x39a24a), looseM = mat(0x43ab52), slickM = mat(0x6fd0dc, {emissive: 0x103a40}), panel = mat(0x6f63b5), post = mat(0x2f8a46), band = mat(0x5547a0), timber = mat(0x8a5a2e), red = mat(0xd04a4a), skin = mat(0x8a5a3c), steel = mat(0x8a8d93);
  const holdGeo = geo(new THREE.BoxGeometry(0.12, 0.07, 0.28)), kinds = {f: green, l: looseM, s: slickM};
  let wall = null, cells = [], falling = [], rival = null, hands = null, built = false;
  const facing = yawOf(FACE), reduced = !!site.reduced;
  let dRow = 0, dCol = 0, droop = 0, clock = 0, sway = 0, lastS = null, steer = 0, flash = null;
  function makeHold(r, c, ch, row) {
    const m = new THREE.Mesh(holdGeo, kinds[ch]); const p = holdXYZ(wall, r, c); m.position.set(p[0] + 0.07, p[1], p[2]);
    if (ch === "l") m.rotation.x = ((r + c) % 2 ? 1 : -1) * LOOSE_TILT;          // a loose hold looks nearly like a firm one: it is drawn tilted
    root.add(m); return m;
  }
  function make(state) {
    built = true; wall = wallOf(site.at, state.cols, state.rows);
    const w = state.cols * COL_W + 0.6, h = wallHeight(wall) + 0.3, zc = wall.z;
    const back = new THREE.Mesh(geo(new THREE.BoxGeometry(0.1, h, w)), panel); back.position.set(wall.x - 0.05, h / 2, zc); root.add(back);
    for (const sz of [-1, 1]) { const p = new THREE.Mesh(geo(new THREE.BoxGeometry(0.16, h + 0.1, 0.12)), post); p.position.set(wall.x, (h + 0.1) / 2, zc + sz * (w / 2 + 0.06)); root.add(p); }
    for (let r = 4; r < state.rows; r += 4) { const b = new THREE.Mesh(geo(new THREE.BoxGeometry(0.02, 0.05, w)), band); const y = holdXYZ(wall, r, 0)[1] - ROW_H / 2; b.position.set(wall.x + 0.011, y, zc); root.add(b); }
    // the deck at the top: a timber slab you come up onto, with a flag
    const top = holdXYZ(wall, state.rows, 0)[1] + 0.18;
    const deck = new THREE.Mesh(geo(new THREE.BoxGeometry(1.6, 0.12, w + 0.3)), timber); deck.position.set(wall.x + 0.8, top - 0.06, zc); root.add(deck);
    for (const sz of [-1, 1]) { const rail = new THREE.Mesh(geo(new THREE.BoxGeometry(1.5, 0.05, 0.05)), red); rail.position.set(wall.x + 0.85, top + 0.55, zc + sz * (w / 2 + 0.1)); root.add(rail); const up = new THREE.Mesh(geo(new THREE.BoxGeometry(0.05, 0.55, 0.05)), red); up.position.set(wall.x + 1.5, top + 0.28, zc + sz * (w / 2 + 0.1)); root.add(up); }
    // the other climber's pole, and the climber on it
    const pz = poleZ(wall), pole = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.04, 0.04, h + 0.3, 8)), steel); pole.position.set(wall.x + 0.3, (h + 0.3) / 2, pz); root.add(pole);
    const flag = new THREE.Mesh(geo(new THREE.BoxGeometry(0.02, 0.28, 0.45)), red); flag.position.set(wall.x + 0.3, h + 0.3, pz - 0.25); root.add(flag);
    rival = new THREE.Group(); rival.name = "Climbing_other"; rival.position.set(wall.x + 0.3, 0, pz); root.add(rival);
    const rb = new THREE.Mesh(geo(new THREE.BoxGeometry(0.2, 0.5, 0.28)), red); rb.position.set(0.12, 0, 0); rival.add(rb);
    const rh = new THREE.Mesh(geo(new THREE.SphereGeometry(0.13, 12, 8)), skin); rh.position.set(0.12, 0.38, 0); rival.add(rh);
    for (const sz of [-1, 1]) { const a = new THREE.Mesh(geo(new THREE.BoxGeometry(0.07, 0.07, 0.07)), skin); a.position.set(0.04, 0.25, sz * 0.13); rival.add(a); }
    cells = []; for (let r = 0; r <= state.rows; r++) { cells.push([]); for (let c = 0; c < state.cols; c++) { const ch = state.grid[r][c]; cells[r].push({ch, m: ch === "n" ? null : makeHold(r, c, ch)}); } }
    // your hands: two bars of skin on the hold you are on
    hands = new THREE.Group(); hands.name = "Climbing_hands"; root.add(hands);
    for (const sz of [-1, 1]) { const hnd = new THREE.Mesh(geo(new THREE.BoxGeometry(0.1, 0.11, 0.1)), skin); hnd.position.set(0.17, 0.02, sz * 0.14); hands.add(hnd); const fo = new THREE.Mesh(geo(new THREE.BoxGeometry(0.07, 0.07, 0.32)), skin); fo.position.set(0.28, -0.12, sz * 0.14); fo.rotation.x = sz * 0.2; hands.add(fo); }
  }
  function syncCells(state) {
    for (let r = 0; r <= state.rows; r++) for (let c = 0; c < state.cols; c++) {
      const cell = cells[r][c], ch = state.grid[r][c]; if (cell.ch === ch) continue;
      if (cell.m && cell.ch === "l" && ch === "n") {                    // it came off in your hand: it falls away from the wall
        if (reduced) root.remove(cell.m); else falling.push({m: cell.m, v: [0.5, 0.4, (Math.random() - 0.5) * 0.4], spin: (Math.random() - 0.5) * 6, life: 1.1});
      } else if (cell.m) root.remove(cell.m);
      cell.ch = ch; cell.m = ch === "n" ? null : makeHold(r, c, ch);
    }
  }
  function update(state, dt) {
    if (!state) return;
    dt = Math.max(0, dt || 0); clock += dt; lastS = state;
    if (!built) { make(state); dRow = state.row; dCol = state.col; }
    syncCells(state);
    const k = reduced ? 1 : 1 - Math.exp(-dt * SMOOTH);
    if (state.row < dRow - 1.5 || state.t < 0.01 && state.row === 0) { dRow = state.row; dCol = state.col; }          // a new run starts where it starts
    dRow += (state.row - dRow) * k; dCol += (state.col - dCol) * k;
    droop = reduced ? 0 : droopOf(state); sway = reduced ? 0 : swayOf(state, clock);
    const hp = holdXYZ(wall, state.row, state.col); hands.position.set(hp[0], hp[1], hp[2] - 0);
    for (const f of [...falling]) { f.life -= dt; f.v[1] -= 9 * dt; f.m.position.x += f.v[0] * dt; f.m.position.y += f.v[1] * dt; f.m.position.z += f.v[2] * dt; f.m.rotation.z += f.spin * dt; if (f.life <= 0) { root.remove(f.m); falling.splice(falling.indexOf(f), 1); } }
    const rp = holdXYZ(wall, 0, 0)[1] + state.rival * ROW_H - 0.3; rival.position.y = rp + (reduced || state.rival <= 0 ? 0 : Math.sin(clock * 6) * 0.02);
    if (wheel) { steer += (wheelOf(state) - steer) * (reduced ? 1 : 1 - Math.exp(-dt * 8)); wheel.rotation.z = steer; }
  }
  function destroy() {
    for (const s of saved) s.o.quaternion.copy(s.q);                                    // the scene's own wheel goes back as it was
    for (const o of added) { if (o.parent) o.parent.remove(o); }
    for (const g of geos) g.dispose(); for (const m of mats) m.dispose();
  }
  return {
    update, destroy, facing, help: "Left, up, right: a hold above you · Down: back", intro: "Left, up, right: take a hold above you. A tilted hold is loose. Down goes back. Beat the other climber to the deck.",
    get wall() { return wall; }, get dRow() { return dRow; }, get dCol() { return dCol; }, get cells() { return cells; }, get hands() { return hands; }, get otherClimber() { return rival; }, get falling() { return falling.length; },
    get wheel() { return wheel; }, get steer() { return steer; },
    pose: (state, look) => ({eye: wall ? eyeAt(wall, dRow, dCol, droop, sway) : [0, 0, 0], yaw: look.yaw, pitch: look.pitch === 0 ? PITCH : look.pitch, roll: -sway * 0.8, feet: wall ? feetAt(wall, dRow, dCol) : [0, 0, 0]}),
    input: (action, down, state) => {
      const inp = inputFor(MAP, action, down);
      if (inp && inp.t === "up" && state && canMove(state) && holdAt(state, state.row + 1, state.col + inp.d) === "none") flash = {text: "NO HOLD", until: clock + 0.9};          // the rules refuse it and say nothing: the view does
      return inp;
    },
    feedback: (prev, next) => SAY[next.last] || "",
    hud: s => { const h = hudOf(s); return flash && clock < flash.until ? {...h, cue: flash.text, cueDim: true} : h; }, endLine,
  };
}
