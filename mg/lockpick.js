// Lock pick: the view. THE REFERENCE MINI-GAME, and the plain door lock of the lock base: the whole view (pins, pick, gauge, controls) is mg/lockbase.js, and this file
// says only which lock it is. Padlock, vent grille and cell door are the same three lines with their own rules module and skin (docs/MINIGAMES.md, "The lock base").
//
// The view contract, the same for every mg/<id>.js:
//   export function mount(el, api) -> {input(action, down), tick(dt), destroy(), state()}
//   - el is an empty box the host owns. Put one root element in it and draw there; touch nothing outside it. No libraries, no network, no timers left behind:
//     destroy() must remove every listener the view added.
//   - api = {rng, level, stake, money, reducedMotion, end(result), say(text)}. Start the rules with api.rng and api.level (a wager: api.stake too).
//   - input(action, down): "up" "down" "left" "right" "a" "x" "y", pressed (true) or released (false). The same actions come from the keyboard, an Xbox
//     controller and the on-screen buttons, so a view never reads a key or a gamepad itself. Pointer and touch inside el are the view's own, as an extra.
//   - tick(dt): once a frame, dt in seconds. Advance the rules, then draw.
//   - Call api.end(result(state)) exactly once, when the rules say it is over. After that the host shows the pay; the view gets nothing more.
//   - The view never decides anything: every change goes through the rules' act() and tick(), so what the tests prove about the rules holds on screen.
//   - api.reducedMotion: no shake, no flashing, no sliding. Say the same thing with colour and text.
import * as rules from "../shared/mg_lockpick.js";
import {mountLock} from "./lockbase.js";

export const mount = (el, api) => mountLock(el, api, rules, rules.DOOR.skin);
