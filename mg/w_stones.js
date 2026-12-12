// Stacking stones in the world (docs/MINIGAMES.md, "In-world activities"): the view of shared/mg_stones.js played at a stone table in the hills. The rules stay the source of truth:
// they say where every stone is; this draws it (shared/mgw_stones.js is the geometry), lifts the stone you take in your hand, shakes the pile that wobbles and, when the third wobble
// comes, lets the pile come down. The hills have no Play_ parts for it, so the view builds the table (clear of the scene's own baked stone tower) and takes it down on leave.
// Controls: left / right move your hand over the plates, A (or Space, or Up to lift and Down to put down) takes the top stone or puts the one you hold down, X puts it back where it was.
import {FWD, toWorld, approach, pitchFor} from "../shared/mgw_hills.js";
import {kit} from "./w_hills.js";
import {TABLE, PLATE_R, PLATE_T, DISC_T, TOP, HOVER, EYE, radiusOf, placeU, targets, wobbleOffset, toppleAt, SAY, hud as hudOf, endLine as endOf} from "../shared/mgw_stones.js";
import {PLACES} from "../shared/mg_stones.js";

export const NAME = "Stones_equipment";
const SIDE = [-5.5, -1.2];                 // the table's middle, from where you stood (x, z): beside the scene's own stone tower, not on it

export function build(THREE, scene, site) {
  const K = kit(THREE, scene, site, NAME);
  const o = [site.at[0] + SIDE[0], 0, site.at[2] + SIDE[1]]; o[1] = K.ground(o[0], o[2]);
  const W = (u, v, y = 0) => toWorld(o, FWD, u, v, y);
  const slate = K.mat(0x77736a), plate = K.mat(0x4b4944), amber = K.basic(0xffc15a, {transparent: true, opacity: 0.8, depthWrite: false}), green = K.basic(0x7dd07a, {transparent: true, opacity: 0.8, depthWrite: false});
  // the table: a slab on two pillars, and the three plates
  const put = (m, u, v, y) => { const w = W(u, v, y); m.position.set(w[0], w[1], w[2]); return m; };
  put(K.box(TABLE.w, 0.14, TABLE.d, slate, 0, 0, 0), 0, 0, TABLE.h - 0.07);
  for (const u of [-1.45, 1.45]) put(K.box(0.5, TABLE.h - 0.14 + 0.4, TABLE.d * 0.8, slate, 0, 0, 0), u, 0, (TABLE.h - 0.14 - 0.4) / 2);
  for (let i = 0; i < PLACES; i++) { const p = K.add(new THREE.CylinderGeometry(PLATE_R, PLATE_R, PLATE_T, 28), plate); put(p, placeU(i), 0, TABLE.h + PLATE_T / 2); }
  // the marked plate: a ring and a thin column of light over it, the cursor's own ring under your hand
  const mark = K.add(new THREE.RingGeometry(PLATE_R + 0.02, PLATE_R + 0.11, 40), amber); mark.rotation.x = -Math.PI / 2;
  const column = K.add(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 8, 1, true), amber);
  const reach = K.add(new THREE.RingGeometry(PLATE_R - 0.12, PLATE_R - 0.03, 40), K.basic(0xffffff, {transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide})); reach.rotation.x = -Math.PI / 2;
  const hand = K.add(new THREE.ConeGeometry(0.1, 0.26, 14), K.mat(0xe0a040)); hand.rotation.x = Math.PI;
  // the stones: a disc each, lighter the bigger
  let n = 0, st = null, stones = [], cur = [], cursor = 1, handU = placeU(1), shake = null, fall = null, t = 0;
  const colors = [0x8d6e63, 0xa1887f, 0x9e9d7c, 0xb0a58a, 0xc2b8a0];
  function makeStones(count) {
    for (const s of stones) s.parent && s.parent.remove(s);
    stones = []; cur = []; n = count;
    for (let k = 1; k <= count; k++) {
      const r = radiusOf(k, count), m = K.add(new THREE.CylinderGeometry(r, r * 1.03, DISC_T, 28), K.mat(colors[Math.min(colors.length - 1, k - 1 + (count < 5 ? 1 : 0))]));
      stones.push(m); cur.push({u: 0, y: TOP, z: 0});
    }
  }
  function place(k, p) { const w = W(p.u, p.z, p.y); stones[k].position.set(w[0], w[1], w[2]); stones[k].rotation.set(p.spin ? p.spin : 0, 0, p.spin ? p.spin * 0.6 : 0); }
  function snap(s) { const tg = targets(s, handU); tg.forEach((q, k) => { cur[k] = {u: q.u, y: q.y, z: 0}; place(k, cur[k]); }); }

  function update(state, dt) {
    st = state; t += dt;
    if (state && state.n !== n) { makeStones(state.n); handU = placeU(cursor); snap(state); }
    if (!state) return;
    const k = site.reduced ? 1 : 16;
    handU = approach(handU, placeU(cursor), dt, k);
    if (shake) { shake.t += dt; if (shake.t > 0.8) shake = null; }
    const m = W(placeU(state.goal), 0, TOP + 0.012); mark.position.set(m[0], m[1], m[2]); const c = W(placeU(state.goal), 0, TOP + 0.55); column.position.set(c[0], c[1], c[2]);
    const lit = state.over === "done" ? green : amber; mark.material = lit; column.material = lit; amber.opacity = 0.55 + (site.reduced ? 0.25 : 0.25 * Math.sin(t * 3));
    const rc = W(placeU(cursor), 0, TOP + 0.01); reach.position.set(rc[0], rc[1], rc[2]);
    const hp = W(handU, 0, HOVER + (state.held ? 0.3 : 0.42) + (site.reduced ? 0 : 0.03 * Math.sin(t * 4))); hand.position.set(hp[0], hp[1], hp[2]);
    if (state.over === "toppled") {
      if (!fall) fall = {t: 0, from: cur.map(p => ({...p}))};
      fall.t += dt;
      fall.from.forEach((p, i) => { const q = toppleAt(p, i + 1, fall.t); cur[i] = {...p}; place(i, {u: q.u, y: q.y, z: q.z, spin: q.spin}); });
      return;
    }
    if (fall) { fall = null; snap(state); }
    const tg = targets(state, handU);
    tg.forEach((q, i) => {
      const p = cur[i], j = site.reduced ? 1 : 1 - Math.exp(-dt * (q.held ? 22 : 12));
      p.u += (q.u - p.u) * (site.reduced ? 1 : q.held ? 1 : j); p.y += (q.y - p.y) * (site.reduced ? 1 : j);
      let u = p.u;
      if (shake && !q.held && state.piles[shake.place] && state.piles[shake.place].includes(i + 1)) u += wobbleOffset(shake.t) * (1 + 0.4 * state.piles[shake.place].indexOf(i + 1));
      place(i, {u, y: p.y, z: 0});
    });
  }
  function feedback(prev, next) {
    if (next.last === "wobble" && prev.last !== "wobble" || next.last === "wobble" && next.steady !== prev.steady) {
      shake = {place: cursor, t: 0}; return next.over ? SAY.down : next.steady === 1 ? SAY.wobble + " " + SAY.last : SAY.wobble;
    }
    if (next.over === "dark") return SAY.dark;
    if (next.last === "set" && !next.over) { const left = next.limit - next.moves; return `${left} ${left === 1 ? "move" : "moves"} left.`; }
    return "";
  }
  function input(action, down, s) {
    if (!down || !s) return null;
    if (action === "left") { cursor = (cursor + PLACES - 1) % PLACES; return null; }
    if (action === "right") { cursor = (cursor + 1) % PLACES; return null; }
    if (action === "a" || (action === "up" && !s.held) || (action === "down" && s.held)) return {t: "place", i: cursor};
    if ((action === "x" || action === "y") && s.held) { cursor = s.held.from; return {t: "place", i: cursor}; }
    return null;
  }
  function reset(s) { cursor = 1; handU = placeU(1); shake = null; fall = null; if (s) { if (s.n !== n) makeStones(s.n); snap(s); } }
  function destroy() { K.destroy(); }

  const eye = () => W(0, -EYE.back, EYE.h);
  return {
    update, input, feedback, reset, destroy, facing: 0,
    help: "Left / Right: move your hand · A: lift or put down · X: put it back", intro: "Take the top stone with A, carry it with Left and Right, and put it down on a bigger one. A stone on a smaller one wobbles.",
    pose: (state, look) => { const e = eye(); return {eye: e, yaw: look.yaw, pitch: pitchFor(look, EYE.pitch), roll: 0, feet: [e[0], K.ground(e[0], e[2]), e[2]]}; },
    hud: hudOf, endLine: r => endOf(r, st),
    get cursor() { return cursor; }, get origin() { return o.slice(); }, get fallen() { return !!fall; }, get shaking() { return !!shake; }, get stones() { return stones.map(m => m.position.toArray()); },
  };
}
