// Hopscotch in the world (docs/MINIGAMES.md, "In-world activities"): the view of shared/mg_hopscotch.js played on a court chalked on the hills' grass. The rules stay the source of truth:
// they say which row you stand on, which way you face and which landing is right; this chalks the court (clear of the scene's own baked grid), puts you on the row, hops you up it and back
// and shows your shoes on the squares. shared/mgw_hopscotch.js is the geometry. The court is the rules' own (three of them, one after the other).
// Controls: up = one foot on a single square, A = both feet, left / right = one foot on that square of a pair (your left and right, whichever way you face), X = pick the stone up.
import {FWD, toWorld, approach, turnToward, pitchFor} from "../shared/mgw_hills.js";
import {ROW, SQ, LINE, EYE, rowV, topV, squares, hopFor, yawOf, eyeV, feetOf, sayFor, hud as hudOf, endLine} from "../shared/mgw_hopscotch.js";
import {kit} from "./w_hills.js";

export const NAME = "Hopscotch_equipment";
const SIDE = [6.2, 2.0];                  // the start line's middle, from where you stood (x, z): off to the side of the scene's own baked grid

export function build(THREE, scene, site) {
  const K = kit(THREE, scene, site, NAME), o = [site.at[0] + SIDE[0], 0, site.at[2] + SIDE[1]]; o[1] = K.ground(o[0], o[2]);
  const W = (u, v, y = 0) => toWorld(o, FWD, u, v, y);
  const chalk = K.mat(0xf3f0e4), shoeM = K.mat(0x232a3d), soleM = K.mat(0xe8e4d8), redM = K.mat(0xe0705a), stoneM = K.mat(0x8f8c84);
  let court = null, round = -1, rows = [], stoneMeshes = [], st = null, t = 0, redT = 0, bow = 0, wob = 0, lastLast = "";
  let vEye = 0, uBody = 0, yawB = 0, shoeV = 0, shoeU = [0, 0], first = true;
  const courtGroup = new THREE.Group(); K.group.add(courtGroup);
  const flat = (w, d, mat, u, v, y = 0.03) => { const w3 = W(u, v), m = K.add(new THREE.BoxGeometry(w, 0.02, d), mat, courtGroup); m.position.set(w3[0], K.ground(w3[0], w3[2]) + y, w3[2]); return m; };
  function build_court(c) {
    while (courtGroup.children.length) courtGroup.remove(courtGroup.children[0]);
    rows = []; stoneMeshes = [];
    const lineMat = () => K.mat(0xf3f0e4);
    c.rows.forEach((_, i) => rows.push({mats: [], row: i + 1}));
    for (const q of squares(c)) {
      const r = rows[q.row - 1], mat = lineMat(); r.mats.push(mat);
      flat(SQ, LINE, mat, q.u, q.v - ROW / 2 + LINE / 2 + 0.03); flat(SQ, LINE, mat, q.u, q.v + ROW / 2 - LINE / 2 - 0.03);
      flat(LINE, ROW - 0.06, mat, q.u - SQ / 2 + LINE / 2, q.v); flat(LINE, ROW - 0.06, mat, q.u + SQ / 2 - LINE / 2, q.v);
    }
    flat(2.2, LINE, chalk, 0, 0);
    const top = K.add(new THREE.RingGeometry(0.72, 0.8, 28, 1, 0, Math.PI), lineMat(), courtGroup), tw = W(0, topV(c.rows.length) + 0.0); top.rotation.x = -Math.PI / 2; top.position.set(tw[0], K.ground(tw[0], tw[2]) + 0.04, tw[2]);
    c.stones.forEach(s => { const m = K.add(new THREE.SphereGeometry(1, 14, 8), stoneM, courtGroup); m.scale.set(0.2, 0.07, 0.17); const w = W(s.side === "L" ? -SQ / 2 : SQ / 2, rowV(s.row)); m.position.set(w[0], K.ground(w[0], w[2]) + 0.06, w[2]); stoneMeshes.push(m); });
  }
  // your shoes: world meshes on the squares you stand on, a little ahead of your eyes where you can see them
  const shoes = [0, 1].map(() => { const g = new THREE.Group(); K.box(0.12, 0.07, 0.3, shoeM, 0, 0.035, 0, g); K.box(0.125, 0.02, 0.31, soleM, 0, 0.01, 0, g); K.group.add(g); return g; });

  function update(state, dt) {
    if (!state) return;
    st = state; t += dt;
    if (state.round !== round || !court || state.courts[state.round] !== court) { round = state.round; court = state.courts[round]; build_court(court); }
    if (state.wobbles > wob) redT = 0.5; wob = state.wobbles;
    if (state.last === "pick" && lastLast !== "pick") bow = 0.55; lastLast = state.last;
    redT = Math.max(0, redT - dt); bow = Math.max(0, bow - dt);
    const upRow = state.over ? -1 : state.pos + state.dir;
    rows.forEach(r => { const hot = r.row === upRow && state.pos + state.dir >= 1 && state.pos + state.dir <= court.rows.length; for (const m of r.mats) m.color.setHex(redT > 0 && r.row === state.pos ? 0xe0705a : hot ? 0xffc15a : 0xf3f0e4); });
    stoneMeshes.forEach((m, i) => { m.visible = !state.picked[i]; });
    const feet = feetOf(court, state.pos, state.picked), k = site.reduced || first ? 1 : 1 - Math.exp(-dt * 16), vt = eyeV(state.pos, state.dir, court.rows.length);
    const vrow = state.pos === 0 ? 0 : state.pos > court.rows.length ? topV(court.rows.length) : rowV(state.pos), ub = feet.reduce((a, b) => a + b, 0) / feet.length * 0.5;
    vEye += (vt - vEye) * k; uBody += (ub - uBody) * k; shoeV += (vrow + state.dir * 0.08 - shoeV) * k;
    feet.forEach((u, i) => { shoeU[i] = first || site.reduced ? u : shoeU[i] + (u - shoeU[i]) * k; });
    yawB = site.reduced || first ? yawOf(state.dir) : turnToward(yawB, yawOf(state.dir), dt, 7); first = false;
    shoes.forEach((g, i) => {
      g.visible = i < feet.length; if (!g.visible) return;
      const w = W(shoeU[i], shoeV), dist = Math.abs(vt - vEye), arc = Math.sin(Math.PI * Math.max(0, Math.min(1, 1 - dist / ROW))) * (site.reduced ? 0 : 0.12);
      g.position.set(w[0], K.ground(w[0], w[2]) + arc, w[2]); g.rotation.y = state.dir < 0 ? Math.PI : 0;
      for (const m of g.children) m.material = redT > 0 && i === 0 ? redM : m === g.children[0] ? shoeM : soleM;
    });
  }
  function input(action, down, s) {
    if (!down || !s) return null;
    if (action === "x" || action === "y") return {t: "pick"};
    const m = hopFor(action, s.dir); return m ? {t: "hop", m} : null;
  }
  function pose(state, look) {
    const dist = state ? Math.abs(eyeV(state.pos, state.dir, court ? court.rows.length : 6) - vEye) : 0, hop = site.reduced ? 0 : 0.2 * Math.sin(Math.PI * Math.max(0, Math.min(1, 1 - dist / ROW))) * (dist > 0.02 ? 1 : 0);
    const w = W(uBody, vEye), y = K.ground(w[0], w[2]), dip = bow > 0 ? 0.5 * Math.sin(Math.PI * (1 - bow / 0.55)) : 0;
    const shake = redT > 0 && !site.reduced ? Math.sin(t * 50) * 0.04 * (redT / 0.5) : 0;
    return {eye: [w[0], y + EYE.h + hop - dip, w[2]], yaw: look.yaw + yawB, pitch: pitchFor(look, EYE.pitch) - dip * 0.5, roll: shake, feet: [w[0], y, w[2]]};
  }
  function reset() { first = true; round = -1; court = null; redT = 0; bow = 0; wob = 0; lastLast = ""; }
  function destroy() { K.destroy(); }

  return {
    update, input, reset, destroy, pose, feedback: sayFor, facing: 0,
    help: "Up: one foot · A: both feet · Left / Right: that square · X: pick up the stone",
    intro: "Read the court. One square, one foot. Two squares, both feet. Never the square with the stone; pick it up on the way back.",
    hud: hudOf, endLine,
    get origin() { return o.slice(); }, get yawBody() { return yawB; }, get shoes() { return shoes.map(g => g.visible ? g.position.toArray() : null); }, get eyeV() { return vEye; },
  };
}
