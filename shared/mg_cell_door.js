// Cell door: the rules. A lock-base game (shared/lockbase.js): a heavy institutional lock with more pins, a narrow band and a slow needle, but forgiving pins, four picks and
// a long clock: patience, not nerve. Where: the cell beside the control room in Secret Operations. Skin: a riveted steel door whose bolts draw back as the pins are set.
import {rulesOf} from "./lockbase.js";

export const CELL_DOOR = {id: "cell_door", skin: "cell", pins: [4, 5, 5, 6, 7], tol: 1.1, band: 0.85, period: 1.25, picks: 4, timeBase: 45, timePerPin: 14};
export const {config, start, act, tick, result, feel, inBand} = rulesOf(CELL_DOOR);
