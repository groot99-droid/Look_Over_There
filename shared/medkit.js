// The med kit (docs/ITEMS.md 6.1): a battered red first-aid tin, in the support slot (Q / LB) of Going back in. Pure rules; no graphics.
//   On yourself: hold Q for HOLD_S (letting go early keeps it) for +HEAL HP at once, and regeneration starts straight away. Refused at REFUSE_AT HP or more.
//   On a downed teammate (a room): the lift takes LIFT_S instead of 4 s and they stand at LIFT_HP. It uses the kit.
//   Carry MAX, start with none, lost on death. Bought in a safe house ($12), and one lies in the first chamber of each floor, taken once.
// The count lives in the Q/E kit (shared/consumables.js `n.med`) so it is lost, stashed and served like the other consumables.
import {MAX_HP, REGEN_DELAY} from "./health.js";
export const HOLD_S = 2.5, HEAL = 60, REFUSE_AT = 95, LIFT_S = 1.5, LIFT_HP = 100, MAX = 2, PRICE = 12;
export const TAP_S = 0.35;          // a Q press shorter than this is a tap (a flash-vial); longer, with a med kit carried, is the med kit's hold
// whether it may be used on yourself now: {ok} or {ok: false, why: "none" | "full" | "down"}
export function canHeal(h, have) {
  if (!(have > 0)) return {ok: false, why: "none"};
  if (!(h.hp > 0)) return {ok: false, why: "down"};
  if (h.hp >= REFUSE_AT) return {ok: false, why: "full"};
  return {ok: true};
}
// the health after a finished hold at `now`: +HEAL, and the regeneration wait already over
export const healed = (h, now) => ({hp: Math.min(MAX_HP, h.hp + HEAL), hurtAt: now - REGEN_DELAY});
// a hold that started at `start` is done at `now` (the server allows a little for the trip)
export const holdDone = (start, now, slack = 0) => Number.isFinite(start) && now - start >= HOLD_S - slack;
// a lift with a med kit: they stand at LIFT_HP, with the regeneration wait restarted as after any lift
export const liftedWithKit = now => ({hp: LIFT_HP, hurtAt: now});
