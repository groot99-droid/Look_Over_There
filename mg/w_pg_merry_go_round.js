// The merry-go-round in the world (docs/MINIGAMES.md, "In-world activities"): the view of shared/mg_pg_merry_go_round.js, in two parts like the rules. Spinning it you stand at the rim
// where you stood and push as one of the three bars reaches you; holding on you are on the deck, turning with it, facing the middle, and the four handholds in front of you light up
// one at a time. The rules stay the source of truth: the deck's turn is `a` (in turns), and this reads it each frame and turns the scene's own `Play_merry_go_round_deck` by it.
// The bars and handholds are ours, added to the scene and taken down on leave. The geometry is shared/mgw_pg_merry_go_round.js. With reduced motion the rider stays put and the deck turns
// under them. Nothing here pays or decides; it is local to this screen.
import {turnOf, pushDir, pusherAt, riderAt, yawToward, barDir, knobAt, litOf, flung, RADIUS, EYE_PUSH, EYE_RIDE, PITCH_PUSH, PITCH_RIDE, BAR_Y, KNOB_Y, SPIN_DOWN, BARS, DIRS, hud as hudOf, endLine, SAY} from "../shared/mgw_pg_merry_go_round.js";
import {inputFor, smooth, lerp, lerpAngle} from "../shared/mg_world.js";

export const DECK_NAME = "Play_merry_go_round_deck";
const COLOR = {up: 0x4a90e2, right: 0x7ed957, down: 0xf5a623, left: 0xd96bd0};
const BLEND_S = 0.45, PUSH_S = 0.22;

export function build(THREE, scene, site) {
  const added = [], mats = [], geos = [];
  const mat = (c, basic) => { const m = basic ? new THREE.MeshBasicMaterial({color: c}) : new THREE.MeshLambertMaterial({color: c}); mats.push(m); return m; };
  const geo = g => { geos.push(g); return g; };
  let deck = site.find(DECK_NAME), own = null, pivot, rot0 = 0;
  if (deck) { const v = new THREE.Vector3(); deck.updateWorldMatrix(true, false); deck.getWorldPosition(v); pivot = [v.x, v.y, v.z]; rot0 = deck.rotation.y; }
  else {
    pivot = [site.at[0] + 3.3, 0.15, site.at[2] - 2];                    // the playground's deck stands 3.3 m east and 2 m north of its placement
    own = new THREE.Group(); own.name = "MerryGoRound_fallback"; deck = new THREE.Group(); deck.position.set(pivot[0], pivot[1], pivot[2]); own.add(deck);
    const yellow = mat(0xe8c040), steel = mat(0x8a8d93);
    const disc = new THREE.Mesh(geo(new THREE.CylinderGeometry(RADIUS, RADIUS, 0.12, 24)), yellow); disc.position.y = 0.06; deck.add(disc);
    const post = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 8)), steel); post.position.y = 0.5; deck.add(post);
    const base = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.4, 0.4, 0.15, 12)), steel); base.position.set(pivot[0], 0.075, pivot[2]); own.add(base);
    scene.add(own); added.push(own);
  }
  const u = pushDir(pivot, site.at), P0 = pusherAt(pivot, u), mid = [pivot[0], pivot[2]], facing = yawToward(P0, mid);
  // the three bars: spokes of the deck, in its frame, so they turn with it. One is where you stand each third of a turn (barDir).
  const barMat = mat(0xd0452f), stack = [];
  for (let j = 0; j < BARS; j++) {
    const d = barDir(u, j), len = 1.3, g = new THREE.Group(); g.name = "MerryGoRound_bar" + j;
    const b = new THREE.Mesh(geo(new THREE.BoxGeometry(len, 0.06, 0.08)), barMat); b.position.set(0.85, BAR_Y, 0); g.add(b);
    const post = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.03, 0.03, BAR_Y - 0.1, 6)), barMat); post.position.set(1.45, (BAR_Y + 0.1) / 2, 0); g.add(post);
    g.rotation.y = Math.atan2(-d[1], d[0]);                               // its +x along d (three's y turn sends +x to (cos, -sin))
    deck.add(g); stack.push(g);
  }
  // the handholds, in front of the rider: a group at the pivot that turns with the deck (or stays put, for reduced motion)
  const hold = new THREE.Group(); hold.name = "MerryGoRound_handholds"; hold.position.set(pivot[0], pivot[1], pivot[2]); scene.add(hold); added.push(hold);
  const knobs = {};
  const postMat = mat(0x5a5a52);
  for (const dir of DIRS) {
    const k = knobAt(u, dir), g = new THREE.Group(); g.position.set(k[0], 0, k[1]);
    const p = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.015, 0.015, KNOB_Y - 0.1, 6)), postMat); p.position.y = (KNOB_Y + 0.12) / 2 - 0.05; g.add(p);
    const m = mat(COLOR[dir], true), ball = new THREE.Mesh(geo(new THREE.SphereGeometry(0.07, 12, 8)), m); ball.position.y = KNOB_Y; g.add(ball);
    hold.add(g); knobs[dir] = {g, ball, m, base: new THREE.Color(COLOR[dir])};
  }
  // the rider's hands, at the rider's place
  const hands = new THREE.Group(); hands.name = "MerryGoRound_hands"; scene.add(hands); added.push(hands);
  const skin = mat(0x8a5a3c), hl = new THREE.Mesh(geo(new THREE.BoxGeometry(0.07, 0.06, 0.09)), skin), hr = new THREE.Mesh(geo(new THREE.BoxGeometry(0.07, 0.06, 0.09)), skin);
  hands.add(hl, hr);

  let a = 0, v = 0, bl = 0, over = "", fling = 0, pushT = 0, wasPushed = false, ph = 0, last = null;
  const reduced = () => !!site.reduced;
  function anchor() {                                                                       // where the rider is and how they look, blended from the rim to the deck
    const e = smooth(bl), r1 = riderAt(pivot, u, reduced() ? 0 : ph), x = lerp(P0[0], r1[0], e), z = lerp(P0[1], r1[1], e);
    const y = lerp(EYE_PUSH, pivot[1] + EYE_RIDE, e), yaw = lerpAngle(yawToward(P0, mid), yawToward(r1, mid), e);
    return {x, z, y, yaw, pitch: lerp(PITCH_PUSH, PITCH_RIDE, e)};
  }
  function update(state, dt) {
    dt = Math.max(0, dt || 0);
    if (!state) return;
    last = state;
    if (state.over) {
      if (!over) { over = state.over; v = state.v; a = state.a; fling = 0; }
      a += v * dt; v *= Math.exp(-dt / SPIN_DOWN); if (over === "thrown") fling += dt;
    } else { over = ""; a = state.a; v = state.v; fling = 0; }
    ph = turnOf(a);
    const want = state.phase === "hold" ? 1 : 0;
    bl = reduced() ? want : bl + Math.sign(want - bl) * Math.min(Math.abs(want - bl), dt / BLEND_S);
    deck.rotation.y = rot0 + ph; hold.rotation.y = reduced() ? 0 : ph;
    hold.visible = state.phase === "hold" && over !== "thrown" && over !== "slow";
    const lit = litOf(state);
    for (const dir of DIRS) { const k = knobs[dir], on = dir === lit; k.ball.scale.setScalar(on ? 1.8 : 1); k.m.color.copy(on ? new THREE.Color(0xfff3a0) : k.base).multiplyScalar(on ? 1 : 0.55); }
    if (state.pushed && !wasPushed) pushT = PUSH_S; wasPushed = !!state.pushed; pushT = Math.max(0, pushT - dt);
    const an = anchor(), s = pushT / PUSH_S, reach = Math.sin(Math.PI * (1 - s)) * (pushT > 0 ? 1 : 0) * 0.3 * (1 - smooth(bl));
    hands.position.set(an.x, an.y - 0.55, an.z); hands.rotation.y = an.yaw;
    hl.position.set(-0.2, 0, -0.5 - reach); hr.position.set(0.2, 0, -0.5 - reach);
  }
  function destroy() {
    deck.rotation.y = rot0;                                                                   // the scene's own deck goes back as it was
    for (const g of stack) deck.remove(g);
    for (const o of added) { if (o.parent) o.parent.remove(o); }
    for (const g of geos) g.dispose(); for (const m of mats) m.dispose();
  }
  const reset = () => { a = 0; v = 0; bl = 0; over = ""; fling = 0; pushT = 0; wasPushed = false; };
  return {
    update, destroy, reset, facing, help: "A: push as a bar reaches you · X: get on · arrows: the handhold that lights up",
    intro: "Push (A) as one of the three red bars reaches you. When it is fast enough, get on (X), then grab each handhold as it lights up.",
    get deck() { return deck; }, get pivot() { return pivot.slice(); }, get dir() { return u.slice(); }, get turn() { return ph; }, get blend() { return bl; }, get lit() { return litOf(last); }, get fallback() { return !!own; },
    pose: (state, look) => {
      const an = anchor(), f = over === "thrown" ? flung(fling) : {out: 0, down: 0, tip: 0}, dx = an.x - pivot[0], dz = an.z - pivot[2], d = Math.hypot(dx, dz) || 1;
      return {eye: [an.x + dx / d * f.out, an.y - f.down, an.z + dz / d * f.out], yaw: an.yaw + (look.yaw - facing), pitch: an.pitch + look.pitch + f.tip, roll: 0, feet: [an.x, Math.max(0, an.y - 1.5), an.z]};
    },
    input: (action, down, state) => {
      if (!down || !state) return null;
      if (state.phase === "spin") return inputFor({a: {t: "push"}, x: {t: "hold"}, y: {t: "hold"}}, action, down);
      return DIRS.includes(action) ? {t: "grab", d: action} : null;
    },
    feedback: (prev, next) => next.last !== prev.last ? SAY[next.last] || "" : "",
    hud: hudOf, endLine,
  };
}
