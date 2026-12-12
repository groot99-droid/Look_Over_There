// Lock pick: the rules. THE REFERENCE MINI-GAME, and the plain door lock of the lock base (shared/lockbase.js): every lock-picking game is this game with a different
// lock description. This file only says what the door lock is; the pins, the tension band, the snap, the picks and the clock are the base's, so the padlock, the
// vent grille and the cell door play the way this one does. docs/MINIGAMES.md has the whole mini-game contract and "The lock base".
//
// The rules contract, the same for every shared/mg_<id>.js:
//   start(rng, level)   -> state. rng is a function returning [0, 1) (the host seeds it; never call Math.random here). level is 1..5. A wager's start also
//                          takes `stake` as a third argument. The state is a plain object that survives JSON.stringify: no functions, no classes.
//   act(state, input)   -> a new state. Inputs are small objects ({t: "set"}); an input this game does not know, or one that is not allowed now, returns the
//                          state it was given. There is no input that says "I won": winning is something the rules work out.
//   tick(state, dt)     -> a new state, dt in seconds. Only timed games need it.
//   result(state)       -> null while the game is on, then {won: boolean, score: 0..1} for good (a wager: {won, score, net}, net never below -stake).
// Nothing here touches the DOM, the clock or the page: the view (mg/lockpick.js) draws the state and sends inputs, and node:test plays whole games in a millisecond.
// What a result pays is not this file's business: shared/minigames.js settles it.
import {rulesOf, PICKS, NUDGE, RATE, OVER} from "./lockbase.js";

export {PICKS, NUDGE, RATE, OVER};
export const DOOR = {id: "lockpick", skin: "door"};          // the plain lock: the base's own numbers (3 to 7 pins, three picks, 30 s + 12 s a pin)
export const {config, start, act, tick, result, feel, inBand} = rulesOf(DOOR);
