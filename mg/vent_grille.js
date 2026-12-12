// vent_grille: the view. A lock-base game: the shared lock view (mg/lockbase.js) with this lock's rules (shared/mg_vent_grille.js) and skin. Nothing else is here on purpose.
import * as rules from "../shared/mg_vent_grille.js";
import {mountLock} from "./lockbase.js";

export const mount = (el, api) => mountLock(el, api, rules, rules.VENT_GRILLE.skin);
