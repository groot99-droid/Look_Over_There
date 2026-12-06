// Dr. Tox: Altrulan / The Mill (1D, board game, morris family; DESIGN.md section 11, `g1_mill`; scenes s1_mill_1, s1_mill_2).
// Cast bronze with patina: a morris board cast as a bronze plaque with raised bosses at its points; polished bronze
// pieces (hers) against the same casting gone dark with matte verdigris (his). Nothing glows.
//
// The Ghost cannot speak and will not sign in front of the pilgrims. At night, over a board cut into a bench, he tells
// her. He is shown only as his two hands at the plaque's edge; no figure is drawn. Standard morris: lay men in turn on
// the bosses, then move them along the lines to an empty neighbouring boss. Three of one side in a row along a line is
// a MILL, and the side that made it lifts one of the other's men (not from a mill, unless all are in mills). A side
// reduced to two men, or unable to move, loses; thirty moves without a mill is a draw.
//   Each of HIS mills is a sign: his hands rise from the board's edge and sign one plain memory, in order, never the same
//   twice (readings.signs +1, readings.balance +4, or +5 with ghost.flask_true).
//   Each of HER mills is a verse: she says one line of scripture as she lifts his man, lettered into the border
//   (readings.verses +1, readings.balance -2). Winning or losing changes nothing else.
//
// Two boards, one after the other (the first card's "start at" button begins at the second):
//   1 The city (s1_mill_1): six men's morris, two squares, six men each. He plays gently: he makes a mill only if she
//     leaves one open.
//   2 The crown (s1_mill_2): nine men's morris, three squares, nine men each, flying at three. He plays to make mills,
//     because he wants to tell her.
//
// Reads: ghost.flask_true, readings.balance, mill.ghost_mills (where his signs resume), mill.keeper_mills (where her
// verses resume); carried in, for the words only: observers_choice, cally.said_rcc, reese.hub_word,
// switchboard.plinth. Writes: mill.ghost_mills, mill.keeper_mills, readings.balance (kept within 0 and 60),
// readings.signs, readings.verses. Each board's writes are recorded in the mode's own store; a replay of a board undoes
// its own earlier writes first, so nothing is counted twice. The balance is never shown as a number.
//
// Failure: none (the design says so). The page ends `win` when she wins the last board played, and `done` after a loss
// or a draw.
//
// Art (games/dr-tox-altrulan/art/ASSET_MAP.md, "The Mill"): mill-ground, mill-board-six, mill-board-nine,
// mill-piece-hers, mill-piece-his, mill-hands-rest, mill-hands-sign, mill-bar, mill-hint, mill-lamp, mill-bowl; the
// shared hud-sign. Every id falls back to a drawing made here when the bundle lacks it.
//
// Quoted from the design (DESIGN.md sections 5, 11, 12): the Ghost's signs and the scripture's verses, verbatim.
// Added for the game (not in DESIGN.md; the author approves or strikes): she lays first on both boards; "again." as
// his sign once every memory has been signed; her verses run in the order section 5 lists them, with Aleglethan's verse
// (section 12) and the Low's verse (section 12, switchboard.plinth) after them, and begin again from the first when
// all are said; the Ghost's move choices (page 1: takes an open mill, sometimes blocks hers, otherwise moves at
// random; page 2: makes, blocks and sets up mills); thirty moves counted as both sides' moves after all men are laid;
// every card's and status line's wording; the win rule.

const P = "dta-mill-";
// palette: DESIGN.md section 15 (bronze and brass, verdigris, amber, limestone)
const BRONZE = "#A07A3C", BRONZEDK = "#6B5530", BRASS = "#C9A25E", VERDI = "#5E8A80", AMBER = "#D99A2B";
const LIME = "#E8E0CF", LIME2 = "#CFC4AE", NIGHT = "#1d160d", NIGHT2 = "#2c2215";
const SERIF = "'Cormorant Garamond','EB Garamond',Garamond,Georgia,'Times New Roman',serif";
const CAPS = "'Cinzel','Trajan Pro',Georgia,'Times New Roman',serif";

const N = 720;                // the plaque's own units (720 x 720)
const C0 = 356;               // the boss centre (the art draws every rib and boss round 356)
const DRAW_LIMIT = 30;        // moves without a mill, both sides, after all men are laid
const GHOST_MS = 700, SIGN_MS = 1500, LIFT_MS = 420, BAR_MS = 1900;
const FLASH_MS = 3000;
const BAR_T = 0.05;           // the mill bar's thickness, as a share of the board
const GROUND = { w: 1280, h: 720, bx: 60, by: 626, bw: 1160, bh: 64 };   // mill-ground's verse border (art source)
const SIGNBOX = { l: 0.25, r: 0.97, t: 0.13, b: 0.87 };                  // hud-sign's pale field

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const PAGES = [
  {
    n: 1, scene: "s1_mill_1", board: "mill-board-six", squares: [280, 140], men: 6, fly: false, gentle: true,
    place: "The city", where: "a breathing tower", name: "Six Men's Morris", piece: 96,
    intro: "Night in a breathing tower. The band is asleep. His bowl is filled for the night, and the water rings out from nothing. A board is cut into the bench, cast in bronze: six men each. He plays gently, and makes a mill only if you leave one open.",
  },
  {
    n: 2, scene: "s1_mill_2", board: "mill-board-nine", squares: [300, 200, 100], men: 9, fly: true, gentle: false,
    place: "The crown", where: "the Mountain's crown", name: "Nine Men's Morris", piece: 80,
    intro: "Night in the Mountain's crown, under the bell frame. The board again: nine men each, and a side down to three may fly to any empty boss. He plays to make mills now, because he wants to tell you.",
  },
];

// ---- the board's geometry (the art's own: ASSET_MAP "The Mill"; art/src/60_mill.py) ----------------------------
const RING = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
function geometry(squares) {
  const pts = [], adj = [], lines = [];
  squares.forEach((s) => RING.forEach(([dx, dy]) => pts.push([C0 + dx * s, C0 + dy * s])));
  for (let i = 0; i < pts.length; i++) adj.push([]);
  const link = (a, b) => { adj[a].push(b); adj[b].push(a); };
  squares.forEach((_, q) => {
    for (let k = 0; k < 8; k++) link(q * 8 + k, q * 8 + ((k + 1) % 8));
    for (let k = 0; k < 8; k += 2) lines.push([q * 8 + k, q * 8 + k + 1, q * 8 + ((k + 2) % 8)]);
    if (q + 1 < squares.length) for (let k = 1; k < 8; k += 2) link(q * 8 + k, (q + 1) * 8 + k);
  });
  if (squares.length === 3) for (let k = 1; k < 8; k += 2) lines.push([k, 8 + k, 16 + k]);   // nine men's cross lines
  const linesAt = pts.map((_, i) => lines.filter((l) => l.includes(i)));
  return { pts, adj, lines, linesAt };
}

// ---- fallback drawings (used only when the art bundle lacks the id) ------------------------------------------
function fbBoard(squares) {
  const g = geometry(squares);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${N} ${N}"><rect x="6" y="6" width="700" height="700" rx="26" fill="${BRONZEDK}"/><rect x="30" y="30" width="652" height="652" rx="14" fill="${BRONZE}"/>`;
  for (const q of squares) s += `<rect x="${C0 - q}" y="${C0 - q}" width="${2 * q}" height="${2 * q}" fill="none" stroke="${BRASS}" stroke-width="12"/>`;
  const o = squares[0], i = squares[squares.length - 1];
  s += `<path d="M${C0},${C0 - o}V${C0 - i}M${C0},${C0 + i}V${C0 + o}M${C0 - o},${C0}H${C0 - i}M${C0 + i},${C0}H${C0 + o}" stroke="${BRASS}" stroke-width="12"/>`;
  for (const [x, y] of g.pts) s += `<circle cx="${x}" cy="${y}" r="20" fill="${BRASS}"/>`;
  return s + "</svg>";
}
const fbPiece = (his) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><circle cx="50" cy="54" r="38" fill="#000" opacity=".4"/><circle cx="46" cy="46" r="38" fill="${his ? VERDI : BRASS}"/><circle cx="46" cy="46" r="24" fill="none" stroke="${his ? "#3f6058" : BRONZE}" stroke-width="3"/></svg>`;
const fbHands = (up) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 330 200"><rect x="0" y="150" width="330" height="50" fill="${BRONZEDK}"/>${up ? `<rect x="60" y="40" width="70" height="130" rx="30" fill="${VERDI}"/><rect x="200" y="40" width="70" height="130" rx="30" fill="${VERDI}"/>` : `<rect x="70" y="118" width="60" height="60" rx="24" fill="${VERDI}"/><rect x="190" y="118" width="60" height="60" rx="24" fill="${VERDI}"/>`}</svg>`;
const FB = {
  "mill-board-six": fbBoard(PAGES[0].squares),
  "mill-board-nine": fbBoard(PAGES[1].squares),
  "mill-piece-hers": fbPiece(false),
  "mill-piece-his": fbPiece(true),
  "mill-hands-rest": fbHands(false),
  "mill-hands-sign": fbHands(true),
  "mill-hint": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><circle cx="48" cy="48" r="34" fill="none" stroke="${BRASS}" stroke-width="7"/></svg>`,
  "mill-bar": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 48"><rect x="10" y="10" width="620" height="26" rx="13" fill="${BRASS}"/></svg>`,
  "hud-sign": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 96"><rect x="4" y="4" width="552" height="88" rx="8" fill="#cfdcd9"/><rect x="140" y="12" width="404" height="72" rx="4" fill="#e9f1ef"/></svg>`,
  "mill-lamp": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 160"><path d="M20,120 C20,80 120,70 150,96 L182,84 L176,104 L150,116 C120,140 30,142 20,120Z" fill="${BRONZE}"/><path d="M176,84 Q170,60 180,40 Q192,64 184,84Z" fill="${AMBER}"/></svg>`,
  "mill-bowl": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 140"><path d="M10,50 Q120,150 230,50Z" fill="${BRONZE}"/><ellipse cx="120" cy="50" rx="110" ry="22" fill="#b8ccc8"/></svg>`,
};

function css() {
  return `
.${P}page{position:absolute;inset:0;overflow:hidden;background:${NIGHT};color:${LIME};font-family:${SERIF};-webkit-tap-highlight-color:transparent;background-repeat:no-repeat}
.${P}page *{box-sizing:border-box}
.${P}band{position:absolute;left:0;right:0;top:0;z-index:3;display:flex;align-items:center;gap:10px;padding:6px 14px;background:linear-gradient(${BRONZEDK},${NIGHT2});border-bottom:3px solid ${BRONZE};box-shadow:0 2px 0 #000}
.${P}band h1{margin:0;flex:1 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font:600 clamp(18px,4.4vw,30px) ${CAPS};letter-spacing:.12em;text-transform:uppercase;color:${BRASS};text-shadow:0 1px 0 #000,0 -1px 0 rgba(255,236,190,.25)}
.${P}no{flex:0 0 auto;border:2px solid ${BRONZE};border-radius:4px;background:${NIGHT};padding:2px 9px;font:600 clamp(11px,2.6vw,15px) ${SERIF};color:${LIME2};white-space:nowrap;letter-spacing:.05em}
.${P}help{flex:0 0 auto;width:34px;height:34px;border:2px solid ${BRONZE};border-radius:50%;background:radial-gradient(circle at 40% 35%,${BRASS},${BRONZE} 60%,${BRONZEDK});font:700 17px ${SERIF};cursor:pointer;padding:0;color:${NIGHT}}
.${P}body{position:absolute;left:0;right:0;top:50px;bottom:80px;z-index:1;display:grid;gap:6px;padding:6px 8px;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto;grid-template-areas:"his" "board" "hers"}
.${P}his{grid-area:his;position:relative;display:flex;align-items:flex-end;gap:8px;min-width:0}
.${P}hers{grid-area:hers;position:relative;display:flex;align-items:center;gap:8px;min-width:0;flex-wrap:wrap;justify-content:center}
.${P}hands{position:relative;flex:0 0 auto;width:var(--hw,132px);aspect-ratio:330/200}
.${P}hands>*{position:absolute;inset:0;width:100%;height:100%;display:block;transition:opacity .35s ease,transform .35s ease}
.${P}hands .${P}up{opacity:0;transform:translateY(12%)}
.${P}hands.${P}signing .${P}up{opacity:1;transform:none}
.${P}hands.${P}signing .${P}rest{opacity:0}
.${P}sidecol{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:4px;align-items:flex-start}
.${P}sign{position:relative;width:min(100%,var(--sw,300px));aspect-ratio:560/96;visibility:hidden}
.${P}sign.${P}on{visibility:visible}
.${P}sign>.${P}sart{position:absolute;inset:0;width:100%;height:100%;display:block}
.${P}sign>.${P}sart>*{width:100%;height:100%;display:block}
.${P}sign p{position:absolute;left:${SIGNBOX.l * 100}%;right:${(1 - SIGNBOX.r) * 100}%;top:${SIGNBOX.t * 100}%;bottom:${(1 - SIGNBOX.b) * 100}%;margin:0;display:flex;align-items:center;padding:0 6px;font:italic 600 var(--sf,15px)/1.15 ${SERIF};color:#22332f;text-transform:lowercase;overflow:hidden}
.${P}sign.${P}on p{animation:${P}rise .5s ease-out}
@keyframes ${P}rise{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}
.${P}supply{display:flex;align-items:center;min-height:24px;flex-wrap:nowrap}
.${P}supply img,.${P}supply span.${P}tk{width:var(--sp,24px);height:var(--sp,24px);display:block;margin-right:calc(var(--sp,24px) * -0.32)}
.${P}supply span.${P}tk>svg{width:100%;height:100%;display:block}
.${P}slab{font:600 12px ${SERIF};color:${LIME2};letter-spacing:.06em;margin-right:8px;white-space:nowrap}
.${P}bowl{flex:0 0 auto;width:var(--bw,84px);aspect-ratio:240/140}
.${P}bowl>*{width:100%;height:100%;display:block}
.${P}page:not(.${P}rm) .${P}bowl>*{animation:${P}ripple 4.8s ease-in-out infinite}
@keyframes ${P}ripple{0%,100%{transform:scale(1)}50%{transform:scale(1.025,1.05)}}
.${P}lamp{flex:0 0 auto;width:var(--lpw,70px);aspect-ratio:200/160}
.${P}lamp>*{width:100%;height:100%;display:block}
.${P}page:not(.${P}rm) .${P}lamp>*{animation:${P}flick 3.1s ease-in-out infinite}
@keyframes ${P}flick{0%,100%{filter:brightness(1)}40%{filter:brightness(1.08)}70%{filter:brightness(.96)}}
.${P}status{flex:1 1 220px;min-width:0;max-width:420px;border:2px solid ${BRONZE};border-radius:6px;background:rgba(29,22,13,.86);padding:6px 10px;min-height:44px;display:flex;flex-direction:column;justify-content:center}
.${P}status h3{margin:0;font:600 clamp(14px,2.6vw,17px)/1.2 ${SERIF};color:${BRASS}}
.${P}status p{margin:1px 0 0;font:500 13px/1.3 ${SERIF};color:${LIME2}}
.${P}status .${P}note{color:${AMBER}}
.${P}count{font:600 12px ${SERIF};color:${LIME2};letter-spacing:.05em;white-space:nowrap}
.${P}boardcell{grid-area:board;position:relative;min-height:0;min-width:0;display:flex;align-items:center;justify-content:center}
.${P}board{position:relative;flex:0 0 auto;touch-action:none;-webkit-user-select:none;user-select:none}
.${P}board>.${P}plaque{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none}
.${P}board>.${P}plaque>*{width:100%;height:100%;display:block}
.${P}pt{position:absolute;padding:0;margin:0;border:0;background:transparent;border-radius:50%;cursor:pointer;transform:translate(-50%,-50%)}
.${P}pt:focus{outline:none}
.${P}pt:focus-visible::before{content:"";position:absolute;inset:-6%;border-radius:50%;border:3px dashed ${LIME};pointer-events:none}
.${P}pt>.${P}pc{position:absolute;inset:0;pointer-events:none;transition:transform .25s ease,opacity .3s ease}
.${P}pt>.${P}pc>*,.${P}pt>.${P}pc>img{width:100%;height:100%;display:block}
.${P}pt>.${P}hint{position:absolute;inset:-30%;z-index:1;pointer-events:none;opacity:0}
.${P}pt>.${P}hint>*{width:100%;height:100%;display:block}
.${P}pt.${P}tgt>.${P}hint{opacity:.95}
.${P}page:not(.${P}rm) .${P}pt.${P}tgt>.${P}hint{animation:${P}pulse 1.4s ease-in-out infinite}
@keyframes ${P}pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.08)}}
.${P}pt.${P}sel>.${P}pc{transform:translateY(-8%) scale(1.08);filter:drop-shadow(0 5px 3px rgba(0,0,0,.6)) brightness(1.12)}
.${P}pt.${P}last::after{content:"";position:absolute;left:50%;top:50%;width:22%;height:22%;transform:translate(-50%,-50%);border-radius:50%;background:${AMBER};box-shadow:0 0 0 2px ${NIGHT};pointer-events:none}
.${P}pt.${P}from::after{content:"";position:absolute;left:50%;top:50%;width:30%;height:30%;transform:translate(-50%,-50%);border-radius:50%;border:2px solid ${AMBER};pointer-events:none;opacity:.8}
.${P}pt.${P}lift>.${P}pc{transform:translateY(-30%) scale(.7);opacity:0}
.${P}pt.${P}drop>.${P}pc{animation:${P}drop .3s ease-out}
@keyframes ${P}drop{from{transform:translateY(-22%) scale(1.12);opacity:.4}to{transform:none;opacity:1}}
.${P}bar{position:absolute;pointer-events:none;transform-origin:50% 50%;z-index:2;filter:drop-shadow(0 3px 2px rgba(0,0,0,.55))}
.${P}bar>*{width:100%;height:100%;display:block}
.${P}page:not(.${P}rm) .${P}bar{animation:${P}bar .45s ease-out}
@keyframes ${P}bar{from{opacity:0}to{opacity:1}}
.${P}drag{position:fixed;left:0;top:0;z-index:40;pointer-events:none;filter:drop-shadow(3px 6px 3px rgba(0,0,0,.55))}
.${P}drag>*{width:100%;height:100%;display:block}
.${P}verse{position:absolute;z-index:2;display:flex;align-items:center;justify-content:center;text-align:center;padding:2px 12px;font:italic 600 var(--vf,17px)/1.15 ${SERIF};color:#f3e2b6;text-shadow:0 -1px 0 rgba(0,0,0,.75),0 1px 0 rgba(255,236,190,.3);overflow:hidden;pointer-events:none}
.${P}page:not(.${P}rm) .${P}verse.${P}new{animation:${P}cast 1.1s ease-out}
@keyframes ${P}cast{0%{opacity:0;letter-spacing:.12em}100%{opacity:1;letter-spacing:normal}}
.${P}ov{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(14,10,6,.8);overflow:auto}
.${P}card{width:min(560px,100%);max-height:100%;overflow:auto;background:linear-gradient(${LIME},${LIME2});color:${NIGHT};border:4px solid ${BRONZE};border-radius:10px;box-shadow:0 0 0 3px ${NIGHT},0 10px 30px rgba(0,0,0,.6);padding:14px 18px 16px}
.${P}card .${P}kick{font:600 11px ${CAPS};letter-spacing:.16em;color:${BRONZEDK};text-transform:uppercase}
.${P}card h2{margin:2px 0 8px;font:600 clamp(22px,5vw,30px) ${CAPS};letter-spacing:.06em;color:${NIGHT2}}
.${P}card p{margin:0 0 8px;font:500 15px/1.45 ${SERIF}}
.${P}card ul{margin:0 0 8px;padding:0;list-style:none}
.${P}card li{font:500 14px/1.4 ${SERIF};margin:0 0 5px;display:flex;gap:10px}
.${P}card li b{flex:0 0 66px;color:${BRONZEDK};font-family:${CAPS};font-size:12px;letter-spacing:.08em;padding-top:2px}
.${P}card .${P}told{margin:0 0 10px;padding:6px 10px;border-left:4px solid ${VERDI};background:rgba(94,138,128,.12)}
.${P}card .${P}told p{margin:0 0 3px;font:italic 600 15px/1.35 ${SERIF};color:#22332f}
.${P}card .${P}said{border-left-color:${AMBER};background:rgba(217,154,43,.1)}
.${P}card .${P}said p{color:${NIGHT2}}
.${P}btns{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.${P}btn{font:600 14px ${SERIF};letter-spacing:.04em;border:2px solid ${BRONZEDK};border-radius:6px;background:${LIME};color:${NIGHT};padding:7px 12px;min-height:42px;cursor:pointer;box-shadow:0 2px 0 ${BRONZEDK}}
.${P}btn:hover{background:#f4eddc}.${P}btn:active{transform:translateY(2px);box-shadow:none}
.${P}btn:focus-visible,.${P}help:focus-visible{outline:3px dashed ${AMBER};outline-offset:3px}
.${P}btn.${P}go{background:radial-gradient(circle at 40% 30%,${BRASS},${BRONZE} 70%);color:${NIGHT};border-color:${NIGHT2}}
.${P}vh{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@media (min-width:760px){
.${P}body{grid-template-columns:minmax(200px,1fr) auto minmax(200px,1fr);grid-template-rows:minmax(0,1fr);grid-template-areas:"his board hers";gap:10px 18px;padding:10px 18px}
.${P}his{flex-direction:column;align-items:flex-start;justify-content:flex-start;padding-top:8px}
.${P}hers{flex-direction:column;align-items:flex-end;justify-content:flex-start;flex-wrap:nowrap;padding-top:8px}
.${P}sidecol{width:100%}
.${P}hers .${P}status{flex:0 0 auto;width:100%;max-width:340px}
.${P}hers .${P}supply{justify-content:flex-end}
}
@media (prefers-reduced-motion:reduce){.${P}page *{animation:none!important;transition:none!important}}
`;
}

export default {
  mount(root, api) {
    const RM = !!api.reducedMotion;
    const art = api.art || null;
    const has = (id) => { try { return !!(art && art.has(id)); } catch { return false; } };
    const url = (id) => { try { return has(id) ? art.url(id) : ""; } catch { return ""; } };
    const shared = api.shared || { get: (k, d) => d, set() {} };
    const sget = (k, d) => { try { const v = shared.get(k, d); return v === undefined || v === null ? d : v; } catch { return d; } };
    const sset = (k, v) => { try { shared.set(k, v); } catch { /* storage off */ } };
    const num = (k, d) => { const v = Number(sget(k, d)); return Number.isFinite(v) ? v : d; };
    const lget = (k, d) => { try { const v = api.store.get(k, d); return v === undefined || v === null ? d : v; } catch { return d; } };
    const lset = (k, v) => { try { api.store.set(k, v); } catch { /* storage off */ } };
    let rnd; try { rnd = api.rng(); if (typeof rnd !== "function") rnd = Math.random; } catch { rnd = Math.random; }

    const timers = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
    const offs = [];
    const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); offs.push(() => el.removeEventListener(ev, fn, opt)); };
    const mk = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
    let dead = false;

    // art id -> an element: the bundle's image, or the drawing made here
    function artEl(id, parent, alt) {
      const u = url(id);
      if (u) { const i = mk("img", null, parent); i.src = u; i.alt = alt || ""; i.draggable = false; return i; }
      if (FB[id]) { const s = mk("span", P + "tk", parent); s.innerHTML = FB[id]; s.setAttribute("role", "img"); s.setAttribute("aria-label", alt || ""); return s; }
      return null;
    }

    // ---- the words (DESIGN.md sections 5, 11 and 12; carried-in flags change only the words) ----------------------
    const observersLeft = sget("observers_choice", "with_them") === "left_them";
    const firstWord = !!sget("cally.said_rcc", false);
    const SIGNS = [
      "offices. people at desks.",
      "air. sold by the hour.",
      "men. a board. their names on a plate.",
      "a boy in a suit. he held the glass shut. then he didn't.",
      observersLeft ? "they took the others. i was in a tank." : "we were kept in cells. children first.",
      "it was the same man every time.",
      "he was thin. he hurt. he breathed out.",
      ...(firstWord ? ["a girl. printed again and again."] : []),
      "i was under water. i didn't breathe it.",
    ];
    const AGAIN = "again.";
    const ALEG = {
      hope: "Aleglethan said Hope and set his light aside.",
      silent: "Aleglethan kept silence and held the light.",
      rcc: "Aleglethan spoke the Name, and his halo went out and came again.",
    };
    const VERSES = [
      "In the Age of Glass the Suit-Demons sat on the Mountains and sold the air.",
      "The Caged came up out of the cave with the amber in his arm.",
      "His shapes were many and no two alike.",
      "The Low breathed what the Mountains breathed out.",
      "Aleglethan set his halos round the Heart of the Mountain, and left a door.",
      "He weighed the peace and it was even.",
      "And the Caged went up the Mountain on the Breath, and his heart was stilled, and the Breath came down.",
      ALEG[sget("reese.hub_word", "silent")] || ALEG.silent,
      sget("switchboard.plinth", true) === false ? "The Low breathed it after, from the road." : "The Breath came down the Mountain to the Low.",
    ];

    // ---- the page -----------------------------------------------------------------------------------------------
    const style = mk("style", null, root); style.textContent = css();
    const page = mk("div", P + "page" + (RM ? " " + P + "rm" : ""), root);
    page.setAttribute("aria-label", "The Mill: a morris board cast in bronze, played at night against the Ghost");
    const dom = {};
    const band = mk("div", P + "band", page);
    dom.title = mk("h1", null, band, "The Mill");
    dom.no = mk("div", P + "no", band, "The city");
    dom.help = mk("button", P + "help", band, "?"); dom.help.type = "button"; dom.help.setAttribute("aria-label", "How to play");
    const body = mk("div", P + "body", page);
    dom.his = mk("div", P + "his", body);
    dom.hands = mk("div", P + "hands", dom.his);
    { const r = artEl("mill-hands-rest", dom.hands, "His hands, at rest on the board's edge"); if (r) r.classList.add(P + "rest");
      const u = artEl("mill-hands-sign", dom.hands, "His hands, signing"); if (u) u.classList.add(P + "up"); }
    dom.hisCol = mk("div", P + "sidecol", dom.his);
    dom.sign = mk("div", P + "sign", dom.hisCol); dom.sign.setAttribute("aria-live", "polite");
    { const s = mk("span", P + "sart", dom.sign); artEl("hud-sign", s, ""); }
    dom.signText = mk("p", null, dom.sign);
    dom.hisSupply = mk("div", P + "supply", dom.hisCol);
    dom.bowl = mk("div", P + "bowl", dom.hisCol); artEl("mill-bowl", dom.bowl, "His bowl, filled for the night; the water rings out from nothing");
    dom.cell = mk("div", P + "boardcell", body);
    dom.board = mk("div", P + "board", dom.cell);
    dom.board.setAttribute("role", "grid"); dom.board.setAttribute("aria-label", "The board. Arrow keys move between bosses; Enter or Space plays.");
    dom.hers = mk("div", P + "hers", body);
    dom.lamp = mk("div", P + "lamp", dom.hers); artEl("mill-lamp", dom.lamp, "The oil lamp");
    dom.herSupply = mk("div", P + "supply", dom.hers);
    dom.count = mk("div", P + "count", dom.hers);
    dom.status = mk("div", P + "status", dom.hers); dom.status.setAttribute("aria-live", "polite");
    dom.verse = mk("div", P + "verse", page);
    dom.verse.setAttribute("aria-live", "polite");

    // the ground: the art's own casting, as the page's backdrop; the border at its foot carries her verse
    const groundUrl = url("mill-ground");
    if (groundUrl) page.style.backgroundImage = `url("${groundUrl}")`;
    else page.style.backgroundImage = `radial-gradient(ellipse at 50% 40%,${NIGHT2},${NIGHT})`;

    // ---- state ----------------------------------------------------------------------------------------------
    let mode = "intro";                 // intro | play | ghost | over | card
    let pi = 0, PG = PAGES[0], G = geometry(PG.squares), firstPage = 0;
    let board = [], hand = { h: 0, g: 0 }, turn = "h", pending = null;   // pending: "h" or "g" must lift
    let sel = null, cursor = 0, drag = null, quiet = 0, lastMove = null;
    let msg = "", msgTimer = null;
    let rec = { g: 0, k: 0, bal: 0 };
    let told = [], said = [];
    const results = [];
    const ptEls = [];
    const M = { S: 0 };

    // ---- rules ----------------------------------------------------------------------------------------------
    const other = (s) => (s === "h" ? "g" : "h");
    const count = (b, s) => b.reduce((a, v) => a + (v === s ? 1 : 0), 0);
    const inMill = (b, p) => b[p] && G.linesAt[p].some((l) => l.every((q) => b[q] === b[p]));
    const millsAt = (b, p) => (b[p] ? G.linesAt[p].filter((l) => l.every((q) => b[q] === b[p])) : []);
    const placing = (s) => hand[s] > 0;
    const flying = (b, s) => PG.fly && !placing(s) && count(b, s) === 3;
    function removable(b, s) {           // s's men the other side may lift
      const all = []; for (let i = 0; i < b.length; i++) if (b[i] === s) all.push(i);
      const free = all.filter((p) => !inMill(b, p));
      return free.length ? free : all;
    }
    function movesOf(b, s, h) {          // every legal move for s: {from (-1 to lay), to}
      const out = [];
      if ((h || hand)[s] > 0) { for (let i = 0; i < b.length; i++) if (!b[i]) out.push({ from: -1, to: i }); return out; }
      const fly = PG.fly && count(b, s) === 3;
      for (let i = 0; i < b.length; i++) {
        if (b[i] !== s) continue;
        const tos = fly ? b.map((_, j) => j).filter((j) => !b[j]) : G.adj[i].filter((j) => !b[j]);
        for (const j of tos) out.push({ from: i, to: j });
      }
      return out;
    }
    const legalFrom = (p) => movesOf(board, "h").filter((m) => m.from === p).map((m) => m.to);
    function apply(b, m, s) { const nb = b.slice(); if (m.from >= 0) nb[m.from] = null; nb[m.to] = s; return nb; }
    // points where s would close a mill with one more move
    function threats(b, s, h) {
      const out = new Set();
      const layer = (h || hand)[s] > 0, fly = PG.fly && !layer && count(b, s) === 3;
      for (const l of G.lines) {
        const mine = l.filter((q) => b[q] === s), empty = l.filter((q) => !b[q]);
        if (mine.length !== 2 || empty.length !== 1) continue;
        const e = empty[0];
        if (layer || fly) { out.add(e); continue; }
        if (G.adj[e].some((q) => b[q] === s && !l.includes(q))) out.add(e);
      }
      return out;
    }
    function outcomeFor(s) {             // before s moves: does s lose, or is it a draw?
      if (count(board, s) + hand[s] < 3) return "lose";
      if (!placing(s) && !movesOf(board, s).length) return "lose";
      if (!placing("h") && !placing("g") && quiet >= DRAW_LIMIT) return "draw";
      return null;
    }

    // ---- the Ghost's choice ---------------------------------------------------------------------------------------
    function ghostMove() {
      const ms = movesOf(board, "g");
      if (!ms.length) return null;
      const before = threats(board, "h");
      const W = PG.gentle ? { block: 55, setup: 0, danger: 0, noise: 45 } : { block: 80, setup: 30, danger: 45, noise: 12 };
      let best = null, bs = -1e9;
      for (const m of ms) {
        const nb = apply(board, m, "g");
        let s = rnd() * W.noise;
        if (millsAt(nb, m.to).length) s += 1000;
        if (before.has(m.to)) s += W.block;
        if (W.setup) {
          const nh = { h: hand.h, g: Math.max(0, hand.g - (m.from < 0 ? 1 : 0)) };
          s += W.setup * [...threats(nb, "g", nh)].filter((p) => !nb[p]).length;
        }
        if (W.danger) {
          const after = threats(nb, "h");
          for (const p of after) if (!before.has(p)) s -= W.danger;
        }
        if (s > bs) { bs = s; best = m; }
      }
      return best;
    }
    function ghostLift() {
      const cand = removable(board, "h");
      if (!cand.length) return null;
      if (PG.gentle) return cand[Math.floor(rnd() * cand.length)];
      const th = threats(board, "h");
      let best = cand[0], bs = -1e9;
      for (const p of cand) {
        let s = rnd() * 5;
        for (const l of G.linesAt[p]) {
          const hers = l.filter((q) => board[q] === "h").length, his = l.filter((q) => board[q] === "g").length;
          if (hers === 2 && his === 0) s += 40;                 // breaks a two of hers
          if (his === 2) s += 25;                               // opens a line of his
        }
        if (th.size && [...th].some((t) => G.adj[t].includes(p))) s += 15;
        if (s > bs) { bs = s; best = p; }
      }
      return best;
    }

    // ---- flags ----------------------------------------------------------------------------------------------------
    function undoPage(n) {
      const r = lget(`writes${n}`, null);
      if (!r || (!r.g && !r.k && !r.bal)) return;
      sset("mill.ghost_mills", Math.max(0, num("mill.ghost_mills", 0) - (r.g || 0)));
      sset("readings.signs", Math.max(0, num("readings.signs", 0) - (r.g || 0)));
      sset("mill.keeper_mills", Math.max(0, num("mill.keeper_mills", 0) - (r.k || 0)));
      sset("readings.verses", Math.max(0, num("readings.verses", 0) - (r.k || 0)));
      sset("readings.balance", clamp(Math.round(num("readings.balance", 10) - (r.bal || 0)), 0, 60));
      lset(`writes${n}`, { g: 0, k: 0, bal: 0 });
    }
    function credit(side) {
      const cur = clamp(num("readings.balance", 10), 0, 60);
      const d = side === "g" ? (sget("ghost.flask_true", false) ? 5 : 4) : -2;
      const nv = clamp(cur + d, 0, 60);
      sset("readings.balance", nv); rec.bal += nv - cur;
      if (side === "g") {
        const i = num("mill.ghost_mills", 0);
        sset("mill.ghost_mills", i + 1); sset("readings.signs", num("readings.signs", 0) + 1); rec.g += 1;
        lset(`writes${PG.n}`, rec);
        return i < SIGNS.length ? SIGNS[i] : AGAIN;
      }
      const i = num("mill.keeper_mills", 0);
      sset("mill.keeper_mills", i + 1); sset("readings.verses", num("readings.verses", 0) + 1); rec.k += 1;
      lset(`writes${PG.n}`, rec);
      return VERSES[i % VERSES.length];
    }

    // ---- drawing ----------------------------------------------------------------------------------------------------
    function buildBoard() {
      dom.board.innerHTML = ""; ptEls.length = 0;
      const pl = mk("div", P + "plaque", dom.board); artEl(PG.board, pl, `${PG.name}: a bronze plaque`);
      G.pts.forEach(([x, y], i) => {
        const b = mk("button", P + "pt", dom.board); b.type = "button"; b.tabIndex = i === cursor ? 0 : -1;
        b.style.left = `${(x / N) * 100}%`; b.style.top = `${(y / N) * 100}%`;
        b.style.width = b.style.height = `${(PG.piece / N) * 100}%`;
        b.dataset.p = String(i);
        const pc = mk("span", P + "pc", b);
        const h = mk("span", P + "hint", b); artEl("mill-hint", h, "");
        on(b, "focus", () => { cursor = i; roving(); });
        on(b, "click", (e) => { if (e.detail === 0) tap(i); });
        ptEls.push({ el: b, pc, has: null });
      });
    }
    function roving() { ptEls.forEach((p, i) => { p.el.tabIndex = i === cursor ? 0 : -1; }); }
    function ptLabel(i) {
      const v = board[i];
      return `Boss ${i + 1}: ${v === "h" ? "your man" : v === "g" ? "his man" : "empty"}`;
    }
    function draw() {
      const tg = new Set();
      if (mode === "play" && pending === "h") removable(board, "g").forEach((p) => tg.add(p));
      else if (mode === "play" && sel != null) legalFrom(sel).forEach((p) => tg.add(p));
      ptEls.forEach((p, i) => {
        const v = board[i];
        if (p.has !== v) {
          p.pc.innerHTML = "";
          if (v) artEl(v === "h" ? "mill-piece-hers" : "mill-piece-his", p.pc, "");
          p.has = v;
        }
        p.el.classList.toggle(P + "sel", sel === i);
        p.el.classList.toggle(P + "tgt", tg.has(i));
        p.el.classList.toggle(P + "last", !!lastMove && lastMove.to === i && board[i] === "g");
        p.el.classList.toggle(P + "from", !!lastMove && lastMove.from === i && !board[i]);
        p.el.setAttribute("aria-label", ptLabel(i) + (tg.has(i) ? (pending ? ", can be lifted" : ", a move") : ""));
      });
      supply(dom.hisSupply, "g", "His men");
      supply(dom.herSupply, "h", "Your men");
      dom.count.textContent = `On the board: yours ${count(board, "h")}, his ${count(board, "g")}${!placing("h") && !placing("g") ? ` · quiet moves ${quiet} of ${DRAW_LIMIT}` : ""}`;
      status();
    }
    function supply(el, s, lab) {
      el.innerHTML = "";
      mk("span", P + "slab", el, hand[s] ? `${lab} to lay: ${hand[s]}` : `${lab}: all laid`);
      for (let i = 0; i < hand[s]; i++) artEl(s === "h" ? "mill-piece-hers" : "mill-piece-his", el, "");
    }
    function status() {
      const S = dom.status; S.innerHTML = "";
      let head = "", text = "";
      if (mode === "ghost") { head = pending === "g" ? "He lifts one of your men." : "His turn."; text = pending === "g" ? "" : "His hands are on the board's edge."; }
      else if (mode === "play") {
        if (pending === "h") { head = "A mill. Lift one of his men."; text = "Tap one of his men that is marked."; }
        else if (placing("h")) { head = "Your turn: lay a man."; text = "Tap an empty boss."; }
        else if (sel != null) { head = "Move it along a line."; text = flying(board, "h") ? "You are down to three: you may fly to any empty boss." : "Tap a marked boss, or drag it there."; }
        else { head = "Your turn: move a man."; text = flying(board, "h") ? "You are down to three: pick a man; it may fly to any empty boss." : "Drag a man to an empty boss next to it, or tap it and then the boss."; }
      } else if (mode === "over") { head = "The board is done."; }
      else return;
      mk("h3", null, S, head);
      if (text) mk("p", null, S, text);
      if (msg) mk("p", P + "note", S, msg);
    }
    function flash(t) {
      msg = t; status();
      if (msgTimer) { clearTimeout(msgTimer); timers.delete(msgTimer); }
      msgTimer = later(() => { msg = ""; status(); }, FLASH_MS);
    }
    function showSign(text) {
      dom.hands.classList.add(P + "signing");
      dom.sign.classList.remove(P + "on"); void dom.sign.offsetWidth;
      dom.signText.textContent = text; dom.sign.classList.add(P + "on");
      fit(dom.signText, "--sf", 9);
    }
    function restHands() { dom.hands.classList.remove(P + "signing"); }
    function showVerse(text) {
      dom.verse.classList.remove(P + "new"); void dom.verse.offsetWidth;
      dom.verse.textContent = text; dom.verse.classList.add(P + "new");
      fit(dom.verse, "--vf", 10);
    }
    // shrink a text box's font (a custom property) until it fits
    function fit(el, prop, min) {
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height) return;
      let f = Math.max(min, Math.min(prop === "--vf" ? 22 : 18, box.height * (prop === "--vf" ? 0.42 : 0.5)));
      el.style.setProperty(prop, `${f}px`);
      while (f > min && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) { f -= 0.5; el.style.setProperty(prop, `${f}px`); }
    }
    function bars(lines) {
      dom.board.querySelectorAll("." + P + "bar").forEach((b) => b.remove());
      const S = M.S; if (!S) return;
      for (const l of lines) {
        const [x0, y0] = G.pts[l[0]], [x2, y2] = G.pts[l[2]];
        const len = Math.hypot(x2 - x0, y2 - y0) + PG.piece * 0.9;
        const w = (len / N) * S, h = S * BAR_T;
        const b = mk("div", P + "bar", dom.board);
        let svg = ""; try { svg = has("mill-bar") ? art.svg("mill-bar") : ""; } catch { svg = ""; }
        b.innerHTML = (svg || FB["mill-bar"]).replace("<svg ", '<svg preserveAspectRatio="none" ');
        const cx = ((x0 + x2) / 2 / N) * S, cy = ((y0 + y2) / 2 / N) * S;
        b.style.cssText = `width:${w}px;height:${h}px;left:${cx - w / 2}px;top:${cy - h / 2}px;transform:rotate(${x0 === x2 ? 90 : 0}deg)`;
      }
      if (lines.length) later(() => dom.board.querySelectorAll("." + P + "bar").forEach((b) => b.remove()), BAR_MS);
    }

    // ---- layout ------------------------------------------------------------------------------------------------
    function layout() {
      const W = page.clientWidth, H = page.clientHeight;
      if (!W || !H) return;
      // the ground covers the page, its foot kept in view; the verse border is where the art puts it
      const k = Math.max(W / GROUND.w, H / GROUND.h), gw = GROUND.w * k, gh = GROUND.h * k;
      const ox = (W - gw) / 2, oy = H - gh;
      page.style.backgroundSize = `${gw}px ${gh}px`;
      page.style.backgroundPosition = `${ox}px ${oy}px`;
      const vx0 = Math.max(10, ox + GROUND.bx * k), vx1 = Math.min(W - 10, ox + (GROUND.bx + GROUND.bw) * k);
      const vy = oy + GROUND.by * k, vh = GROUND.bh * k;
      dom.verse.style.cssText = `left:${vx0}px;top:${vy}px;width:${vx1 - vx0}px;height:${vh}px`;
      const bandH = band.offsetHeight || 46;
      body.style.top = `${bandH}px`; body.style.bottom = `${Math.max(0, H - vy + 4)}px`;
      const wide = W >= 760;
      page.style.setProperty("--hw", `${wide ? clamp(W * 0.2, 170, 280) : clamp(W * 0.32, 104, 150)}px`);
      page.style.setProperty("--sw", `${wide ? clamp(W * 0.24, 200, 330) : 400}px`);
      page.style.setProperty("--bw", `${wide ? clamp(W * 0.11, 90, 150) : clamp(W * 0.16, 50, 76)}px`);
      page.style.setProperty("--lpw", `${wide ? clamp(W * 0.1, 90, 140) : clamp(W * 0.14, 44, 64)}px`);
      page.style.setProperty("--sp", `${wide ? 26 : clamp(W * 0.055, 16, 24)}px`);
      dom.bowl.style.display = !wide && H < 640 ? "none" : "";
      // the board: the largest square its cell allows
      const cw = dom.cell.clientWidth, ch = dom.cell.clientHeight;
      let S = Math.floor(Math.min(cw, ch));
      if (wide) S = Math.floor(Math.min(ch, W - 2 * 210 - 2 * 18 - 36));
      S = Math.max(160, S);
      dom.board.style.width = dom.board.style.height = `${S}px`;
      M.S = S;
      if (dom.signText.textContent) fit(dom.signText, "--sf", 9);
      if (dom.verse.textContent) fit(dom.verse, "--vf", 10);
    }

    // ---- input --------------------------------------------------------------------------------------------------
    function hit(x, y) {
      const r = dom.board.getBoundingClientRect(); if (!r.width) return null;
      const bx = ((x - r.left) / r.width) * N, by = ((y - r.top) / r.height) * N;
      let best = null, bd = 1e9;
      G.pts.forEach(([px, py], i) => { const d = Math.hypot(px - bx, py - by); if (d < bd) { bd = d; best = i; } });
      return bd <= Math.max(PG.piece * 0.62, 46) ? best : null;
    }
    on(dom.board, "pointerdown", (e) => {
      if (mode !== "play" || (e.button != null && e.button > 0) || drag) return;
      const p = hit(e.clientX, e.clientY); if (p == null) return;
      e.preventDefault();
      drag = { p, sx: e.clientX, sy: e.clientY, moved: false, pid: e.pointerId, ghost: null };
      try { dom.board.setPointerCapture(e.pointerId); } catch { /* none */ }
      cursor = p; roving();
    });
    on(dom.board, "pointermove", (e) => {
      if (!drag || e.pointerId !== drag.pid) return;
      const canDrag = !pending && !placing("h") && board[drag.p] === "h" && legalFrom(drag.p).length;
      if (!drag.moved && canDrag && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 8) {
        drag.moved = true; sel = drag.p; draw();
        const sz = ptEls[drag.p].el.getBoundingClientRect().width;
        const g = mk("div", P + "drag", page); g.style.width = g.style.height = `${sz}px`;
        artEl("mill-piece-hers", g, ""); drag.ghost = g; drag.sz = sz;
        ptEls[drag.p].pc.style.opacity = "0.3";
      }
      if (drag.moved && drag.ghost) drag.ghost.style.transform = `translate(${e.clientX - drag.sz / 2}px,${e.clientY - drag.sz / 2}px)`;
    });
    const endDrag = (e, cancel) => {
      if (!drag || e.pointerId !== drag.pid) return;
      const d = drag; drag = null;
      try { dom.board.releasePointerCapture(d.pid); } catch { /* none */ }
      if (d.ghost) d.ghost.remove();
      if (ptEls[d.p]) ptEls[d.p].pc.style.opacity = "";
      if (cancel) { draw(); return; }
      if (d.moved) {
        const q = hit(e.clientX, e.clientY);
        if (q != null && q !== d.p) tap(q); else draw();
      } else tap(d.p);
    };
    on(dom.board, "pointerup", (e) => endDrag(e, false));
    on(dom.board, "pointercancel", (e) => endDrag(e, true));

    function tap(p) {
      if (mode !== "play" || turn !== "h") return;
      cursor = p; roving();
      if (pending === "h") {
        if (board[p] !== "g") { flash("Lift one of his men: the marked ones."); return; }
        if (!removable(board, "g").includes(p)) { flash("That man is in a mill. Lift one that is not."); return; }
        lift(p, "h"); return;
      }
      if (placing("h")) {
        if (board[p]) { flash("That boss is taken."); return; }
        play({ from: -1, to: p }, "h"); return;
      }
      if (sel == null) {
        if (board[p] === "h") {
          if (!legalFrom(p).length) { flash("That man has nowhere to go."); return; }
          sel = p; msg = ""; draw(); return;
        }
        if (board[p] === "g") { flash("That is his man. Pick one of yours."); return; }
        flash("Pick one of your men first."); return;
      }
      if (p === sel) { sel = null; draw(); return; }
      if (board[p] === "h") { if (legalFrom(p).length) { sel = p; msg = ""; draw(); } else flash("That man has nowhere to go."); return; }
      if (board[p]) { flash("That boss is taken."); return; }
      if (!legalFrom(sel).includes(p)) { flash(flying(board, "h") ? "That boss is taken." : "Only along a line, to the next boss."); return; }
      play({ from: sel, to: p }, "h");
    }

    // a move by either side; a mill asks for a lift
    function play(m, s) {
      if (m.from >= 0) board[m.from] = null; else hand[s] -= 1;
      board[m.to] = s; sel = null; msg = "";
      lastMove = s === "g" ? m : null;
      if (s === "h") restHands();          // his hands stay up, signing, until she has read it and played
      const pe = ptEls[m.to]; draw();
      if (!RM && pe) { pe.el.classList.remove(P + "drop"); void pe.el.offsetWidth; pe.el.classList.add(P + "drop"); }
      const ls = millsAt(board, m.to);
      const bothLaid = !placing("h") && !placing("g");
      if (ls.length) {
        quiet = 0; bars(ls);
        if (s === "h") { if (count(board, "g")) { pending = "h"; restHands(); draw(); } else endTurn(s); }
        else {
          const text = credit("g");
          told.push(text); showSign(text);
          pending = "g"; draw();
          later(() => {
            if (dead) return;
            const q = ghostLift();
            if (q == null) { pending = null; endTurn("g"); return; }
            lift(q, "g");
          }, RM ? LIFT_MS : SIGN_MS);
        }
        return;
      }
      if (bothLaid && m.from >= 0) quiet += 1;
      endTurn(s);
    }
    function lift(p, s) {
      const pe = ptEls[p];
      const finish = () => {
        board[p] = null; pending = null;
        if (s === "h") { const v = credit("h"); said.push(v); showVerse(v); }
        draw(); endTurn(s);
      };
      if (s === "h") mode = "ghost";        // block taps while the man is lifted
      if (!RM && pe) { pe.el.classList.add(P + "lift"); later(() => { pe.el.classList.remove(P + "lift"); if (!dead) finish(); }, LIFT_MS); }
      else finish();
    }
    function endTurn(s) {
      const nx = other(s);
      const r = outcomeFor(nx);
      if (r) { over(r === "draw" ? "draw" : nx === "h" ? "lost" : "won"); return; }
      turn = nx;
      if (nx === "g") {
        mode = "ghost"; draw();
        later(() => {
          if (dead || mode !== "ghost") return;
          const m = ghostMove();
          if (!m) { over("won"); return; }
          play(m, "g");
        }, RM ? Math.round(GHOST_MS / 3) : GHOST_MS);
      } else {
        mode = "play";
        draw();
      }
    }

    // ---- pages ------------------------------------------------------------------------------------------------------
    function beginPage(i) {
      pi = i; PG = PAGES[i]; G = geometry(PG.squares);
      rec = { g: 0, k: 0, bal: 0 };
      board = G.pts.map(() => null); hand = { h: PG.men, g: PG.men };
      turn = "h"; pending = null; sel = null; cursor = 0; quiet = 0; lastMove = null; msg = ""; told = []; said = [];
      dom.no.textContent = `${PG.place} · ${PG.name}`;
      dom.sign.classList.remove(P + "on"); dom.signText.textContent = ""; restHands();
      dom.verse.textContent = ""; dom.verse.classList.remove(P + "new");
      buildBoard();
      mode = "intro";
      layout(); draw();
      intro();
    }
    // a board's earlier writes are undone only once it is played again (not when the card is merely shown)
    function startPlay(kb) {
      undoPage(PG.n); rec = { g: 0, k: 0, bal: 0 }; mode = "play"; draw();
      if (kb) later(() => { if (!dead && ptEls[cursor]) ptEls[cursor].el.focus({ preventScroll: true }); }, 30);   // keyboard players land on the board
    }

    function card(label) {
      const ov = mk("div", P + "ov", page);
      const c = mk("div", P + "card", ov); c.setAttribute("role", "dialog"); c.setAttribute("aria-label", label);
      return { ov, c };
    }
    function howto(c) {
      const ul = mk("ul", null, c);
      for (const [a, b] of [
        ["Lay", "You lay first, then him, a man each turn: tap an empty boss."],
        ["Move", "When all are laid, drag one of your men along a line to the empty boss next to it, or tap it and then the boss." + (PG.fly ? " On this board a side down to three men may fly to any empty boss." : "")],
        ["Mill", "Three of one side in a row along a line. Whoever makes it lifts one of the other's men, never from a mill unless all are in mills. Tap one of his marked men to lift it."],
        ["Signs", "When he makes a mill his hands rise from the board's edge and sign one thing he remembers. When you make one, you say a line of scripture. You can play to win, or leave a line open so he can tell you more."],
        ["End", `Two men left, or no move, loses. ${DRAW_LIMIT} moves without a mill is a draw. Winning or losing changes nothing else.`],
        ["Keys", "Arrow keys move between bosses; Enter or Space plays there; Escape lets go of a man."],
      ]) { const li = mk("li", null, ul); mk("b", null, li, a); mk("span", null, li, b); }
    }
    function intro() {
      const { ov, c } = card(`The Mill, ${PG.place}`);
      mk("div", P + "kick", c, `${PG.place} · ${PG.where}`);
      mk("h2", null, c, PG.name);
      mk("p", null, c, PG.intro);
      if (sget("ghost.flask_true", false)) mk("p", null, c, "His flask was filled true at the spring. He breathes easy tonight, and his signs come readily.");
      if (pi === firstPage) howto(c);
      const bt = mk("div", P + "btns", c);
      const go = mk("button", P + "btn " + P + "go", bt, pi === firstPage ? `Start: ${PG.place.toLowerCase()}` : "Begin"); go.type = "button";
      on(go, "click", (e) => { ov.remove(); startPlay(e.detail === 0); });
      if (pi === 0 && firstPage === 0 && !results.length) {
        const b = mk("button", P + "btn", bt, `Start at ${PAGES[1].place.toLowerCase()}`); b.type = "button";
        on(b, "click", () => { ov.remove(); firstPage = 1; beginPage(1); });
      }
      later(() => { if (!dead) go.focus({ preventScroll: true }); }, 30);
    }
    on(dom.help, "click", () => {
      if (mode !== "play") { flash("Wait for his move."); return; }
      mode = "card";
      const { ov, c } = card("How to play");
      mk("div", P + "kick", c, "1D · Cast bronze with patina");
      mk("h2", null, c, "How to play"); howto(c);
      mk("p", null, c, "There is no failing. The board ends in a win, a loss or a draw, and he tells you what he tells you.");
      const bt = mk("div", P + "btns", c); const ok = mk("button", P + "btn " + P + "go", bt, "Back to the board"); ok.type = "button";
      on(ok, "click", () => { ov.remove(); mode = "play"; draw(); });
      later(() => { if (!dead) ok.focus({ preventScroll: true }); }, 30);
    });

    function over(result) {
      mode = "over"; sel = null; pending = null; restHands(); draw();
      results.push({ n: PG.n, result, g: rec.g, k: rec.k });
      lset("last", { page: PG.n, result });
      later(() => { if (!dead) afterBoard(result); }, RM ? 0 : 900);
    }
    function afterBoard(result) {
      const last = pi === PAGES.length - 1;
      const { ov, c } = card("The board is done");
      mk("div", P + "kick", c, `${PG.place} · ${PG.name}`);
      mk("h2", null, c, result === "won" ? "Her board" : result === "lost" ? "His board" : "A draw");
      mk("p", null, c, result === "won" ? "His men are down. He turns his hands over on the bench: well played." : result === "lost" ? "Her men are down. His hands rest on the bench a while." : `${DRAW_LIMIT} moves and no mill. The lamp is low; they leave the men where they stand.`);
      if (told.length) {
        mk("p", null, c, told.length === 1 ? "He signed one thing:" : `He signed ${told.length} things:`);
        const t = mk("div", P + "told", c); for (const s of told) mk("p", null, t, s);
      } else mk("p", null, c, "He signed nothing tonight.");
      if (said.length) {
        mk("p", null, c, said.length === 1 ? "She said one verse:" : `She said ${said.length} verses:`);
        const t = mk("div", P + "told " + P + "said", c); for (const s of said) mk("p", null, t, s);
      }
      const bt = mk("div", P + "btns", c);
      if (!last) {
        const nx = mk("button", P + "btn " + P + "go", bt, `Next: ${PAGES[pi + 1].place.toLowerCase()}`); nx.type = "button";
        on(nx, "click", () => { ov.remove(); beginPage(pi + 1); });
        later(() => { if (!dead) nx.focus({ preventScroll: true }); }, 30);
      } else {
        const fin = mk("button", P + "btn " + P + "go", bt, "Finish"); fin.type = "button";
        on(fin, "click", () => { ov.remove(); finish(); });
        later(() => { if (!dead) fin.focus({ preventScroll: true }); }, 30);
      }
    }
    function finish() {
      mode = "over";
      const lastR = results[results.length - 1];
      const g = results.reduce((a, r) => a + r.g, 0), k = results.reduce((a, r) => a + r.k, 0);
      const bits = results.map((r) => `${PAGES[r.n - 1].place}: ${r.result === "won" ? "she won" : r.result === "lost" ? "he won" : "a draw"}.`);
      bits.push(g ? `His hands signed ${g === 1 ? "one thing" : g + " things"} over the board.` : "His hands stayed at rest.");
      if (k) bits.push(`She said ${k === 1 ? "one verse" : k + " verses"} of scripture.`);
      api.end({ outcome: lastR && lastR.result === "won" ? "win" : "done", text: bits.join(" ") });
    }

    // ---- keys and sizing ------------------------------------------------------------------------------------------
    function stepCursor(dir) {
      const [cx, cy] = G.pts[cursor];
      let best = null, bs = 1e9;
      G.pts.forEach(([x, y], i) => {
        if (i === cursor) return;
        const dx = x - cx, dy = y - cy;
        const pri = dir === "r" ? dx : dir === "l" ? -dx : dir === "d" ? dy : -dy;
        const sec = dir === "r" || dir === "l" ? Math.abs(dy) : Math.abs(dx);
        if (pri <= 5) return;
        const s = pri + sec * 2.5;
        if (s < bs) { bs = s; best = i; }
      });
      if (best != null) { cursor = best; roving(); ptEls[cursor].el.focus({ preventScroll: true }); }
    }
    on(dom.board, "keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const dir = { ArrowRight: "r", ArrowLeft: "l", ArrowDown: "d", ArrowUp: "u" }[e.key];
      if (dir) { stepCursor(dir); e.preventDefault(); return; }
      if (e.key === "Escape" && sel != null && mode === "play") { sel = null; draw(); e.preventDefault(); }
      // Enter and Space reach a boss through its button's own click (detail 0)
    });
    let ro = null;
    if (typeof ResizeObserver !== "undefined") { ro = new ResizeObserver(() => { if (!dead) layout(); }); ro.observe(page); ro.observe(dom.cell); }
    else { on(window, "resize", () => { if (!dead) layout(); }); }

    page.__mill = {
      get mode() { return mode; }, get board() { return board.slice(); }, get hand() { return { ...hand }; }, get pending() { return pending; },
      get page() { return PG.n; }, get turn() { return turn; }, get quiet() { return quiet; }, get sel() { return sel; },
      points: () => ptEls.map((p) => { const r = p.el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }),
      adj: () => G.adj, lines: () => G.lines, legalFrom, removable: () => removable(board, "g"),
      results, told: () => told.slice(), said: () => said.slice(),
    };

    beginPage(0);

    return {
      unmount() {
        dead = true;
        timers.forEach(clearTimeout); timers.clear();
        if (ro) ro.disconnect();
        offs.forEach((f) => f()); offs.length = 0;
        root.innerHTML = "";
      },
    };
  },
};
