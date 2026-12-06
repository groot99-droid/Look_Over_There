// Dr. Tox: Altrulan / The Measure (1D, exact amounts with fixed vessels; DESIGN.md section 11, `g1_measure`;
// scenes s1_measure_1 and s1_measure_2). The core verb, Dose: a pilgrim's measure, four lulls, an invented unit.
// Slip-glazed terracotta: unmarked red clay vessels dipped in cream slip with sgraffito lines scratched through, an
// amber pour, tallies scratched into a slip band.
//
// Vessels of 3, 5 and 8 lulls (the cup, the jug, the jar), unmarked: the shape is the only mark, and the page never
// prints what is in them. FILL a vessel from the source; POUR one vessel into another until the receiver is full or
// the pourer is empty; pour into the target; pour to the earth. Every pour is scratched into the slip band as a tally,
// and every lull poured to the earth at the altar as a crossed tally.
//
// Two pages, one after the other (the intro's "start at the altar" begins at the second):
//   1 The spring (s1_measure_1): water only, nothing to waste. The cup and the jug; the Ghost's white flask has a glaze
//     line at seven lulls. Stopper it exactly at the line (ghost.flask_true) or not.
//   2 The altar (s1_measure_2): each adult kneels in turn, in the order they joined (5 + pilgrims.called). Measure four
//     lulls into the bowl (a bowl over four has its excess poured to the earth); or ASK, only a pilgrim whose crack she
//     heard on the Root-way (pilgrims.heard): Lucan, Zora and (if the keeper tells her keepers take none) Iskra keep
//     their crack and go up without the measure. Zora then asks for her brother's measure, four lulls into the altar's
//     basin. When the open store and the vessels together cannot make what is still needed, the Last Toad's seal is
//     shown: break it (six more; there will never be more) or send the pilgrim up without. Tove kneels with her father
//     and is given her rubbing, never the measure. Leftovers stay in the vessels and are carried to the next pilgrim;
//     at the end they are stoppered and carried home, still sacrament. Nothing returns to the Toad.
//
// Hints: after a minute on one target, the first pour of a waste-free solution is outlined in slip (`measure-hint`).
//
// Reads: pilgrims.called, pilgrims.heard, reese.hub_word (the greeting), readings.balance. Writes: ghost.flask_true;
// sacrament, measure.waste, measure.given, last_toad.opened, pilgrims.kept_cracks, pilgrims.unmeasured, zora.offering,
// readings.balance (+5 per kept crack, never past 60). A replay rewrites its ledgers and undoes its own earlier
// balance change first (measure.balance_added), so nothing is counted twice.
//
// Failure: none (DESIGN.md). The page ends `win` when nothing was poured to the earth, nobody who knelt was sent up
// without, and (if the spring was played) the flask was stoppered at its line; `done` otherwise.
//
// Art (games/dr-tox-altrulan/art/ASSET_MAP.md, "The Measure"): measure-floor-spring, -floor-altar, -vessel-3/5/8, -level,
// -flask, -flask-true, -bowl, -bowl-full, -basin, -toad-open, -toad-empty, -toad-last, -toad-last-broken, -pour-amber,
// -pour-water, -pour-earth, -slip-band, -tally, -tally-crossed, -hint. Shared: hud-sign (the Ghost's signs),
// hud-word-hope / hud-word-breath (the shrine's greeting). Contents are shown by clipping a level inside each shape,
// cut away. Every piece falls back to a plain shape drawn here when the bundle lacks it. No people are drawn: the
// pilgrims are their names and their wants.
//
// Quoted from the author's work, verbatim (dr-tox/source/Dr_Tox_Compiled_Bible_Obsidian.md, as DESIGN.md quotes it):
// "the water must be chemically pure" (Part VI, The Ghost / The Flaw); "he is the only person who can make more of it"
// (Part VI, Dr. Tox section 2). The keeper's line "Four for each, and nothing back to the Toad." and the Ghost's signs
// "again." and "pilgrims. bells." are DESIGN.md's own (added) sample lines. No real substance, amount or procedure
// appears: the lull is invented.
//
// Added for the game (not in DESIGN.md; the author approves or strikes): the flask holding eleven lulls to its neck;
// where the Ghost signs ("again." above the line, "pilgrims. bells." at it); the pilgrims' answers when asked (told as
// narration from their wants, section 6); a partly filled bowl waiting for the next pilgrim when one is sent up
// without; the open Toad shown as one jar; the win rule; every card's and caption's wording; the keyboard keys.

const P = "dta-ms-";
const CLAY = "#B5653A", CLAY_D = "#8E4A2C", SLIP = "#E9D9BC", AMBER = "#D99A2B", INK = "#2B261E", LIME = "#E8E0CF";
const MOUTH = "#5E2F1C", WATER = "#cfe0e2", GLAZE = "#7FA9D6";
const DISPLAY = "var(--g-display,'Marcellus SC','Trajan Pro',Georgia,serif)";
const BODY = "var(--g-body,'Spectral',Georgia,'Times New Roman',serif)";

const NEED = 4;                 // a pilgrim's measure, in lulls
const FLASK_LINE = 7, FLASK_CAP = 11;
const OPEN_STORE = 26, SEALED = 6;
const HINT_MS = 60000;
const BAL_MAX = 60;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// DESIGN.md section 6, in the order they joined; the called three follow from the first peal
const PILGRIMS = [
  { name: "Agathe Rowe", age: 74, born: "in the towers", want: "To climb to the shrine on her own feet", crack: "A chair that holds her; a clear line in her arm; a window onto a plain she was never let look down at", answer: "take", she: true },
  { name: "Bram Ilves", age: 36, born: "on the plinth", want: "That his daughter sees the halos", crack: "Wakes coughing, warm stale air on his face", answer: "take", tove: true },
  { name: "Lucan Hale", age: 55, born: "in the towers", want: "To be forgiven for something he cannot name", crack: "His own hands stamping forms, and a queue beyond glass", answer: "keep", why: "He keeps his crack: he wants to know what he did." },
  { name: "Zora Ilunga", age: 41, born: "on the plinth", want: "To bring her brother's name to the shrine", crack: "Floodlight white; a line of shields; her brother not coming home", answer: "keep", why: "She keeps her crack. It is her brother's face.", she: true, zora: true },
  { name: "Iskra Dahl", age: 23, born: "on the road, in the march's camp", want: "To become a keeper", crack: "A chant cut up by wind; a hand raised that nobody obeyed", answer: "iskra", she: true },
];
const CALLED = [
  { name: "Pim Vos", age: 61, born: "in the towers", want: "To hear the bells from the top", crack: "A face forty metres tall, kind, on a screen", answer: "take" },
  { name: "Linnet Corrie", age: 29, born: "on the plinth", want: "To sleep through one night", crack: "A copier's clatter", answer: "take", she: true },
  { name: "Mateus Lune", age: 47, born: "on the road", want: "Nothing; he came because the bells rang true", crack: "", answer: "take" },
];

// board coordinates (virtual px). L: landscape 1280 x 720; P: portrait 720 x 760.
const LAYOUT = {
  L: {
    W: 1280, H: 720,
    1: { floor: [0, 0, 1280, 720], src: [500, 30, 280, 300], tgt: [930, 60, 180, 270], v3: [180, 480, 200, 160], v5: [500, 400, 240, 240], earth: [880, 520, 260, 100] },
    2: { src: [40, 40, 260, 310], last: [980, 40, 260, 310], tgt: [480, 120, 320, 190], basin: [460, 130, 360, 160], v3: [80, 500, 200, 160], v5: [340, 420, 240, 240], v8: [630, 360, 280, 300], earth: [970, 560, 260, 100] },
  },
  P: {
    W: 720, H: 780,
    1: { floor: [-280, 0, 1280, 720], src: [220, 30, 280, 300], tgt: [520, 360, 180, 270], v3: [30, 440, 200, 160], v5: [260, 380, 240, 240], earth: [230, 650, 260, 100] },
    2: { src: [10, 10, 210, 251], last: [500, 10, 210, 251], tgt: [230, 80, 260, 154], basin: [220, 90, 280, 124], v3: [10, 400, 190, 152], v5: [210, 330, 220, 220], v8: [440, 290, 260, 279], earth: [230, 650, 260, 100] },
  },
};

const VESSELS = { v3: { cap: 3, id: "measure-vessel-3", name: "the cup", key: "1" }, v5: { cap: 5, id: "measure-vessel-5", name: "the jug", key: "2" }, v8: { cap: 8, id: "measure-vessel-8", name: "the jar", key: "3" } };

// ---- fallback drawings (used only when the art bundle lacks an id) -------------------------------------------
const NATIVE = {
  "measure-vessel-3": [200, 160, "M48,30 L152,30 L140,128 Q136,140 124,140 L76,140 Q64,140 60,128Z"],
  "measure-vessel-5": [240, 240, "M90,30 L142,30 L164,16 L154,40 C160,70 208,100 200,160 C194,200 170,220 150,220 L90,220 C70,220 46,200 40,160 C32,100 80,70 90,40Z"],
  "measure-vessel-8": [280, 300, "M96,20 L184,20 L180,44 C260,70 256,200 210,270 Q200,280 184,280 L96,280 Q80,280 70,270 C24,200 20,70 100,44Z"],
  "measure-flask": [180, 270, "M70,250 C30,236 22,170 40,130 C52,104 70,96 76,90 L76,40 L104,40 L104,90 C110,96 128,104 140,130 C158,170 150,236 110,250Z"],
  "measure-bowl": [320, 190, "M20,40 L300,40 Q300,150 160,170 Q20,150 20,40Z"],
  "measure-basin": [360, 160, "M10,40 L350,40 Q340,120 180,140 Q20,120 10,40Z"],
  "measure-toad-open": [260, 310, "M88,40 L172,40 L172,65 C254,80 246,240 190,290 L70,290 C14,240 6,80 88,65Z"],
};
NATIVE["measure-flask-true"] = NATIVE["measure-flask"];
NATIVE["measure-bowl-full"] = NATIVE["measure-bowl"];
NATIVE["measure-toad-empty"] = NATIVE["measure-toad-last"] = NATIVE["measure-toad-last-broken"] = NATIVE["measure-toad-open"];
NATIVE["measure-pour-water"] = NATIVE["measure-pour-amber"] = [160, 260, "M60,10 Q120,20 118,120 L112,250 L100,250 L104,120 Q100,40 60,24Z"];
NATIVE["measure-pour-earth"] = [260, 100, "M30,50 Q60,20 130,34 Q210,18 240,50 Q220,84 130,74 Q50,86 30,50Z"];
function fbSvg(id) {
  const n = NATIVE[id]; if (!n) return "";
  const [w, h, d] = n;
  const fill = /toad-(open|last)/.test(id) ? AMBER : /toad-empty|earth/.test(id) ? "#6f3a20" : /flask/.test(id) ? "#efe9dc" : /water/.test(id) ? WATER : /amber/.test(id) ? AMBER : SLIP;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><path d="${d}" fill="${fill}" stroke="${CLAY_D}" stroke-width="4"/>`;
  if (/flask/.test(id)) s += `<line x1="26" y1="150" x2="154" y2="150" stroke="${GLAZE}" stroke-width="4"/>`;
  if (/toad-last(?!-broken)/.test(id)) s += `<circle cx="${w / 2}" cy="40" r="36" fill="#a99e8a" stroke="#5a4636" stroke-width="3"/>`;
  return s + "</svg>";
}

function css() {
  return `
.${P}page{position:absolute;inset:0;display:flex;flex-direction:column;overflow:hidden;background:${INK};color:${INK};font-family:${BODY};-webkit-tap-highlight-color:transparent}
.${P}page *{box-sizing:border-box}
.${P}band{flex:0 0 auto;display:flex;align-items:center;gap:10px;padding:6px 12px;background:${CLAY};border-bottom:4px solid ${CLAY_D};color:${SLIP}}
.${P}band h1{margin:0;flex:1 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font:400 clamp(18px,4.2vw,30px) ${DISPLAY};letter-spacing:.08em}
.${P}no{flex:0 0 auto;border:2px solid ${SLIP};border-radius:3px;padding:1px 9px;font:400 clamp(12px,2.6vw,16px) ${DISPLAY};white-space:nowrap;letter-spacing:.06em}
.${P}help{flex:0 0 auto;width:34px;height:34px;border:2px solid ${SLIP};border-radius:50%;background:${CLAY_D};font:400 17px ${DISPLAY};cursor:pointer;padding:0;color:${SLIP}}
.${P}slip{flex:0 0 auto;position:relative;height:clamp(30px,5.4vh,48px);background-size:100% 100%;background-color:${SLIP};display:flex;align-items:center;justify-content:flex-start;gap:1px;padding:4px 14px;overflow:hidden;border-bottom:3px solid ${CLAY_D}}
.${P}slip img,.${P}slip span{height:72%;width:auto;flex:0 0 auto;display:block}
.${P}slip span.${P}tf{width:3px;background:${CLAY_D};border-radius:2px}
.${P}slip span.${P}tf.${P}x{width:12px;background:linear-gradient(60deg,transparent 44%,${CLAY_D} 45%,${CLAY_D} 55%,transparent 56%),linear-gradient(-60deg,transparent 44%,${CLAY_D} 45%,${CLAY_D} 55%,transparent 56%)}
.${P}slip .${P}gap{width:8px}
.${P}slip em{position:absolute;right:10px;top:50%;transform:translateY(-50%);font:italic 400 12px ${BODY};color:${CLAY_D};opacity:.85;white-space:nowrap;pointer-events:none}
.${P}body{position:relative;flex:1 1 auto;min-height:0;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto;grid-template-areas:"stage" "cap"}
.${P}stage{grid-area:stage;position:relative;min-height:0;overflow:hidden;background-color:${CLAY_D};background-size:cover;background-position:center}
.${P}board{position:absolute;left:0;top:0;transform-origin:0 0}
.${P}pc{position:absolute;padding:0;margin:0;border:0;background:transparent;cursor:pointer;touch-action:manipulation;display:block;-webkit-user-select:none;user-select:none;color:${SLIP}}
.${P}pc>svg{position:absolute;inset:0;width:100%;height:100%;display:block;overflow:visible;pointer-events:none}
.${P}pc>i{position:absolute;left:-30px;right:-30px;top:100%;margin-top:2px;text-align:center;font:400 24px ${DISPLAY};letter-spacing:.06em;font-style:normal;color:${SLIP};text-shadow:0 2px 0 rgba(43,38,30,.85),0 0 6px rgba(43,38,30,.7);pointer-events:none;white-space:nowrap}
.${P}pc:focus-visible{outline:5px dashed ${SLIP};outline-offset:8px}
.${P}pc.${P}sel::before{content:"";position:absolute;inset:-14px;border:6px solid ${AMBER};border-radius:24px;box-shadow:0 0 0 3px ${INK};pointer-events:none}
.${P}pc.${P}can::after{content:"";position:absolute;inset:-8px;border:4px dashed rgba(233,217,188,.75);border-radius:20px;pointer-events:none}
.${P}pc.${P}off{opacity:.45;cursor:default}
.${P}pc.${P}gone{display:none}
.${P}pc .${P}hint{position:absolute;left:50%;top:50%;width:130%;aspect-ratio:1;transform:translate(-50%,-50%);pointer-events:none;display:block}
.${P}pc.${P}tip .${P}hint{width:110%}
.${P}floor{position:absolute;display:block;pointer-events:none;border-radius:6px;box-shadow:0 6px 24px rgba(0,0,0,.35)}
.${P}pour{position:absolute;pointer-events:none;opacity:0;transition:opacity .25s}
.${P}pour.${P}on{opacity:1}
.${P}pour>*{width:100%;height:100%;display:block}
.${P}splash{animation:${P}splash .7s ease-out}
@keyframes ${P}splash{0%{transform:scale(.6);opacity:.3}60%{transform:scale(1.08)}100%{transform:none;opacity:1}}
.${P}cap{grid-area:cap;position:relative;min-width:0;background:${SLIP};border-top:4px solid ${CLAY_D};padding:8px 12px 10px;display:flex;flex-direction:column;gap:4px;max-height:46vh;overflow:auto}
.${P}cap .${P}kick{font:400 11px ${DISPLAY};letter-spacing:.14em;color:${CLAY_D};text-transform:uppercase}
.${P}cap h3{margin:0;font:400 clamp(17px,3.6vw,22px)/1.15 ${DISPLAY};letter-spacing:.04em}
.${P}cap p{margin:0;font-size:14px;line-height:1.35}
.${P}cap .${P}note{font-style:italic;color:${CLAY_D}}
.${P}cap .${P}msg{font-weight:600;color:${MOUTH}}
.${P}sign{position:relative;width:min(100%,380px);aspect-ratio:560/96;margin:2px 0}
.${P}sign img{position:absolute;inset:0;width:100%;height:100%}
.${P}sign b{position:absolute;left:22%;right:4%;top:0;bottom:0;display:flex;align-items:center;font:italic 400 clamp(13px,3.4vw,18px) ${BODY};color:${INK};text-transform:lowercase}
.${P}sign.${P}fbs{background:#dfe6e2;border:2px solid ${GLAZE};border-radius:6px}
.${P}act{display:flex;gap:8px;flex-wrap:wrap;margin-top:4px}
.${P}btn{font:400 14px ${DISPLAY};letter-spacing:.05em;border:2px solid ${CLAY_D};border-radius:4px;background:${LIME};color:${INK};padding:6px 12px;min-height:40px;cursor:pointer;box-shadow:0 3px 0 ${CLAY_D}}
.${P}btn:hover{background:#f4eddd}.${P}btn:active{transform:translateY(2px);box-shadow:0 1px 0 ${CLAY_D}}
.${P}btn:focus-visible,.${P}help:focus-visible{outline:3px dashed ${CLAY_D};outline-offset:3px}
.${P}btn.${P}go{background:${CLAY};color:${SLIP};border-color:${MOUTH};box-shadow:0 3px 0 ${MOUTH}}
.${P}btn[disabled]{opacity:.45;cursor:default}
.${P}file{font:400 12px ${BODY};color:${CLAY_D}}
.${P}ov{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(43,38,30,.78);overflow:auto}
.${P}card{width:min(560px,100%);max-height:100%;overflow:auto;background:${SLIP};border:3px solid ${CLAY_D};border-radius:6px;box-shadow:0 8px 0 ${CLAY_D};padding:14px 18px 16px}
.${P}card .${P}kick{font:400 11px ${DISPLAY};letter-spacing:.14em;color:${CLAY_D};text-transform:uppercase}
.${P}card h2{margin:2px 0 8px;font:400 clamp(22px,5vw,30px) ${DISPLAY};letter-spacing:.05em}
.${P}card p{margin:0 0 8px;font-size:14.5px;line-height:1.45}
.${P}card ul{margin:0 0 8px;padding:0;list-style:none}
.${P}card li{font-size:13.5px;line-height:1.4;margin:0 0 5px;display:flex;gap:8px}
.${P}card li b{flex:0 0 64px;font:400 13px ${DISPLAY};color:${CLAY_D};letter-spacing:.04em}
.${P}card blockquote{margin:0 0 10px;padding:6px 10px;border-left:5px solid ${AMBER};font:italic 400 16px/1.35 ${BODY}}
.${P}card blockquote cite{display:block;margin-top:3px;font:400 11px ${BODY};font-style:normal;opacity:.75}
.${P}card img.${P}word{display:block;width:150px;height:auto;margin:0 0 8px}
.${P}btns{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
@media (min-width:900px) and (min-height:520px){
.${P}body{grid-template-columns:minmax(0,1fr) 310px;grid-template-rows:minmax(0,1fr);grid-template-areas:"stage cap"}
.${P}cap{border-top:0;border-left:4px solid ${CLAY_D};max-height:none;padding:14px 16px;justify-content:flex-start}
.${P}cap p{font-size:14.5px}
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
    const svgText = (id) => { try { return has(id) ? art.svg(id) || "" : ""; } catch { return ""; } };
    const shared = api.shared || { get: (k, d) => d, set() {} };
    const sget = (k, d) => { try { const v = shared.get(k, d); return v === undefined || v === null ? d : v; } catch { return d; } };
    const sset = (k, v) => { try { shared.set(k, v); } catch { /* storage off */ } };
    const num = (k, d) => { const v = Number(sget(k, d)); return Number.isFinite(v) ? v : d; };

    const timers = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
    const offs = [];
    const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); offs.push(() => el.removeEventListener(ev, fn, opt)); };
    const mk = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
    let dead = false;
    let uid = 0;

    // ---- geometry of each shape (read from the art itself, so the level sits inside the drawn clay) ----------
    const geoCache = {};
    function geo(id) {
      if (geoCache[id]) return geoCache[id];
      const fb = NATIVE[id] || [100, 100, "M0,0 L100,0 L100,100 L0,100Z"];
      let w = fb[0], h = fb[1], d = fb[2], mouth = null;
      const s = svgText(id);
      if (s) {
        const vb = s.match(/viewBox="\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)"/);
        if (vb) { w = +vb[1]; h = +vb[2]; }
        const cp = s.match(/<clipPath[^>]*>\s*<path d="([^"]+)"/) || s.match(/<path d="([^"]+)"/);
        if (cp) d = cp[1];
        const el = s.match(/<ellipse cx="([\d.]+)" cy="([\d.]+)"/);
        if (el) mouth = +el[2];
      }
      const nums = (d.match(/-?\d+(\.\d+)?/g) || []).map(Number);
      let y0 = Infinity, y1 = -Infinity, x0 = Infinity, x1 = -Infinity;
      for (let i = 0; i + 1 < nums.length; i += 2) { x0 = Math.min(x0, nums[i]); x1 = Math.max(x1, nums[i]); y0 = Math.min(y0, nums[i + 1]); y1 = Math.max(y1, nums[i + 1]); }
      if (!Number.isFinite(y0)) { x0 = 0; x1 = w; y0 = 0; y1 = h; }
      return (geoCache[id] = { w, h, d, x0, x1, y0, y1, top: mouth != null ? mouth + 4 : y0 + (y1 - y0) * 0.08 });
    }

    // a piece's picture: the art, with what is in it cut away inside its own outline
    function pieceSvg(id, amt, cap, opt = {}) {
      const g = geo(id);
      const u = url(id);
      const cid = `${P}c${++uid}`;
      let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${g.w} ${g.h}" preserveAspectRatio="xMidYMid meet">`;
      s += u ? `<image href="${u}" x="0" y="0" width="${g.w}" height="${g.h}"/>` : (fbSvg(id).replace(/^<svg[^>]*>|<\/svg>$/g, ""));
      if (cap > 0) {
        const bottom = opt.bottom != null ? opt.bottom : g.y1 - 2;
        const top = opt.top != null ? opt.top : g.top;
        const f = clamp(amt / cap, 0, 1);
        const y = bottom - f * (bottom - top);
        s += `<defs><clipPath id="${cid}"><path d="${g.d}"/></clipPath></defs><g clip-path="url(#${cid})">`;
        if (opt.dark) {
          // an amber store: the empty part goes dark above the level
          s += `<rect x="0" y="${g.y0 - 2}" width="${g.w}" height="${Math.max(0, y - g.y0 + 2).toFixed(1)}" fill="${MOUTH}" opacity="0.72"/>`;
          if (amt > 0) s += `<rect x="0" y="${(y - 3).toFixed(1)}" width="${g.w}" height="5" fill="#f3d58a" opacity=".55"/>`;
        } else if (amt > 0) {
          const col = opt.water ? WATER : AMBER;
          s += `<rect x="0" y="${y.toFixed(1)}" width="${g.w}" height="${(g.h - y).toFixed(1)}" fill="${col}" opacity="${opt.water ? 0.78 : 0.86}"/>`;
          const lw = (g.x1 - g.x0) * 0.92, lx = (g.x0 + g.x1) / 2 - lw / 2;
          const lu = !opt.water && url("measure-level");
          if (lu) s += `<image href="${lu}" x="${lx.toFixed(1)}" y="${(y - lw * 0.125).toFixed(1)}" width="${lw.toFixed(1)}" height="${(lw * 0.25).toFixed(1)}" preserveAspectRatio="none"/>`;
          else s += `<ellipse cx="${((g.x0 + g.x1) / 2).toFixed(1)}" cy="${y.toFixed(1)}" rx="${(lw / 2).toFixed(1)}" ry="${(lw * 0.09).toFixed(1)}" fill="${opt.water ? "#e6f0f1" : "#f0bd55"}"/>`;
        }
        s += `</g>`;
        if (opt.line != null) s += `<line x1="${g.x0}" y1="${opt.line}" x2="${g.x1}" y2="${opt.line}" stroke="${GLAZE}" stroke-width="4"/>`;
      }
      return s + "</svg>";
    }

    // ---- the page's frame -------------------------------------------------------------------------------------
    const style = mk("style", null, root); style.textContent = css();
    const page = mk("div", P + "page", root);
    page.setAttribute("aria-label", "The Measure: unmarked vessels, and four lulls for each pilgrim");
    page.tabIndex = -1;
    const dom = {};
    const band = mk("div", P + "band", page);
    dom.title = mk("h1", null, band, "The Measure");
    dom.no = mk("div", P + "no", band, "I");
    dom.help = mk("button", P + "help", band, "?"); dom.help.type = "button"; dom.help.setAttribute("aria-label", "How to play");
    dom.slip = mk("div", P + "slip", page); dom.slip.setAttribute("aria-label", "The slip band: one tally for each pour");
    {
      // the blank slip band, stretched to the strip (its own aspect is wider than the strip)
      const t = svgText("measure-slip-band");
      if (t) { try { const u = URL.createObjectURL(new Blob([t.replace("<svg ", '<svg preserveAspectRatio="none" ')], { type: "image/svg+xml" })); dom.slip.style.backgroundImage = `url("${u}")`; offs.push(() => URL.revokeObjectURL(u)); } catch { /* none */ } }
    }
    const body = mk("div", P + "body", page);
    dom.stage = mk("div", P + "stage", body);
    dom.board = mk("div", P + "board", dom.stage);
    dom.cap = mk("div", P + "cap", body); dom.cap.setAttribute("aria-live", "polite");

    // ---- state ------------------------------------------------------------------------------------------------
    let pg = 1, firstPage = 1, orient = "L";
    let mode = "intro";            // intro | play | card | over
    let phase = "measure";         // page 2: measure | offer | basin | seal | short | ask
    const v = { v3: 0, v5: 0, v8: 0 };
    let sel = null;                // "src" | "last" | "v3" | "v5" | "v8" | "tgt"
    let flask = 0;
    let store = { open: OPEN_STORE, last: SEALED, broken: false };
    let bowl = 0, basin = 0;
    let tallies = [];              // "t" a pour, "x" a lull to the earth
    let waste = 0;
    const res = { given: [], kept: [], unmeasured: [], offering: false, flaskTrue: null, played1: false, asked: {}, toldIskra: false };
    let queue = [], qi = 0, cur = null;
    let hintTimer = null, hintMove = null, msg = "", sign = "";
    const pieces = {};

    const hubWord = () => String(sget("reese.hub_word", "silent"));
    const called = () => clamp(Math.round(num("pilgrims.called", 0)), 0, 3);
    function heardSet() {
      const h = sget("pilgrims.heard", []);
      const out = new Set();
      if (Array.isArray(h)) for (const e of h) {
        const n = typeof e === "string" ? e : e && (e.name || e.pilgrim || "");
        if (n) out.add(String(n).trim().split(/\s+/)[0].toLowerCase());
      }
      return out;
    }
    const first = (p) => p.name.split(" ")[0];
    const pr = (p) => (p.she ? "she" : "he"), Pr = (p) => (p.she ? "She" : "He");

    // ---- the pieces on the board ------------------------------------------------------------------------------
    function piece(key, label) {
      const b = mk("button", P + "pc", dom.board); b.type = "button"; b.dataset.k = key;
      mk("span", null, b);
      if (label) mk("i", null, b, label);
      on(b, "click", () => tap(key));
      pieces[key] = b;
      return b;
    }
    function buildBoard() {
      dom.board.innerHTML = ""; dom.floor = null; for (const k of Object.keys(pieces)) delete pieces[k];
      if (pg === 1) {
        const fu = url("measure-floor-spring");
        if (fu) { dom.floor = mk("img", P + "floor", dom.board); dom.floor.src = fu; dom.floor.alt = ""; } else dom.floor = null;
        piece("src", "the spring");
        piece("tgt", "his flask");
        piece("v3", "the cup"); piece("v5", "the jug");
        piece("earth", "the earth");
      } else {
        piece("src", "the Toad");
        piece("tgt", "the bowl");
        piece("v3", "the cup"); piece("v5", "the jug"); piece("v8", "the jar");
        piece("earth", "the earth");
        piece("last", "the Last Toad");
      }
      dom.pour = mk("div", P + "pour", dom.board);
      layout();
    }

    function layout() {
      const W = dom.stage.clientWidth, H = dom.stage.clientHeight;
      if (!W || !H) return;
      orient = W / H < 1.15 ? "P" : "L";
      const Lo = LAYOUT[orient], spec = Lo[pg];
      const pad = 10;
      const k = Math.min((W - 2 * pad) / Lo.W, (H - 2 * pad - 14) / (Lo.H + 30));
      dom.board.style.width = `${Lo.W}px`; dom.board.style.height = `${Lo.H}px`;
      dom.board.style.transform = `translate(${((W - Lo.W * k) / 2).toFixed(1)}px,${Math.max(pad, (H - (Lo.H + 30) * k) / 2).toFixed(1)}px) scale(${k.toFixed(4)})`;
      for (const [key, b] of Object.entries(pieces)) {
        const r = key === "tgt" && pg === 2 && (phase === "basin") ? spec.basin : spec[key];
        if (!r) continue;
        b.style.left = `${r[0]}px`; b.style.top = `${r[1]}px`; b.style.width = `${r[2]}px`; b.style.height = `${r[3]}px`;
      }
      if (pg === 1 && dom.floor) { const r = spec.floor; Object.assign(dom.floor.style, { left: `${r[0]}px`, top: `${r[1]}px`, width: `${r[2]}px`, height: `${r[3]}px` }); }
      const floor = pg === 2 ? url("measure-floor-altar") : "";
      dom.stage.style.backgroundImage = floor ? `url("${floor}")` : "";
    }

    // ---- drawing the pieces -----------------------------------------------------------------------------------
    function draw() {
      const p = pieces;
      if (pg === 1) {
        p.src.firstChild.innerHTML = dom.floor ? "" : pieceSvg("measure-pour-water", 0, 0);
        p.src.setAttribute("aria-label", "The spring: fill a vessel");
        const exact = flask === FLASK_LINE;
        p.tgt.firstChild.innerHTML = pieceSvg(exact && has("measure-flask-true") ? "measure-flask-true" : "measure-flask", exact && has("measure-flask-true") ? 0 : flask, exact && has("measure-flask-true") ? 0 : FLASK_CAP, { water: true, bottom: 250, top: 250 - 100 * FLASK_CAP / FLASK_LINE, line: 150 });
        p.tgt.setAttribute("aria-label", `The Ghost's flask, ${flask === 0 ? "empty" : flask === FLASK_LINE ? "at its glaze line" : flask > FLASK_LINE ? "above its glaze line" : "below its glaze line"}`);
      } else {
        const openId = store.open > 0 ? "measure-toad-open" : (has("measure-toad-empty") ? "measure-toad-empty" : "measure-toad-open");
        p.src.firstChild.innerHTML = store.open > 0 || openId === "measure-toad-open" ? pieceSvg(openId, store.open, OPEN_STORE, { dark: true }) : pieceSvg(openId, 0, 0);
        p.src.setAttribute("aria-label", store.open > 0 ? "The open Toad: fill a vessel from it" : "The open Toad, spent");
        p.src.classList.toggle(P + "off", store.open <= 0);
        const lastId = store.broken ? "measure-toad-last-broken" : "measure-toad-last";
        p.last.firstChild.innerHTML = store.broken ? pieceSvg(lastId, store.last, SEALED, { dark: true }) : pieceSvg(lastId, 0, 0);
        p.last.setAttribute("aria-label", store.broken ? (store.last > 0 ? "The Last Toad, its seal broken: fill a vessel from it" : "The Last Toad, spent") : "The Last Toad, under its seal");
        p.last.classList.toggle(P + "off", store.broken && store.last <= 0);
        if (phase === "basin") {
          p.tgt.firstChild.innerHTML = pieceSvg("measure-basin", basin, NEED);
          p.tgt.querySelector("i") && (p.tgt.querySelector("i").textContent = "the altar's basin");
          p.tgt.setAttribute("aria-label", `The altar's basin, for Zora's brother${basin ? "" : ", empty"}`);
        } else {
          const full = bowl >= NEED && has("measure-bowl-full");
          p.tgt.firstChild.innerHTML = full ? pieceSvg("measure-bowl-full", 0, 0) : pieceSvg("measure-bowl", bowl, NEED, { top: 44, bottom: 168 });
          p.tgt.querySelector("i") && (p.tgt.querySelector("i").textContent = cur ? `${first(cur)}'s bowl` : "the bowl");
          p.tgt.setAttribute("aria-label", `The pilgrim's bowl${bowl ? "" : ", empty"}`);
        }
      }
      for (const key of Object.keys(VESSELS)) {
        if (!p[key]) continue;
        const V = VESSELS[key];
        p[key].firstChild.innerHTML = pieceSvg(V.id, v[key], V.cap, { water: pg === 1 });
        // unmarked: the page never prints the amount; a screen reader hears it, as a careful eye would see it
        p[key].setAttribute("aria-label", `${V.name}, ${v[key] === 0 ? "empty" : v[key] === V.cap ? "full" : `${v[key]} of ${V.cap} lulls`}. Key ${V.key}.`);
      }
      p.earth.firstChild.innerHTML = has("measure-pour-earth") ? pieceSvg("measure-pour-earth", 0, 0) : `<svg viewBox="0 0 260 100"><ellipse cx="130" cy="55" rx="110" ry="30" fill="#6f3a20"/></svg>`;
      p.earth.setAttribute("aria-label", "The earth: pour a vessel out");
      mark();
    }

    function canTarget(key) {
      if (mode !== "play" || !sel) return false;
      if (sel === "src" || sel === "last") return key in VESSELS && v[key] < VESSELS[key].cap;
      if (sel === "tgt") return key === "earth";
      if (sel in VESSELS) return (key in VESSELS && key !== sel && v[key] < VESSELS[key].cap) || key === "earth" || (key === "tgt" && tgtOpen());
      return false;
    }
    function tgtOpen() { return pg === 1 ? flask < FLASK_CAP : (phase === "measure" || phase === "basin"); }
    function mark() {
      for (const [key, b] of Object.entries(pieces)) {
        b.classList.toggle(P + "sel", sel === key);
        b.classList.toggle(P + "can", canTarget(key));
        b.setAttribute("aria-pressed", sel === key ? "true" : "false");
        const h = b.querySelector("." + P + "hint");
        const want = hintMove && (hintMove.from === key || hintMove.to === key);
        if (want && !h) {
          const u = url("measure-hint");
          const el = u ? mk("img", P + "hint", b) : mk("span", P + "hint", b);
          if (u) { el.src = u; el.alt = ""; } else { el.style.border = `5px dotted ${SLIP}`; el.style.borderRadius = "50%"; }
          b.classList.toggle(P + "tip", hintMove.to === key);
        } else if (!want && h) h.remove();
      }
    }

    // ---- tallies in the slip band -----------------------------------------------------------------------------
    function drawSlip() {
      dom.slip.innerHTML = "";
      const tu = url("measure-tally"), xu = url("measure-tally-crossed");
      let run = 0;
      for (const t of tallies) {
        if (t === "t") { if (tu) { const i = mk("img", null, dom.slip); i.src = tu; i.alt = ""; } else mk("span", P + "tf", dom.slip); if (++run % 5 === 0) mk("span", P + "gap", dom.slip); }
        else { if (xu) { const i = mk("img", null, dom.slip); i.src = xu; i.alt = ""; } else mk("span", P + "tf " + P + "x", dom.slip); }
      }
      if (!tallies.length) mk("em", null, dom.slip, "a tally for every pour");
      // keep the newest in view
      dom.slip.scrollLeft = dom.slip.scrollWidth;
      const over = dom.slip.scrollWidth - dom.slip.clientWidth;
      if (over > 0) { const kids = [...dom.slip.children]; let i = 0; while (dom.slip.scrollWidth > dom.slip.clientWidth && i < kids.length) kids[i++].remove(); }
    }

    // ---- pours ------------------------------------------------------------------------------------------------
    function pourFx(toKey, water) {
      if (RM || !pieces[toKey]) return;
      const b = pieces[toKey];
      const id = water ? "measure-pour-water" : "measure-pour-amber";
      const w = Math.min(120, parseFloat(b.style.width) * 0.5), h = w * 260 / 160;
      dom.pour.innerHTML = pieceSvg(id, 0, 0);
      Object.assign(dom.pour.style, { left: `${parseFloat(b.style.left) + parseFloat(b.style.width) / 2 - w * 0.75}px`, top: `${parseFloat(b.style.top) - h * 0.75}px`, width: `${w}px`, height: `${h}px` });
      dom.pour.classList.add(P + "on");
      later(() => dom.pour.classList.remove(P + "on"), 520);
    }
    function splash() {
      if (RM || !pieces.earth) return;
      const e = pieces.earth; e.classList.remove(P + "splash"); void e.offsetWidth; e.classList.add(P + "splash");
    }
    const water = () => pg === 1;

    function tap(key) {
      if (mode !== "play") return;
      msg = "";
      if (key === "earth") {
        if (!sel) return say("Choose a vessel first, then the earth.");
        if (sel === "src" || sel === "last") return say(pg === 1 ? "Fill a vessel from the spring first." : "Nothing is poured from the Toad but into a vessel.");
        return pourEarth(sel);
      }
      if (key === "src" || key === "last") {
        if (sel && sel in VESSELS) return say(pg === 1 ? "The spring only gives. Pour it to the earth instead." : "Nothing returns to the Toad.");
        if (sel === "tgt") return say("Pour the flask to the earth, or keep it.");
        if (key === "last" && !store.broken) return say("The Last Toad is under its seal.");
        if (pg === 2 && (key === "src" ? store.open : store.last) <= 0) return say(key === "src" ? "The open Toad is spent." : "The Last Toad is spent.");
        sel = sel === key ? null : key; mark(); return;
      }
      if (key === "tgt") {
        if (sel && sel in VESSELS) return pourTarget(sel);
        if (sel === "src" || sel === "last") return say(pg === 1 ? "Fill a vessel first; the flask takes from a vessel." : "Fill a vessel first; the bowl takes from a vessel.");
        if (pg === 1) { if (flask > 0) { sel = sel === "tgt" ? null : "tgt"; mark(); } else say("The flask is empty."); return; }
        if (!tgtOpen()) return say("The bowl waits.");
        return say("Choose a vessel to pour from.");
      }
      if (key in VESSELS) {
        if (sel === "src" || sel === "last") return fill(key, sel);
        if (sel === "tgt") return say("The flask is not poured into a vessel. Pour it to the earth, or keep it.");
        if (sel && sel in VESSELS && sel !== key) return pour(sel, key);
        if (sel === key) { sel = null; mark(); return; }
        if (v[key] === 0) { say(`${cap1(VESSELS[key].name)} is empty. Choose ${pg === 1 ? "the spring" : "the Toad"} to fill it.`); }
        sel = key; mark();
      }
    }
    const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);

    function fill(key, from) {
      const V = VESSELS[key];
      const room = V.cap - v[key];
      if (room <= 0) return say(`${cap1(V.name)} is full.`);
      let n = room;
      if (pg === 2) { const have = from === "last" ? store.last : store.open; n = Math.min(room, have); if (n <= 0) return say("It is spent."); if (from === "last") store.last -= n; else store.open -= n; }
      v[key] += n; tallies.push("t"); sel = null;
      pourFx(key, water());
      moved();
    }
    function pour(a, b) {
      const n = Math.min(v[a], VESSELS[b].cap - v[b]);
      if (v[a] === 0) { sel = b; mark(); return; }
      if (n <= 0) return say(`${cap1(VESSELS[b].name)} is full.`);
      v[a] -= n; v[b] += n; tallies.push("t"); sel = null;
      pourFx(b, water());
      moved();
    }
    function pourEarth(a) {
      if (a === "tgt") { flask = 0; sign = ""; tallies.push("t"); sel = null; splash(); moved(); return; }
      const n = v[a];
      if (!n) return say(`${cap1(VESSELS[a].name)} is empty.`);
      v[a] = 0; sel = null; splash();
      if (pg === 2) { waste += n; for (let i = 0; i < n; i++) tallies.push("x"); say(`${n} ${n === 1 ? "lull" : "lulls"} to the earth. ${n === 1 ? "It is" : "They are"} gone.`, true); }
      else tallies.push("t");
      moved();
    }
    function pourTarget(a) {
      const n = v[a];
      if (!n) return say(`${cap1(VESSELS[a].name)} is empty.`);
      if (pg === 1) {
        const m = Math.min(n, FLASK_CAP - flask);
        if (m <= 0) return say("The flask is full to its neck.");
        v[a] -= m; flask += m; tallies.push("t"); sel = null; pourFx("tgt", true);
        if (flask > FLASK_LINE) sign = "again.";
        moved(); return;
      }
      if (!tgtOpen()) return say("The bowl waits.");
      const isB = phase === "basin";
      const now = isB ? basin : bowl;
      v[a] = 0; tallies.push("t"); sel = null; pourFx("tgt", false);
      let over = Math.max(0, now + n - NEED);
      const into = n - over;
      if (isB) basin += into; else bowl += into;
      if (over) { waste += over; for (let i = 0; i < over; i++) tallies.push("x"); splash(); say(`Over four. ${over} ${over === 1 ? "lull" : "lulls"} poured to the earth.`, true); }
      moved();
    }

    function say(t, keep) { msg = t; if (!keep) { caption(); } }

    // after every move: redraw, check the target, check the store
    function moved() {
      drawSlip(); draw();
      clearHint(); armHint();
      if (pg === 2) {
        if (phase === "measure" && bowl >= NEED) { later(() => { if (!dead) giveBowl(); }, RM ? 0 : 450); mode = "card"; caption(); return; }
        if (phase === "basin" && basin >= NEED) { later(() => { if (!dead) offeringMade(); }, RM ? 0 : 450); mode = "card"; caption(); return; }
        checkShort();
      }
      caption();
    }

    // ---- what the store can still make --------------------------------------------------------------------------
    const inVessels = () => v.v3 + v.v5 + v.v8;
    const avail = () => store.open + (store.broken ? store.last : 0) + inVessels();
    function needLeft() { return phase === "basin" ? NEED - basin : NEED - bowl; }
    function checkShort() {
      if (phase !== "measure" && phase !== "basin") return;
      if (avail() >= needLeft()) return;
      phase = store.broken ? "short" : "seal";
      sel = null; clearHint();
    }

    // ---- hint: the first pour of a waste-free solution (breadth-first over the vessels and the store) ---------------
    function clearHint() { if (hintTimer) { clearTimeout(hintTimer); timers.delete(hintTimer); hintTimer = null; } if (hintMove) { hintMove = null; mark(); } }
    function armHint() {
      if (mode !== "play" && mode !== "card") return;
      hintTimer = later(() => { hintTimer = null; if (!dead && mode === "play") { hintMove = solve(); mark(); caption(); } }, HINT_MS);
    }
    function solve() {
      const keys = pg === 1 ? ["v3", "v5"] : ["v3", "v5", "v8"];
      const caps = keys.map((k) => VESSELS[k].cap);
      const isB = phase === "basin";
      const tcap = pg === 1 ? FLASK_CAP : NEED, goal = pg === 1 ? FLASK_LINE : NEED;
      const s0 = { vs: keys.map((k) => v[k]), t: pg === 1 ? flask : (isB ? basin : bowl), o: pg === 1 ? 99 : store.open, l: pg === 1 ? 0 : (store.broken ? store.last : 0) };
      if (pg === 2 && phase !== "measure" && phase !== "basin") return null;
      const enc = (s) => s.vs.join(",") + "|" + s.t + "|" + s.o + "|" + s.l;
      const seen = new Set([enc(s0)]);
      let q = [{ s: s0, m: null }];
      for (let depth = 0; depth < 14 && q.length; depth++) {
        const nq = [];
        for (const { s, m } of q) {
          if (s.t === goal) return m;
          const next = [];
          keys.forEach((k, i) => {
            if (s.vs[i] < caps[i]) {
              for (const src of pg === 1 ? ["src"] : ["src", "last"]) {
                const have = src === "src" ? s.o : s.l; if (have <= 0) continue;
                const n = Math.min(caps[i] - s.vs[i], have);
                const vs = s.vs.slice(); vs[i] += n;
                next.push([{ vs, t: s.t, o: src === "src" ? (pg === 1 ? 99 : s.o - n) : s.o, l: src === "last" ? s.l - n : s.l }, { from: src, to: k }]);
              }
            }
            if (s.vs[i] > 0) {
              keys.forEach((k2, j) => {
                if (j === i || s.vs[j] >= caps[j]) return;
                const n = Math.min(s.vs[i], caps[j] - s.vs[j]); const vs = s.vs.slice(); vs[i] -= n; vs[j] += n;
                next.push([{ vs, t: s.t, o: s.o, l: s.l }, { from: k, to: k2 }]);
              });
              if (pg === 1) {
                const n = Math.min(s.vs[i], tcap - s.t); if (n > 0) { const vs = s.vs.slice(); vs[i] -= n; next.push([{ vs, t: s.t + n, o: s.o, l: s.l }, { from: k, to: "tgt" }]); }
                const vs = s.vs.slice(); vs[i] = 0; next.push([{ vs, t: s.t, o: s.o, l: s.l }, { from: k, to: "earth" }]);   // water: no waste
              } else if (s.t + s.vs[i] <= tcap) {
                const vs = s.vs.slice(); vs[i] = 0; next.push([{ vs, t: s.t + s.vs[i], o: s.o, l: s.l }, { from: k, to: "tgt" }]);
              }
            }
          });
          if (pg === 1 && s.t > 0) next.push([{ vs: s.vs.slice(), t: 0, o: s.o, l: s.l }, { from: "tgt", to: "earth" }]);
          for (const [ns, mv] of next) { const e = enc(ns); if (seen.has(e)) continue; seen.add(e); nq.push({ s: ns, m: m || mv }); }
        }
        q = nq;
      }
      for (const { s, m } of q) if (s.t === goal) return m;
      return null;
    }

    // ---- the caption panel ----------------------------------------------------------------------------------------
    function btn(parent, label, fn, go) { const b = mk("button", P + "btn" + (go ? " " + P + "go" : ""), parent, label); b.type = "button"; on(b, "click", fn); return b; }
    function signEl(parent, text) {
      const u = url("hud-sign");
      const s = mk("div", P + "sign" + (u ? "" : " " + P + "fbs"), parent);
      if (u) { const i = mk("img", null, s); i.src = u; i.alt = ""; }
      mk("b", null, s, text);
      s.setAttribute("aria-label", `The Ghost signs: ${text}`);
      return s;
    }
    function caption() {
      const C = dom.cap; C.innerHTML = "";
      if (pg === 1) {
        mk("div", P + "kick", C, "I · The spring · the seventh year of the Breath");
        mk("h3", null, C, "The Ghost's flask");
        mk("p", null, C, "Fill it to the glaze line inside, seven lulls of water: no more and no less. The cup holds three, the jug five. Neither is marked.");
        if (sign) signEl(C, sign);
        if (msg) mk("p", P + "msg", C, msg);
        if (hintMove) mk("p", P + "note", C, "The slip trail outlines a first pour.");
        const a = mk("div", P + "act", C);
        btn(a, "Stopper the flask", () => stopperFlask(), true);
        return;
      }
      mk("div", P + "kick", C, `II · The altar · ${Math.min(qi + 1, queue.length)} of ${queue.length} kneeling`);
      if (!cur) { if (msg) mk("p", P + "msg", C, msg); return; }
      mk("h3", null, C, `${cur.name}, ${cur.age}`);
      mk("p", null, C, `Born ${cur.born}. Wants: ${lc(cur.want)}.`);
      if (cur.tove) mk("p", P + "note", C, "Tove, nine, kneels with her father. She is given a rubbing; never the measure.");
      const heard = heardSet().has(first(cur).toLowerCase());
      const a = document.createElement("div"); a.className = P + "act";
      const canAsk = heard && !res.asked[cur.name] && (phase === "measure" || phase === "seal" || phase === "short") && bowl === 0;
      if (phase === "measure") {
        mk("p", null, C, bowl ? "Four lulls into the bowl. Some are in it." : "Measure four lulls into the bowl.");
        if (canAsk) btn(a, "Ask: do you want to keep it?", () => ask());
      } else if (phase === "ask") {
        mk("p", null, C, `"Do you want to keep it?"`);
        mk("p", P + "note", C, `${Pr(cur)} has carried it up the Root-way: ${lc(cur.crack)}.`);
        mk("p", null, C, "Iskra wants to become a keeper. The keeper never takes the measure.");
        btn(a, "Tell her keepers take none", () => iskra(true), true);
        btn(a, "Say nothing", () => iskra(false));
      } else if (phase === "offer") {
        mk("p", null, C, "Zora asks for her brother's measure, to pour into the altar's basin for him.");
        btn(a, "Give it", () => { phase = "basin"; basinStart(); }, true);
        btn(a, "Not this year", () => phaseAfterBasin(false));
      } else if (phase === "basin") {
        mk("p", null, C, "Her brother's measure: four lulls into the altar's basin.");
        btn(a, "Take it back", () => { if (basin === 0) { phase = "offer"; layout(); draw(); caption(); } else say("What is in the basin is given."); });
      } else if (phase === "seal" || phase === "short") {
        mk("p", null, C, "The open store and the vessels together cannot make the next measure.");
        if (phase === "seal") {
          mk("p", P + "note", C, "The Last Toad stands apart under its corded seal. Six lulls. There will never be more.");
          btn(a, "Break the seal", () => breakSeal(), true);
        } else mk("p", P + "note", C, "The Last Toad is open, and it is not enough.");
        if (lastPhaseWasBasin) btn(a, "The basin waits: not this year", () => { lastPhaseWasBasin = false; phaseAfterBasin(false); });
        else btn(a, `Send ${first(cur)} up without`, () => sendWithout());
        if (canAsk && !lastPhaseWasBasin) btn(a, "Ask: do you want to keep it?", () => ask());
      }
      if (msg) mk("p", P + "msg", C, msg);
      if (hintMove && (phase === "measure" || phase === "basin")) mk("p", P + "note", C, "The slip trail outlines a first pour that wastes nothing.");
      if (a.childNodes.length) C.appendChild(a);
      mk("div", P + "file", C, fileLine());
    }
    const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);
    function fileLine() {
      const left = queue.slice(qi + 1).map(first);
      return left.length ? `Still to kneel: ${left.join(", ")}.` : "The last to kneel.";
    }

    // ---- page 1: the flask ------------------------------------------------------------------------------------------
    function stopperFlask() {
      if (mode !== "play") return;
      if (flask === 0) return say("The flask is empty.");
      mode = "card"; clearHint();
      const exact = flask === FLASK_LINE;
      res.flaskTrue = exact; res.played1 = true;
      sset("ghost.flask_true", exact);
      const { ov, c } = card("The flask, stoppered");
      mk("div", P + "kick", c, "I · The spring");
      mk("h2", null, c, exact ? "At the line" : flask > FLASK_LINE ? "Above the line" : "Below the line");
      if (exact) {
        mk("p", null, c, "The water stands at the glaze line, no more and no less. He will breathe easy on the road.");
        signEl(c, "pilgrims. bells.");
      } else if (flask > FLASK_LINE) {
        mk("p", null, c, "Above the line the water takes up the clay. She will top it up at the city's spring, and he will travel short of breath.");
      } else {
        mk("p", null, c, "Below the line he runs short. She will top it up at the city's spring, and he will travel short of breath.");
      }
      const q = mk("blockquote", null, c, "the water must be chemically pure"); mk("cite", null, q, "Bible, Part VI, The Ghost / The Flaw");
      const bt = mk("div", P + "btns", c);
      const nx = btn(bt, "Go up to the altar", () => { ov.remove(); beginPage(2); }, true);
      later(() => { if (!dead) nx.focus({ preventScroll: true }); }, 30);
      try { api.store.set("flask", flask); } catch { /* storage off */ }
    }

    // ---- page 2: the rite -------------------------------------------------------------------------------------------
    let lastPhaseWasBasin = false;
    function arrive() {
      cur = queue[qi] || null;
      if (!cur) { endRite(); return; }
      phase = "measure"; sel = null; msg = "";
      layout(); draw();
      checkShort();
      mode = "play";
      clearHint(); armHint();
      caption();
    }
    function next() {
      if (mode === "over" || !queue.length || qi >= queue.length) return;
      qi++; lastPhaseWasBasin = false;
      if (qi >= queue.length) { endRite(); return; }
      arrive();
    }
    function giveBowl() {
      res.given.push({ name: cur.name, want: cur.want });
      bowl = 0;
      afterPilgrim(`${cur.name} takes the measure and goes up into the cap, where the light is even.`);
    }
    function afterPilgrim(line) {
      msg = line;
      if (cur.zora) { phase = "offer"; mode = "play"; layout(); draw(); caption(); return; }
      mode = "play";
      flashNext(line);
    }
    // a short beat on the line, then the next pilgrim kneels
    function flashNext(line) {
      mode = "card"; phase = "done";
      draw();
      const C = dom.cap; C.innerHTML = "";
      mk("div", P + "kick", C, "II · The altar");
      mk("p", null, C, line);
      const a = mk("div", P + "act", C);
      const b = btn(a, qi + 1 < queue.length ? `Next: ${queue[qi + 1].name}` : "Close the rite", () => next(), true);
      later(() => { if (!dead && b.isConnected) b.focus({ preventScroll: true }); }, 30);
    }
    function ask() {
      if (mode !== "play") return;
      res.asked[cur.name] = true;
      if (cur.answer === "iskra") { phase = "ask"; caption(); return; }
      if (cur.answer === "keep") { keep(); return; }
      msg = `${cur.name} answers by ${cur.she ? "her" : "his"} want: ${lc(cur.want)}. ${Pr(cur)} will take the measure.`;
      phase = "measure"; checkShort(); caption();
    }
    function iskra(told) {
      res.toldIskra = told;
      if (told) { msg = "She keeps her crack."; keep(); return; }
      msg = "She will take the measure."; phase = "measure"; checkShort(); caption();
    }
    function keep() {
      res.kept.push({ name: cur.name, crack: cur.crack });
      const line = cur.why || `${cur.name} keeps ${cur.she ? "her" : "his"} crack and goes up without the measure.`;
      afterPilgrim(`${line} ${Pr(cur)} goes up without the measure. Four lulls stay in the store.`);
    }
    function sendWithout() {
      res.unmeasured.push({ name: cur.name, want: cur.want });
      afterPilgrim(`${cur.name} goes up without the measure. ${Pr(cur)} wanted: ${lc(cur.want)}.`);
    }
    function breakSeal() {
      store.broken = true; res.lastOpened = true; sel = null;
      const wasBasin = lastPhaseWasBasin; lastPhaseWasBasin = false;
      const { ov, c } = card("The Last Toad");
      mk("div", P + "kick", c, "II · The altar");
      mk("h2", null, c, "The seal is broken");
      mk("p", null, c, "Six lulls under the clay disc pressed with a toad. Nobody can make more.");
      const q = mk("blockquote", null, c, "he is the only person who can make more of it"); mk("cite", null, q, "Bible, Part VI, Dr. Tox, section 2");
      const bt = mk("div", P + "btns", c);
      mode = "card";
      const ok = btn(bt, "Go on", () => { ov.remove(); phase = wasBasin ? "basin" : "measure"; mode = "play"; layout(); draw(); checkShort(); armHint(); caption(); }, true);
      later(() => { if (!dead) ok.focus({ preventScroll: true }); }, 30);
      draw();
    }
    function basinStart() {
      basin = 0; sel = null; msg = ""; mode = "play";
      layout(); draw();
      if (avail() < NEED) { lastPhaseWasBasin = true; phase = store.broken ? "short" : "seal"; }
      clearHint(); armHint(); caption();
    }
    function offeringMade() {
      res.offering = true; basin = 0;
      phaseAfterBasin(true);
    }
    function phaseAfterBasin(made) {
      phase = "measure"; layout();
      flashNext(made ? "Her brother's measure is poured into the altar's basin for him." : "The basin stays dry this year.");
    }

    function endRite() {
      mode = "card"; cur = null; clearHint();
      const spent = res.given.length * NEED + (res.offering ? NEED : 0) + waste;
      const sacrament = clamp(OPEN_STORE + SEALED - spent, 0, OPEN_STORE + SEALED);
      const carried = inVessels() + bowl;
      // flags (a replay rewrites its own)
      sset("sacrament", sacrament);
      sset("measure.waste", waste);
      sset("measure.given", res.given.slice());
      sset("last_toad.opened", !!res.lastOpened);
      sset("pilgrims.kept_cracks", res.kept.slice());
      sset("pilgrims.unmeasured", res.unmeasured.slice());
      sset("zora.offering", !!res.offering);
      const prev = num("measure.balance_added", 0);
      const base = num("readings.balance", 10) - prev;
      const nb = clamp(base + res.kept.length * 5, 0, BAL_MAX);
      sset("readings.balance", nb);
      sset("measure.balance_added", nb - base);
      try { api.store.set("last", { given: res.given.length, kept: res.kept.length, unmeasured: res.unmeasured.length, waste, sacrament }); } catch { /* storage off */ }
      const { ov, c } = card("The rite is done");
      mk("div", P + "kick", c, "II · The altar");
      mk("h2", null, c, "Every pilgrim has knelt");
      const ul = mk("ul", null, c);
      const li = (a, b) => { const l = mk("li", null, ul); mk("b", null, l, a); mk("span", null, l, b); };
      li("Given", res.given.length ? res.given.map((g) => g.name).join(", ") : "Nobody.");
      if (res.kept.length) li("Kept", res.kept.map((g) => g.name).join(", ") + ": their cracks, carried up.");
      if (res.unmeasured.length) li("Without", res.unmeasured.map((g) => `${g.name} (${lc(g.want)})`).join("; "));
      if (res.offering) li("Basin", "Zora's brother's measure.");
      li("Earth", waste ? `${waste} ${waste === 1 ? "lull" : "lulls"} poured out.` : "Nothing poured out.");
      li("Seal", res.lastOpened ? "Broken." : "Whole.");
      if (sacrament <= 0) mk("p", null, c, "The store is spent: the open Toads, and the Last Toad under its broken seal.");
      else if (carried) mk("p", null, c, "What is left in the vessels is stoppered and carried home. It is still sacrament.");
      const bt = mk("div", P + "btns", c);
      const done = btn(bt, "Close the rite", () => { ov.remove(); finish(sacrament); }, true);
      later(() => { if (!dead) done.focus({ preventScroll: true }); }, 30);
    }

    function finish(sacrament) {
      mode = "over"; sel = null; mark();
      dom.cap.innerHTML = ""; mk("div", P + "kick", dom.cap, "II · The altar"); mk("h3", null, dom.cap, "The rite is done");
      mk("p", null, dom.cap, "What is left in the vessels is stoppered and carried home.");
      const win = waste === 0 && res.unmeasured.length === 0 && (!res.played1 || res.flaskTrue === true);
      const bits = [];
      if (res.played1) bits.push(res.flaskTrue ? "His flask was stoppered at its glaze line." : "His flask was stoppered off its line; he travels short of breath.");
      bits.push(`${res.given.length} ${res.given.length === 1 ? "pilgrim was" : "pilgrims were"} given the measure${res.kept.length ? `, and ${res.kept.length} kept ${res.kept.length === 1 ? "a crack" : "their cracks"}` : ""}.`);
      if (res.unmeasured.length) bits.push(`${res.unmeasured.map((g) => g.name).join(" and ")} went up without it.`);
      if (res.offering) bits.push("Zora's brother's measure is in the basin.");
      bits.push(waste ? `${waste} ${waste === 1 ? "lull" : "lulls"} went to the earth.` : "Nothing went to the earth.");
      bits.push(sacrament <= 0 ? "The store is spent. There will never be more." : res.lastOpened ? "The Last Toad's seal is broken." : "The Last Toad's seal is whole.");
      api.end({ outcome: win ? "win" : "done", text: bits.join(" ") });
    }

    // ---- cards ------------------------------------------------------------------------------------------------------
    function card(label) {
      const ov = mk("div", P + "ov", page);
      const c = mk("div", P + "card", ov); c.setAttribute("role", "dialog"); c.setAttribute("aria-label", label);
      return { ov, c };
    }
    function howto(c) {
      const ul = mk("ul", null, c);
      for (const [a, b] of [
        ["Fill", pg === 1 ? "Tap the spring, then a vessel." : "Tap the Toad, then a vessel. A vessel fills to its brim, or until the Toad is spent."],
        ["Pour", `Tap a vessel, then another vessel, ${pg === 1 ? "the flask" : "the bowl"}, or the earth. A pour stops when the receiver is full or the pourer is empty.`],
        ["Count", "The cup holds three lulls, the jug five, the jar eight. They are unmarked: keep count yourself."],
        pg === 1 ? ["Flask", "Seven lulls of water to the glaze line, then stopper it. Water poured out costs nothing."]
          : ["Exact", "A bowl takes four. Over four, the rest goes to the earth. Every lull to the earth is gone from the store: a crossed tally. Nothing returns to the Toad."],
        ["Keys", "1, 2, 3: the cup, the jug, the jar. T: the Toad (or the spring). B: the bowl (or flask). E: the earth. Esc puts it down. Tab and Enter work too."],
      ]) { const li = mk("li", null, ul); mk("b", null, li, a); mk("span", null, li, b); }
    }
    function intro() {
      mode = "intro";
      const { ov, c } = card(pg === 1 ? "The Measure, the spring" : "The Measure, the altar");
      if (pg === 1) {
        mk("div", P + "kick", c, "I · The spring in the cave");
        mk("h2", null, c, "The Ghost's flask");
        mk("p", null, c, "Before the road, the keeper fills the Ghost's white flask at the spring. There is a glaze line inside it, seven lulls of water. Above the line the water takes up the clay; below it he runs short.");
        const q = mk("blockquote", null, c, "the water must be chemically pure"); mk("cite", null, q, "Bible, Part VI, The Ghost / The Flaw");
      } else {
        mk("div", P + "kick", c, "II · The altar · the Light Bringer's shrine");
        mk("h2", null, c, "Four for each");
        const word = hubWord() === "hope" ? "hope" : "breath";
        const wu = url(`hud-word-${word}`);
        if (wu) { const i = mk("img", P + "word", c); i.src = wu; i.alt = word === "hope" ? "Hope." : "Breath."; }
        mk("p", null, c, `The keeper greets them: "${word === "hope" ? "Hope" : "Breath"}." ${queue.length} adults kneel in turn, in the order they joined. Each is given four lulls in a bowl. Tove, nine, kneels with her father and is never given the measure.`);
        mk("blockquote", null, c, "Four for each, and nothing back to the Toad.");
        const hs = queue.filter((p) => heardSet().has(first(p).toLowerCase()));
        mk("p", null, c, hs.length ? `On the Root-way she heard ${hs.map(first).join(", ")}. ${hs.length === 1 ? "That pilgrim" : "Those pilgrims"} can be asked whether they want to keep it.` : "She sat with nobody on the Root-way, so she asks nobody whether they want to keep it.");
        mk("p", null, c, "When the open Toad and the vessels cannot make the next measure, the Last Toad's seal is shown.");
      }
      if (pg === firstPage) howto(c);
      const bt = mk("div", P + "btns", c);
      const go = btn(bt, pg === 1 ? "Kneel at the spring" : "Begin the rite", () => { ov.remove(); start(); }, true);
      if (pg === 1 && firstPage === 1) btn(bt, "Start at the altar", () => { ov.remove(); firstPage = 2; beginPage(2); });
      later(() => { if (!dead) go.focus({ preventScroll: true }); }, 30);
    }
    function start() {
      if (pg === 1) { mode = "play"; draw(); clearHint(); armHint(); caption(); page.focus({ preventScroll: true }); }
      else { arrive(); page.focus({ preventScroll: true }); }
    }
    on(dom.help, "click", () => {
      if (mode === "over" || mode === "intro") return;
      const prev = mode; mode = "card";
      const { ov, c } = card("How to play");
      mk("div", P + "kick", c, "1D · Slip-glazed terracotta");
      mk("h2", null, c, "How to play"); howto(c);
      mk("p", null, c, "There is no failing. Every target has a way that wastes nothing, using what the last measure left in the vessels.");
      const bt = mk("div", P + "btns", c);
      const ok = btn(bt, "Back to the vessels", () => { ov.remove(); mode = prev; caption(); mark(); }, true);
      later(() => { if (!dead) ok.focus({ preventScroll: true }); }, 30);
    });

    // ---- building a page ------------------------------------------------------------------------------------------
    function beginPage(n) {
      pg = n; sel = null; msg = ""; sign = ""; clearHint();
      dom.no.textContent = n === 1 ? "I" : "II";
      v.v3 = 0; v.v5 = 0; v.v8 = 0;
      tallies = [];
      if (n === 1) { flask = 0; }
      else {
        store = { open: OPEN_STORE, last: SEALED, broken: false };
        bowl = 0; basin = 0; waste = 0; phase = "measure";
        res.given = []; res.kept = []; res.unmeasured = []; res.offering = false; res.asked = {}; res.lastOpened = false; res.toldIskra = false;
        queue = PILGRIMS.concat(CALLED.slice(0, called()));
        qi = 0; cur = null;
      }
      buildBoard(); drawSlip(); draw();
      dom.cap.innerHTML = "";
      intro();
    }

    // ---- keys and sizing -----------------------------------------------------------------------------------------
    on(page, "keydown", (e) => {
      if (mode !== "play" || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      let key = null;
      if (k === "1") key = "v3"; else if (k === "2") key = "v5"; else if (k === "3") key = pg === 2 ? "v8" : null;
      else if (k === "t" || k === "s") key = "src";
      else if (k === "l" && pg === 2) key = "last";
      else if (k === "b" || k === "f") key = "tgt";
      else if (k === "e") key = "earth";
      else if (k === "escape") { if (sel) { sel = null; mark(); e.preventDefault(); } return; }
      if (key && pieces[key]) { tap(key); e.preventDefault(); }
    });
    let ro = null;
    if (typeof ResizeObserver !== "undefined") { ro = new ResizeObserver(() => { if (!dead) { layout(); drawSlip(); } }); ro.observe(dom.stage); }
    else on(window, "resize", () => { if (!dead) layout(); });

    page.__measure = { get mode() { return mode; }, get phase() { return phase; }, get pg() { return pg; }, v, get bowl() { return bowl; }, get flask() { return flask; }, get store() { return store; }, get waste() { return waste; }, get cur() { return cur; }, res, solve };

    beginPage(1);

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
