// Dealer's table: the rules (docs/MINIGAMES.md; the shape is shared/mg_lockpick.js). A wager: start(rng, level, stake), result {won, score, net}.
//
// The game. Twenty-one against the dealer, one hand. You get two cards, the dealer two (one face down). Number cards count their number, J Q K ten, an ace
// eleven or one, whichever is better. HIT takes a card (over 21 loses at once), STAND ends your turn, DOUBLE takes exactly one card and stands. Then the dealer
// turns the hidden card and draws to 17. Closer to 21 wins the stake; the same total gives the stake back. 21 on your first two cards pays 3:2 unless the dealer
// has it too (then it is even); a dealer 21 on two cards beats everything else before you play.
//
// DOUBLE here is not the casino's. A wager's net may never be below -stake (the contract), so a double cannot put a second stake down. Instead: it is allowed
// only on a two-card total the table names (10 or 11 at level 1), it costs nothing more, and a doubled hand that wins pays 3:2 instead of 1:1. Whole dollars,
// rounded down: the 3:2 of $1 is $1 (so at $1 the double is not offered), of $2 is $3, of $5 is $7, of $10 is $15.
//
// THE HOUSE EDGE, WITH THE MATHS. Every card is drawn fresh from all 52 (a shoe so deep it never changes), so each rank has chance 1/13 and a ten-count card
// 4/13 on every draw, and the hand can be solved exactly: for each dealer up card, the dealer's final total is a fixed distribution (draw to 17); standing on t
// is worth P(dealer busts or ends below t) - P(dealer ends above t); hitting is worth the 1/13-weighted mean of the best of stand and hit on the next total;
// doubling is worth the same mean of the stand values with a win counted 1.5. Taking the best choice everywhere and weighting the 10 x 10 x 10 starts
// (1/13 or 4/13 each) gives the player's expected net per $1 staked, with perfect play:
//
//   level  dealer on soft 17  double on  ties at 17      3:2 exact ($2, $10)   $5 (pays 1.4)   $1 (no bonus, no double)
//     1    stands             10, 11     stake back          -0.38%               -1.28%            -4.68%
//     2    hits               10, 11     stake back          -0.59%               -1.49%            -4.90%
//     3    hits               11         stake back          -1.50%               -2.20%            -4.90%
//     4    hits               10, 11     the dealer's        -2.09%               -3.00%            -6.43%
//     5    hits               11         the dealer's        -3.02%               -3.72%            -6.43%
//
// So the table keeps about 40 cents of every $100 put down at level 1 (a casino's twenty-one keeps about 50), up to $3 at level 5; the $1 stake is dearer
// because 3:2 of $1 rounds down to $1. The pieces, at level 1: without any double the edge is 2.42%; the double on 10 and 11 gives 2.04% back. A double on any
// hard two cards would hand the player +4.1%, which is why the table names the totals. shared/mg_cards.test.js solves the same sums again and plays 200,000 hands
// a setting with a seeded rng to check the table (EDGE below) against both.
export const BUTTONS = ["hit", "stand", "double"];
const LEVELS = [
  {h17: false, dbl: [10, 11], tie17: false},
  {h17: true, dbl: [10, 11], tie17: false},
  {h17: true, dbl: [11, 11], tie17: false},
  {h17: true, dbl: [10, 11], tie17: true},
  {h17: true, dbl: [11, 11], tie17: true},
];
// the player's expected net with perfect play, percent of the stake, where 3:2 is exact (see the table above)
export const EDGE = [-0.38, -0.59, -1.50, -2.09, -3.02];
export const clampLevel = level => { const n = Math.round(Number(level)); return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1; };
export const config = level => ({...LEVELS[clampLevel(level) - 1], dbl: [...LEVELS[clampLevel(level) - 1].dbl]});
export const cleanStake = stake => { const n = Math.floor(Number(stake)); return Number.isFinite(n) ? Math.min(10, Math.max(1, n)) : 1; };
export const bonus = stake => Math.floor(stake * 1.5);          // what 3:2 pays, in whole dollars

// a card is 0..51: rank = card % 13 (0 the ace, 9 the ten, 10 11 12 J Q K), suit = floor(card / 13)
export const rank = c => c % 13, suit = c => Math.floor(c / 13);
export const value = c => rank(c) === 0 ? 1 : Math.min(10, rank(c) + 1);
export function total(cards) {
  let t = 0, ace = false; for (const c of cards) { t += value(c); if (rank(c) === 0) ace = true; }
  const soft = ace && t + 10 <= 21; return {t: soft ? t + 10 : t, soft};
}
export const natural = cards => cards.length === 2 && total(cards).t === 21;
// the next card: the state carries its own seed (drawn once from the host's rng), so act() needs no rng and the same seed is the same hand
function deal(seed) {
  const a = (seed + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return [a, Math.floor(((t ^ t >>> 14) >>> 0) / 4294967296 * 52)];
}
export const canDouble = s => { if (!s || s.over || s.player.length !== 2 || bonus(s.stake) <= s.stake) return false; const t = total(s.player).t; return t >= s.dbl[0] && t <= s.dbl[1]; };
const end = (s, over, net) => ({...s, over, net, open: true});

export function start(rng, level, stake) {
  const c = config(level), st = cleanStake(stake);
  let seed = Math.floor(rng() * 4294967296) >>> 0; const got = [];
  for (let i = 0; i < 4; i++) { let card; [seed, card] = deal(seed); got.push(card); }
  const s = {level: clampLevel(level), stake: st, h17: c.h17, dbl: c.dbl, tie17: c.tie17,
    player: [got[0], got[2]], dealer: [got[1], got[3]],          // dealer[1] is the hidden card until `open`
    open: false, doubled: false, cur: 0, seed,
    over: null,                         // null while playing, then "natural" | "push" | "dealer21" | "bust" | "win" | "lose" | "dealerbust"
    net: 0};
  const p = natural(s.player), d = natural(s.dealer);
  if (p && d) return end(s, "push", 0);
  if (p) return end(s, "natural", bonus(st));
  if (d) return end(s, "dealer21", -st);
  return s;
}

// the dealer turns the hidden card and draws to 17 (and on a soft 17 where the table says so); then the totals are compared
function dealerPlays(s) {
  let seed = s.seed; const dealer = [...s.dealer];
  for (;;) { const d = total(dealer); if (d.t > 17 || (d.t === 17 && !(d.soft && s.h17))) break; let card; [seed, card] = deal(seed); dealer.push(card); }
  const n = {...s, dealer, seed}, p = total(s.player).t, d = total(dealer).t, win = s.doubled ? bonus(s.stake) : s.stake;
  if (d > 21) return end(n, "dealerbust", win);
  if (p > d) return end(n, "win", win);
  if (p < d) return end(n, "lose", -s.stake);
  return s.tie17 && d === 17 ? end(n, "lose", -s.stake) : end(n, "push", 0);
}
function take(s) { const [seed, card] = deal(s.seed); return {...s, seed, player: [...s.player, card]}; }
const allowed = (s, b) => b === "double" ? canDouble(s) : true;

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object") return s;
  switch (input.t) {
    case "move": {                      // the cursor over HIT / STAND / DOUBLE, skipping what is not offered
      if (input.d !== 1 && input.d !== -1) return s;
      let cur = s.cur; for (let k = 0; k < BUTTONS.length; k++) { cur = (cur + input.d + BUTTONS.length) % BUTTONS.length; if (allowed(s, BUTTONS[cur])) break; }
      return cur === s.cur ? s : {...s, cur};
    }
    case "go": return allowed(s, BUTTONS[s.cur]) ? act(s, {t: BUTTONS[s.cur]}) : s;
    case "hit": {
      const n = take(s), t = total(n.player).t, cur = BUTTONS[n.cur] === "double" ? 0 : n.cur;          // no double after a hit: the cursor goes back to HIT
      if (t > 21) return end({...n, cur}, "bust", -s.stake);
      return t === 21 ? dealerPlays({...n, cur}) : {...n, cur};                                           // 21: nothing left to decide
    }
    case "stand": return dealerPlays(s);
    case "double": {
      if (!canDouble(s)) return s;
      const n = {...take(s), doubled: true};
      return total(n.player).t > 21 ? end(n, "bust", -s.stake) : dealerPlays(n);
    }
    default: return s;
  }
}

export function result(s) {
  if (!s || !s.over) return null;
  const top = bonus(s.stake), score = Math.round(Math.min(1, Math.max(0, (s.net + s.stake) / (top + s.stake))) * 100) / 100;          // a loss 0, even 0.4, a win 0.8, 3:2 the full 1
  return {won: s.net > 0, score, net: s.net};
}
