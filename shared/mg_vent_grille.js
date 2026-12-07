// Vent grille: the rules. A lock-base game (shared/lockbase.js): the latch behind a vent grille is picked with a flimsy tool, so it has only two picks, each of which
// may snap the first time it bends, and the needle and the clock are quick. Where: the vents of Going back in. Skin: louvred slats in a screwed frame.
import {rulesOf} from "./lockbase.js";

export const VENT_GRILLE = {id: "vent_grille", skin: "vent", pins: [4, 4, 5, 6, 6], tol: 0.9, band: 0.9, period: 0.9, picks: 2, timeBase: 22, timePerPin: 9, snap: 0.2};
export const {config, start, act, tick, result, feel, inBand} = rulesOf(VENT_GRILLE);
