// Padlock: the rules. A lock-base game (shared/lockbase.js): a small brass padlock has fewer pins, a wider band and a quicker needle than a door lock, and less time.
// Where: the locked shed in the meadow. Skin: a brass body with a steel shackle that rises as the pins are set (mg/lockbase.js).
import {rulesOf} from "./lockbase.js";

export const PADLOCK = {id: "padlock", skin: "padlock", pins: [2, 3, 3, 4, 4], band: 1.1, period: 0.85, picks: 3, timeBase: 24, timePerPin: 10};
export const {config, start, act, tick, result, feel, inBand} = rulesOf(PADLOCK);
