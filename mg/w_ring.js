// The mushroom ring in the world (docs/MINIGAMES.md, "In-world activities"): the view of shared/mg_ring.js played on foot in the hills. The rules stay the source of truth: they say which
// mushroom is lit and where you stand; this draws a ring of big toadstools round the spot (outside the scene's own small baked ring), lights the one the rules light, walks you round the
// outside of it and, when you step, walks you in over the mushroom and back. shared/mgw_ring.js is the geometry. Nothing about the ring is physics: a mushroom is stepped on because
// the rules say so, never because a foot touched it.
// Controls: left / right walk round the ring (down / up too), A (or Space, Enter, F) steps on the mushroom you are by, once you have got there.
import {FWD, toWorld, turnToward, pitchFor} from "../shared/mgw_hills.js";
import {RADIUS, STAND, CAP, EYE, WALK, STOMP_S, angleOf, at, mushroomAt, stompRadius, squash, dip, sayFor, hud as hudOf, endLine} from "../shared/mgw_ring.js";
import {lit} from "../shared/mg_ring.js";
import {wrapPi} from "../shared/mg_world.js";
import {kit} from "./w_hills.js";

export const NAME = "Ring_equipment";
const FLASH_S = 0.55;

export function build(THREE, scene, site) {
  const K = kit(THREE, scene, site, NAME), o = [site.at[0], 0, site.at[2]]; o[1] = K.ground(o[0], o[2]);
  const W = (u, v, y = 0) => toWorld(o, FWD, u, v, y);
  const stemMat = K.mat(0xd9ccb0);
  let n = 0, shrooms = [], ang = 0, stomp = null, flash = null, pending = false, st = null, t = 0, curTarget = 0;
  const beamGeo = new THREE.CylinderGeometry(0.08, 0.24, 1.7, 14, 1, true);
  function make(count) {
    for (const s of shrooms) { s.group.parent && s.group.parent.remove(s.group); s.cap.material.dispose(); s.beam.material.dispose(); }
    shrooms = []; n = count;
    for (let i = 0; i < count; i++) {
      const m = mushroomAt(i, count), w = W(m.u, m.v), y = K.ground(w[0], w[2]), g = new THREE.Group(); g.position.set(w[0], y, w[2]); K.group.add(g);
      const stem = K.add(new THREE.CylinderGeometry(CAP.stem * 0.8, CAP.stem, CAP.h * 0.75, 12), stemMat, g); stem.position.y = CAP.h * 0.375;
      const cm = new THREE.MeshLambertMaterial({color: 0x7a5a48, emissive: 0x000000}); const cap = K.add(new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), cm, g);
      cap.scale.set(CAP.r, CAP.h * 0.62, CAP.r); cap.position.y = CAP.h * 0.55;
      for (let k = 0; k < 5; k++) { const a = k * 1.9 + i, dot = K.add(new THREE.SphereGeometry(0.06, 8, 6), K.basic(0xf2e8d0), g); dot.scale.y = 0.4; dot.position.set(Math.cos(a) * CAP.r * 0.55, CAP.h * 0.55 + CAP.h * 0.62 * Math.sqrt(1 - 0.3) - 0.02, Math.sin(a) * CAP.r * 0.55); }
      const bm = new THREE.MeshBasicMaterial({color: 0xffe08a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide});
      const beam = new THREE.Mesh(beamGeo, bm); beam.position.y = 0.95; g.add(beam);
      shrooms.push({group: g, cap, beam, mat: cm, glow: 0});
    }
  }
  const standAt = (a, rad) => { const p = at(a, rad), w = W(p.u, p.v); return w; };

  function update(state, dt) {
    if (!state) return;
    st = state; t += dt;
    if (state.n !== n) { make(state.n); ang = 0; stomp = null; flash = null; }
    // the mushrooms: the one the rules light glows, the one just stepped on flashes green or red, a won ring is gold all round
    const on = lit(state);
    shrooms.forEach((s, i) => {
      let want = i === on ? 1 : 0, col = 0xffd060;
      if (state.over === "won") { want = 0.8; col = 0xffe49a; }
      if (flash && flash.i === i && flash.t < FLASH_S) { want = Math.max(want, 1 - flash.t / FLASH_S); col = flash.ok ? 0x7dd07a : 0xe0705a; }
      s.glow += (want - s.glow) * (site.reduced ? 1 : Math.min(1, dt * 16));
      s.mat.emissive.setHex(col); s.mat.emissive.multiplyScalar(0.8 * s.glow); s.beam.material.opacity = 0.34 * s.glow; s.beam.material.color.setHex(col);
      let sq = 1; if (stomp && stomp.i === i) sq = squash(stomp.t);
      s.group.scale.set(1, sq, 1); s.beam.scale.y = 1 / sq; s.beam.visible = s.glow > 0.02;
    });
    if (flash) { flash.t += dt; if (flash.t > FLASH_S) flash = null; }
    // you: walk round to the mushroom the rules say you stand by, then (if you stepped) in over it and back
    curTarget = ang + wrapPi(angleOf(state.cur, n) - ang);
    if (stomp) { stomp.t += dt; if (stomp.t >= STOMP_S) stomp = null; }
    else ang = site.reduced ? curTarget : turnToward(ang, curTarget, dt, WALK);
  }
  const arrived = () => Math.abs(wrapPi(angleOf(st ? st.cur : 0, n || 1) - ang)) < 0.06 && !stomp;
  function input(action, down, s) {
    if (!down || !s) return null;
    pending = false;
    if (action === "left" || action === "down") return {t: "turn", d: -1};
    if (action === "right" || action === "up") return {t: "turn", d: 1};
    if (action === "a") { if (!arrived()) return null; pending = true; return {t: "step"}; }
    return null;
  }
  function feedback(prev, next) {
    if (pending && next.cur === prev.cur) { pending = false; stomp = {t: 0, i: next.cur}; flash = {i: next.cur, t: 0, ok: next.last !== "wrong"}; }
    return sayFor(prev, next);
  }
  function reset() { ang = 0; stomp = null; flash = null; pending = false; }

  const bodyPos = () => { const p = at(ang, stomp ? stompRadius(stomp.t) : STAND), w = W(p.u, p.v); return w; };
  function pose(state, look) {
    const w = bodyPos(), y = K.ground(w[0], w[2]), bob = stomp ? dip(stomp.t) : 0, walking = Math.abs(wrapPi(curTarget - ang)) > 0.02 && !site.reduced;
    const sway = walking ? 0.03 * Math.sin(t * 11) : 0;
    return {eye: [w[0], y + EYE.h - bob + sway, w[2]], yaw: look.yaw + ang, pitch: pitchFor(look, EYE.pitch) - bob * 0.6, roll: 0, feet: [w[0], y, w[2]]};
  }
  function destroy() { beamGeo.dispose(); K.destroy(); }

  return {
    update, input, feedback, reset, destroy, facing: 0,
    help: "Left / Right: walk round · A: step on the mushroom you are by",
    intro: "Watch the mushrooms light. Then walk round the ring with Left and Right and step on them (A) in the same order.",
    pose, hud: hudOf, endLine,
    get angle() { return ang; }, get arrived() { return arrived(); }, get stomping() { return !!stomp; }, get origin() { return o.slice(); }, get glows() { return shrooms.map(s => +s.glow.toFixed(2)); },
  };
}
