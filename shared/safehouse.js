// Going back in's safe houses and pay (docs/ROUND.md GBI-6 and GBI-7; docs/ITEMS.md "Money earned in Going back in" and "Where things are sold"; the owner, 2026-12-06).
// A floor's second chamber holds its safe house: a `safe` zone (Zone_safe_safe_house_<floor>) with a shop, a stash, a save point, a crafting bench, a respawn pad and a
// locker, each a spot of its kind (Spot_<kind>_1_<floor>). Every chamber also has a locker of its own (Spot_locker_1). Pure: the page and the server use these rules.
//
// The owner's answers (2026-12-06):
//   money   the City wallet: what a run pays is the money you have on Hallam Row and at the Market (saved per browser)
//   pay     $1 a kill, $2 a revive, $5 a chamber cleared and $10 more for a floor's fourth chamber
//   shop    ammo and consumables at the Market's prices (the med kit and the brews come with their own pieces)
//   stash   keeps what you put in across runs, one per browser; its spot also offers the safe to crack (the mini-game)
//   save    makes the safe house your respawn point for this run only
//   craft   the bench is there, and crafting comes later
//   lockers the Lost and Found: your loadout, and your gear back after a death (not ammo, consumables or perks)
// Inside a safe house the monsters lose you: you are nobody's target while you stand in its zone.

export const PAY = {kill: 1, revive: 2, chamber: 5, floorEnd: 10};
// what clearing a chamber pays: a floor's fourth chamber pays the extra
export const chamberPay = ch => PAY.chamber + (ch && ch.index === 4 ? PAY.floorEnd : 0);          // ch: REGISTRY.chamber(id)

// the safe house of a chamber's json, or null: its zone and the spot of each kind (x, y, z); and every locker of the chamber (the chamber's own and the safe house's)
export const SAFE_KINDS = ["shop", "stash", "save", "craft", "respawn", "locker"];
export function safeHouseOf(doc) {
  const zone = (doc.zones || []).find(z => z && z.kind === "safe") || null;
  const spots = [...(doc.spots || []), ...(doc.markers || [])].filter(s => s && Array.isArray(s.position));
  const inZone = (p, z) => !!z && p[0] >= z.min[0] - 0.5 && p[0] <= z.max[0] + 0.5 && p[2] >= z.min[2] - 0.5 && p[2] <= z.max[2] + 0.5;
  const lockers = spots.filter(s => s.kind === "locker").map(s => ({name: s.name, at: [...s.position], face: Array.isArray(s.face) ? [...s.face] : [0, 1], safe: inZone(s.position, zone)}));          // face: the way its door opens, where you stand
  if (!zone) return {zone: null, spots: {}, lockers};
  const by = {};
  for (const k of SAFE_KINDS) { const s = spots.find(s => s.kind === k && inZone(s.position, zone)); if (s) by[k] = [...s.position]; }
  return {zone: {name: zone.name, min: [...zone.min], max: [...zone.max]}, spots: by, lockers};
}
export const inSafe = (house, p) => !!(house && house.zone) && p.x >= house.zone.min[0] && p.x <= house.zone.max[0] && p.z >= house.zone.min[2] && p.z <= house.zone.max[2] && p.y >= house.zone.min[1] - 0.5 && p.y <= house.zone.max[1];

// ---- the shop: ammo and consumables at the Market's prices (docs/ITEMS.md section 2's tables). `for` is the weapon you must carry for its ammo; `n` how much one buy gives.
export const SHOP = [
  {id: "rounds", label: "Ray rounds", n: 3, price: 2, for: "gun"},
  {id: "bolts", label: "Bolts", n: 1, price: 1, for: "crossbow"},
  {id: "nails", label: "Nails", n: 8, price: 1, for: "driver"},
  {id: "darts", label: "Jelly dart", n: 1, price: 3, for: "dart"},
  {id: "propane", label: "Propane canister (a full tank)", n: 1, price: 4, for: "flame"},
  {id: "battery_pack", label: "Battery pack (a full charge)", n: 1, price: 5, for: "laser"},
  {id: "hydraulic", label: "Hydraulic fluid (4 cuts)", n: 1, price: 3, for: "shear"},
  {id: "car_battery", label: "Car battery (6 blasts)", n: 1, price: 4, for: "horn"},
  {id: "rocket", label: "Rocket", n: 1, price: 8, for: "rocket"},
  {id: "flash", label: "Flash-vial", n: 1, price: 5},
  {id: "mine", label: "Land mine", n: 1, price: 6},
  {id: "wire", label: "Tripwire", n: 1, price: 10},
  {id: "beacon", label: "AFK Beacon", n: 1, price: 6},
  {id: "med", label: "Med kit (+60 HP)", n: 1, price: 12},
  {id: "old", label: "Old Brew (less damage, a wobble)", n: 1, price: 5},
  {id: "spicy", label: "Spicy Brew (faster, hungrier)", n: 1, price: 7},
  // the dealer's (docs/ITEMS.md 7.1 to 7.4): in a safe house's shop only once you have met the shady shop in the hotel lobby (the owner, 2026-12-06)
  {id: "leaf", label: "Green Leaf (5 min: slow, and the monsters leave you alone)", n: 1, price: 10, dealer: true},
  {id: "paper", label: "Trippy Paper (5 min fast, then a 2 min crash)", n: 1, price: 12, dealer: true},
  {id: "mush", label: "Munchy Mushies (3 min: see through walls, throws go astray)", n: 1, price: 8, dealer: true},
  {id: "sugar", label: "Sugar Rush (60 s fast and strong, then a 60 s crash)", n: 1, price: 15, dealer: true},
];
// the safe house's shop: the dealer's items once you have met the shady shop
export const shopList = met => SHOP.filter(i => !i.dealer || met);
// the shady shop in the hotel lobby (lobby's Spot_shop_1): the four trips and the two brews, as much as you can carry and pay for (the owner, 2026-12-07: no stock limit)
export const SHADY = ["leaf", "paper", "mush", "sugar", "old", "spicy"];
export const SHADY_SCENE = "lobby", SHADY_SPOT = "Spot_shop_1";
export const shopItem = id => SHOP.find(i => i.id === id) || null;
// whether this buy is possible: the money, and the weapon its ammo is for. `carries(w)` says whether you carry a weapon; `room(id)` how many more of it you can hold.
export function canBuy(item, money, carries = () => true, room = () => Infinity) {
  if (!item) return {ok: false, why: "nothing"};
  if (item.for && !carries(item.for)) return {ok: false, why: "weapon"};
  if (room(item.id) <= 0) return {ok: false, why: "full"};
  if (!(money >= item.price)) return {ok: false, why: "money"};
  return {ok: true};
}

// ---- the stash: kept across runs, one per browser. It holds counts of the shop's items (no weapon or gear: those are the locker's).
export const STASH_KEY = "gbi_stash";
export const STASH_IDS = ["rounds", "bolts", "nails", "darts", "rocket", "flash", "mine", "wire", "beacon", "med", "old", "spicy", "leaf", "paper", "mush", "sugar"];          // the countable things (a tank, a charge or a fluid is a refill, not a thing to keep)
export const newStash = () => ({v: 1, n: {}});
export function readStash(text) {
  try { const s = JSON.parse(text); if (!s || s.v !== 1 || typeof s.n !== "object") return newStash(); const n = {}; for (const id of STASH_IDS) if (Number.isInteger(s.n[id]) && s.n[id] > 0) n[id] = Math.min(s.n[id], 999); return {v: 1, n}; }
  catch (e) { return newStash(); }
}
export const stashPut = (s, id, k = 1) => STASH_IDS.includes(id) && k > 0 ? {...s, n: {...s.n, [id]: Math.min(999, (s.n[id] || 0) + k)}} : s;
export function stashTake(s, id, k = 1) {
  const have = s.n[id] || 0; if (!(k > 0) || have < k) return {s, took: 0};
  const n = {...s.n, [id]: have - k}; if (!n[id]) delete n[id];
  return {s: {...s, n}, took: k};
}
