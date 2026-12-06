// Dr. Tox: Altrulan / Rubbing (1D, relief reveal by rubbing; DESIGN.md section 11, `g1_rubbing`; scenes s1_rubbing_1,
// s1_rubbing_2). Heelball brass rubbing: black heelball wax rubbed over white paper laid on an engraved brass, the
// rubbed field black with every engraved line left white, the rest still blank paper.
//
// A sheet of paper lies on a relief. Four weights go at its corners: an unweighted sheet slips, and what is rubbed
// while it slips comes up doubled. The heelball is a block that wears down: every stroke spends some, and there is
// enough for most of a sheet, not all of it. Drag across the sheet: the paper takes the wax and the relief comes up.
// Holding the wax in one place too long tears the paper (the sheet still counts, torn). The relief is divided into
// fields and the player chooses which to spend the wax on. Finish when ready, or when the wax is gone.
//
// Two pages, one after the other (the intro's "start at" button begins at the second):
//   1 The market (s1_rubbing_1): the brass of the Twelve, two rows of six standing shapes, the tallest haloed: Tove's
//     sheet. The brass stands on two pins and turns (the handle at its edge). Its other face is an RCC dedication plate
//     cut down to make the brass. Rubbing that face's letters (`rubbing.reverse_read`, +6 balance) spends wax Tove's
//     sheet would have had: her picture then has a blank corner.
//   2 The shrine door (s1_rubbing_2): the halos of the relief above, and below, under garlands the player lifts first,
//     the door's small plate. Its raised letters come up black (`rubbing.plate_revealed`, +4 balance). The page only
//     shows them. The curved relief tears more easily.
//
// Writes (data/flags.json): rubbing.sheets (ledger {for, subject}), rubbing.reverse_read, rubbing.plate_revealed,
// readings.balance (0 to 60, default 10). A replay undoes its own page's earlier writes first (rubbing.bal_1,
// rubbing.bal_2 hold what each page added), so nothing is counted twice. Reads only readings.balance and the ledger.
// Failure: none. The page ends `win` when every sheet made is clean (not torn, not doubled) and `done` otherwise.
//
// Art (games/dr-tox-altrulan/art/ASSET_MAP.md, "Rubbing"): rubbing-{twelve,dedication,halos,doorplate}-{paper,rubbed},
// rubbing-stroke (the mask stamp), rubbing-weight, rubbing-heelball, rubbing-heelball-worn, rubbing-tear, rubbing-turn,
// rubbing-garland, rubbing-ground-market, rubbing-ground-door. Every id falls back to a drawing made here.
//
// Quoted (DESIGN.md section 11): "the truth is stamped on the equipment, and no one inside the program reads it"
// (bible Part III). Chemistry appears nowhere; nobody is drawn; the shapes on the brass are the art's faceless robes.
//
// Added for the game (not in DESIGN.md; the author approves or strikes): the amounts of wax (in grid cells) and the
// thresholds (a field is whole at 75 percent and blank under 20, the letters read at 60, the plate at 65); the field divisions and their
// names; that turning the brass lifts the weights and lays a second sheet; the slip offset; the tear times (1.4 s at the
// market, 0.9 s on the curved relief); the garlands' number and places; the ledger's "for" words (Tove, the keeper, the
// shrine); the brass's edge shown in the Age's gray-teal on its other face; the win rule; every card and caption.

const P = "dta-rb-";
const HEEL = "#151311", PAPER = "#F4F1E8", GHOST = "#d9d3c4", STONE = "#77716a", SLATE = "#2b2824", DUST = "#cfc9bb";
const BRASS = "#A07A3C", AGE = "#5E7375";
const SERIF = "'Cormorant Garamond','EB Garamond',Georgia,'Times New Roman',serif";
const BODY = "Georgia,'Times New Roman',serif";

const CELL = 10;            // the coverage grid, in sheet units
const RAD = 24;             // half the stroke's width, in sheet units
const HALF = 30;            // half the stroke's length along the drag
const DAB = 6;              // spacing of stamps along a drag
const LEN_COST = 0.08;      // wax spent per unit of drag on paper, beyond what newly takes the wax
const WHOLE = 0.75;         // a field is whole at this share rubbed
const BLANK = 0.2;          // under this share a field is a blank corner
const TEAR_R = 22;          // a stroke held within this radius for the tear time tears the paper
const SLIP = [11, 7];       // where the sheet slides to when it is not weighted
const WAX_LOW = 0.2;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// A face: one sheet of paper on one relief. `parts` copy regions of the art's 800 x 600 sheets into the face.
const FACES = {
  twelve: {
    name: "the brass of the Twelve", w: 800, h: 600, raised: false,
    parts: [{ key: "twelve", sx: 0, sy: 0, sw: 800, sh: 600, dx: 0, dy: 0 }],
    fields: [
      { id: "ul", name: "the upper row, left, with the haloed one", x: 40, y: 40, w: 360, h: 265 },
      { id: "ur", name: "the upper row, right", x: 400, y: 40, w: 360, h: 265 },
      { id: "ll", name: "the lower row, left", x: 40, y: 305, w: 360, h: 255 },
      { id: "lr", name: "the lower row, right", x: 400, y: 305, w: 360, h: 255 },
    ],
  },
  dedication: {
    name: "the brass's other face", w: 800, h: 600, raised: true,
    parts: [{ key: "dedication", sx: 0, sy: 0, sw: 800, sh: 600, dx: 0, dy: 0 }],
    fields: [
      { id: "letters", name: "the letters", x: 40, y: 40, w: 720, h: 250 },
      { id: "names", name: "the eleven names", x: 40, y: 290, w: 720, h: 270 },
    ],
  },
  shrine: {
    name: "the shrine door", w: 800, h: 900, raised: false,
    parts: [
      { key: "halos", sx: 0, sy: 0, sw: 800, sh: 600, dx: 0, dy: 0 },
      { key: "doorplate", sx: 0, sy: 150, sw: 800, sh: 300, dx: 0, dy: 600 },
    ],
    fields: [
      { id: "halos", name: "the halos", x: 40, y: 40, w: 720, h: 380 },
      { id: "shape", name: "the standing shape and its garland", x: 40, y: 420, w: 720, h: 150 },
      { id: "plate", name: "the plate", x: 170, y: 630, w: 460, h: 240 },
    ],
  },
};

const PAGES = [
  {
    n: 1, scene: "s1_rubbing_1", place: "The market", ground: "rubbing-ground-market", faces: ["twelve", "dedication"],
    wax: 4300, tearMs: 1400, garlands: [],
  },
  {
    n: 2, scene: "s1_rubbing_2", place: "The shrine door", ground: "rubbing-ground-door", faces: ["shrine"],
    wax: 4600, tearMs: 900,
    garlands: [{ x: 150, y: 612, w: 340, r: -5 }, { x: 330, y: 700, w: 330, r: 6 }, { x: 196, y: 768, w: 370, r: -2 }],
  },
];

function css() {
  return `
.${P}page{position:absolute;inset:0;display:flex;flex-direction:column;overflow:hidden;background:${SLATE};color:${PAPER};font-family:${BODY};-webkit-tap-highlight-color:transparent}
.${P}page *{box-sizing:border-box}
.${P}band{position:relative;z-index:3;flex:0 0 auto;display:flex;align-items:center;gap:10px;padding:6px 12px;background:${HEEL};border-bottom:2px solid ${STONE}}
.${P}band h1{margin:0;flex:1 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font:600 clamp(19px,4.4vw,30px) ${SERIF};letter-spacing:.12em;text-transform:uppercase}
.${P}no{flex:0 0 auto;font:600 clamp(12px,2.6vw,16px) ${SERIF};letter-spacing:.08em;color:${DUST};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:46vw}
.${P}help{flex:0 0 auto;width:34px;height:34px;border:1px solid ${DUST};border-radius:50%;background:transparent;color:${PAPER};font:600 18px ${SERIF};cursor:pointer;padding:0}
.${P}body{position:relative;flex:1 1 auto;min-height:0;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto;grid-template-areas:"stage" "side"}
.${P}ground{position:absolute;inset:0;z-index:0;pointer-events:none;background:${SLATE} center/cover no-repeat}
.${P}stage{grid-area:stage;position:relative;z-index:1;min-height:0;overflow:hidden}
.${P}wrap{position:absolute;left:0;top:0;transition:transform .32s ease-in}
.${P}wrap.${P}flip{transform:scaleX(.03)}
.${P}edge{position:absolute;inset:calc(var(--sw,600px) * -.022);background:${BRASS};box-shadow:0 10px 26px rgba(0,0,0,.55);border-radius:3px}
.${P}wrap.${P}back .${P}edge{background:${AGE}}
.${P}cv{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:crosshair;outline:none}
.${P}cv:focus-visible{box-shadow:0 0 0 3px ${PAPER},0 0 0 6px ${HEEL}}
.${P}slot{position:absolute;width:calc(var(--sw,600px) * .12);height:calc(var(--sw,600px) * .12);margin:calc(var(--sw,600px) * -.06) 0 0 calc(var(--sw,600px) * -.06);padding:0;border:0;background:transparent;cursor:pointer;z-index:2}
.${P}slot::before{content:"";position:absolute;inset:16%;border:2px dashed ${STONE};border-radius:50%;background:rgba(244,241,232,.35)}
.${P}slot.${P}on::before{display:none}
.${P}slot img,.${P}slot span{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none}
.${P}slot:focus-visible,.${P}garl:focus-visible,.${P}turn:focus-visible,.${P}btn:focus-visible,.${P}help:focus-visible,.${P}pile:focus-visible{outline:3px solid ${PAPER};outline-offset:2px}
.${P}turn{position:absolute;right:calc(var(--sw,600px) * -.1);top:50%;width:calc(var(--sw,600px) * .085);height:calc(var(--sw,600px) * .16);transform:translateY(-50%);padding:0;border:0;background:transparent;cursor:pointer;z-index:2}
.${P}turn img,.${P}turn span{width:100%;height:100%;display:block;pointer-events:none}
.${P}garl{position:absolute;padding:0;border:0;background:transparent;cursor:pointer;z-index:2;transform-origin:50% 30%;transition:transform .45s ease-in,opacity .45s ease-in}
.${P}garl img,.${P}garl span{width:100%;height:100%;display:block;pointer-events:none}
.${P}garl.${P}gone{opacity:0;transform:translate(0,-60%) rotate(-14deg)!important;pointer-events:none}
.${P}side{grid-area:side;position:relative;z-index:2;display:grid;gap:6px 10px;padding:8px 10px;background:rgba(21,19,17,.88);border-top:1px solid ${STONE};grid-template-columns:auto minmax(0,1fr);grid-template-areas:"tools cap" "act act"}
.${P}tools{grid-area:tools;display:flex;flex-direction:column;align-items:center;gap:4px}
.${P}heel{position:relative;width:96px;height:53px}
.${P}heel>*{position:absolute;left:0;top:0;width:100%;height:100%;display:block;transform-origin:15% 50%;transition:opacity .2s,transform .2s}
.${P}lab{font:600 10px ${BODY};letter-spacing:.14em;text-transform:uppercase;color:${DUST}}
.${P}pile{display:flex;align-items:center;gap:2px;min-height:30px;padding:0;border:0;background:transparent;cursor:pointer}
.${P}pile i{display:block;width:28px;height:28px}
.${P}pile i>*{width:100%;height:100%;display:block}
.${P}cap{grid-area:cap;min-width:0;align-self:center;font-size:13px;line-height:1.38}
.${P}cap h3{margin:0 0 2px;font:600 clamp(15px,3.6vw,19px) ${SERIF};letter-spacing:.06em}
.${P}cap p{margin:0}
.${P}cap .${P}note{color:${DUST};font-size:12.5px}
.${P}act{grid-area:act;display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
.${P}btn{font:600 14px ${SERIF};letter-spacing:.08em;border:1px solid ${DUST};background:transparent;color:${PAPER};padding:6px 14px;min-height:40px;cursor:pointer;border-radius:2px}
.${P}btn:hover{background:rgba(244,241,232,.1)}
.${P}btn.${P}go{background:${PAPER};color:${HEEL};border-color:${PAPER}}
.${P}btn[disabled]{opacity:.4;cursor:default}
.${P}ov{position:absolute;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(21,19,17,.84);overflow:auto}
.${P}card{width:min(560px,100%);max-height:100%;overflow:auto;background:${PAPER};color:${HEEL};padding:16px 20px 18px;box-shadow:0 12px 40px rgba(0,0,0,.6);border:1px solid ${DUST}}
.${P}card .${P}kick{font:600 11px ${BODY};letter-spacing:.16em;text-transform:uppercase;color:${STONE}}
.${P}card h2{margin:2px 0 8px;font:600 clamp(24px,5.4vw,32px) ${SERIF};letter-spacing:.06em}
.${P}card p{margin:0 0 8px;font-size:14px;line-height:1.48}
.${P}card ul{margin:0 0 8px;padding:0;list-style:none}
.${P}card li{font-size:13.5px;line-height:1.42;margin:0 0 5px;display:flex;gap:10px}
.${P}card li b{flex:0 0 66px;font:600 15px ${SERIF};letter-spacing:.05em}
.${P}card blockquote{margin:0 0 10px;padding:4px 12px;border-left:3px solid ${HEEL};font:italic 500 17px/1.35 ${SERIF}}
.${P}card blockquote cite{display:block;margin-top:3px;font:400 11px ${BODY};font-style:normal;color:${STONE}}
.${P}card .${P}snaps{display:flex;gap:10px;flex-wrap:wrap;margin:0 0 10px}
.${P}card figure{margin:0;flex:1 1 200px;max-width:100%}
.${P}card figure canvas{display:block;width:auto;max-width:100%;max-height:42vh;height:auto;box-shadow:0 2px 8px rgba(0,0,0,.35)}
.${P}card figcaption{font:600 11px ${BODY};letter-spacing:.1em;text-transform:uppercase;color:${STONE};margin-top:4px}
.${P}card .${P}btn{color:${HEEL};border-color:${HEEL}}
.${P}card .${P}btn.${P}go{background:${HEEL};color:${PAPER}}
.${P}btns{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
@media (min-width:900px){
.${P}body{grid-template-columns:minmax(0,1fr) 290px;grid-template-rows:minmax(0,1fr);grid-template-areas:"stage side"}
.${P}side{grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto auto;grid-template-areas:"tools" "cap" "act";align-content:center;border-top:0;border-left:1px solid ${STONE};padding:18px 16px;gap:16px}
.${P}heel{width:160px;height:89px}
.${P}pile i{width:40px;height:40px}
.${P}cap{font-size:14px;align-self:start}
.${P}act{justify-content:flex-start}
}
@media (prefers-reduced-motion:reduce){.${P}page *{animation:none!important;transition:none!important}}
`;
}

// ---- fallback drawings (only when the bundle lacks an id) ------------------------------------------------
function fbFace(g, key, rubbed) {
  const raised = key === "dedication" || key === "doorplate";
  g.fillStyle = PAPER; g.fillRect(0, 0, 800, 600);
  if (rubbed && !raised) { g.fillStyle = HEEL; g.fillRect(30, 30, 740, 540); }
  if (rubbed && raised) { g.fillStyle = DUST; g.fillRect(30, 30, 740, 540); }
  const c = !rubbed ? GHOST : raised ? HEEL : PAPER;
  g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 4;
  if (key === "twelve") {
    g.strokeRect(40, 40, 720, 520);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) {
      const x = 120 + i * 112, y = r ? 520 : 290;
      g.beginPath(); g.moveTo(x - 30, y); g.lineTo(x - 20, y - 150); g.arc(x, y - 160, 20, Math.PI, 0); g.lineTo(x + 30, y); g.closePath(); g.stroke();
      if (!r && i === 2) for (const rr of [24, 34]) { g.beginPath(); g.arc(x, y - 168, rr, 0, Math.PI * 2); g.stroke(); }
    }
  } else if (key === "halos") {
    g.strokeRect(40, 180, 720, 380);
    for (const rr of [70, 110, 150, 190, 230]) { g.beginPath(); g.arc(400, 300, rr, 0, Math.PI * 2); g.stroke(); }
    g.beginPath(); g.moveTo(360, 560); g.lineTo(380, 360); g.arc(400, 340, 22, Math.PI, 0); g.lineTo(440, 560); g.stroke();
  } else {
    g.lineWidth = 12; g.strokeRect(raised && key === "doorplate" ? 170 : 40, key === "doorplate" ? 180 : 40, key === "doorplate" ? 460 : 720, key === "doorplate" ? 240 : 520);
    g.textAlign = "center"; g.font = "bold 110px sans-serif";
    if (key === "doorplate") { g.font = "bold 140px sans-serif"; g.fillText("RCC", 400, 350); }
    else {
      g.fillText("RCC", 400, 160); g.font = "bold 36px sans-serif"; g.fillText("TOWER THREE", 400, 214);
      g.font = "28px sans-serif"; g.fillText("DEDICATED BY THE BOARD", 400, 258);
      for (let k = 0; k < 11; k++) g.fillRect(k < 10 ? 110 + (k % 2) * 300 : 260, 298 + Math.floor(k / 2) * 40, 180, 22);
    }
  }
}
const FB = {
  "rubbing-weight": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><ellipse cx="50" cy="54" rx="40" ry="34" fill="#000" opacity=".3"/><ellipse cx="46" cy="48" rx="40" ry="34" fill="${STONE}"/></svg>`,
  "rubbing-heelball": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 100"><rect x="16" y="24" width="150" height="60" rx="14" fill="#1d1a17" stroke="${STONE}"/></svg>`,
  "rubbing-heelball-worn": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 100"><path d="M30,30 L86,26 L104,80 L30,84Z" fill="#1d1a17" stroke="${STONE}"/></svg>`,
  "rubbing-turn": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 180"><rect x="30" y="40" width="36" height="130" rx="16" fill="#5a554e"/><path d="M22,64 A28,28 0 1 1 74,64" fill="none" stroke="${PAPER}" stroke-width="4"/></svg>`,
  "rubbing-garland": `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 140"><path d="M8,20 C120,140 280,140 392,20" fill="none" stroke="${HEEL}" stroke-width="16"/></svg>`,
};

export default {
  mount(root, api) {
    const RM = !!api.reducedMotion;
    const art = api.art || null;
    const has = (id) => { try { return !!(art && art.has(id)); } catch { return false; } };
    const url = (id) => { try { return has(id) ? art.url(id) : ""; } catch { return ""; } };
    const imgOf = (id) => { try { return has(id) && art.img ? Promise.resolve(art.img(id)).catch(() => null) : Promise.resolve(null); } catch { return Promise.resolve(null); } };
    const shared = api.shared || { get: (k, d) => d, set() {} };
    const sget = (k, d) => { try { const v = shared.get(k, d); return v === undefined || v === null ? d : v; } catch { return d; } };
    const sset = (k, v) => { try { shared.set(k, v); } catch { /* storage off */ } };
    const num = (k, d) => { const v = Number(sget(k, d)); return Number.isFinite(v) ? v : d; };

    const timers = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
    const offs = [];
    const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); offs.push(() => el.removeEventListener(ev, fn, opt)); };
    const mk = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
    const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
    let dead = false;

    function artEl(id, parent, alt) {
      const u = url(id);
      if (u) { const i = mk("img", null, parent); i.src = u; i.alt = alt || ""; i.draggable = false; return i; }
      if (FB[id]) { const s = mk("span", null, parent); s.innerHTML = FB[id]; s.setAttribute("role", "img"); s.setAttribute("aria-label", alt || ""); return s; }
      return null;
    }

    const style = mk("style", null, root); style.textContent = css();
    const page = mk("div", P + "page", root);
    page.setAttribute("aria-label", "Rubbing: heelball wax on paper laid over a relief");
    const dom = {};
    const band = mk("div", P + "band", page);
    dom.title = mk("h1", null, band, "Rubbing");
    dom.no = mk("div", P + "no", band, "");
    dom.help = mk("button", P + "help", band, "?"); dom.help.type = "button"; dom.help.setAttribute("aria-label", "How to play");
    const body = mk("div", P + "body", page);
    dom.ground = mk("div", P + "ground", body);
    dom.stage = mk("div", P + "stage", body);
    dom.wrap = mk("div", P + "wrap", dom.stage);
    mk("div", P + "edge", dom.wrap);
    dom.cv = mk("canvas", P + "cv", dom.wrap);
    dom.cv.tabIndex = 0; dom.cv.setAttribute("role", "img");
    const g = dom.cv.getContext("2d");
    dom.side = mk("div", P + "side", body);
    dom.tools = mk("div", P + "tools", dom.side);
    dom.heel = mk("div", P + "heel", dom.tools); dom.heel.setAttribute("role", "img");
    dom.heelWorn = artEl("rubbing-heelball-worn", dom.heel, "");
    dom.heelWhole = artEl("rubbing-heelball", dom.heel, "");
    mk("div", P + "lab", dom.tools, "Heelball");
    dom.pile = mk("button", P + "pile", dom.tools); dom.pile.type = "button";
    mk("div", P + "lab", dom.tools, "Weights");
    dom.cap = mk("div", P + "cap", dom.side); dom.cap.setAttribute("aria-live", "polite");
    dom.act = mk("div", P + "act", dom.side);
    dom.turnBtn = mk("button", P + "btn", dom.act, "Turn the brass"); dom.turnBtn.type = "button";
    dom.finish = mk("button", P + "btn " + P + "go", dom.act, "Finish"); dom.finish.type = "button";

    // ---- state ------------------------------------------------------------------------------------------
    let mode = "intro";           // intro | load | play | turning | card | over
    let pi = 0, PG = PAGES[0], firstPage = 0;
    let faces = {}, face = null;  // per-face state for this page
    let wax = 0, waxMax = 1;
    let stamp = null;             // the rubbing-stroke image, or null
    let tmp = null;               // scratch canvas for compositing
    let stroke = null;            // { pid, last, t0, hist, slip, kb }
    let cursor = null, kbFocus = false;
    let msg = "", msgT = null, raf = 0, dirty = true;
    let garlands = [];            // { x, y, w, h, r, lifted, el }
    let loadToken = 0;
    const results = [];
    const L = { W: 0, H: 0, s: 1, dpr: 1 };

    // ---- the faces --------------------------------------------------------------------------------------
    async function buildFace(key) {
      const F = FACES[key];
      const paperC = canvas(F.w, F.h), rubC = canvas(F.w, F.h);
      const pg = paperC.getContext("2d"), rg = rubC.getContext("2d");
      pg.fillStyle = PAPER; pg.fillRect(0, 0, F.w, F.h);
      rg.fillStyle = PAPER; rg.fillRect(0, 0, F.w, F.h);
      for (const part of F.parts) {
        for (const [ctx, kind] of [[pg, "paper"], [rg, "rubbed"]]) {
          const im = await imgOf(`rubbing-${part.key}-${kind}`);
          if (im) { try { ctx.drawImage(im, part.sx, part.sy, part.sw, part.sh, part.dx, part.dy, part.sw, part.sh); continue; } catch { /* fall back */ } }
          const fc = canvas(800, 600); fbFace(fc.getContext("2d"), part.key, kind === "rubbed");
          ctx.drawImage(fc, part.sx, part.sy, part.sw, part.sh, part.dx, part.dy, part.sw, part.sh);
        }
      }
      const gw = Math.ceil(F.w / CELL), gh = Math.ceil(F.h / CELL);
      const valid = new Uint8Array(gw * gh);
      for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
        const cx = (i + 0.5) * CELL, cy = (j + 0.5) * CELL;
        valid[j * gw + i] = cx > 20 && cx < F.w - 20 && cy > 20 && cy < F.h - 20 ? 1 : 0;
      }
      return {
        key, F, paperC, rubC, mask0: canvas(F.w, F.h), mask1: canvas(F.w, F.h), marks: canvas(F.w, F.h),
        gw, gh, valid, cov: new Uint8Array(gw * gh), weights: [false, false, false, false],
        slipped: false, tears: [], spent: 0,
      };
    }
    function fieldShare(fs, fd) {
      let n = 0, c = 0;
      const i0 = Math.floor(fd.x / CELL), i1 = Math.ceil((fd.x + fd.w) / CELL), j0 = Math.floor(fd.y / CELL), j1 = Math.ceil((fd.y + fd.h) / CELL);
      for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { if (i < 0 || j < 0 || i >= fs.gw || j >= fs.gh) continue; n++; if (fs.cov[j * fs.gw + i]) c++; }
      return n ? c / n : 0;
    }
    const shares = (fs) => Object.fromEntries(fs.F.fields.map((fd) => [fd.id, fieldShare(fs, fd)]));
    function totalShare(fs) { let n = 0, c = 0; for (let k = 0; k < fs.cov.length; k++) if (fs.valid[k]) { n++; if (fs.cov[k]) c++; } return n ? c / n : 0; }
    const laid = (fs) => fs.weights.filter(Boolean).length;

    // ---- rubbing ----------------------------------------------------------------------------------------
    const inGarland = (x, y) => garlands.some((q) => !q.lifted && x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h);
    function dab(x, y, dx, dy) {
      const fs = face, F = fs.F;
      // coverage: cells whose centre lies within RAD of the stroke's short centre line
      let fresh = 0;
      const ax = x - dx * HALF, ay = y - dy * HALF, bx = x + dx * HALF, by = y + dy * HALF;
      const ext = HALF + RAD;
      const i0 = Math.max(0, Math.floor((x - ext) / CELL)), i1 = Math.min(fs.gw - 1, Math.floor((x + ext) / CELL));
      const j0 = Math.max(0, Math.floor((y - ext) / CELL)), j1 = Math.min(fs.gh - 1, Math.floor((y + ext) / CELL));
      const r2 = (RAD * 0.92) ** 2;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = j * fs.gw + i; if (!fs.valid[k] || fs.cov[k]) continue;
        const cx = (i + 0.5) * CELL, cy = (j + 0.5) * CELL;
        if (inGarland(cx, cy)) continue;
        let t = ((cx - ax) * (bx - ax) + (cy - ay) * (by - ay)) / (4 * HALF * HALF); t = clamp(t, 0, 1);
        const px = ax + (bx - ax) * t - cx, py = ay + (by - ay) * t - cy;
        if (px * px + py * py <= r2) { fs.cov[k] = 1; fresh++; }
      }
      // the visible mask: the stroke stamp laid along the drag
      const m = (stroke && stroke.slip ? fs.mask1 : fs.mask0).getContext("2d");
      m.save();
      if (garlands.some((q) => !q.lifted)) {
        m.beginPath(); m.rect(0, 0, F.w, F.h);
        for (const q of garlands) if (!q.lifted) m.rect(q.x, q.y, q.w, q.h);
        m.clip("evenodd");
      }
      const ox = stroke && stroke.slip ? SLIP[0] : 0, oy = stroke && stroke.slip ? SLIP[1] : 0;
      m.translate(x + ox, y + oy); m.rotate(Math.atan2(dy, dx));
      if (stamp) { const kx = 2 * (HALF + RAD) / 112, ky = 2 * RAD * 1.05 / 20; m.drawImage(stamp, -(8 * kx + HALF + RAD), -31 * ky, 128 * kx, 64 * ky); }
      else { m.fillStyle = "#000"; m.beginPath(); m.moveTo(-HALF, -RAD); m.lineTo(HALF, -RAD); m.arc(HALF, 0, RAD, -Math.PI / 2, Math.PI / 2); m.lineTo(-HALF, RAD); m.arc(-HALF, 0, RAD, Math.PI / 2, Math.PI * 1.5); m.fill(); }
      m.restore();
      const cost = fresh + LEN_COST * DAB;
      fs.spent += cost;
      wax = Math.max(0, wax - cost);
      dirty = true;
    }
    function rubTo(q) {
      if (!stroke) return;
      const p = stroke.last;
      const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
      if (d < 1) return;
      const ux = dx / d, uy = dy / d;
      let blocked = false;
      for (let s = DAB; s <= d + 0.01; s += DAB) {
        const x = p.x + ux * s, y = p.y + uy * s;
        if (inGarland(x, y)) { blocked = true; continue; }
        dab(x, y, ux, uy);
        if (wax <= 0) break;
      }
      const used = Math.floor(d / DAB) * DAB;
      stroke.last = used >= DAB ? { x: p.x + ux * used, y: p.y + uy * used } : p;
      if (blocked) say("A garland lies over the paper there. Lift it first.");
      if (wax <= 0) outOfWax();
    }
    function startStroke(pt, pid, kb) {
      if (mode !== "play" || wax <= 0) return false;
      if (inGarland(pt.x, pt.y)) { say("A garland lies over the paper there. Lift it first."); return false; }
      const slip = laid(face) < 4;
      if (slip && !face.slipped) say("Unweighted, the sheet slides under the wax. What is rubbed now comes up doubled.");
      if (slip) face.slipped = true;
      stroke = { pid, last: pt, t0: performance.now(), hist: [{ x: pt.x, y: pt.y, t: performance.now() }], slip, kb };
      kick();
      return true;
    }
    function endStroke() { if (!stroke) return; stroke = null; caption(); dirty = true; kick(); }
    function tear(pt) {
      const fs = face, m = fs.marks.getContext("2d");
      const sz = 110;
      if (tearImg) m.drawImage(tearImg, pt.x - sz / 2, pt.y - sz / 2, sz, sz);
      else { m.strokeStyle = "#2a2622"; m.lineWidth = 9; m.beginPath(); m.moveTo(pt.x - 42, pt.y + 6); m.lineTo(pt.x - 10, pt.y - 8); m.lineTo(pt.x + 16, pt.y + 7); m.lineTo(pt.x + 42, pt.y - 4); m.stroke(); }
      fs.tears.push({ x: Math.round(pt.x), y: Math.round(pt.y) });
      stroke = null;
      say("Held too long in one place, the paper tears. The sheet still counts, torn.");
      dirty = true;
    }
    let tearImg = null;
    function outOfWax() {
      stroke = null;
      if (mode !== "play") return;
      say("The heelball is worn to nothing.");
      mode = "card";
      later(() => { if (!dead) finishPage(true); }, RM ? 300 : 1100);
    }

    // ---- drawing ----------------------------------------------------------------------------------------
    function compose(ctx, fs, s) {
      const F = fs.F;
      ctx.drawImage(fs.paperC, 0, 0, F.w * s, F.h * s);
      if (!tmp || tmp.width !== F.w || tmp.height !== F.h) tmp = canvas(F.w, F.h);
      const t = tmp.getContext("2d");
      for (const [mask, ox, oy, a] of [[fs.mask0, 0, 0, 1], [fs.mask1, SLIP[0], SLIP[1], 0.8]]) {
        if (mask === fs.mask1 && !fs.slipped) continue;
        t.globalCompositeOperation = "source-over"; t.clearRect(0, 0, F.w, F.h);
        t.drawImage(fs.rubC, ox, oy);
        t.globalCompositeOperation = "destination-in"; t.drawImage(mask, 0, 0);
        t.globalCompositeOperation = "source-over";
        ctx.globalAlpha = a; ctx.drawImage(tmp, 0, 0, F.w * s, F.h * s); ctx.globalAlpha = 1;
      }
      ctx.drawImage(fs.marks, 0, 0, F.w * s, F.h * s);
    }
    function draw() {
      if (!face || !L.W) return;
      const k = L.s * L.dpr;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, dom.cv.width, dom.cv.height);
      compose(g, face, k);
      if (cursor && (kbFocus || stroke) && mode === "play") {
        g.save(); g.scale(k, k);
        g.strokeStyle = stroke ? HEEL : STONE; g.lineWidth = 2 / L.s; g.setLineDash([6 / L.s, 4 / L.s]);
        g.beginPath(); g.ellipse(cursor.x, cursor.y, HALF + RAD, RAD, 0, 0, Math.PI * 2); g.stroke();
        g.restore();
      }
    }
    function frame(now) {
      raf = 0; if (dead) return;
      if (stroke && mode === "play") {
        const pos = stroke.last;
        stroke.hist.push({ x: pos.x, y: pos.y, t: now });
        while (stroke.hist.length && stroke.hist[0].t < now - PG.tearMs) stroke.hist.shift();
        if (now - stroke.t0 >= PG.tearMs && stroke.hist.every((h) => Math.hypot(h.x - pos.x, h.y - pos.y) <= TEAR_R)) tear(pos);
      }
      if (dirty) { dirty = false; draw(); tools(); }
      if (stroke) raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf && !dead) raf = requestAnimationFrame(frame); }

    function tools() {
      const f = waxMax ? wax / waxMax : 0;
      if (dom.heelWhole) { dom.heelWhole.style.opacity = String(f > 0 ? clamp(0.25 + f, 0, 1) : 0); dom.heelWhole.style.transform = `scaleX(${(0.35 + 0.65 * f).toFixed(3)})`; }
      if (dom.heelWorn) dom.heelWorn.style.opacity = String(f > 0 ? clamp(1 - f * 1.6, 0, 1) : 0.25);
      dom.heel.setAttribute("aria-label", f <= 0 ? "The heelball is gone" : f < WAX_LOW ? "A stub of heelball left" : f < 0.6 ? "The heelball, half worn" : "The heelball, mostly whole");
    }
    function pileView() {
      dom.pile.innerHTML = "";
      const left = face ? 4 - laid(face) : 0;
      for (let i = 0; i < left; i++) { const it = mk("i", null, dom.pile); artEl("rubbing-weight", it, ""); }
      if (!left && face) mk("span", P + "lab", dom.pile, "all four laid");
      dom.pile.setAttribute("aria-label", left ? `${left} ${left === 1 ? "weight" : "weights"} to lay: lay the next` : "All four weights are laid");
      dom.pile.disabled = !left;
      if (face) for (let c = 0; c < 4; c++) {
        const sl = dom.slots[c]; const onw = face.weights[c];
        sl.classList.toggle(P + "on", onw);
        sl.innerHTML = ""; if (onw) artEl("rubbing-weight", sl, "");
        sl.setAttribute("aria-label", `${["Top left", "Top right", "Bottom left", "Bottom right"][c]} corner: ${onw ? "weighted; lift the weight" : "lay a weight"}`);
      }
    }

    // ---- layout -----------------------------------------------------------------------------------------
    function layout() {
      if (!face) return;
      const W = dom.stage.clientWidth, H = dom.stage.clientHeight;
      if (!W || !H) return;
      const F = face.F;
      const padX = Math.max(26, W * (PG.faces.length > 1 ? 0.11 : 0.06)), padY = Math.max(16, H * 0.045);
      const sw = Math.max(120, Math.min(W - padX * 2, (H - padY * 2) * F.w / F.h));
      const sh = sw * F.h / F.w;
      L.W = sw; L.H = sh; L.s = sw / F.w; L.dpr = Math.min(2, window.devicePixelRatio || 1);
      dom.wrap.style.left = `${(W - sw) / 2}px`; dom.wrap.style.top = `${(H - sh) / 2}px`;
      dom.wrap.style.width = `${sw}px`; dom.wrap.style.height = `${sh}px`;
      dom.wrap.style.setProperty("--sw", `${sw}px`);
      dom.cv.width = Math.round(sw * L.dpr); dom.cv.height = Math.round(sh * L.dpr);
      const inset = 0.045;
      const pos = [[inset, inset * F.w / F.h], [1 - inset, inset * F.w / F.h], [inset, 1 - inset * F.w / F.h], [1 - inset, 1 - inset * F.w / F.h]];
      dom.slots.forEach((sl, c) => { sl.style.left = `${pos[c][0] * 100}%`; sl.style.top = `${pos[c][1] * 100}%`; });
      for (const q of garlands) {
        q.el.style.left = `${q.x / F.w * 100}%`; q.el.style.top = `${q.y / F.h * 100}%`;
        q.el.style.width = `${q.w / F.w * 100}%`; q.el.style.height = `${q.h / F.h * 100}%`;
        q.el.style.transform = `rotate(${q.r}deg)`;
      }
      dirty = true; draw(); dirty = false; tools();
    }

    // ---- input: pointer ---------------------------------------------------------------------------------
    function toSheet(e) {
      const r = dom.cv.getBoundingClientRect();
      if (!r.width || !face) return null;
      return { x: clamp((e.clientX - r.left) / r.width * face.F.w, 0, face.F.w), y: clamp((e.clientY - r.top) / r.height * face.F.h, 0, face.F.h) };
    }
    on(dom.cv, "pointerdown", (e) => {
      if (mode !== "play" || (e.button != null && e.button > 0) || stroke) return;
      const pt = toSheet(e); if (!pt) return;
      kbFocus = false; cursor = pt;
      if (startStroke(pt, e.pointerId, false)) { try { dom.cv.setPointerCapture(e.pointerId); } catch { /* none */ } e.preventDefault(); }
    });
    on(dom.cv, "pointermove", (e) => {
      if (!stroke || stroke.kb || e.pointerId !== stroke.pid) return;
      const pt = toSheet(e); if (!pt) return;
      cursor = pt; rubTo(pt);
    });
    const up = (e) => { if (stroke && !stroke.kb && e.pointerId === stroke.pid) { try { dom.cv.releasePointerCapture(e.pointerId); } catch { /* none */ } endStroke(); } };
    on(dom.cv, "pointerup", up);
    on(dom.cv, "pointercancel", up);
    on(dom.cv, "lostpointercapture", up);

    // ---- input: keys (arrows move the heelball; hold Space to press it to the paper) -----------------------
    on(dom.cv, "focus", () => { kbFocus = true; if (!cursor && face) cursor = { x: face.F.w / 2, y: face.F.h / 2 }; dirty = true; kick(); });
    on(dom.cv, "blur", () => { kbFocus = false; if (stroke && stroke.kb) endStroke(); dirty = true; kick(); });
    on(dom.cv, "keydown", (e) => {
      if (mode !== "play" || e.ctrlKey || e.metaKey || e.altKey || !face) return;
      const k = e.key;
      if (k === " " || k === "Spacebar") {
        e.preventDefault();
        if (!e.repeat && !stroke) { if (!cursor) cursor = { x: face.F.w / 2, y: face.F.h / 2 }; startStroke({ ...cursor }, -1, true); }
        return;
      }
      const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      if (!dir) return;
      e.preventDefault();
      const st = e.shiftKey ? 48 : 18;
      if (!cursor) cursor = { x: face.F.w / 2, y: face.F.h / 2 };
      const nx = clamp(cursor.x + dir[0] * st, 0, face.F.w), ny = clamp(cursor.y + dir[1] * st, 0, face.F.h);
      cursor = { x: nx, y: ny };
      if (stroke && stroke.kb) rubTo(cursor);
      dirty = true; kick();
    });
    on(dom.cv, "keyup", (e) => { if ((e.key === " " || e.key === "Spacebar") && stroke && stroke.kb) { e.preventDefault(); endStroke(); } });

    // ---- weights, turning, garlands ---------------------------------------------------------------------
    dom.slots = [0, 1, 2, 3].map((c) => {
      const sl = mk("button", P + "slot", dom.wrap); sl.type = "button";
      on(sl, "click", () => { if (mode !== "play" || stroke) return; setWeight(c, !face.weights[c]); });
      return sl;
    });
    function setWeight(c, v) {
      face.weights[c] = v; pileView();
      const n = laid(face);
      say(v ? (n === 4 ? "Four weights: the sheet lies still." : `A weight laid. ${4 - n} to go.`) : "A weight lifted. The sheet can slide.");
    }
    on(dom.pile, "click", () => {
      if (mode !== "play" || !face || stroke) return;
      const c = face.weights.indexOf(false);
      if (c >= 0) setWeight(c, true);
    });
    dom.turn = mk("button", P + "turn", dom.wrap); dom.turn.type = "button"; dom.turn.setAttribute("aria-label", "Turn the brass on its pins");
    artEl("rubbing-turn", dom.turn, "");
    function turnBrass() {
      if (mode !== "play" || stroke || PG.faces.length < 2) return;
      const next = face.key === PG.faces[0] ? PG.faces[1] : PG.faces[0];
      mode = "turning";
      const swap = () => {
        if (dead) return;
        face.weights = [false, false, false, false];
        face = faces[next];
        face.weights = [false, false, false, false];
        dom.wrap.classList.toggle(P + "back", face.key !== PG.faces[0]);
        cursor = null; layout(); pileView(); say(face.key === PG.faces[0]
          ? "The brass turned back. Tove's sheet lies on the Twelve again; lay the weights."
          : "The brass turned on its pins. Its other face is cut from an older plate. A fresh sheet lies on it; lay the weights.");
        dom.wrap.classList.remove(P + "flip");
        later(() => { if (!dead) mode = "play"; }, RM ? 0 : 340);
      };
      if (RM) swap(); else { dom.wrap.classList.add(P + "flip"); later(swap, 340); }
    }
    on(dom.turn, "click", turnBrass);
    on(dom.turnBtn, "click", turnBrass);
    function buildGarlands() {
      garlands.forEach((q) => q.el.remove());
      garlands = PG.garlands.map((d, i) => {
        const q = { ...d, h: d.w * 140 / 400, lifted: false };
        q.el = mk("button", P + "garl", dom.wrap); q.el.type = "button";
        q.el.setAttribute("aria-label", `Garland ${i + 1}: lift it off`);
        artEl("rubbing-garland", q.el, "");
        on(q.el, "click", () => {
          if (mode !== "play" || q.lifted || stroke) return;
          q.lifted = true; q.el.classList.add(P + "gone");
          later(() => { q.el.style.display = "none"; }, RM ? 0 : 460);
          const left = garlands.filter((z) => !z.lifted).length;
          say(left ? `A garland lifted. ${left} still on the door.` : "The garlands are off. Low on the door, under where they hung, a small plate.");
          dirty = true; kick();
        });
        return q;
      });
    }

    // ---- captions --------------------------------------------------------------------------------------
    function say(t) {
      msg = t; caption();
      if (msgT) { clearTimeout(msgT); timers.delete(msgT); }
      msgT = later(() => { msg = ""; caption(); }, 4200);
    }
    function caption() {
      if (!face || (mode !== "play" && mode !== "turning")) return;
      const C = dom.cap; C.innerHTML = "";
      const n = laid(face), f = wax / waxMax;
      let head, line;
      if (wax <= 0) { head = "The wax is gone."; line = ""; }
      else if (n < 4) { head = `${4 - n} ${4 - n === 1 ? "corner" : "corners"} unweighted.`; line = "Lay the weights, then rub."; }
      else if (garlands.some((q) => !q.lifted) && totalShare(face) > 0.25) { head = "The paper lies still."; line = "Garlands hang over the lower door."; }
      else { head = "The paper lies still."; line = f < WAX_LOW ? "Little wax left. Spend it where it matters." : "Rub in short strokes. Choose where to spend the wax."; }
      mk("h3", null, C, head);
      if (line) mk("p", null, C, line);
      if (msg) mk("p", P + "note", C, msg);
    }

    // ---- pages -----------------------------------------------------------------------------------------
    async function beginPage(i) {
      pi = i; PG = PAGES[i];
      const tok = ++loadToken;
      mode = "load"; stroke = null; cursor = null; msg = "";
      dom.no.textContent = `No. ${PG.n} · ${PG.place}`;
      const gu = url(PG.ground);
      dom.ground.style.backgroundImage = gu ? `url("${gu}")` : "";
      dom.turn.style.display = PG.faces.length > 1 ? "" : "none";
      dom.turnBtn.style.display = PG.faces.length > 1 ? "" : "none";
      dom.wrap.classList.remove(P + "back", P + "flip");
      dom.cap.innerHTML = ""; mk("h3", null, dom.cap, "Laying the sheet...");
      intro();
      const [st, ti] = await Promise.all([imgOf("rubbing-stroke"), imgOf("rubbing-tear")]);
      const built = {};
      for (const k of PG.faces) built[k] = await buildFace(k);
      if (dead || tok !== loadToken) return;
      stamp = st; tearImg = ti;
      faces = built; face = faces[PG.faces[0]];
      wax = waxMax = PG.wax;
      buildGarlands();
      layout(); pileView(); tools();
      if (mode === "load") mode = "ready";
      if (mode === "ready-wait") { mode = "play"; caption(); }
    }
    function startPlay() {
      if (mode === "load") { mode = "ready-wait"; return; }
      mode = "play"; caption(); dirty = true; kick();
    }

    function card(label) {
      const ov = mk("div", P + "ov", page);
      const c = mk("div", P + "card", ov); c.setAttribute("role", "dialog"); c.setAttribute("aria-label", label);
      return { ov, c };
    }
    function howto(c) {
      const ul = mk("ul", null, c);
      const rows = [
        ["Weights", "Lay one at each corner: tap a corner ring, or the pile. An unweighted sheet slides, and what is rubbed then comes up doubled."],
        ["Rub", "Drag across the sheet in short strokes. Raised parts take the wax and come up black; cut lines stay white."],
        ["Wax", "The heelball wears down with every stroke. There is enough for most of a sheet, not all of it: choose where to spend it."],
        ["Tear", "Hold the wax in one place too long and the paper tears. The sheet still counts, torn."],
        ["Keys", "Tab to the sheet. The arrows move the heelball (Shift for long moves); hold Space while moving to rub."],
      ];
      if (PG.n === 1) rows.push(["Turn", "The brass stands on two pins. The handle at its edge turns it; its other face takes a sheet of its own, from the same wax."]);
      else rows.push(["Garlands", "Lift them off the door before you rub what is under them."]);
      for (const [a, b] of rows) { const li = mk("li", null, ul); mk("b", null, li, a); mk("span", null, li, b); }
    }
    function intro() {
      const { ov, c } = card(`Rubbing, No. ${PG.n}`);
      mk("div", P + "kick", c, `No. ${PG.n} · ${PG.place}`);
      if (PG.n === 1) {
        mk("h2", null, c, "The brass of the Twelve");
        mk("p", null, c, "In the market a brass stands on two pins: twelve standing shapes in two rows, the tallest haloed. A sheet of paper over it, a block of heelball: a picture for Tove to keep.");
        const q = mk("blockquote", null, c, "the truth is stamped on the equipment, and no one inside the program reads it");
        mk("cite", null, q, "Bible, Part III");
      } else {
        mk("h2", null, c, "The shrine door");
        mk("p", null, c, "Above the shrine's door, the relief of the halos: a sheet for the shrine. Lower down, garlands hang on the door.");
      }
      if (pi === firstPage) howto(c);
      const bt = mk("div", P + "btns", c);
      const go = mk("button", P + "btn " + P + "go", bt, pi === firstPage ? `Start: ${PG.place.toLowerCase()}` : "Begin"); go.type = "button";
      on(go, "click", () => { ov.remove(); startPlay(); });
      if (pi === 0 && firstPage === 0 && !results.length) {
        const b = mk("button", P + "btn", bt, `Start at ${PAGES[1].place.toLowerCase()}`); b.type = "button";
        on(b, "click", () => { ov.remove(); firstPage = 1; beginPage(1); });
      }
      later(() => { if (!dead) go.focus({ preventScroll: true }); }, 30);
    }
    on(dom.help, "click", () => {
      if (mode !== "play") return;
      endStroke();
      mode = "card";
      const { ov, c } = card("How to play");
      mk("div", P + "kick", c, "1D · Heelball brass rubbing");
      mk("h2", null, c, "How to play"); howto(c);
      mk("p", null, c, "Finish when you are ready, or when the wax is gone. Nothing here fails.");
      const bt = mk("div", P + "btns", c); const ok = mk("button", P + "btn " + P + "go", bt, "Back to the sheet"); ok.type = "button";
      on(ok, "click", () => { ov.remove(); mode = "play"; caption(); });
      later(() => { if (!dead) ok.focus({ preventScroll: true }); }, 30);
    });
    on(dom.finish, "click", () => {
      if (mode !== "play") return;
      endStroke();
      const { ov, c } = card("Finish");
      mode = "card";
      mk("div", P + "kick", c, `No. ${PG.n} · ${PG.place}`);
      mk("h2", null, c, "Lift the sheet?");
      mk("p", null, c, wax > 0 ? "There is wax left on the block. A lifted sheet is finished." : "The wax is gone.");
      const bt = mk("div", P + "btns", c);
      const yes = mk("button", P + "btn " + P + "go", bt, "Lift the sheet"); yes.type = "button";
      const no = mk("button", P + "btn", bt, "Keep rubbing"); no.type = "button";
      on(yes, "click", () => { ov.remove(); finishPage(false); });
      on(no, "click", () => { ov.remove(); mode = "play"; caption(); });
      later(() => { if (!dead) no.focus({ preventScroll: true }); }, 30);
    });

    function snap(fs, wmax) {
      const F = fs.F, s = Math.min(1, wmax / F.w);
      const c = canvas(Math.round(F.w * s), Math.round(F.h * s));
      compose(c.getContext("2d"), fs, s);
      c.setAttribute("role", "img");
      return c;
    }

    // ---- flags --------------------------------------------------------------------------------------------
    function finishPage() {
      if (mode === "over") return;
      mode = "card"; stroke = null;
      const rec = { n: PG.n, sheets: [] };
      const prevBal = num(`rubbing.bal_${PG.n}`, 0);
      let add = 0;
      const ledger = (() => { const v = sget("rubbing.sheets", []); return Array.isArray(v) ? v.slice() : []; })();
      let keep;
      if (PG.n === 1) {
        const front = faces.twelve, back = faces.dedication;
        const fsh = shares(front), bsh = shares(back);
        const read = bsh.letters >= 0.6;
        rec.read = read;
        rec.front = { made: totalShare(front) >= 0.04, blank: front.F.fields.filter((fd) => fsh[fd.id] < BLANK).map((fd) => fd.name), faint: front.F.fields.filter((fd) => fsh[fd.id] >= BLANK && fsh[fd.id] < WHOLE).map((fd) => fd.name), torn: front.tears.length > 0, doubled: front.slipped && totalShare(front) > 0 };
        rec.back = { made: totalShare(back) >= 0.04, torn: back.tears.length > 0, doubled: back.slipped && totalShare(back) > 0 };
        sset("rubbing.reverse_read", read);
        if (read) add = 6;
        keep = ledger.filter((e) => !(e && (e.subject === "the Twelve" || e.subject === "the brass's other face")));
        if (rec.front.made) { keep.push({ for: "Tove", subject: "the Twelve" }); rec.sheets.push(rec.front); }
        if (rec.back.made) { keep.push({ for: "the keeper", subject: "the brass's other face" }); rec.sheets.push(rec.back); }
        rec.snaps = [[snap(front, 520), "Tove's sheet: the Twelve"]];
        if (rec.back.made) rec.snaps.push([snap(back, 520), "The other face"]);
      } else {
        const fs = faces.shrine, sh = shares(fs);
        const plate = sh.plate >= 0.65 && garlands.every((q) => q.lifted);
        rec.plate = plate;
        rec.halos = sh.halos >= 0.5;
        rec.sheet = { made: totalShare(fs) >= 0.04, torn: fs.tears.length > 0, doubled: fs.slipped && totalShare(fs) > 0 };
        sset("rubbing.plate_revealed", plate);
        if (plate) add = 4;
        keep = ledger.filter((e) => !(e && e.for === "the shrine"));
        if (rec.sheet.made) {
          keep.push({ for: "the shrine", subject: plate ? (rec.halos ? "the halos and the plate" : "the plate") : "the halos" });
          rec.sheets.push(rec.sheet);
        }
        rec.snaps = [[snap(fs, 460), "The sheet from the shrine door"]];
      }
      sset("rubbing.sheets", keep);
      const base = num("readings.balance", 10) - prevBal;
      const nb = clamp(Math.round(base + add), 0, 60);
      sset("readings.balance", nb);
      sset(`rubbing.bal_${PG.n}`, nb - clamp(Math.round(base), 0, 60));
      results.push(rec);
      try { api.store.set("last", { page: PG.n, read: !!rec.read, plate: !!rec.plate }); } catch { /* storage off */ }
      later(() => { if (!dead) afterPage(rec); }, RM ? 0 : 400);
    }

    function afterPage(rec) {
      const { ov, c } = card("The sheet lifted");
      mk("div", P + "kick", c, `No. ${PG.n} · ${PG.place}`);
      mk("h2", null, c, "The sheet lifted");
      const sn = mk("div", P + "snaps", c);
      for (const [cv, lab] of rec.snaps) { const fg = mk("figure", null, sn); fg.appendChild(cv); cv.setAttribute("aria-label", lab); mk("figcaption", null, fg, lab); }
      if (PG.n === 1) {
        const f = rec.front;
        if (!f.made) mk("p", null, c, "Tove's sheet comes off the brass blank.");
        else if (!f.blank.length && !f.faint.length) mk("p", null, c, "Tove's sheet comes off whole: twelve standing shapes, the tallest haloed, white lines in black wax.");
        else {
          if (f.blank.length) mk("p", null, c, `Tove's picture has ${f.blank.length === 1 ? "a blank corner" : "blank corners"}: ${f.blank.join("; ")}.`);
          if (f.faint.length) mk("p", null, c, `Only half rubbed: ${f.faint.join("; ")}.`);
        }
        if (f.torn) mk("p", null, c, "It is torn where the wax was held.");
        if (f.doubled) mk("p", null, c, "Where the sheet slid, the shapes stand doubled.");
        if (rec.read) mk("p", null, c, "On the second sheet, raised letters come up black: RCC, TOWER THREE, DEDICATED BY THE BOARD. Under them, eleven names worn past reading.");
        else if (rec.back.made) mk("p", null, c, "The second sheet holds a little wax and no letters you can read.");
      } else {
        if (!rec.sheet.made) mk("p", null, c, "The sheet comes off the door blank.");
        else if (rec.halos) mk("p", null, c, "The halos come up in white lines on black: a sheet for the shrine.");
        if (rec.plate) mk("p", null, c, "Low on the sheet, three raised letters have come up black: RCC.");
        else if (garlands.every((q) => q.lifted)) mk("p", null, c, "The small plate stays faint under the paper, its letters not brought up.");
        if (rec.sheet.torn) mk("p", null, c, "The paper is torn where the curved relief caught the wax.");
        if (rec.sheet.doubled) mk("p", null, c, "Where the sheet slid, the lines stand doubled.");
      }
      const bt = mk("div", P + "btns", c);
      const last = pi >= PAGES.length - 1;
      const nx = mk("button", P + "btn " + P + "go", bt, last ? "Done" : `Next: ${PAGES[pi + 1].place.toLowerCase()}`); nx.type = "button";
      on(nx, "click", () => { ov.remove(); if (last) finish(); else beginPage(pi + 1); });
      later(() => { if (!dead) nx.focus({ preventScroll: true }); }, 30);
    }

    function finish() {
      mode = "over";
      const made = results.flatMap((r) => r.sheets);
      const clean = made.length > 0 && made.every((s) => !s.torn && !s.doubled);
      const bits = [];
      const r1 = results.find((r) => r.n === 1), r2 = results.find((r) => r.n === 2);
      if (r1) {
        bits.push(!r1.front.made ? "Tove's sheet came off blank." : r1.front.blank.length ? "Tove has her rubbing, with a blank corner." : r1.front.faint.length ? "Tove has her rubbing, part of it faint." : "Tove has her rubbing, whole.");
        if (r1.read) bits.push("The brass's other face was rubbed: its letters came up.");
      }
      if (r2) {
        bits.push(r2.sheet.made ? "A sheet was made at the shrine door." : "The sheet came off the shrine door blank.");
        if (r2.plate) bits.push("The plate's three letters came up black.");
      }
      bits.push(clean ? "Every sheet came off clean." : made.length ? "Not every sheet came off clean." : "");
      api.end({ outcome: clean ? "win" : "done", text: bits.filter(Boolean).join(" ") });
    }

    // ---- sizing ------------------------------------------------------------------------------------------
    let ro = null;
    if (typeof ResizeObserver !== "undefined") { ro = new ResizeObserver(() => { if (!dead) layout(); }); ro.observe(dom.stage); }
    else on(window, "resize", () => { if (!dead) layout(); });

    page.__rubbing = {
      get mode() { return mode; }, get wax() { return wax; }, get waxMax() { return waxMax; }, get face() { return face && face.key; },
      shares: () => (face ? shares(face) : null), results, laid: () => (face ? laid(face) : 0),
    };

    beginPage(0);

    return {
      unmount() {
        dead = true;
        if (raf) cancelAnimationFrame(raf); raf = 0;
        timers.forEach(clearTimeout); timers.clear();
        if (ro) ro.disconnect();
        offs.forEach((f) => f()); offs.length = 0;
        root.innerHTML = "";
      },
    };
  },
};
