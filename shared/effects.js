// The two brews (docs/ITEMS.md 6.2 Spicy Brew and 7.5 Old Brew): drinks that run on you for 90 s each and stack. Pure rules; no graphics. Times are seconds on
// whatever clock the caller keeps (the page's real time, or the server's).
//   Both: each running drink adds a sway to your walk (up to SWAY_M to either side) and DRIFT_DEG of drift to your aim; the two brews add together.
//   Old Brew: each running Old Brew means you take OLD_DMG less of a hit. Five running at once: the screen goes black for BLACKOUT_S, then every drink is cleared.
//   Spicy Brew: each running Spicy Brew adds SPICY_SPEED to every speed of yours, up to SPICY_SPEED_MAX drinks, with the total capped at SPEED_CAP; and drains
//   SPICY_HUNGER hunger a real minute, doubled for each drink once SPICY_TOO_MUCH or more run at once. No blackout.
// The owner's reading (open question 9): "5% less damage per bottle" is damage you take.
export const KINDS = ["old", "spicy"];
export const DRINK_S = 90, DRINK_USE_S = 1, CARRY = 5, PRICE = {old: 5, spicy: 7}, NAMES = {old: "Old Brew", spicy: "Spicy Brew"};
export const SWAY_M = 0.25, DRIFT_DEG = 1, OLD_DMG = 0.05, BLACKOUT_AT = 5, BLACKOUT_S = 15;
export const SPICY_SPEED = 0.08, SPICY_SPEED_MAX = 5, SPEED_CAP = 1.6, SPICY_HUNGER = 8, SPICY_TOO_MUCH = 4;
export const newEffects = () => ({drinks: [], blackUntil: 0});
const live = (e, now) => e.drinks.filter(d => d.until > now);
export const count = (e, now, kind) => live(e, now).filter(d => !kind || d.kind === kind).length;
// a drink downed at `now`: {e, blackout} (blackout: this was the fifth Old Brew running)
export function drink(e, kind, now) {
  if (!KINDS.includes(kind)) return {e, blackout: false};
  const next = {...tick(e, now), drinks: [...live(e, now), {kind, until: now + DRINK_S}]};
  if (kind === "old" && !next.blackUntil && count(next, now, "old") >= BLACKOUT_AT) return {e: {...next, blackUntil: now + BLACKOUT_S}, blackout: true};
  return {e: next, blackout: false};
}
// time passing: drinks that ran out go, and a blackout that has ended clears every drink
export function tick(e, now) {
  if (e.blackUntil && now >= e.blackUntil) return {drinks: [], blackUntil: 0};
  const drinks = live(e, now); return drinks.length === e.drinks.length ? e : {...e, drinks};
}
export const blackedOut = (e, now) => !!e.blackUntil && now < e.blackUntil;
// what a hit of `dmg` costs you with the Old Brews running now
export const damageTaken = (e, now, dmg) => dmg * Math.max(0, 1 - OLD_DMG * count(e, now, "old"));
// every speed of yours is multiplied by this (Spicy Brew; `other` is any other multiplier, such as a trip, to be capped together)
export const speedMul = (e, now, other = 1) => Math.min(SPEED_CAP, other * (1 + SPICY_SPEED * Math.min(SPICY_SPEED_MAX, count(e, now, "spicy"))));
// the wobble: how far your path sways to either side (metres) and how far your aim drifts (degrees)
export const wobble = (e, now) => { const n = count(e, now); return {sway: SWAY_M * n, drift: DRIFT_DEG * n}; };
// hunger drained over `dt` real seconds by the Spicy Brews running
export const hungerDrain = (e, now, dt) => { const n = count(e, now, "spicy"); return n * (n >= SPICY_TOO_MUCH ? 2 : 1) * SPICY_HUNGER * Math.max(0, dt) / 60; };
// the hunger you come back with after starving to death in a run
export const STARVE_BACK = 25;
