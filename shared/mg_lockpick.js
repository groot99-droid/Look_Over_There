// Lock pick: the rules. THE REFERENCE MINI-GAME: copy this file's shape for a new one (docs/MINIGAMES.md has the whole contract).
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
//
// The game. A lock has 3 to 7 pins (level + 2). The pick sits under one pin at a time and lifts it (0 = resting, 1 = the top of the chamber). Each pin has a hidden
// set point; within `tol` of it the pin binds, which the view shows (`feel`). A tension needle sweeps to and fro; pressing "set" while the pin binds AND the needle is
// in the band sets the pin. Binding but off the band: the lock slips and the pin set last drops. Not binding: the pick bends, and a bent pick that bends again
// snaps. Far above the set point it snaps at once. Three picks; the lock also has a time limit. All pins set: open.
export const PICKS = 3;                 // picks you start with
export const NUDGE = 0.02;              // one tap of up or down
export const RATE = 0.45;               // lift per second while up or down is held
export const OVER = 3;                  // more than OVER x tol above the set point when you press set: the pick snaps
const LEVELS = [
  {pins: 3, tol: 0.09, band: 0.44, period: 3.2},
  {pins: 4, tol: 0.08, band: 0.38, period: 2.8},
  {pins: 5, tol: 0.07, band: 0.32, period: 2.4},
  {pins: 6, tol: 0.06, band: 0.27, period: 2.1},
  {pins: 7, tol: 0.05, band: 0.22, period: 1.8},
];
export const config = level => { const n = Math.round(Number(level)), c = LEVELS[(Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1) - 1]; return {...c, time: 30 + c.pins * 12}; };
const clamp01 = v => Math.min(1, Math.max(0, v));
const tri = x => { const f = x - Math.floor(x); return f < 0.5 ? f * 2 : 2 - f * 2; };          // 0 -> 1 -> 0 over one period

export function start(rng, level) {
  const c = config(level), lo = 0.12 + rng() * (1 - c.band - 0.24);
  return {
    level: LEVELS.indexOf(LEVELS.find(l => l.pins === c.pins)) + 1,
    pins: Array.from({length: c.pins}, () => ({at: Math.round((0.25 + rng() * 0.6) * 1000) / 1000, set: false})),          // set points between 0.25 and 0.85
    order: [],                          // the pins that are set, oldest first (a slip drops the last)
    cur: 0, lift: 0, hold: 0,           // the pin the pick is under, how high it is lifted, and whether up (1) or down (-1) is held
    tol: c.tol, band: {lo, hi: lo + c.band}, period: c.period, phase: rng() * c.period, tension: 0,
    picks: PICKS, bent: false,          // picks left, and whether this one is bent
    t: 0, time: c.time,
    last: "",                           // what the last "set" did, for the view: "set" | "slip" | "bend" | "snap" | ""
    over: null,                         // null while playing, then "open" | "picks" | "time"
  };
}

// how strongly the current pin binds, 0..1: 1 inside the tolerance, fading to 0 at OVER x tol away. This is all the player is told about the set point.
export function feel(s) {
  const d = Math.abs(s.lift - s.pins[s.cur].at);
  return d <= s.tol ? 1 : clamp01(1 - (d - s.tol) / (s.tol * (OVER - 1)));
}
export const inBand = s => s.tension >= s.band.lo && s.tension <= s.band.hi;
const nextFree = (s, from, d) => { const n = s.pins.length; for (let k = 1; k <= n; k++) { const i = ((from + d * k) % n + n) % n; if (!s.pins[i].set) return i; } return from; };
const breakPick = (s, last) => { const picks = s.picks - 1; return {...s, picks, bent: false, lift: 0, hold: 0, last, over: picks <= 0 ? "picks" : null}; };

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object") return s;
  switch (input.t) {
    case "select": {                    // move the pick to the next pin that is not set, left (-1) or right (1); the pin you leave drops
      if (input.d !== 1 && input.d !== -1) return s;
      const cur = nextFree(s, s.cur, input.d); return cur === s.cur ? s : {...s, cur, lift: 0, hold: 0, last: ""};
    }
    case "pin": {                       // or straight to a pin by its index (a tap on it)
      const i = input.i; if (!Number.isInteger(i) || i < 0 || i >= s.pins.length || s.pins[i].set || i === s.cur) return s;
      return {...s, cur: i, lift: 0, hold: 0, last: ""};
    }
    case "hold": return input.d === 1 || input.d === -1 || input.d === 0 ? {...s, hold: input.d} : s;
    case "nudge": return input.d === 1 || input.d === -1 ? {...s, lift: clamp01(s.lift + input.d * NUDGE)} : s;
    case "set": {
      const pin = s.pins[s.cur]; if (pin.set) return s;
      if (s.lift > pin.at + s.tol * OVER) return breakPick(s, "snap");                          // forced far past the set point
      if (Math.abs(s.lift - pin.at) > s.tol) return s.bent ? breakPick(s, "snap") : {...s, bent: true, last: "bend"};
      if (!inBand(s)) {                 // the pin binds but the tension is wrong: the lock slips and the pin set last drops
        const drop = s.order[s.order.length - 1];
        return {...s, lift: 0, hold: 0, last: "slip", order: s.order.slice(0, -1), pins: s.pins.map((p, i) => i === drop ? {...p, set: false} : p)};
      }
      const pins = s.pins.map((p, i) => i === s.cur ? {...p, set: true} : p), order = [...s.order, s.cur], open = pins.every(p => p.set);
      const n = {...s, pins, order, lift: 0, hold: 0, last: "set", over: open ? "open" : null};
      return open ? n : {...n, cur: nextFree(n, s.cur, 1)};
    }
    default: return s;
  }
}

export function tick(s, dt) {
  if (!s || s.over || !(dt > 0)) return s;
  const t = s.t + Math.min(dt, 0.25);                                                           // a stalled tab does not eat the whole clock in one step
  const n = {...s, t, lift: clamp01(s.lift + s.hold * RATE * Math.min(dt, 0.25)), tension: tri((t + s.phase) / s.period)};
  return t >= s.time ? {...n, t: s.time, hold: 0, over: "time"} : n;
}

export function result(s) {
  if (!s || !s.over) return null;
  const set = s.pins.filter(p => p.set).length;
  if (s.over !== "open") return {won: false, score: Math.round(0.3 * set / s.pins.length * 100) / 100};
  return {won: true, score: Math.round((0.5 * s.picks / PICKS + 0.5 * clamp01(1 - s.t / s.time)) * 100) / 100};          // half for the picks you kept, half for the time you kept
}
