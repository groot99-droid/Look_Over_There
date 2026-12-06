// esc-ZINE99's games inside the game (the owner, 2026-12-06: the game is called esc-ZINE99 now, and its games are parts of it; "a door per game, spread out";
// "solo for now"). Each game is a door somewhere in the world that fits it; F there opens the game's own loading screen, menu and modes (games/zine99/, copied from
// groot99-droid/esc-ZINE99 by tools/sync_zine99.py) over the world, and leaving it brings you back in front of the door. Dr. Tox comes in four episodes: four doors.
//
// A door: `slug` is the game's route in games/zine99 (#<slug>); `scene` where it is; `at` the spot you stand on (feet), `face` the way you look at it; `d` how far ahead
// the door is (it is set into the wall there; null: it stands free 1 m ahead). The spots were found on open floor in the page itself, 3 m or more from the scene's own
// ways in (shared/zine99.test.js and tools/zine99_test.mjs hold them there). Any door can move: change its row.
//
// In a party room each player plays their own copy: the door says so, a friend's party list shows which game you are in (the place `zine99:<slug>`), and Go takes
// them to the same game, on their own.

export const ZINE_AREA = "zine99";
export const ZINE_REACH = 1.3;
export const ZINE_DOORS = [
  {slug: "stuffed-ones", title: "The Stuffed Ones", area: "mall", scene: "entrance", at: [3, 0, 10.4], face: [0, 1], d: 1.35, solo: true},
  {slug: "behind-the-peephole", title: "Behind the Peephole", area: "hotel", scene: "floor_2_lower", at: [15, 0, 0], face: [0, 1], d: 0.85},
  {slug: "missing-campsites", title: "Missing Campsites", area: "dreamcore_forest", scene: "forest", at: [2.9, 0, 6.78], face: [0, 1], d: 1.25},
  {slug: "lira-calyx", title: "The Redacted Testament of Lira Calyx", area: "overworld", scene: "endless_hills", at: [5, 0.07, 2], face: [1, 0], d: null},
  {slug: "wrymwretch", title: "WrymWretch", area: "overworld", scene: "market", at: [-30.44, 0, 3.86], face: [-1, 0], d: 1.3},
  {slug: "man-eater", title: "Project: Man Eater", area: "lab", scene: "laboratory", at: [3, 0, 4.4], face: [0, 1], d: 1.35, solo: true},
  {slug: "heartstream", title: "A Journey Into the Heartstream", area: "hotel", scene: "sub_pool_01", at: [3, 0, 8.7], face: [0, 1], d: 1.05},
  {slug: "people-of-the-bark", title: "People of the Bark", area: "overworld", scene: "tree_house", at: [20.44, 0, 3.86], face: [1, 0], d: 1.3},
  {slug: "endless-temple", title: "The Endless Temple", area: "museum", scene: "galleries", at: [-2.9, 0, 3.62], face: [0, 1], d: 0.6, solo: true},
  {slug: "lord-of-the-sea", title: "The Lord of the Sea", area: "lot", scene: "B1", at: [-18.75, -3, 7.25], face: [0, -1], d: 1},
  // Dr. Tox: Age of Glass & Greed, four episodes, four doors along the east filler building between the first two job slots (the slots' own doors are for jobs)
  {slug: "dr-tox-rise", title: "Dr. Tox: Rise", area: "jobs", scene: "street_of_jobs", at: [6.6, 0, -181], face: [1, 0], d: 1.15},
  {slug: "dr-tox-fall", title: "Dr. Tox: Fall", area: "jobs", scene: "street_of_jobs", at: [6.6, 0, -184.5], face: [1, 0], d: 1.15},
  {slug: "dr-tox-finale", title: "Dr. Tox: Finale", area: "jobs", scene: "street_of_jobs", at: [6.6, 0, -188], face: [1, 0], d: 1.15},
  {slug: "dr-tox-altrulan", title: "Dr. Tox: Altrulan", area: "jobs", scene: "street_of_jobs", at: [6.6, 0, -191.5], face: [1, 0], d: 1.15},
];
export const zineDoorName = slug => `zine_${slug}`;
export const zineRoom = slug => slug.replace(/-/g, "_");                                     // a place id is a word: lira-calyx is the place zine99:lira_calyx
export const zinePlace = slug => `${ZINE_AREA}:${zineRoom(slug)}`;
export const zineByRoom = room => ZINE_DOORS.find(z => zineRoom(z.slug) === room) || null;
export const zineDoorAt = (scene, name) => ZINE_DOORS.find(d => d.scene === scene && zineDoorName(d.slug) === name) || null;
// where the door's panel stands: on the wall `d` ahead (just short of it), or 1 m ahead standing free
export const zinePanel = z => { const k = z.d == null ? 1 : z.d - 0.04; return [z.at[0] + z.face[0] * k, z.at[1], z.at[2] + z.face[1] * k]; };
// the manifest's side: the area (a game a room's players can each be in: one place per game) and one built link per door, coming back out where you stood.
// A door in a scene a room cannot be in (the mall, the laboratory, the museum: solo places) is `solo`, and its link soloOnly as the manifest requires.
export const zineArea = () => ({id: ZINE_AREA, name: "esc-ZINE99", status: "built", coop: true, tone: "zine", rooms: ZINE_DOORS.map(z => zineRoom(z.slug))});
export const zineLinks = () => ZINE_DOORS.map(z => ({
  id: `${z.area}.${z.scene}.${zineDoorName(z.slug)}>zine99`, status: "built", connector: "doors", ...(z.solo ? {soloOnly: true} : {}),
  from: {area: z.area, scene: z.scene, door: zineDoorName(z.slug), at: z.at}, to: {area: ZINE_AREA, room: zineRoom(z.slug)},
  returnTo: {area: z.area, scene: z.scene, arrive: z.at, face: z.face}, note: `${z.title}: its own game, played alone (a room's players each play their own).`,
}));
// which game a frame's route (its hash) belongs to: "lira-calyx--map" is lira-calyx's map mode; "" is the collection's hub
export const routeSlug = hash => decodeURIComponent(String(hash || "").replace(/^#/, "")).split("--")[0];
