// Dr. Tox: Altrulan, 2D mode A: Root-way (DESIGN.md section 10, `m2_rootway`).
// Carved stone frieze: a long limestone frieze in low relief read left to right; towers as carved pillars,
// vines carved as ropes that swell into bridges, the band in file, a meander border marking the way. A real
// side-scroll with three parallax layers (0.2, 0.5, 1.2 of the camera), climbing up and to the right in the
// second sequence.
//
// Two sequences, each cut to a few minutes:
//   s2_rootway_1  through the breathing city (chapter 3): five towers, three rests, level and forgiving.
//   s2_rootway_2  up the Mountain's face to the crown (chapter 4): four ledges, two rests, longer spans that
//                 climb, a ladder of roots, and Agathe's crossings, which ask for every brace.
//
// Rules (DESIGN.md section 10): the city breathes on a cycle, 6 seconds and steady if the first peal rang true,
// ragged (4 to 8 seconds) if not. On the in-breath the vines swell into bridges; on the out-breath they slacken
// into gaps. A pilgrim who reaches a gap waits on the ledge for the next in-breath; one caught on a span as it
// slackens holds on, and the vine catches them: nobody falls. Brace (plant her staff in a vine node) holds a span
// swollen one breath longer, and costs the keeper the time it takes: she cannot walk while she braces. A Still
// Mountain (switchboard.reach) has dry vines that never swell: the band goes in and up through its broken floors
// and over its dry span, a longer way. The Ghost goes ahead: his wet footprints on a span show the one that will
// swell next. Rests: sit, and when the band has gathered sit with one pilgrim and hear their crack (a wordless
// carved panel in the upper register), or press on. Slowness is the cost: the light moves, and a rest the band
// reaches after its hour is passed. No failure: the first sequence is won by reaching the market in daylight and
// ends "done" after dark; the second is won when Agathe reaches the crown on her own feet (every span she
// crossed held for her), and ends "done" when Bram carries her the last stretch.
//
// Shared flags (data/flags.json): reads pilgrims.adults, pilgrims.called, switchboard.reach, peal.true_1;
// writes pilgrims.heard (ledger of {name, crack}) and, in the second sequence, agathe.own_feet.
//
// Art (api.art, ASSET_MAP.md "Root-way"): the city and face layers, towers live and still, vine spans swollen,
// slack and dry, node brace, ledges, root ladder, crown, footprints, the keeper's three poses, the pilgrim
// glyphs, crack panels, breath panels, meander border and marker. Every id falls back to a carved shape drawn
// here when the bundle lacks it. No child is carved: Tove walks beside her father off the frieze's line.
//
// Lines: the pilgrims' names, ages, wants and cracks are DESIGN.md's (section 6, "The pilgrims"); the quoted
// line is the bible's (Part III, Architecture, by phase) as DESIGN.md quotes it. The sequence titles, the
// on-screen instructions, the hour of each rest and the end records are added for the module.

const P = "dta-rw-";
const STONE = "#E8E0CF", STONE2 = "#CFC4AE", STONE3 = "#A89C84", FIELD = "#D6CCB6", DEEP = "#BDB29A";
const INK = "#3a3224", AMBER = "#D99A2B", VINE = "#5F6B3A", MOSS = "#8C8F55";
const A = "rootway-";
const DRY = 0.4, VH = 720, FIG_H = 140, THR = 0.8, GAP = 58, GAP_Q = 28, GAP_SIT = 19, KEEPER_SP = 230;
const QUOTE = "the buildings breathe and regulate themselves";

// DESIGN.md section 6: the pilgrims, in file order behind the keeper. The called come in the order flags.json
// gives (Pim Vos, Linnet Corrie, Mateus Lune); Bram walks just ahead of Agathe, so he can carry her.
const BAND = [
  { name: "Iskra Dahl", age: 23, sp: 215, sprite: "a", panel: "chant", want: "to become a keeper", crack: "A chant cut up by wind; a hand raised that nobody obeyed" },
  { name: "Zora Ilunga", age: 41, sp: 200, sprite: "b", panel: "floodlight", want: "to bring her brother's name to the shrine", crack: "Floodlight white; a line of shields; her brother not coming home" },
  { name: "Lucan Hale", age: 55, sp: 180, sprite: "a", panel: "stamp", want: "to be forgiven for something he cannot name", crack: "His own hands stamping forms, and a queue beyond glass" },
  { name: "Pim Vos", age: 61, sp: 175, sprite: "b", panel: "blank", called: 1, want: "to hear the bells from the top", crack: "A face forty metres tall, kind, on a screen" },
  { name: "Linnet Corrie", age: 29, sp: 195, sprite: "a", panel: "blank", called: 2, want: "to sleep through one night", crack: "A copier's clatter" },
  { name: "Mateus Lune", age: 47, sp: 190, sprite: "b", panel: "blank", called: 3, want: "nothing; he came because the bells rang true", crack: "None he will tell" },
  { name: "Bram Ilves", age: 36, sp: 190, sprite: "b", panel: "cough", want: "that his daughter sees the halos", crack: "Wakes coughing, warm stale air on his face" },
  { name: "Agathe Rowe", age: 74, sp: 110, sprite: "slow", panel: "chair", want: "to climb to the shrine on her own feet", crack: "A chair that holds her; a clear line in her arm; a window onto a plain she was never let look down at" },
];

const LEVELS = [
  { id: "s2_rootway_1", n: 1, layer: "city", chapter: "Chapter III · The Breathing City", title: "Through the city",
    day: 230, spMul: 1,
    goal: "lead the band across five towers to the market before the light goes",
    scene: "The city's gate, its walls breathing. Between the towers the vines rise and fall with the city's breath. The band in file behind you; Tove walks beside her father, off the frieze's line." },
  { id: "s2_rootway_2", n: 2, layer: "face", chapter: "Chapter IV · The Mountain", title: "Up the Mountain's face",
    day: 210, spMul: 0.95,
    goal: "bring the band up the face to the broken crown; brace every span Agathe crosses",
    scene: "The nearest Glass Mountain's face: ledges of broken floors, spans of vine that climb between them, a ladder of roots. Agathe wants to reach the crown on her own feet." },
];

// the vine's carved rope in its own 420 x 240 box: it ties on at (10, 70) and (410, 70)
const CP = {
  swollen: [[10, 70], [120, 10], [300, 10], [410, 70]],
  slack: [[10, 70], [110, 220], [310, 220], [410, 70]],
  dry: [[10, 70], [90, 250], [330, 250], [410, 70]],
};
const HALF = { swollen: 17, slack: 9, dry: 5.5 };

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function bez(p, t) {
  const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [a * p[0][0] + b * p[1][0] + c * p[2][0] + d * p[3][0], a * p[0][1] + b * p[1][1] + c * p[2][1] + d * p[3][1]];
}
// one breath: rise, held swollen, fall, slack
function shape(p) { if (p < 0.2) return smooth(p / 0.2); if (p < 0.55) return 1; if (p < 0.7) return 1 - smooth((p - 0.55) / 0.15); return 0; }

export default {
  mount(root, api) {
    const RM = !!api.reducedMotion;
    const art = api.art || { has: () => false, img: () => Promise.resolve(null), url: () => "" };
    const shared = api.shared || { get: (k, d) => d, set() {} };
    const store = api.store || { get: (k, d) => d, set() {} };
    const listeners = [];
    const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); listeners.push([t, ev, fn, o]); };
    const timers = new Set();
    const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };
    let raf = 0, dead = false;

    // ---- flags read -----------------------------------------------------------------------------------
    const num = (k, d) => { const v = shared.get(k, d); return typeof v === "number" && isFinite(v) ? v : d; };
    const called = clamp(Math.round(num("pilgrims.called", 0)), 0, 3);
    const peal = String(shared.get("peal.true_1", "unrung"));
    const flags = {
      adults: clamp(Math.round(num("pilgrims.adults", 5 + called)), 5, 8),
      reach: clamp(Math.round(num("switchboard.reach", 5)), 0, 5),
      steady: peal === "course" || peal === "extent",
      peal,
    };
    const heardBefore = () => { const l = shared.get("pilgrims.heard", []); return Array.isArray(l) ? l : []; };
    const bandList = () => {
      const extra = flags.adults - 5;
      return BAND.filter((b) => !b.called || b.called <= extra);
    };

    // ---- DOM ------------------------------------------------------------------------------------------
    const wrap = document.createElement("div");
    wrap.className = P + "wrap";
    const css = document.createElement("style");
    css.textContent = `
.${P}wrap{position:absolute;inset:0;display:flex;flex-direction:column;background:${DEEP};color:${INK};font-family:Georgia,"Times New Roman",serif;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;overflow:hidden}
.${P}top{flex:0 0 auto;display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:6px 12px;background:${STONE2};border-bottom:4px solid ${STONE3};box-shadow:inset 0 -2px 0 ${STONE};font:600 12px Georgia,serif;letter-spacing:.14em;text-transform:uppercase;color:${INK}}
.${P}top span{white-space:nowrap}
.${P}top .${P}sp{flex:1}
.${P}top b{font-weight:700;letter-spacing:.08em}
.${P}panel{position:relative;flex:0 0 auto;width:100%;background:${FIELD};touch-action:none;cursor:pointer;overflow:hidden}
.${P}panel canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.${P}log{flex:1 1 auto;min-height:36px;overflow:hidden;padding:6px 12px;background:${STONE2};border-top:4px solid ${STONE3};font:15px/1.35 Georgia,serif}
.${P}log div{opacity:.6;font-style:italic;font-size:13px}
.${P}log div:first-child{opacity:1;font-style:normal;font-size:15px}
.${P}pad{flex:0 0 auto;display:flex;gap:6px;justify-content:center;flex-wrap:wrap;padding:6px 8px 8px;background:${STONE2}}
.${P}pad button{font:700 14px Georgia,serif;letter-spacing:.1em;text-transform:uppercase;color:${INK};background:${STONE};border:2px solid ${STONE3};border-radius:3px;box-shadow:inset -2px -3px 0 ${STONE3},inset 2px 2px 0 #fff8;min-width:56px;min-height:48px;padding:4px 10px;cursor:pointer;touch-action:none}
.${P}pad button small{display:block;font-size:10px;font-weight:400;letter-spacing:.04em;opacity:.7;text-transform:none}
.${P}pad button.down,.${P}pad button[aria-pressed=true]{background:${STONE3};color:${STONE};box-shadow:inset 2px 3px 0 ${INK}55}
.${P}pad button:disabled{opacity:.4;cursor:default}
.${P}pad button:focus-visible,.${P}ov button:focus-visible{outline:3px solid ${AMBER};outline-offset:2px}
.${P}pad i{width:8px}
.${P}ov{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(58,50,36,.55);overflow:auto}
.${P}ov[hidden]{display:none}
.${P}card{position:relative;max-width:660px;width:100%;box-sizing:border-box;margin:auto;background:${STONE};border:3px solid ${STONE3};border-radius:4px;box-shadow:inset -4px -5px 0 ${STONE2},inset 3px 3px 0 #fff9,6px 8px 0 rgba(58,50,36,.35);padding:18px 20px 16px}
.${P}kick{font:600 11px Georgia,serif;letter-spacing:.2em;text-transform:uppercase;opacity:.75}
.${P}card h2{margin:2px 0 8px;font:700 30px/1.05 Georgia,serif;letter-spacing:.12em;text-transform:uppercase;color:${INK};text-shadow:1px 1px 0 #fff,-1px -1px 0 ${STONE3}}
.${P}q{margin:0 0 8px;padding-left:10px;border-left:5px solid ${STONE3};font-style:italic;font-size:16px}
.${P}card p{margin:0 0 8px;font-size:15px;line-height:1.42}
.${P}keys{list-style:none;margin:0 0 10px;padding:0;display:grid;gap:5px;font-size:14px}
.${P}keys li{display:grid;grid-template-columns:96px 1fr;gap:8px;align-items:baseline}
.${P}keys b{background:${STONE2};border:1px solid ${STONE3};font:700 11px Georgia,serif;letter-spacing:.12em;padding:3px 6px;text-transform:uppercase;text-align:center}
.${P}seq{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:6px 0 10px}
.${P}seq button,.${P}opts button{font:700 13px Georgia,serif;letter-spacing:.08em;text-transform:uppercase;text-align:left;padding:9px 10px;background:${STONE};color:${INK};border:2px solid ${STONE3};border-radius:3px;cursor:pointer;min-height:54px}
.${P}seq button small,.${P}opts button small{display:block;font-weight:400;letter-spacing:0;text-transform:none;font-size:12.5px;margin-top:3px;line-height:1.3}
.${P}seq button[aria-pressed=true]{background:${STONE3};color:${STONE}}
.${P}opts{display:grid;gap:7px;margin:8px 0 4px}
.${P}opts button:hover{background:${STONE2}}
.${P}go{position:sticky;bottom:4px;font:700 16px Georgia,serif;letter-spacing:.14em;text-transform:uppercase;background:${STONE3};color:${STONE};border:2px solid ${INK};border-radius:3px;padding:10px 26px;cursor:pointer}
.${P}flags{font-size:13px;opacity:.85}
@media (max-width:640px){.${P}pad{flex-wrap:nowrap;gap:4px;padding:6px}.${P}pad button{flex:1 1 0;min-width:0;padding:3px 1px;font-size:11px;letter-spacing:.04em}.${P}pad button small{display:none}.${P}pad i{width:2px}
 .${P}card{padding:14px 12px 12px}.${P}card h2{font-size:22px}.${P}seq{grid-template-columns:1fr}.${P}keys li{grid-template-columns:76px 1fr}.${P}top{font-size:10px;gap:6px;letter-spacing:.08em}.${P}log{font-size:13px}.${P}log div:first-child{font-size:13px}}
`;
    const topEl = document.createElement("div"); topEl.className = P + "top";
    const panelEl = document.createElement("div"); panelEl.className = P + "panel";
    const cv = document.createElement("canvas");
    cv.setAttribute("role", "img");
    cv.setAttribute("aria-label", "A carved limestone frieze: towers as pillars, vines between them swelling into bridges and slackening into gaps with the city's breath, and the keeper leading a file of robed pilgrims across");
    panelEl.appendChild(cv);
    const logEl = document.createElement("div"); logEl.className = P + "log"; logEl.setAttribute("aria-live", "polite");
    const padEl = document.createElement("div"); padEl.className = P + "pad";
    const ov = document.createElement("div"); ov.className = P + "ov";
    wrap.append(css, topEl, panelEl, logEl, padEl, ov);
    root.appendChild(wrap);
    const ctx = cv.getContext("2d");

    // ---- art ------------------------------------------------------------------------------------------
    const IMG = {};
    const hasArt = (id) => !!(art.has && art.has(id));
    const IDS = ["city", "face"].flatMap((l) => ["far", "mid", "near"].map((k) => `${A}${l}-${k}`))
      .concat(["border", "breath-in", "breath-out", "crack-blank", "crack-chair", "crack-chant", "crack-cough", "crack-floodlight",
        "crack-stamp", "crown", "face-ledge", "footprints", "keeper", "keeper-brace", "keeper-sit", "ledge", "marker", "node-brace",
        "pilgrim-a", "pilgrim-b", "pilgrim-carry", "pilgrim-sit", "pilgrim-slow", "root-ladder", "tower-live", "tower-still",
        "vine-dry", "vine-slack", "vine-swollen"].map((s) => A + s));
    const artReady = Promise.all(IDS.filter(hasArt).map((id) => Promise.resolve(art.img(id)).then((im) => { if (im) IMG[id] = im; }).catch(() => {})));
    const RAST = {}; // decoded SVG drawn once into a bitmap at the size it is used, so frames only blit
    function ras(id, w, h) {
      const im = IMG[id]; if (!im) return null;
      const pw = Math.max(1, Math.round(w * dpr)), ph = Math.max(1, Math.round(h * dpr));
      const key = id + "|" + pw + "|" + ph;
      let c = RAST[key];
      if (!c) { c = document.createElement("canvas"); c.width = pw; c.height = ph; c.getContext("2d").drawImage(im, 0, 0, pw, ph); RAST[key] = c; }
      return c;
    }

    // ---- state ----------------------------------------------------------------------------------------
    let lv = LEVELS[0], mode = "intro"; // intro | play | rest | over
    let S = null, R = null, K = null, band = [];
    const keys = { left: 0, right: 0, hold: 0 };
    const ptr = { on: false, x: 0 };
    let W = 800, H = 400, sc = 0.5, dpr = 1, camX = 0, camY = 0;
    let logLines = [];
    let seq = 0;

    function say(t) {
      if (logLines[0] === t) return;
      logLines.unshift(t);
      if (logLines.length > 2) logLines.length = 2;
      logEl.innerHTML = logLines.map((l) => `<div>${esc(l)}</div>`).join("");
    }

    // ---- the breath -----------------------------------------------------------------------------------
    // a schedule of breaths: steady (6 s) or ragged (4 to 8 s), from a seeded generator
    function makeBreath(seed) {
      const rnd = typeof api.rng === "function" ? api.rng(seed) : mulberry(seed);
      const starts = [], lens = [];
      let t = -40;
      while (t < 2400) { const L = flags.steady ? 6 : 4 + rnd() * 4; starts.push(t); lens.push(L); t += L; }
      return { starts, lens };
    }
    function cycleAt(t) {
      const st = S.breath.starts; let lo = 0, hi = st.length - 1;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (st[m] <= t) lo = m; else hi = m - 1; }
      return lo;
    }
    function natural(sp, t) {
      const tt = t - sp.delay, i = cycleAt(tt);
      return shape((tt - S.breath.starts[i]) / S.breath.lens[i]);
    }
    function cycleLen(t) { return S.breath.lens[cycleAt(t)]; }
    function eff(sp, t) {
      if (sp.dry) return 0;
      const n = natural(sp, t);
      if (sp.brace && t < sp.brace.until) return Math.max(n, sp.brace.held);
      return n;
    }
    const walkable = (sp, t) => sp.dry || eff(sp, t) >= THR;
    function remain(sp, t) {
      if (sp.dry) return 99;
      let d = 0;
      for (; d < 12; d += 0.05) if (eff(sp, t + d) < THR) break;
      return d;
    }

    // ---- the route ------------------------------------------------------------------------------------
    // segments, end to end: ground (a walkway, straight), span (a vine between two nodes), climb (a polyline,
    // slow: a Still Mountain's broken floors or the ladder of roots)
    function seg(kind, o) { return Object.assign({ kind }, o); }
    function buildRoute(level) {
      const segs = [], towers = [], spans = [], ledges = [], rests = [], props = [];
      const addGround = (x0, y0, x1, y1, extra) => segs.push(seg("ground", Object.assign({ x0, y0, x1, y1, len: Math.hypot(x1 - x0, y1 - y0) }, extra || {})));
      const addSpan = (x0, y0, x1, y1, dry) => {
        const chord = Math.hypot(x1 - x0, y1 - y0);
        const sp = { x0, y0, x1, y1, dry: !!dry, idx: spans.length, delay: spans.length * 0.7, k: chord / 400, ang: Math.atan2(y1 - y0, x1 - x0), brace: null, foot: 0 };
        spans.push(sp);
        segs.push(seg("span", { x0, y0, x1, y1, len: chord * 1.1, span: sp }));
        return sp;
      };
      const addClimb = (pts, slow, what) => {
        let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        segs.push(seg("climb", { pts, len, slow, what, x0: pts[0][0], y0: pts[0][1], x1: pts[pts.length - 1][0], y1: pts[pts.length - 1][1] }));
      };
      if (level.n === 1) {
        const WY = 470, X0 = 560;
        const stillOrder = [3, 1, 4, 2, 0];
        const still = new Set(stillOrder.slice(0, 5 - flags.reach));
        ledges.push({ id: A + "ledge", x: X0 + 24 - 560, y: WY - 22, w: 584, h: 96 });
        addGround(X0 + 24 - 560, WY, X0 + 24, WY, { start: true });
        // rests on three of the live towers, the middle three first
        const restAt = [1, 2, 3, 4, 0].filter((i) => !still.has(i)).slice(0, 3).sort((a, b) => a - b);
        for (let i = 0; i < 5; i++) {
          const x = X0 + i * 572;
          towers.push({ x, still: still.has(i), i });
          if (still.has(i)) {
            addClimb([[x + 24, WY], [x + 78, WY + 64], [x + 92, WY - 90], [x + 132, WY - 250], [x + 150, WY - 96], [x + 168, WY + 70], [x + 196, WY]], 0.4, "still");
          } else {
            const r = restAt.indexOf(i);
            addGround(x + 24, WY, x + 196, WY, r >= 0 ? { rest: r } : null);
            if (r >= 0) ledges.push({ id: A + "ledge", x: x - 50, y: WY - 22, w: 320, h: 96, rest: r });
            else props.push({ lip: true, x: x + 20, y: WY - 6, w: 180 });
          }
          if (i < 4) addSpan(x + 196, WY, x + 572 + 24, WY, still.has(i));
        }
        const xe = X0 + 4 * 572 + 196;
        ledges.push({ id: A + "ledge", x: xe - 10, y: WY - 22, w: 360, h: 96 });
        addGround(xe, WY, xe + 330, WY, { end: true });
        for (const r of restAt) rests.push({ tower: r });
      } else {
        // the face: four ledges, three climbing spans, one ladder of roots, the crown
        const dry = flags.reach === 0;
        const L0 = { x: 0, y: 552 }, L1 = { x: 778, y: 402 }, L2 = { x: 1554, y: 242 }, L3 = { x: 1972, y: -118 };
        ledges.push({ id: A + "face-ledge", x: -280, y: L0.y - 34, w: 640, h: 120 });
        addGround(-268, L0.y, 348, L0.y, { start: true });
        addSpan(348, L0.y, L1.x, L1.y, dry);
        ledges.push({ id: A + "face-ledge", x: L1.x - 12, y: L1.y - 34, w: 360, h: 120, rest: 0 });
        addGround(L1.x, L1.y, L1.x + 336, L1.y, { rest: 0 });
        addSpan(L1.x + 336, L1.y, L2.x, L2.y, dry);
        ledges.push({ id: A + "face-ledge", x: L2.x - 12, y: L2.y - 34, w: 360, h: 120 });
        addGround(L2.x, L2.y, L2.x + 330, L2.y);
        props.push({ ladder: true, x: L2.x + 330, y: L3.y - 40, w: 120, h: L2.y - L3.y + 60 });
        addClimb([[L2.x + 330, L2.y], [L2.x + 390, L2.y - 10], [L2.x + 390, L3.y + 10], [L3.x, L3.y]], 0.45, "ladder");
        ledges.push({ id: A + "face-ledge", x: L3.x - 12, y: L3.y - 34, w: 360, h: 120, rest: 1 });
        addGround(L3.x, L3.y, L3.x + 336, L3.y, { rest: 1 });
        const cx = L3.x + 336 + 470, cy = L3.y - 150;
        addSpan(L3.x + 336, L3.y, cx, cy, dry);
        props.push({ crown: true, x: cx - 30, y: cy - 210, w: 560, h: 400 });
        addGround(cx, cy, cx + 470, cy, { end: true });
        rests.push({ ledge: 1 }, { ledge: 3 });
      }
      let s = 0;
      for (const g of segs) { g.s0 = s; s += g.len; g.s1 = s; }
      // the hour of each rest: a rest the band reaches after it is passed (the light has moved on)
      const restSegs = segs.filter((g) => g.rest != null);
      for (const g of restSegs) {
        rests[g.rest].seg = g; rests[g.rest].used = false; rests[g.rest].heard = null;
        rests[g.rest].hour = Math.round(level.day * (0.1 + 0.85 * (g.s1 / s)));
      }
      return { segs, towers, spans, ledges, rests, props, L: s, end: segs[segs.length - 1], start: segs[0] };
    }
    function segAt(s) {
      const segs = R.segs;
      for (let i = 0; i < segs.length; i++) if (s < segs[i].s1 || i === segs.length - 1) return segs[i];
      return segs[segs.length - 1];
    }
    function spanPoint(sp, u, swell) {
      const kind = sp.dry ? "dry" : null;
      let cp, half;
      if (kind) { cp = CP.dry; half = HALF.dry; }
      else { cp = CP.slack.map((p, i) => [p[0], lerp(p[1], CP.swollen[i][1], swell)]); half = lerp(HALF.slack, HALF.swollen, swell); }
      const p = bez(cp, u);
      const lx = (p[0] - 10) * sp.k, ly = (p[1] - half - 70) * sp.k;
      const c = Math.cos(sp.ang), s = Math.sin(sp.ang);
      return [sp.x0 + lx * c - ly * s, sp.y0 + lx * s + ly * c];
    }
    function pos(s) {
      const g = segAt(s), u = clamp((s - g.s0) / g.len, 0, 1);
      if (g.kind === "ground") return { x: lerp(g.x0, g.x1, u), y: lerp(g.y0, g.y1, u), g, u };
      if (g.kind === "span") { const p = spanPoint(g.span, u, eff(g.span, S.t)); return { x: p[0], y: p[1], g, u }; }
      let d = u * g.len;
      for (let i = 1; i < g.pts.length; i++) {
        const a = g.pts[i - 1], b = g.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (d <= l || i === g.pts.length - 1) { const v = l ? clamp(d / l, 0, 1) : 0; return { x: lerp(a[0], b[0], v), y: lerp(a[1], b[1], v), g, u }; }
        d -= l;
      }
      return { x: g.x1, y: g.y1, g, u };
    }

    // ---- the page -------------------------------------------------------------------------------------
    function build(level) {
      lv = level;
      R = buildRoute(level);
      S = { t: 0, breath: makeBreath(`rootway/${level.id}/${seq++}`), allow: 0, rest: null, heard: [], agatheCaught: 0,
        agSpans: new Set(), carry: false, over: false, gapHint: false, braceHint: false, lightSaid: 0, passed: [], stillSaid: false, caughtSaid: {} };
      const list = bandList();
      const st = R.start;
      K = { s: st.len - 30, dir: 1, moving: false, bob: 0, brace: null, sit: false };
      band = list.map((b, i) => ({ ...b, s: K.s - GAP * (i + 1), sp: b.sp * level.spMul, moving: false, dir: 1, ph: i * 1.7, caught: false, sit: false, gone: false }));
      for (const p of band) p.s = Math.max(1, p.s);
      S.allow = 0;
      logLines = []; logEl.innerHTML = "";
      setCamera(true);
    }

    // ---- sim ------------------------------------------------------------------------------------------
    function nextSpanFrom(s) { // the span segment the figure would step onto next
      const g = segAt(s);
      if (g.kind === "span") return g;
      const i = R.segs.indexOf(g);
      const n = R.segs[i + 1];
      return n && n.kind === "span" ? n : null;
    }
    function nodeSpan() { // the span whose node the keeper stands at (to brace), or null
      const g = segAt(K.s);
      if (g.kind !== "ground") return null;
      const i = R.segs.indexOf(g), prev = R.segs[i - 1], next = R.segs[i + 1];
      const dPrev = K.s - g.s0, dNext = g.s1 - K.s;
      const cands = [];
      if (prev && prev.kind === "span" && dPrev < 70) cands.push([dPrev, prev]);
      if (next && next.kind === "span" && dNext < 70) cands.push([dNext, next]);
      cands.sort((a, b) => a[0] - b[0]);
      return cands.length ? cands[0][1] : null;
    }
    function groundAfter(spanSeg) { const i = R.segs.indexOf(spanSeg); const n = R.segs[i + 1]; return n || spanSeg; }
    function gapAt(s) {
      const g = segAt(s);
      if (g.end || (S.rest && g === S.rest.seg)) return GAP_SIT;
      return GAP;
    }
    function step(dt) {
      S.t += dt;
      const t = S.t;
      // braces: hold the highest swell seen since she planted the staff
      for (const sp of R.spans) {
        if (sp.brace) {
          if (t >= sp.brace.until) { sp.brace = null; if (K.brace === sp) { K.brace = null; say("She pulls the staff out of the node. The span breathes on its own again."); } }
          else sp.brace.held = Math.max(sp.brace.held, natural(sp, t));
        }
      }
      // the keeper
      let dir = keys.right - keys.left;
      if (ptr.on) { const kx = (pos(K.s).x - camX) * sc; dir = ptr.x > kx + 24 * sc ? 1 : ptr.x < kx - 24 * sc ? -1 : 0; }
      const locked = !!K.brace || !!S.rest || keys.hold;
      K.moving = false;
      if (!locked && dir) {
        const g = segAt(K.s);
        let ok = true;
        if (g.kind === "span" && !walkable(g.span, t)) ok = false;
        if (ok) {
          let ns = clamp(K.s + dir * KEEPER_SP * (g.kind === "climb" ? g.slow : g.kind === "span" && g.span.dry ? DRY : 1) * dt, 0, R.L - 2);
          // stepping onto a gap: blocked at the node
          if (dir > 0) {
            const n = nextSpanFrom(K.s);
            if (n && g.kind !== "span" && ns >= n.s0 && !walkable(n.span, t)) {
              ns = Math.min(ns, n.s0 - 0.5);
              if (!S.gapHint) { S.gapHint = true; say("A gap: the vine is slack. Wait at the node for the in-breath; the Ghost's footprints show the span that swells next."); }
            }
          } else {
            const gi = R.segs.indexOf(g), pv = R.segs[gi - 1];
            if (pv && pv.kind === "span" && g.kind !== "span" && ns < g.s0 && !walkable(pv.span, t)) ns = g.s0 + 0.5;
          }
          if (ns !== K.s) { K.moving = true; K.dir = dir; K.bob += dt * 8; }
          K.s = ns;
        }
      }
      // the band: each follows the one ahead at its own speed; nobody steps onto a span unless it will hold
      // them all the way, unless it never will (Agathe), and nobody steps on unless they can get off it
      // standing at a far node she steps aside: the band may come onto her ledge, up to its end
      const kg = segAt(K.s), kpv = R.segs[R.segs.indexOf(kg) - 1];
      const aside = kg.kind === "ground" && !K.moving && kpv && kpv.kind === "span" && K.s - kg.s0 < 90 ? kg.s1 - 10 : -1;
      const lead = Math.max(K.s - GAP, S.allow, aside);
      for (let i = 0; i < band.length; i++) {
        const p = band[i];
        if (p.gone) continue;
        let prev = null;
        for (let j = i - 1; j >= 0; j--) if (!band[j].gone) { prev = band[j]; break; }
        // the file closes up behind anyone standing still
        let cap = prev ? Math.min(lead, prev.s - (prev.moving ? gapAt(prev.s) : Math.min(gapAt(prev.s), GAP_Q))) : lead;
        if (S.rest) cap = prev ? prev.s - GAP_SIT : Math.min(K.s - GAP_SIT, S.rest.seg.s1 - GAP_SIT);
        cap = Math.min(cap, R.L - 2);
        // Bram waits to carry Agathe up the last span
        if (S.carryWait && p.name === "Bram Ilves") cap = Math.min(cap, S.carryWait.s0 - 1);
        const g = segAt(p.s);
        p.moving = false; p.sit = !!S.rest && g === S.rest.seg;
        if (g.kind === "span" && !walkable(g.span, t)) {
          if (!p.caught) {
            p.caught = true;
            if (p.name === "Agathe Rowe" && lv.n === 2) { if (S.agSpans.has(g.span.idx)) continue; S.agSpans.add(g.span.idx); S.agatheCaught++; say("The span slackens under Agathe. The vine catches her; she holds on and waits for the next breath. That crossing was not hers alone."); }
            else if (!S.caughtSaid[p.name]) { S.caughtSaid[p.name] = 1; say(`${p.name} is caught on the span as it slackens. The vine holds; nobody falls. The next breath carries them on.`); }
          }
          continue;
        }
        p.caught = false;
        if (cap <= p.s) continue;
        const f = g.kind === "climb" ? g.slow : g.kind === "span" && g.span.dry ? DRY : 1;
        let ns = Math.min(cap, p.s + p.sp * f * dt);
        const n = g.kind !== "span" ? nextSpanFrom(p.s) : null;
        if (n && ns >= n.s0) {
          const sp = n.span, cross = n.len / (p.sp * (sp.dry ? DRY : 1));
          let go = walkable(sp, t);
          if (go && !sp.dry) {
            const rem = remain(sp, t);
            const fresh = eff(sp, t - 0.45) < THR; // the window has only just opened
            // a braced span is stepped onto only if the staff holds it the whole way (Agathe's crossing must be hers)
            go = rem >= cross + 0.1 || (cross > 2.2 && fresh && !(sp.brace && t < sp.brace.until));
          }
          if (go && cap < n.s1 + 8) go = false; // somewhere to stand on the far side
          if (!go) ns = Math.min(ns, n.s0 - 0.5);
        }
        if (ns > p.s + 0.01) { p.moving = true; p.dir = 1; }
        p.s = Math.max(p.s, ns);
      }
      // Bram carries Agathe the last stretch if a span she crossed was not held for her
      if (lv.n === 2 && !S.carry) {
        const lastSpan = R.segs.filter((g) => g.kind === "span").pop();
        const ag = band.find((p) => p.name === "Agathe Rowe"), br = band.find((p) => p.name === "Bram Ilves");
        // only while both are still short of the last span: he lifts her at its near node, never from mid-span
        if (ag && br && S.agatheCaught > 0 && br.s <= lastSpan.s0 + 1 && ag.s <= lastSpan.s0 + 1) {
          S.carryWait = lastSpan;
          if (br.s >= lastSpan.s0 - 2 && ag.s >= lastSpan.s0 - 140) {
            S.carry = true; S.carryWait = null; ag.gone = true; br.carry = true; br.sp = 150 * lv.spMul;
            say("Bram lifts Agathe onto his back for the last stretch. Nobody falls.");
          }
        } else S.carryWait = null;
      }
      // the Ghost's footprints: on a span ahead that will swell within a breath and a half
      for (const sp of R.spans) {
        let target = 0;
        if (!sp.dry && natural(sp, t) < 0.05) { for (let d = 0.1; d <= 1.6; d += 0.1) if (natural(sp, t + d) > 0.5) { target = 1; break; } }
        sp.foot = RM ? target : lerp(sp.foot, target, Math.min(1, dt * 6));
      }
      // rests
      if (S.rest) restStep();
      else {
        const g = segAt(K.s);
        if (g.rest != null) {
          const r = R.rests[g.rest];
          if (!r.used && !r.announced) {
            r.announced = true;
            if (t > r.hour) { r.used = true; r.late = true; S.passed.push(g.rest); say("A rest ledge, but the light has moved past its hour: the band does not sit here. Slowness is the cost."); }
            else say("A rest ledge. Sit, and when the band has gathered, sit with one pilgrim; or press on.");
          }
        }
      }
      // the light
      const frac = t / lv.day;
      if (frac > 0.5 && S.lightSaid < 1) { S.lightSaid = 1; say("The light has passed noon on the frieze."); }
      if (frac > 0.85 && S.lightSaid < 2) { S.lightSaid = 2; say("The light is going. The city breathes on."); }
      if (frac > 1 && S.lightSaid < 3) { S.lightSaid = 3; say("Dusk. The fungus lights come up in the domes; the band walks on in their pale light."); }
      // still mountains
      if (!S.stillSaid) { const g = segAt(K.s); if (g.kind === "climb" && g.what === "still") { S.stillSaid = true; say("A Still Mountain: the Breath did not reach it, and its vines are dry. The band goes in and up through its broken floors, the longer way."); } }
      // the end: the keeper and every pilgrim on the last ledge
      if (K.s >= R.end.s0 && band.every((p) => p.gone || p.s >= R.end.s0 - 1)) finish();
    }
    function restStep() {
      const r = S.rest;
      if (r.phase === "gather") {
        if (band.every((p) => p.gone || segAt(p.s) === r.seg)) { r.phase = "choose"; chooseRest(); }
      } else if (r.phase === "sit" && S.t >= r.until) {
        say("One breath, and the band gets up. On.");
        S.allow = Math.max(S.allow, r.seg.s1 - 1);
        S.rest = null;
      }
    }
    function sit() {
      if (mode !== "play") return;
      if (S.rest) { // rise before the band has gathered
        if (S.rest.phase === "gather") { say("She gets up again: the band presses on without sitting."); S.rest.r.used = true; S.rest = null; }
        return;
      }
      const g = segAt(K.s);
      if (g.rest == null) { say("There is no rest here: rests are the broad ledges on the towers."); return; }
      const rr = R.rests[g.rest];
      if (rr.used) { say(rr.late ? "The light has moved past this rest." : "The band has rested here."); return; }
      if (S.t > rr.hour) { rr.used = true; rr.late = true; say("The light has moved past this rest's hour. The band presses on."); return; }
      if (K.brace) { K.brace.brace = null; K.brace = null; }
      K.s = Math.max(K.s, g.s1 - 4);
      S.rest = { seg: g, r: rr, k: g.rest, phase: "gather" };
      say("She sits at the front of the ledge. The band comes in and sits as they arrive.");
    }
    function chooseRest() {
      mode = "rest";
      for (const k in keys) keys[k] = 0; ptr.on = false;
      const before = new Set(heardBefore().map((h) => h && h.name));
      const present = band.filter((p) => !p.gone && !before.has(p.name) && !S.heard.some((h) => h.name === p.name));
      ov.hidden = false;
      ov.innerHTML = `<div class="${P}card" role="dialog" aria-modal="true" aria-label="A rest">
<div class="${P}kick">${esc(lv.chapter)} · a rest · pilgrims.heard</div><h2>A rest</h2>
<p>The band sits on the ledge for one breath. Sit with one of them, and hear what surfaces in them from the Age: grief with the label torn off. It is carved as a small panel in the frieze's upper register, without words.</p>
<div class="${P}opts">${present.map((p, i) => `<button type="button" data-p="${esc(p.name)}">${i + 1}. ${esc(p.name)}, ${p.age}<small>Wants ${esc(p.want)}.</small></button>`).join("")}
<button type="button" data-p="">${present.length + 1}. Sit with them all, and say nothing<small>Nobody is heard at this rest.</small></button></div></div>`;
      ov.querySelectorAll("[data-p]").forEach((b) => b.addEventListener("click", () => heard(b.dataset.p)));
      const f = ov.querySelector("[data-p]"); if (f) f.focus({ preventScroll: true });
    }
    function heard(name) {
      if (mode !== "rest" || !S.rest) return;
      ov.hidden = true; ov.innerHTML = "";
      const r = S.rest;
      r.r.used = true;
      if (name) {
        const p = band.find((b) => b.name === name);
        r.r.heard = p;
        S.heard.push({ name: p.name, crack: p.crack });
        say(`${p.name} talks a while. What surfaces: ${p.crack.charAt(0).toLowerCase() + p.crack.slice(1)}. The frieze carves it above the rest, without words.`);
      } else say("They sit together for a breath, and nobody says much.");
      r.phase = "sit"; r.until = S.t + (RM ? 1.5 : cycleLen(S.t));
      mode = "play";
    }
    function brace() {
      if (mode !== "play" || S.rest) return;
      if (K.brace) { const sp = K.brace; sp.brace = null; K.brace = null; say("She pulls the staff out early."); return; }
      const g = nodeSpan();
      if (!g) { say("Brace needs a vine node: stand at the end of a span, on the ledge."); return; }
      const sp = g.span;
      if (sp.dry) { say("A dry vine: it never swells, and a staff will not hold it."); return; }
      // one breath longer: from when this swell (or the next, if it is slack now) would fall, one more breath
      let d = 0;
      while (d < 12 && natural(sp, S.t + d) < THR) d += 0.05;
      while (d < 16 && natural(sp, S.t + d) >= THR) d += 0.05;
      const fall = S.t + d;
      sp.brace = { until: fall + cycleLen(fall - sp.delay), held: natural(sp, S.t) };
      K.brace = sp;
      S.allow = Math.max(S.allow, groundAfter(g).s1 - 10); // the band crosses past her to the far ledge
      if (!S.braceHint) { S.braceHint = true; say("She plants her staff in the node. The span stays swollen one breath longer for whoever is on it; she cannot walk until it is pulled."); }
      else say("Staff braced in the node.");
    }

    function finish() {
      if (S.over) return;
      S.over = true; mode = "over";
      for (const k in keys) keys[k] = 0; ptr.on = false;
      const led = heardBefore().slice();
      for (const h of S.heard) if (!led.some((e) => e && e.name === h.name)) led.push({ name: h.name, crack: h.crack });
      shared.set("pilgrims.heard", led);
      store.set("done" + lv.n, true);
      const names = S.heard.length ? `Heard at the rests: ${S.heard.map((h) => h.name).join(", ")}.` : "Nobody was heard at the rests.";
      const passed = S.passed.length ? ` ${S.passed.length === 1 ? "One rest was" : S.passed.length + " rests were"} passed: the light had moved on.` : "";
      let outcome, text;
      if (lv.n === 1) {
        const inDay = S.t <= lv.day;
        outcome = inDay ? "win" : "done";
        text = inDay
          ? `The band comes down off the last tower into the fungus-light market while the frieze is still lit. Nobody fell; the vines caught whoever the breath left behind. ${names}${passed}`
          : `The band reaches the market after dusk, in the domes' pale light. Nobody fell. Slowness was the cost. ${names}${passed}`;
      } else {
        const own = S.agatheCaught === 0;
        shared.set("agathe.own_feet", own);
        outcome = own ? "win" : "done";
        text = own
          ? `Agathe Rowe reaches the broken crown on her own feet: every span she crossed was held for her. It is all she wanted. The bells hang over the band in the frame. ${names}${passed}`
          : S.carry
            ? `Bram Ilves carries Agathe the last stretch to the crown, Tove beside her father. Nobody fell. ${S.agatheCaught === 1 ? "One span" : S.agatheCaught + " spans"} slackened under her before the crown. ${names}${passed}`
            : `Agathe Rowe reaches the broken crown, but the last span slackened under her: the vine held her until the next breath carried her up. Nobody fell. ${names}${passed}`;
      }
      later(() => { if (!dead) api.end({ outcome, text }); }, RM ? 150 : 900);
    }

    // ---- drawing --------------------------------------------------------------------------------------
    const sx = (x) => (x - camX) * sc, sy = (y) => (y - camY) * sc;
    function blit(id, x, y, w, h, alpha) {
      const im = IMG[id]; if (!im) return false;
      const c = ras(id, w * sc, h * sc) || im;
      if (alpha != null) { ctx.save(); ctx.globalAlpha = alpha; }
      ctx.drawImage(c, Math.round(sx(x)), Math.round(sy(y)), Math.round(w * sc), Math.round(h * sc));
      if (alpha != null) ctx.restore();
      return true;
    }
    function carvedRect(x, y, w, h, fill) {
      const X = sx(x), Y = sy(y), Wd = w * sc, Ht = h * sc;
      ctx.fillStyle = INK; ctx.globalAlpha = 0.22; ctx.fillRect(X + 4 * sc, Y + 5 * sc, Wd, Ht); ctx.globalAlpha = 1;
      ctx.fillStyle = fill || STONE; ctx.fillRect(X, Y, Wd, Ht);
      ctx.fillStyle = "#fff"; ctx.globalAlpha = 0.35; ctx.fillRect(X, Y, Wd, 2 * sc); ctx.fillRect(X, Y, 2 * sc, Ht); ctx.globalAlpha = 1;
    }
    function drawLayer(kind, factor, alpha) {
      const id = `${A}${lv.layer}-${kind}`, im = IMG[id];
      const th = VH * sc, tw = (2560 / 720) * th;
      const yOff = lv.n === 2 ? -camY * sc * factor : -camY * sc;
      if (!im) {
        if (kind !== "far") return;
        ctx.save(); ctx.globalAlpha = 0.25; ctx.fillStyle = STONE2;
        const step = 180 * sc, off = ((camX * sc * factor) % step + step) % step;
        for (let x = -off; x < W; x += step) ctx.fillRect(x + 20 * sc, yOff + 220 * sc, 90 * sc, 420 * sc);
        ctx.restore(); return;
      }
      const rc = ras(id, tw, th) || im;
      const off = (((camX * sc * factor) % tw) + tw) % tw;
      ctx.save(); if (alpha != null) ctx.globalAlpha = alpha;
      for (let x = -off; x < W; x += tw) {
        ctx.drawImage(rc, Math.round(x), Math.round(yOff), Math.round(tw) + 1, Math.round(th));
        // above the layer on the climb: the far layer's upper part again, without its foot
        if (kind === "far" && yOff > 0) { // a whole number of the face's floors (120 units), so the grid runs on
          const f = 480 / 720;
          for (let k = 1; yOff - th * f * (k - 1) > 0; k++) ctx.drawImage(rc, 0, 0, rc.width, rc.height * f, Math.round(x), Math.round(yOff - th * f * k), Math.round(tw) + 1, Math.round(th * f) + 1);
        }
      }
      ctx.restore();
    }
    function drawTower(t) {
      const id = A + (t.still ? "tower-still" : "tower-live");
      if (sx(t.x + 220) < -20 || sx(t.x) > W + 20) return;
      if (!blit(id, t.x, 0, 220, 720)) {
        carvedRect(t.x + 30, 80, 160, 640, t.still ? "#B9AF9A" : "#DCD2BC");
        if (!t.still) for (const y of [230, 470]) for (const x of [24, 196]) { ctx.fillStyle = STONE2; ctx.beginPath(); ctx.arc(sx(t.x + x), sy(y), 13 * sc, 0, 7); ctx.fill(); }
      }
    }
    function drawSpan(sp) {
      if (Math.max(sx(sp.x0), sx(sp.x1)) < -40 || Math.min(sx(sp.x0), sx(sp.x1)) > W + 40) return;
      const sw = sp.dry ? 0 : eff(sp, S.t), shown = RM ? (sw >= 0.5 ? 1 : 0) : sw;
      const k = sp.k * sc;
      const put = (id, alpha) => {
        const im = IMG[id];
        ctx.save(); ctx.translate(sx(sp.x0), sy(sp.y0)); ctx.rotate(sp.ang); ctx.globalAlpha = alpha;
        if (im) { const c = ras(id, 420 * k, 240 * k) || im; ctx.drawImage(c, -10 * k, -70 * k, 420 * k, 240 * k); }
        ctx.restore();
        return !!im;
      };
      let drew;
      if (sp.dry) drew = put(A + "vine-dry", 1);
      else {
        drew = shown < 0.999 ? put(A + "vine-slack", 1 - shown) : true;
        if (shown > 0.001) drew = put(A + "vine-swollen", shown) && drew;
      }
      if (!drew || !IMG[A + "vine-slack"]) { // fallback: the rope as a carved band
        ctx.save(); ctx.strokeStyle = sp.dry ? "#c4b9a3" : STONE; ctx.lineCap = "round";
        ctx.lineWidth = (sp.dry ? 11 : lerp(18, 34, shown)) * sp.k * sc;
        ctx.beginPath();
        for (let i = 0; i <= 20; i++) { const p = spanPoint(sp, i / 20, shown); const y = p[1] + lerp(HALF.slack, HALF.swollen, shown) * sp.k * 0; if (i) ctx.lineTo(sx(p[0]), sy(y)); else ctx.moveTo(sx(p[0]), sy(y)); }
        ctx.stroke(); ctx.restore();
      }
      // the brace: the staff planted in the node
      if (sp.brace && S.t < sp.brace.until) {
        const atStart = K.brace === sp && Math.abs(pos(K.s).x - sp.x0) < Math.abs(pos(K.s).x - sp.x1);
        const nx = atStart ? sp.x0 : sp.x1, ny = atStart ? sp.y0 : sp.y1;
        if (!blit(A + "node-brace", nx - 48, ny - 128, 96, 160)) {
          ctx.save(); ctx.strokeStyle = STONE; ctx.lineWidth = 8 * sc; ctx.beginPath(); ctx.moveTo(sx(nx), sy(ny)); ctx.lineTo(sx(nx + 12), sy(ny - 110)); ctx.stroke();
          ctx.fillStyle = AMBER; ctx.beginPath(); ctx.arc(sx(nx + 12), sy(ny - 114), 8 * sc, 0, 7); ctx.fill(); ctx.restore();
        }
      }
      // the Ghost's wet footprints
      if (sp.foot > 0.02) {
        const p = spanPoint(sp, 0.5, 0);
        const id = A + "footprints";
        if (IMG[id]) {
          ctx.save(); ctx.globalAlpha = sp.foot; ctx.translate(sx(p[0]), sy(p[1])); ctx.rotate(sp.ang);
          const w = 200 * sc * 0.8, h = 60 * sc * 0.8; ctx.drawImage(ras(id, w, h) || IMG[id], -w / 2, -h + 6 * sc, w, h); ctx.restore();
        } else {
          ctx.save(); ctx.globalAlpha = sp.foot * 0.6; ctx.fillStyle = "#7c8c88";
          for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(sx(p[0] - 60 + i * 40), sy(p[1] - 4 - i * 4), 10 * sc, 5 * sc, 0, 0, 7); ctx.fill(); }
          ctx.restore();
        }
      }
    }
    function drawLedges() {
      for (const l of R.ledges) {
        if (sx(l.x + l.w) < -20 || sx(l.x) > W + 20) continue;
        if (!blit(l.id, l.x, l.y, l.w, l.h)) carvedRect(l.x, l.y + 18, l.w, 30, "#DCD2BC");
      }
      for (const pr of R.props) {
        if (pr.lip) { carvedRect(pr.x, pr.y, pr.w, 12, "#e4dbc6"); continue; }
        if (pr.ladder) { if (!blit(A + "root-ladder", pr.x, pr.y, pr.w, pr.h)) carvedRect(pr.x + 30, pr.y, 18, pr.h, STONE2); continue; }
        if (pr.crown) { if (!blit(A + "crown", pr.x, pr.y, pr.w, pr.h)) carvedRect(pr.x, pr.y + 200, pr.w, 200, "#DCD2BC"); }
      }
    }
    function figure(id, x, y, flip, alpha, w0) {
      const im = IMG[id], h = FIG_H, w = (w0 || 140) / 200 * h;
      ctx.save(); if (alpha != null) ctx.globalAlpha = alpha;
      ctx.translate(sx(x), sy(y)); if (flip) ctx.scale(-1, 1);
      if (im) ctx.drawImage(ras(id, w * sc, h * sc) || im, -w / 2 * sc, -h * sc, w * sc, h * sc);
      else { // a faceless robed glyph
        ctx.fillStyle = INK; ctx.globalAlpha *= 0.25; ctx.beginPath(); ctx.moveTo(-w * 0.32 * sc + 4 * sc, 5 * sc); ctx.lineTo(-w * 0.2 * sc + 4 * sc, -h * 0.82 * sc); ctx.lineTo(w * 0.22 * sc + 4 * sc, -h * 0.82 * sc); ctx.lineTo(w * 0.32 * sc + 4 * sc, 5 * sc); ctx.fill();
        ctx.globalAlpha /= 0.25; ctx.fillStyle = id.includes("keeper") ? "#E6DCC4" : "#DDD3BC";
        ctx.beginPath(); ctx.moveTo(-w * 0.32 * sc, 0); ctx.lineTo(-w * 0.2 * sc, -h * 0.75 * sc); ctx.arc(0, -h * 0.82 * sc, w * 0.2 * sc, Math.PI, 0); ctx.lineTo(w * 0.32 * sc, 0); ctx.closePath(); ctx.fill();
        if (id.includes("keeper")) { ctx.fillStyle = AMBER; ctx.beginPath(); ctx.arc(w * 0.38 * sc, -h * 0.95 * sc, 6 * sc, 0, 7); ctx.fill(); }
      }
      ctx.restore();
    }
    function drawBand() {
      const t = S.t;
      for (let i = band.length - 1; i >= 0; i--) {
        const p = band[i]; if (p.gone) continue;
        const q = pos(p.s); if (sx(q.x) < -120 || sx(q.x) > W + 120) continue;
        const inside = q.g.kind === "climb" && q.g.what === "still";
        let id = A + (p.sit ? "pilgrim-sit" : p.carry ? "pilgrim-carry" : p.sprite === "slow" ? "pilgrim-slow" : "pilgrim-" + p.sprite);
        const bob = !RM && p.moving ? Math.abs(Math.sin(t * 7 + p.ph)) * 2.5 : 0;
        const sway = p.caught && !RM ? Math.sin(t * 2 + p.ph) * 3 : 0;
        figure(id, q.x + sway, q.y - bob, false, inside ? 0.45 : null, p.carry ? 150 : 140);
      }
      const q = pos(K.s);
      const id = A + (K.brace ? "keeper-brace" : S.rest ? "keeper-sit" : "keeper");
      const bob = !RM && K.moving ? Math.abs(Math.sin(K.bob)) * 2.5 : 0;
      const inside = q.g.kind === "climb" && q.g.what === "still";
      figure(id, q.x, q.y - bob, K.dir < 0 && !K.brace, inside ? 0.5 : null);
    }
    function drawUpper() {
      // the heard cracks, carved in the upper register above their rests
      for (const r of R.rests) {
        if (!r.seg || !(r.used && !r.late)) continue;
        const panel = r.heard ? r.heard.panel : "blank";
        const id = A + "crack-" + panel;
        const g = r.seg;
        const px = lv.n === 1 ? g.x0 - 330 : g.x0 + 40, py = lv.n === 1 ? 150 : g.y0 - 330;
        if (sx(px + 260) < -10 || sx(px) > W + 10) continue;
        if (!blit(id, px, py, 260, 170)) carvedRect(px, py, 260, 170, DEEP);
        if (r.heard) {
          ctx.save(); ctx.font = `italic ${Math.max(10, 15 * sc)}px Georgia,serif`; ctx.fillStyle = INK; ctx.globalAlpha = 0.8; ctx.textAlign = "center";
          ctx.fillText(r.heard.name, sx(px + 130), sy(py + 194)); ctx.restore();
        }
      }
    }
    function drawHud() {
      // the breath, in the upper register: the panel for the next span ahead of her
      const g = segAt(K.s);
      const sp = g.kind === "span" ? g.span : (nextSpanFrom(K.s) || { dry: true }).span || R.spans.find((s) => !s.dry);
      const sw = sp && !sp.dry ? eff(sp, S.t) : 0;
      const bw = Math.min(W * 0.42, 320 * sc * 1.1), bh = bw * 72 / 320, bx = (W - bw) / 2, by = 8 * sc;
      const pin = IMG[A + "breath-in"], pout = IMG[A + "breath-out"];
      if (pin && pout) {
        const v = RM ? (sw >= 0.5 ? 1 : 0) : sw;
        ctx.save();
        ctx.globalAlpha = 1 - v; ctx.drawImage(ras(A + "breath-out", bw, bh) || pout, bx, by, bw, bh);
        ctx.globalAlpha = v; ctx.drawImage(ras(A + "breath-in", bw, bh) || pin, bx, by, bw, bh); ctx.restore();
      } else {
        ctx.save(); ctx.fillStyle = DEEP; ctx.fillRect(bx, by, bw, bh); ctx.strokeStyle = STONE; ctx.lineWidth = 3;
        const rr = lerp(0.15, 0.45, sw);
        ctx.beginPath(); ctx.ellipse(bx + bw / 2, by + bh / 2, bw * rr, bh * rr * 0.9, 0, 0, 7); ctx.stroke(); ctx.restore();
      }
      if (sp && sp.dry) { ctx.save(); ctx.font = `${Math.max(10, 13 * sc)}px Georgia,serif`; ctx.fillStyle = INK; ctx.textAlign = "center"; ctx.fillText("STILL", bx + bw / 2, by + bh + 14 * sc); ctx.restore(); }
      // the meander border at the frieze's foot, the amber marker for her, small sunk marks for the file
      const bH = Math.max(26, 80 * sc * 0.8), yb = H - bH;
      const bim = IMG[A + "border"];
      if (bim) {
        const tw = bH * 1280 / 80, rc = ras(A + "border", tw, bH) || bim;
        const off = ((camX * sc) % tw + tw) % tw;
        for (let x = -off; x < W; x += tw) ctx.drawImage(rc, Math.round(x), Math.round(yb), Math.round(tw) + 1, Math.round(bH));
      } else { ctx.fillStyle = DEEP; ctx.fillRect(0, yb, W, bH); ctx.fillStyle = STONE; ctx.fillRect(0, yb, W, 4); }
      const pad = 24, x0 = pad, x1 = W - pad, px = (s) => x0 + (s / R.L) * (x1 - x0);
      ctx.save();
      for (const r of R.rests) if (r.seg) { const x = px((r.seg.s0 + r.seg.s1) / 2); ctx.fillStyle = r.used ? (r.late ? STONE3 : INK) : STONE; ctx.globalAlpha = 0.85; ctx.fillRect(x - 3, yb + bH * 0.15, 6, bH * 0.3); }
      ctx.globalAlpha = 1;
      for (const p of band) { if (p.gone) continue; ctx.fillStyle = INK; ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.arc(px(p.s), yb + bH * 0.72, Math.max(2.5, 4 * sc), 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
      const ms = Math.max(18, 40 * sc), mx = px(K.s), mim = IMG[A + "marker"];
      if (mim) ctx.drawImage(ras(A + "marker", ms, ms) || mim, mx - ms / 2, yb + bH / 2 - ms / 2, ms, ms);
      else { ctx.fillStyle = AMBER; ctx.beginPath(); ctx.arc(mx, yb + bH / 2, ms / 2.6, 0, 7); ctx.fill(); }
      ctx.restore();
      // the light: the frieze warms and dims as the day goes
      const fr = S.t / lv.day;
      if (fr > 0.55) {
        ctx.save(); ctx.globalAlpha = clamp((fr - 0.55) / 0.45, 0, 1) * 0.28 + (fr > 1 ? 0.08 : 0);
        ctx.fillStyle = fr > 1 ? "#4c5a66" : "#8E4A2C"; ctx.fillRect(0, 0, W, yb); ctx.restore();
      }
    }
    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = FIELD; ctx.fillRect(0, 0, W, H);
      drawLayer("far", 0.2);
      drawLayer("mid", 0.5);
      if (R.towers.length) for (const t of R.towers) drawTower(t);
      drawLedges();
      for (const sp of R.spans) drawSpan(sp);
      drawUpper();
      drawBand();
      drawLayer("near", 1.2, 0.8);
      drawHud();
    }

    // ---- top bar --------------------------------------------------------------------------------------
    function updateTop() {
      if (!S) return;
      const fr = S.t / lv.day;
      const light = fr < 0.3 ? "morning" : fr < 0.55 ? "midday" : fr < 0.85 ? "afternoon" : fr <= 1 ? "evening" : "after dusk";
      const open = R.rests.filter((r) => r.seg && !r.used && r.seg.s1 > K.s).length;
      const txt = `<span><b>${esc(lv.title)}</b></span><span>breath ${flags.steady ? "steady" : "ragged"}</span><span class="${P}sp"></span><span>light: ${light}</span><span>rests ahead ${open}</span><span>heard ${S.heard.length}</span>`;
      if (topEl.__t !== txt) { topEl.__t = txt; topEl.innerHTML = txt; }
      const g = segAt(K.s);
      const sb = padEl.querySelector('[data-b="sit"]');
      if (sb) {
        const canSit = mode === "play" && ((S.rest && S.rest.phase === "gather") || (g.rest != null && !R.rests[g.rest].used && !S.rest));
        sb.disabled = !canSit;
        sb.firstChild.nodeValue = S.rest && S.rest.phase === "gather" ? "Rise" : "Sit";
      }
      const bb = padEl.querySelector('[data-b="brace"]');
      if (bb) { bb.disabled = mode !== "play" || !!S.rest || (!K.brace && !nodeSpan()); bb.setAttribute("aria-pressed", String(!!K.brace)); }
    }

    // ---- pad ------------------------------------------------------------------------------------------
    function buildPad() {
      const mk = (label, sub, key, hold) => `<button type="button" data-b="${key}" ${hold ? 'data-hold="1"' : ""} aria-label="${esc(key)}">${label}<small>${sub}</small></button>`;
      padEl.innerHTML = mk("◀", "A", "left", 1) + mk("▶", "D", "right", 1) + "<i></i>" + mk("Wait", "Z", "hold", 1) + mk("Brace", "Space", "brace") + mk("Sit", "E", "sit");
      padEl.querySelectorAll("button").forEach((b) => {
        const k = b.dataset.b;
        if (b.dataset.hold) {
          const dn = (e) => { e.preventDefault(); keys[k] = 1; b.classList.add("down"); try { b.setPointerCapture(e.pointerId); } catch (_) {} };
          const up = () => { keys[k] = 0; b.classList.remove("down"); };
          on(b, "pointerdown", dn); on(b, "pointerup", up); on(b, "pointercancel", up); on(b, "lostpointercapture", up);
        } else on(b, "click", () => { if (k === "brace") brace(); else if (k === "sit") sit(); updateTop(); });
      });
    }

    // ---- input ----------------------------------------------------------------------------------------
    const KEYMAP = { ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right", z: "hold", Z: "hold", ".": "hold" };
    on(document, "keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (mode === "rest") {
        const n = parseInt(e.key, 10);
        if (n >= 1) { const bs = ov.querySelectorAll("[data-p]"); if (bs[n - 1]) { e.preventDefault(); bs[n - 1].click(); } }
        return;
      }
      if (mode !== "play") return;
      const k = KEYMAP[e.key];
      if (k) { keys[k] = 1; e.preventDefault(); return; }
      if (e.key === " " || e.key === "Spacebar" || e.key === "b" || e.key === "B") { e.preventDefault(); if (!e.repeat) brace(); }
      else if (e.key === "e" || e.key === "E") { e.preventDefault(); if (!e.repeat) sit(); }
      updateTop();
    });
    on(document, "keyup", (e) => { const k = KEYMAP[e.key]; if (k) keys[k] = 0; });
    on(window, "blur", () => { keys.left = keys.right = keys.hold = 0; ptr.on = false; });
    const ptrPos = (e) => { const r = panelEl.getBoundingClientRect(); ptr.x = e.clientX - r.left; };
    on(panelEl, "pointerdown", (e) => { if (mode !== "play") return; ptr.on = true; ptrPos(e); try { panelEl.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); });
    on(panelEl, "pointermove", (e) => { if (ptr.on) ptrPos(e); });
    const pend = () => { ptr.on = false; };
    on(panelEl, "pointerup", pend); on(panelEl, "pointercancel", pend); on(panelEl, "lostpointercapture", pend);

    // ---- layout ---------------------------------------------------------------------------------------
    function layout() {
      const r = wrap.getBoundingClientRect();
      const ww = r.width || 800, hh = r.height || 600;
      const fixed = topEl.offsetHeight + padEl.offsetHeight + 56;
      const avail = Math.max(160, hh - fixed);
      sc = clamp(Math.min(avail / VH, ww / 600), 0.3, 1.3);
      const ph = Math.round(Math.min(avail - 30, VH * sc * 1.3));
      panelEl.style.height = ph + "px";
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = Math.round(ww); H = ph;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      for (const k in RAST) delete RAST[k];
    }
    function setCamera(snap) {
      const q = pos(K.s), viewW = W / sc, viewH = H / sc;
      const tx = clamp(q.x - viewW * 0.36, R.start.x0 - 40, Math.max(R.start.x0 - 40, R.end.x1 + 60 - viewW));
      const ty = lv.n === 2 ? q.y - viewH * 0.66 : (VH - viewH) / 2 + (viewH > VH ? -(viewH - VH) / 2 : 0);
      camX = snap || RM ? tx : camX + (tx - camX) * 0.1;
      camY = snap || RM || lv.n === 1 ? ty : camY + (ty - camY) * 0.08;
    }
    const ro = new ResizeObserver(() => { if (!dead) { layout(); if (S) setCamera(true); } });
    ro.observe(wrap);

    // ---- loop -----------------------------------------------------------------------------------------
    let last = 0, hudT = 0;
    function frame(ts) {
      if (dead) return;
      raf = requestAnimationFrame(frame);
      const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016; last = ts;
      if (S) {
        if (mode === "play" || (mode === "rest")) { if (mode === "play") step(dt); else S.t += dt; }
        setCamera(false);
        draw();
        hudT += dt; if (hudT > 0.12) { hudT = 0; updateTop(); }
      }
    }

    // ---- intro ----------------------------------------------------------------------------------------
    function intro() {
      mode = "intro";
      ov.hidden = false;
      let pick = store.get("done1", false) && !store.get("done2", false) ? 1 : 0;
      const still = 5 - flags.reach;
      const names = bandList().map((b) => b.name.split(" ")[0]).join(", ");
      ov.innerHTML = `<div class="${P}card" role="dialog" aria-modal="true" aria-label="How to play: Root-way">
<div class="${P}kick" data-k></div><h2>Root-way</h2>
<p class="${P}q">&ldquo;${esc(QUOTE)}&rdquo; <small>(Part III, Architecture, by phase)</small></p>
<p data-scene></p>
<p>Your goal: <b data-goal></b>. The city breathes: on the in-breath the vines between the towers swell into bridges; on the out-breath they slacken into gaps. The band follows your path at their own speeds and waits at a gap for the next breath. Anyone caught on a span as it slackens holds on: the vine catches them, and nobody falls. Slowness is the only cost: the light moves, and a rest reached after its hour is passed.</p>
<ul class="${P}keys">
<li><b>Move</b><span>Arrows or A and D, the pad, or press and hold on the frieze ahead of or behind her.</span></li>
<li><b>Wait</b><span>Z: stand still. Watch the breath panel at the top, and the Ghost's wet footprints on the span that will swell next.</span></li>
<li><b>Brace</b><span>Space: at a vine node (the end of a span), plant her staff. The span stays swollen one breath longer for whoever is on it; she cannot walk until it is pulled (Space again).</span></li>
<li><b>Sit</b><span>E: at a rest ledge. When the band has gathered, sit with one pilgrim and hear their crack, or press on.</span></li>
</ul>
<p class="${P}flags">The band: ${esc(names)}${flags.adults > 5 ? "" : ""} (${flags.adults} adults; Tove walks beside her father, off the frieze's line). The breath is <b>${flags.steady ? "steady, six seconds" : "ragged, four to eight seconds"}</b>, ${flags.steady ? "because the first peal rang true" : "because the first peal did not ring true"}. ${still ? `${still} of the five towers ${still === 1 ? "is a Still Mountain" : "are Still Mountains"}: dry vines that never swell, and the longer way through ${still === 1 ? "its" : "their"} broken floors.` : "Every tower breathes."}</p>
<div class="${P}seq" role="group" aria-label="Sequence">${LEVELS.map((l, i) => `<button type="button" data-s="${i}" aria-pressed="${i === pick}">${esc(l.chapter)}<small>${esc(l.title)}</small></button>`).join("")}</div>
<button type="button" class="${P}go">Lead them on</button></div>`;
      const sync = () => {
        const l = LEVELS[pick];
        ov.querySelector("[data-k]").textContent = l.chapter + " · " + l.id;
        ov.querySelector("[data-scene]").textContent = l.scene;
        ov.querySelector("[data-goal]").textContent = l.goal;
        ov.querySelectorAll("[data-s]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.s === pick)));
      };
      ov.querySelectorAll("[data-s]").forEach((b) => b.addEventListener("click", () => { pick = +b.dataset.s; sync(); }));
      ov.querySelector("." + P + "go").addEventListener("click", () => {
        ov.hidden = true; ov.innerHTML = ""; build(LEVELS[pick]); layout(); setCamera(true); mode = "play";
        say(pick === 0 ? "The city's gate. The walls breathe; the first span ahead swells and slackens with them." : "The face of the Mountain. Agathe is last in the file, with her stick.");
        updateTop();
      });
      sync();
      ov.querySelector("." + P + "go").focus({ preventScroll: true });
    }

    buildPad();
    layout();
    build(LEVELS[0]);
    intro();
    wrap.__rw = { IMG, get S() { return S; }, get K() { return K; }, get band() { return band; }, get R() { return R; }, get lv() { return lv; }, get mode() { return mode; }, pos, segAt, eff, flags };
    artReady.then(() => { for (const k in RAST) delete RAST[k]; });
    raf = requestAnimationFrame(frame);

    return {
      unmount() {
        dead = true;
        cancelAnimationFrame(raf);
        ro.disconnect();
        timers.forEach(clearTimeout); timers.clear();
        for (const [t, ev, fn, o] of listeners) t.removeEventListener(ev, fn, o);
        listeners.length = 0;
        for (const k in IMG) delete IMG[k];
        for (const k in RAST) delete RAST[k];
        wrap.remove();
      },
    };
  },
};
