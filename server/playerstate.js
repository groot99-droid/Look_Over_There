// What the server knows about each player that a client must not decide for itself: health, ammunition, cloak battery, beacons, and the down/respawn timers.
// Pure functions over a state object and a clock (seconds); the rules themselves are in shared/health.js, cloak.js, loot.js and monsters.js.
import {newHealth, hurt, regen, revived, downed} from "../shared/health.js";
import {newCloak, toggle as cloakToggle, tick as cloakTick, shortCircuit as cloakShort, broken as cloakBroken} from "../shared/cloak.js";
import {GUN_ROUNDS, MAX_ROUNDS, MAX_BEACONS, roundsAfterPack} from "../shared/loot.js";
import {SHOT_COOL} from "../shared/monsters.js";
import {newBow, addBolts, tick as bowTick, shoot as bowShoot, START_BOLTS, PACK_BOLTS, RELOAD_S, MAX_BOLTS} from "../shared/crossbow.js";
import {newKit, setE, slotKind, useSlot, useMed, addPack as kitPack, lost as kitLost, MAX as KIT_MAX} from "../shared/consumables.js";
import {canHeal, healed, holdDone, liftedWithKit} from "../shared/medkit.js";
import {newEffects, drink as fxDrink, tick as fxTick, damageTaken, KINDS as BREWS} from "../shared/effects.js";
import {newTrip, take as tripTake, tick as tripTick, passive as tripPassive, TRIPS} from "../shared/trips.js";
import {newLoadout, carries, take as gearTake, leave as gearLeave, died as gearDied, GEAR} from "../shared/loadout.js";

export const DOWNED_S = 20, IMMUNE_S = 4, REVIVE_R = 2.5, THROW_GAP_S = 1;
// what a round is scored on, counted here because only the server can be trusted with it (RND-20). `floorMs` is time spent on each scene.
export const newStats = () => ({downs: 0, deaths: 0, revives: 0, shots: 0, hits: 0, beacons: 0, floorMs: {}});
export const newPS = () => ({stats: newStats(), hp: newHealth(), gun: false, rounds: 0, beacons: 0, cloak: null, downAt: 0, immUntil: 0, shotAt: -99, throwAt: -99, sent: ""});
// ---- Going back in (session 16). `ps.gbi` exists only in a room of that mode: {load: the loadout (shared/loadout.js), bow: the crossbow (shared/crossbow.js),
// kit: the Q and E consumables (shared/consumables.js)}.
// You start carrying all your gear, with the ray's rounds and the crossbow's bolts, as the solo mode does (there is no Market yet).
export const newGbiPS = () => { const ps = newPS(); gotLocker(ps); ps.gbi = {load: newLoadout(), bow: newBow(START_BOLTS), kit: newKit(), fx: newEffects(), trip: newTrip(), calm: false}; return ps; };
// what you hold follows the loadout: the ray and the cloak are the same flags the Original uses (ammunition is not part of it; a cloak taken back is a fresh one, as alone)
function syncGear(ps) {
  ps.gun = carries(ps.gbi.load, "gun");
  if (!carries(ps.gbi.load, "cloak")) ps.cloak = null; else if (!ps.cloak) ps.cloak = newCloak();
}
// at the locker: take a piece of gear ("take") or leave it there ("leave"). False when nothing changed (down, not in the mode, not a piece of gear, already so).
export function gbiGear(ps, a, g) {
  if (!ps.gbi || isDown(ps) || !GEAR.includes(g) || (a !== "take" && a !== "leave")) return false;
  const next = a === "take" ? gearTake(ps.gbi.load, g) : gearLeave(ps.gbi.load, g); if (next === ps.gbi.load) return false;
  ps.gbi.load = next; syncGear(ps); return true;
}
// at the locker: what the E slot holds, a land mine or a tripwire (the counts stay). False when nothing changed.
export function gbiSetE(ps, kind) {
  if (!ps.gbi || isDown(ps)) return false;
  const next = setE(ps.gbi.kit, kind); if (next === ps.gbi.kit || next.e === ps.gbi.kit.e) return false;
  ps.gbi.kit = next; return true;
}
// what pressing Q (slot 0) or E (slot 1) would use: "flash" | "mine" | "wire", or null (not in the mode, down, no such slot, none left)
export const gbiSlot = (ps, slot) => { if (!ps.gbi || isDown(ps)) return null; const k = slotKind(ps.gbi.kit, slot); return k && ps.gbi.kit.n[k] > 0 ? k : null; };
// one of it is used: the kind, or null
export function gbiUse(ps, slot) {
  if (!gbiSlot(ps, slot)) return null;
  const r = useSlot(ps.gbi.kit, slot); if (!r.ok) return null;
  ps.gbi.kit = r.kit; return r.kind;
}
// a bolt: one from the bow, only with the crossbow in hand and reloaded (a little slack for the network, as the ray has)
export function shootBow(ps) {
  if (!ps.gbi || isDown(ps) || !carries(ps.gbi.load, "crossbow") || ps.gbi.bow.cool > RELOAD_S * 0.15) return false;
  const r = bowShoot({...ps.gbi.bow, cool: 0}); if (!r.ok) return false;
  ps.gbi.bow = r.bow; ps.stats.shots++; return true;
}
// a death in Going back in (docs/WORLD.md): the gear is in the locker, free to take back; the ammunition (rounds, bolts, beacons) and the consumables are not returned.
// Called when the down time ran out with nobody lifting them.
export function gbiDied(ps) {
  ps.rounds = 0; ps.beacons = 0; if (!ps.gbi) return;
  ps.gbi.load = gearDied(ps.gbi.load); ps.gbi.bow = newBow(0); ps.gbi.kit = kitLost(ps.gbi.kit); ps.gbi.fx = newEffects(); ps.gbi.trip = newTrip(); ps.gbi.calm = false; syncGear(ps);          // a running drink or trip ends with you
}
// the safe house (shared/safehouse.js): what the server owns of a Going back in player's ammo and consumables, given (a buy, or a take from the stash) or taken
// (a put into the stash), `n` at a time, within the same caps as a pack; ammo only for a weapon carried. Returns whether anything changed. The wallet and the
// stash are the browser's (the City's), as in the City; the server keeps the counts the fight runs on.
const KIT_IDS = ["flash", "mine", "wire", "med", "old", "spicy", ...TRIPS];
export const GBI_COUNTED = ["rounds", "bolts", "beacon", ...KIT_IDS];
export function gbiGive(ps, id, n = 1) {
  if (!ps.gbi || isDown(ps) || !(n > 0)) return false;
  if (id === "rounds") { if (!carries(ps.gbi.load, "gun") || ps.rounds >= MAX_ROUNDS) return false; ps.rounds = Math.min(MAX_ROUNDS, ps.rounds + n); return true; }
  if (id === "bolts") { if (!carries(ps.gbi.load, "crossbow") || ps.gbi.bow.bolts >= MAX_BOLTS) return false; ps.gbi.bow = addBolts(ps.gbi.bow, n); return true; }
  if (id === "beacon") { if (ps.beacons >= MAX_BEACONS) return false; ps.beacons = Math.min(MAX_BEACONS, ps.beacons + n); return true; }
  if (KIT_IDS.includes(id)) { const k = ps.gbi.kit; if ((k.n[id] || 0) >= KIT_MAX[id]) return false; ps.gbi.kit = {...k, n: {...k.n, [id]: Math.min(KIT_MAX[id], (k.n[id] || 0) + n)}}; return true; }
  return false;
}
export function gbiTake(ps, id, n = 1) {
  if (!ps.gbi || isDown(ps) || !(n > 0)) return false;
  if (id === "rounds") { if (ps.rounds < n) return false; ps.rounds -= n; return true; }
  if (id === "bolts") { if (ps.gbi.bow.bolts < n) return false; ps.gbi.bow = {...ps.gbi.bow, bolts: ps.gbi.bow.bolts - n}; return true; }
  if (id === "beacon") { if (ps.beacons < n) return false; ps.beacons -= n; return true; }
  if (KIT_IDS.includes(id)) { const k = ps.gbi.kit; if (!((k.n[id] || 0) >= n)) return false; ps.gbi.kit = {...k, n: {...k.n, [id]: k.n[id] - n}}; return true; }
  return false;
}
export const isDown = ps => downed(ps.hp);
export const isImmune = (ps, now) => now < ps.immUntil;
export const cloakOn = ps => !!(ps.cloak && ps.cloak.on);

// a monster touched them: false when they are down, immune, or still in the grace second after another hit; true when it landed (and they may now be down)
export function hit(ps, dmg, now) {
  if (isDown(ps) || isImmune(ps, now)) return false;
  const n = hurt(ps.hp, ps.gbi ? damageTaken(ps.gbi.fx, now, dmg) : dmg, now); if (!n) return false;          // Old Brew: less of every hit
  ps.medAt = null;                                                       // a hit stops a med kit being used
  ps.hp = n; if (downed(n)) { ps.stats.downs++; ps.downAt = now; ps.cloak = ps.cloak ? {...ps.cloak, on: false} : null; }
  return true;
}
// time passing: regeneration, the cloak's battery, and the end of the down timer (a fresh start with a few seconds of safety; a down nobody lifted in time counts as a death). Returns "respawn" when they get up on their own.
export function tick(ps, dt, now) {
  if (isDown(ps)) { if (now - ps.downAt >= DOWNED_S) { ps.stats.deaths++; ps.hp = newHealth(); ps.immUntil = now + IMMUNE_S; return "respawn"; } return null; }
  ps.hp = regen(ps.hp, now, dt);
  if (ps.cloak) ps.cloak = cloakTick(ps.cloak, dt);
  if (ps.gbi) { ps.gbi.bow = bowTick(ps.gbi.bow, dt); ps.gbi.fx = fxTick(ps.gbi.fx, now); ps.gbi.trip = tripTick(ps.gbi.trip, now); }
  return null;
}
// a teammate lifts them (the caller has checked who and where): 50 HP, safe for a moment
export function lift(ps, now) { if (!isDown(ps)) return false; ps.hp = revived(now); ps.immUntil = now + IMMUNE_S; return true; }
// ---- the med kit (shared/medkit.js), Going back in only. The server owns the count, the hold's clock and the HP: the page says when the hold starts
// (`medStart`) and when it has run its 2.5 s (`medDone`); a hold the server did not see start, or that is too short, heals nothing.
export function medStart(ps, now) { if (!ps.gbi || !canHeal(ps.hp, ps.gbi.kit.n.med).ok) { ps.medAt = null; return false; } ps.medAt = now; return true; }
export const medStop = ps => { ps.medAt = null; };
export function medDone(ps, now) {
  const start = ps.medAt; ps.medAt = null;
  if (!ps.gbi || !holdDone(start, now, 0.4) || !canHeal(ps.hp, ps.gbi.kit.n.med).ok) return false;
  ps.gbi.kit = useMed(ps.gbi.kit); ps.hp = healed(ps.hp, now); return true;
}
// ---- the brews (shared/effects.js), Going back in only: the server owns the drinks, so a hit costs what the Old Brews running say. The speed and the hunger
// stay the page's, as the wallet does. Returns whether one was drunk.
export function drinkBrew(ps, kind, now) {
  if (!ps.gbi || isDown(ps) || !BREWS.includes(kind) || !((ps.gbi.kit.n[kind] || 0) > 0)) return false;
  ps.gbi.kit = {...ps.gbi.kit, n: {...ps.gbi.kit.n, [kind]: ps.gbi.kit.n[kind] - 1}}; ps.gbi.fx = fxDrink(ps.gbi.fx, kind, now).e; return true;
}
// ---- the trips (shared/trips.js), Going back in only: the server owns the count and the trip running, so a Green Leaf player is nobody's target until they
// kill a monster (a room's monsters are the server's; it ends their calm for the rest of the trip). The speed, the noise and the rest stay the page's.
export function takeTrip(ps, kind, now) {
  if (!ps.gbi || isDown(ps) || !TRIPS.includes(kind) || !((ps.gbi.kit.n[kind] || 0) > 0)) return false;
  ps.gbi.kit = {...ps.gbi.kit, n: {...ps.gbi.kit.n, [kind]: ps.gbi.kit.n[kind] - 1}}; ps.gbi.trip = tripTake(ps.gbi.trip, kind, now); ps.gbi.calm = kind === "leaf"; return true;
}
export const calmNow = (ps, now) => !!(ps.gbi && ps.gbi.calm && tripPassive(ps.gbi.trip, now));
// starved in a run (the page's hunger reached 0 with a Spicy Brew running): a death by the mode's rule, now (the caller applies gbiDied and the respawn)
export function starve(ps, now) { if (!ps.gbi || isDown(ps)) return false; ps.hp = {hp: 0, hurtAt: now}; ps.downAt = now - DOWNED_S; ps.stats.downs++; return true; }
// a lift with a med kit (the lifter's): they stand at 100 instead of 50, and the lifter's kit is used. False (and nothing used) when the lifter has none.
export function liftWithKit(lifter, ps, now) {
  if (!lifter.gbi || !((lifter.gbi.kit.n.med || 0) > 0) || !lift(ps, now)) return false;
  lifter.gbi.kit = useMed(lifter.gbi.kit); ps.hp = liftedWithKit(now); return true;
}
// a locker opened: the gun with its rounds, and a cloak
export function gotLocker(ps) { ps.gun = true; ps.rounds = GUN_ROUNDS; ps.cloak = newCloak(); }
// the one who lifted a teammate is credited with a revive (the caller has just seen lift() succeed)
export const gaveRevive = ps => { ps.stats.revives++; };
// a shot that banished a monster
export const shotHit = ps => { ps.stats.hits++; };
// time on a floor, in ms; the caller says which scene the player is on (null: none)
export function onFloor(ps, scene, dt) { if (scene) ps.stats.floorMs[scene] = (ps.stats.floorMs[scene] || 0) + dt * 1000; }
// a copy that will not change when the player does (taken as they leave the store)
export const statsOf = ps => ({...ps.stats, floorMs: {...ps.stats.floorMs}});
export const canTakePack = ps => ps.rounds < MAX_ROUNDS;
export function gotPack(ps) { ps.rounds = roundsAfterPack(ps.rounds); if (!ps.gbi) return; ps.gbi.kit = kitPack(ps.gbi.kit); if (carries(ps.gbi.load, "crossbow")) ps.gbi.bow = addBolts(ps.gbi.bow, PACK_BOLTS); }          // Going back in: a pack also holds one flash-vial, one of what E holds, and bolts for a crossbow you carry
export const canTakeBeacon = ps => ps.beacons < MAX_BEACONS;
export function gotBeacon(ps) { ps.beacons = Math.min(MAX_BEACONS, ps.beacons + 1); }
// a shot costs a round and may not come faster than the gun allows (a little slack for the network)
export function shoot(ps, now) {
  if (isDown(ps) || !ps.gun || ps.rounds <= 0 || now - ps.shotAt < SHOT_COOL * 0.85) return false;
  ps.rounds--; ps.shotAt = now; ps.stats.shots++; return true;
}
export function throwBeacon(ps, now) {
  if (isDown(ps) || ps.beacons <= 0 || now - ps.throwAt < THROW_GAP_S) return false;
  ps.beacons--; ps.throwAt = now; ps.stats.beacons++; return true;
}
export function toggleCloak(ps) {
  if (isDown(ps) || !ps.cloak) return false;
  const n = cloakToggle(ps.cloak); if (n === ps.cloak) return false; ps.cloak = n; return true;
}
// what the player is told about themselves
// the cloak's secondary ability: short-circuit it (the caller stuns the monsters round the player). False if they cannot (down, no cloak, already broken).
export function shortCircuit(ps) {
  if (isDown(ps) || !ps.cloak || cloakBroken(ps.cloak)) return false;
  ps.cloak = cloakShort(ps.cloak); return true;
}
export const view = ps => ({hp: Math.round(ps.hp.hp), gun: ps.gun, rounds: ps.rounds, beacons: ps.beacons, cloak: ps.cloak ? {on: ps.cloak.on, b: +ps.cloak.b.toFixed(1), x: Math.ceil(ps.cloak.broken || 0)} : null,
  ...(ps.gbi ? {carry: ps.gbi.load.carry, bolts: ps.gbi.bow.bolts, kit: ps.gbi.kit} : {})});          // Going back in only: what you carry, the crossbow's bolts, and the Q and E consumables
// true when what the player is told has changed since the last time (and remembers it)
export function changed(ps) { const s = JSON.stringify(view(ps)); if (s === ps.sent) return false; ps.sent = s; return true; }
