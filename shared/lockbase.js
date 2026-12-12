// The lock base: the rules of every lock-picking mini-game. The owner's Lock pick (shared/mg_lockpick.js) is the reference feel and is the plain "door lock" of this base;
// the padlock, the vent grille and the cell door are the same rules with a different description (docs/MINIGAMES.md, "The lock base"). Nothing here is a copy of anything.
//
// The game, as it was first built for the Lock pick: a lock has pins. The pick sits under one pin at a time and lifts it (0 = resting, 1 = the top of the chamber).
// Each pin has a hidden set point; within `tol` of it the pin binds, which the view shows (`feel`). A tension needle sweeps to and fro; pressing "set" while the pin
// binds AND the needle is in the band sets the pin. Binding but off the band: the lock slips and the pin set last drops. Not binding: the pick bends, and a bent pick
// that bends again snaps. Far above the set point it snaps at once. A lock may also have a `snap` chance that a pick snaps the first time it bends. Picks are limited,
// and so is the time. All pins set: open.
//
// A lock TYPE is a plain description (see `lockType`). What a type may say, and what it defaults to (the defaults are the door lock):
//   id        the catalog game's id (a label here; the state keeps it so a saved or logged state says which lock it was)
//   pins      pins by level, 5 numbers (level 1..5)            default [3, 4, 5, 6, 7]
//   tol       how close a pin must be lifted to bind, a factor  default 1   (the base is 0.09 at level 1 down to 0.05 at level 5)
//   band      the width of the tension band, a factor           default 1   (0.44 down to 0.22)
//   period    seconds the needle takes to sweep there and back, a factor  default 1   (3.2 down to 1.8: below 1 is faster)
//   picks     picks you start with                              default 3
//   timeBase, timePerPin  the time limit is timeBase + pins x timePerPin seconds     default 30 and 12
//   snap      0..0.9, the chance a pick snaps the first time it bends instead of only bending   default 0 (a bent pick snaps on the second bend)
//   skin      the name of the frame the view draws round the pins (mg/lockbase.js): a view's business, not the rules'
// The rules contract is the one every shared/mg_<id>.js keeps: start(rng, level), act(state, input), tick(state, dt), result(state); see shared/mg_lockpick.js's old header
// in docs/MINIGAMES.md. Nothing here touches the DOM, the clock or Math.random.
export const PICKS = 3;                 // picks you start with, unless a type says otherwise
export const NUDGE = 0.02;              // one tap of up or down
export const RATE = 0.45;               // lift per second while up or down is held
export const OVER = 3;                  // more than OVER x tol above the set point when you press set: the pick snaps
export const BASE_LEVELS = [
  {pins: 3, tol: 0.09, band: 0.44, period: 3.2},
  {pins: 4, tol: 0.08, band: 0.38, period: 2.8},
  {pins: 5, tol: 0.07, band: 0.32, period: 2.4},
  {pins: 6, tol: 0.06, band: 0.27, period: 2.1},
  {pins: 7, tol: 0.05, band: 0.22, period: 1.8},
];
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const lvl = level => { const n = Math.round(Number(level)); return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1; };

// a description -> a clean lock type: every field present and inside what the rules can play (a type that says something odd gets the door lock's value, never a crash)
export function lockType(d) {
  if (!d || typeof d !== "object") d = {};
  const pins = Array.isArray(d.pins) && d.pins.length === 5 && d.pins.every(n => Number.isInteger(n) && n >= 2 && n <= 8) ? [...d.pins] : BASE_LEVELS.map(l => l.pins);
  return Object.freeze({
    id: typeof d.id === "string" ? d.id : "lock", pins: Object.freeze(pins),
    tol: num(d.tol, 0.5, 2, 1), band: num(d.band, 0.5, 1.5, 1), period: num(d.period, 0.4, 2.5, 1),
    picks: Math.round(num(d.picks, 1, 9, PICKS)), timeBase: num(d.timeBase, 5, 300, 30), timePerPin: num(d.timePerPin, 2, 40, 12),
    snap: num(d.snap, 0, 0.9, 0), skin: typeof d.skin === "string" ? d.skin : "door",
  });
}
// the numbers of one level of a type: {pins, tol, band, period, time}
export function config(type, level) {
  const t = lockType(type), b = BASE_LEVELS[lvl(level) - 1], pins = t.pins[lvl(level) - 1];
  return {pins, tol: b.tol * t.tol, band: Math.min(0.6, b.band * t.band), period: b.period * t.period, time: t.timeBase + pins * t.timePerPin};
}
const clamp01 = v => Math.min(1, Math.max(0, v));
const tri = x => { const f = x - Math.floor(x); return f < 0.5 ? f * 2 : 2 - f * 2; };          // 0 -> 1 -> 0 over one period

export function start(type, rng, level) {
  const t = lockType(type), L = lvl(level), c = config(t, L), lo = 0.12 + rng() * (1 - c.band - 0.24);
  const s = {
    level: L,
    pins: Array.from({length: c.pins}, () => ({at: Math.round((0.25 + rng() * 0.6) * 1000) / 1000, set: false})),          // set points between 0.25 and 0.85
    order: [],                          // the pins that are set, oldest first (a slip drops the last)
    cur: 0, lift: 0, hold: 0,           // the pin the pick is under, how high it is lifted, and whether up (1) or down (-1) is held
    tol: c.tol, band: {lo, hi: lo + c.band}, period: c.period, phase: rng() * c.period, tension: 0,
    picks: t.picks, bent: false,        // picks left, and whether this one is bent
    t: 0, time: c.time,
    last: "",                           // what the last "set" did, for the view: "set" | "slip" | "bend" | "snap" | ""
    over: null,                         // null while playing, then "open" | "picks" | "time"
    lock: t.id, maxPicks: t.picks,      // which lock this is, and the picks it started with (the score counts the ones you kept)
  };
  if (t.snap > 0) { s.snap = t.snap; s.rs = Math.floor(rng() * 4294967296) >>> 0; }          // a lock whose picks can snap early keeps its own seeded stream in the state, so act() stays pure
  return s;
}

// how strongly the current pin binds, 0..1: 1 inside the tolerance, fading to 0 at OVER x tol away. This is all the player is told about the set point.
export function feel(s) {
  const d = Math.abs(s.lift - s.pins[s.cur].at);
  return d <= s.tol ? 1 : clamp01(1 - (d - s.tol) / (s.tol * (OVER - 1)));
}
export const inBand = s => s.tension >= s.band.lo && s.tension <= s.band.hi;
const nextFree = (s, from, d) => { const n = s.pins.length; for (let k = 1; k <= n; k++) { const i = ((from + d * k) % n + n) % n; if (!s.pins[i].set) return i; } return from; };
const breakPick = (s, last) => { const picks = s.picks - 1; return {...s, picks, bent: false, lift: 0, hold: 0, last, over: picks <= 0 ? "picks" : null}; };
// the next number of a state's own stream (mulberry32) and the state advanced: [0, 1) and the new stream value
const draw = rs => { const a = (rs + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return [((t ^ t >>> 14) >>> 0) / 4294967296, a >>> 0]; };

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
      if (Math.abs(s.lift - pin.at) > s.tol) {
        if (s.bent) return breakPick(s, "snap");
        if (s.snap > 0) { const [x, rs] = draw(s.rs); return x < s.snap ? breakPick({...s, rs}, "snap") : {...s, rs, bent: true, last: "bend"}; }          // a brittle pick may snap at the first bend
        return {...s, bent: true, last: "bend"};
      }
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
  return {won: true, score: Math.round((0.5 * s.picks / (s.maxPicks || PICKS) + 0.5 * clamp01(1 - s.t / s.time)) * 100) / 100};          // half for the picks you kept, half for the time you kept
}

// a lock type -> the rules module of a catalog game (shared/mg_<id>.js is one line: `export const {...} = rulesOf({...})`)
export function rulesOf(description) {
  const type = lockType(description);
  return {type, config: level => config(type, level), start: (rng, level) => start(type, rng, level), act, tick, result, feel, inBand};
}
