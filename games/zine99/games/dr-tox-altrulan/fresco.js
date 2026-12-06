// Dr. Tox: Altrulan, 2D mode B: Fresco walk (DESIGN.md section 10, `m2_fresco`).
// Buon fresco on cracked plaster: earth pigments laid into wet lime plaster in day patches with visible seams,
// branching cracks, and where plaster has flaked the cold grey concrete of the Age beneath. A real side-scroll
// along a scaffold of two planks (upper and lower), the painted wall on the far side of them.
//
// Two walls, as the design's two sequences, each cut to a few minutes:
//   1  s2_fresco_1  the corridor at Snakehead, to the store: six panels, five cracks, all on the upper plank,
//                   the daylight slow ("short and lit").
//   2  s2_fresco_2  round the drum of the shrine, back to the door: the light moves faster, the cracks open on
//                   both planks, and what is under them is the Finale's own room.
//
// Rules (DESIGN.md section 10): the day's plaster (the giornata) is wet ahead of the band of daylight that moves
// along the wall; behind the light it dries. Cracks open in the painted wall as she goes. At each: MEND (a short
// held stroke of fresh lime, the verse repainted; only while its patch is wet; fresco.mended +1,
// readings.balance -3), LOOK (lean in; the Age beneath shown in its own look, gray-teal and film grain, the only
// place it appears; fresco.looked +1, readings.balance +3, what was there into fresco.seen), or PASS. A crack
// reached after its patch has dried can be looked into or passed, not mended. There is no failure: a crack left
// is left. The page ends "win" when every crack on the wall was answered (mended or looked into), "done" when
// any was passed or left (added for the module: the design has no win; this is the page's own record).
//
// Shared flags (data/flags.json): reads readings.balance, self, cally.said_rcc, toxin_events, cult.doctrine,
// observers_choice; writes readings.balance (clamped 0..60), fresco.mended, fresco.looked, fresco.seen
// ({what, wall}).
//
// Art (api.art, ASSET_MAP.md "Fresco walk"): fresco-* only (walls, scaffold, panels, cracks, flake, under-*,
// wet patch, daylight, keeper poses, prompts, verse band). Every id falls back to flat plaster colour drawn here.
//
// Lines: the quote is Part III as DESIGN.md section 3 quotes it; the panel verses are DESIGN.md section 5's
// (added verses); the hymns and the Caged's lines are section 12's carry-in table; the black-plate line is §2 as
// section 10 quotes it; the child's name and detail are Rise's river children (Rise DESIGN.md section 6). The
// look captions, the wall names, the instructions and the end records are added for the module.

const P = "dta-fw-";
const LIME = "#E8E0CF", LIME2 = "#CFC4AE", LIME3 = "#A89C84", OCHRE = "#C98F3B", RUST = "#9C4A2A", AMBER = "#D99A2B",
  TEAL = "#5E7375", INK = "#3A2C20", TIMBER = "#7A5A3A", GOLD = "#D9B45A";
const SERIF = "'Cormorant Garamond', Georgia, 'Times New Roman', serif";
const QUOTE = "The horror gets smoothed into scripture.";
const HW = 720, MINW = 540, FRAME = 640, WALL0 = 200, PLANK = [330, 640], FIG_H = 168, FIG_W = 126;
const SPEED = 120, CLIMB = 0.5, REACH = 95, OPEN_AT = 480, MEND_T = 1.2, LOOK_MIN = 0.8, TILE = 2560;
const CRACKS = ["hairline", "branching", "spread"];
// the river children (Rise DESIGN.md section 6): one name from the ring of the 999, with the one detail kept
const CHILDREN = [
  ["Dale", "a two-wheeler with one training wheel left on"],
  ["June", "chalk numbers on the kerb, counting down to her birthday"],
  ["Mira Ostrowski", "matching scabs on matching knees, from the same fall"],
  ["Hollis", "a jar of minnows from the river, kept on a windowsill"],
];

const WALLS = [
  {
    id: "s2_fresco_1", n: 1, wall: "corridor", title: "The corridor", chapter: "Chapter I · The Cave",
    bg: "fresco-corridor-wall", light: { x0: 40, v: 36 },
    scene: "Snakehead's corridor, plastered as scripture, to the store. The day's plaster is wet ahead of the light.",
    goal: "Walk the scaffold to the store. At each crack: mend it while the plaster is wet, look into it, or pass.",
  },
  {
    id: "s2_fresco_2", n: 2, wall: "drum", title: "Round the drum", chapter: "Chapter V · The Shrine",
    bg: "fresco-drum-wall", light: { x0: 40, v: 74 },
    scene: "The plaster ring of scripture round the drum, a full circle back to the door. The light moves faster here.",
    goal: "Go round the drum to the door. Cracks open on both planks; climb to reach them.",
  },
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export default {
  mount(root, api) {
    const RM = !!api.reducedMotion;
    const art = api.art || { has: () => false, img: () => Promise.resolve(null) };
    const shared = api.shared || { get: (k, d) => d, set() {} };
    const store = api.store || { get: (k, d) => d, set() {} };
    const listeners = [];
    const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); listeners.push([t, ev, fn, o]); };
    const timers = new Set();
    const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };
    const num = (k, d) => { const v = shared.get(k, d); return typeof v === "number" && isFinite(v) ? v : d; };
    let raf = 0, dead = false, mode = "intro", wallIx = 0;

    // ---- DOM -------------------------------------------------------------------------------------------
    const wrap = document.createElement("div");
    wrap.className = P + "wrap";
    const css = document.createElement("style");
    css.textContent = `
.${P}wrap{position:absolute;inset:0;display:flex;flex-direction:column;background:${LIME3};color:${INK};font-family:${SERIF};user-select:none;-webkit-user-select:none;overflow:hidden}
.${P}stage{position:relative;flex:1;min-height:0;background:${INK}}
.${P}stage canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}
.${P}cap{position:absolute;left:8px;top:8px;max-width:calc(100% - 16px);box-sizing:border-box;background:${LIME};border:2px solid ${RUST};border-radius:3px;padding:4px 12px;font:600 15px/1.25 ${SERIF};letter-spacing:.08em;text-transform:uppercase;color:${RUST};pointer-events:none;box-shadow:0 2px 0 ${LIME3}}
.${P}hint{position:absolute;left:8px;right:8px;bottom:8px;margin:auto;max-width:560px;box-sizing:border-box;background:${LIME};border:2px solid ${INK};border-radius:3px;padding:7px 12px;font:500 16px/1.3 ${SERIF};text-align:center;pointer-events:none}
.${P}hint.age{background:${TEAL};color:${LIME};border-color:#2b3536;font-family:"Courier New",monospace;font-size:14px}
.${P}hint[hidden],.${P}cap[hidden]{display:none}
.${P}pad{flex:0 0 auto;display:flex;gap:5px;justify-content:center;padding:6px 6px 8px;background:${LIME2};border-top:3px solid ${TIMBER}}
.${P}pad button{flex:1 1 0;max-width:150px;min-width:0;min-height:50px;font:700 16px ${SERIF};letter-spacing:.06em;text-transform:uppercase;color:${INK};background:${LIME};border:2px solid ${TIMBER};border-radius:4px;cursor:pointer;touch-action:none;padding:2px 3px}
.${P}pad button small{display:block;font:400 11px ${SERIF};letter-spacing:0;text-transform:none;opacity:.75}
.${P}pad button[data-b=mend]{border-color:${RUST};color:${RUST}}
.${P}pad button[data-b=look]{border-color:${TEAL};color:${TEAL}}
.${P}pad button:disabled{opacity:.35;cursor:default}
.${P}pad button.down{background:${INK};color:${LIME}}
.${P}pad button:focus-visible,.${P}ov button:focus-visible{outline:3px solid ${AMBER};outline-offset:2px}
.${P}ov{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(58,44,32,.55);overflow:auto}
.${P}ov[hidden]{display:none}
.${P}card{max-width:620px;width:100%;box-sizing:border-box;margin:auto;background:${LIME};border:3px solid ${RUST};outline:6px solid ${LIME};box-shadow:0 0 0 9px ${OCHRE};padding:16px 20px;border-radius:2px}
.${P}kick{font:600 13px ${SERIF};letter-spacing:.2em;text-transform:uppercase;color:${OCHRE}}
.${P}card h2{margin:2px 0 6px;font:600 34px/1.05 ${SERIF};color:${RUST};letter-spacing:.03em}
.${P}q{margin:0 0 8px;padding-left:10px;border-left:4px solid ${OCHRE};font-style:italic;font-size:17px}
.${P}q cite{font-style:normal;font-size:13px;opacity:.7;margin-left:6px}
.${P}card p{margin:0 0 8px;font-size:16px;line-height:1.38}
.${P}keys{list-style:none;margin:0 0 10px;padding:0;display:grid;gap:5px;font-size:15px}
.${P}keys li{display:grid;grid-template-columns:70px 1fr;gap:8px;align-items:baseline;line-height:1.3}
.${P}keys b{background:${RUST};color:${LIME};font:600 12px ${SERIF};letter-spacing:.1em;padding:2px 6px;text-transform:uppercase;text-align:center;border-radius:2px}
.${P}pages{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:6px 0 10px}
.${P}pages button{font:600 16px ${SERIF};text-align:left;padding:8px 10px;background:${LIME};color:${INK};border:2px solid ${TIMBER};border-radius:3px;cursor:pointer;min-height:54px}
.${P}pages button small{display:block;font-weight:400;font-size:13px;margin-top:2px;opacity:.8}
.${P}pages button[aria-pressed=true]{background:${RUST};color:${LIME};border-color:${RUST}}
.${P}go{font:700 19px ${SERIF};letter-spacing:.12em;text-transform:uppercase;background:${OCHRE};color:${INK};border:2px solid ${INK};border-radius:3px;padding:9px 30px;cursor:pointer}
@media (max-width:640px){.${P}pad{gap:4px;padding:5px 4px 7px}.${P}pad button{font-size:13px;min-height:52px;letter-spacing:.02em}.${P}pad button small{display:none}.${P}card{padding:12px 14px}.${P}card h2{font-size:28px}.${P}pages{grid-template-columns:1fr}.${P}cap{font-size:12px}.${P}hint{font-size:14px}.${P}keys li{grid-template-columns:58px 1fr;font-size:14px}}
`;
    const stageEl = document.createElement("div");
    stageEl.className = P + "stage";
    const cv = document.createElement("canvas");
    cv.setAttribute("role", "img");
    cv.setAttribute("aria-label", "A painted plaster wall seen from a two-plank scaffold. The keeper walks the planks; a band of daylight moves along the wall.");
    const capEl = document.createElement("div"); capEl.className = P + "cap"; capEl.setAttribute("aria-live", "polite"); capEl.hidden = true;
    const hintEl = document.createElement("div"); hintEl.className = P + "hint"; hintEl.hidden = true; hintEl.setAttribute("aria-live", "polite");
    const ov = document.createElement("div"); ov.className = P + "ov";
    stageEl.append(cv, capEl, hintEl, ov);
    const pad = document.createElement("div");
    pad.className = P + "pad";
    pad.innerHTML = `<button type="button" data-b="left" aria-label="Walk left (A, left arrow)">◀<small>A</small></button>
      <button type="button" data-b="climb" aria-label="Change plank (W or S, up or down arrow)">▲▼<small>plank</small></button>
      <button type="button" data-b="mend" aria-label="Mend, hold (M or Space)">Mend<small>hold M</small></button>
      <button type="button" data-b="look" aria-label="Look into the crack (L)">Look<small>L</small></button>
      <button type="button" data-b="pass" aria-label="Pass the crack (P)">Pass<small>P</small></button>
      <button type="button" data-b="right" aria-label="Walk right (D, right arrow)">▶<small>D</small></button>`;
    wrap.append(css, stageEl, pad);
    root.appendChild(wrap);
    const g = cv.getContext("2d");
    const btn = (k) => pad.querySelector(`[data-b=${k}]`);

    // ---- art -------------------------------------------------------------------------------------------
    const IMG = {};
    const ids = ["corridor-wall", "drum-wall", "scaffold", "daylight", "wet-patch", "flake", "verse-band",
      "keeper", "keeper-lean", "keeper-trowel", "prompt-look", "prompt-mend", "prompt-pass",
      "crack-hairline", "crack-branching", "crack-spread", "crack-mended",
      "panel-demons", "panel-caged", "panel-shapes", "panel-readers", "panel-sower", "panel-watchers",
      "panel-low", "panel-halos", "panel-breath", "panel-scales", "panel-sky", "panel-doorwarden",
      "under-ring", "under-two-marks", "under-names", "under-conduit", "under-lacquer", "under-angels",
      "under-glass", "under-grille", "under-emitter", "under-pips", "under-cycle", "under-tract"].map((s) => "fresco-" + s);
    const artReady = Promise.all(ids.map((id) => (art.has && art.has(id) ? art.img(id) : Promise.resolve(null))
      .then((im) => { if (im) IMG[id] = im; }).catch(() => {})));
    const RAST = {};
    let K = 1, VW = 900, OY = 0, PW = 0, PH = 0, dpr = 1;
    function raster(id, w, h) {
      const im = IMG[id];
      if (!im) return null;
      const key = id + "@" + Math.round(w) + "x" + Math.round(h);
      if (RAST[key]) return RAST[key];
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
      try { c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); } catch { return null; }
      return (RAST[key] = c);
    }
    const wx = (x) => (x - (S ? S.cam : 0)) * K;
    const wy = (y) => OY + y * K;
    // draw sprite `id` (without the fresco- prefix) in its world box; false when the art is missing
    function spr(id, x, y, w, h, alpha) {
      const r = raster("fresco-" + id, w * K, h * K);
      if (!r) return false;
      if (alpha != null) g.globalAlpha = alpha;
      g.drawImage(r, wx(x), wy(y), w * K, h * K);
      if (alpha != null) g.globalAlpha = 1;
      return true;
    }
    // film grain for the Age's look, made once
    const grain = document.createElement("canvas");
    grain.width = grain.height = 160;
    (() => {
      const gc = grain.getContext("2d"), d = gc.createImageData(160, 160);
      for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 70; }
      gc.putImageData(d, 0, 0);
    })();
    function layout() {
      const r = stageEl.getBoundingClientRect();
      PW = Math.max(1, Math.round(r.width)); PH = Math.max(1, Math.round(r.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(PW * dpr); cv.height = Math.round(PH * dpr);
      K = Math.min(cv.height / HW, cv.width / MINW);
      VW = cv.width / K;
      OY = Math.max(0, (cv.height - HW * K) / 2);
      for (const k in RAST) delete RAST[k];
    }
    const ro = new ResizeObserver(layout);
    ro.observe(stageEl);
    layout();

    // ---- carry-in: what the scripture paints ------------------------------------------------------------
    function carry() {
      const ev = shared.get("toxin_events", []);
      return {
        speaking: num("self", 65) >= 70,
        firstWord: shared.get("cally.said_rcc", false) === true,
        events: Array.isArray(ev) ? ev : [],
        blood: num("cult.doctrine", 60) >= 60,
        taken: shared.get("observers_choice", "with_them") !== "with_them",
      };
    }
    // a verse is a list of parts: strings are painted words, null is a blank painted in where words would be
    function cagedLine(c, line) { return c.speaking ? [` He said, “${line}”`] : [" He said, ", null, null]; }
    function panelsFor(wall, c, rng) {
      const hymn = c.blood ? "ALL OF IT IS HIS BLOOD" : "STAY OUTSIDE THE RING";
      if (wall.n === 1) {
        const child = CHILDREN[Math.floor(rng() * CHILDREN.length) % CHILDREN.length];
        return [
          { art: "demons", verse: ["In the Age of Glass the Suit-Demons sat on the Mountains and sold the air."], plank: 0,
            under: "conduit", what: "An RCC plate on a conduit",
            look: "Grey concrete, and a conduit run along it. A small plate is screwed to the conduit: RCC." },
          { art: "caged", verse: ["The Caged came up out of the cave with the amber in his arm."].concat(cagedLine(c, "Stay outside the ring.")), plank: 0,
            under: "ring", what: "STAY OUTSIDE THE RING.",
            look: "Painted on the concrete in his hand, the letters run where the brush was overloaded: STAY OUTSIDE THE RING." },
          { art: "shapes", verse: ["His shapes were many and no two alike."], plank: 0, niches: c.events,
            under: c.events.length ? "lacquer" : "angels",
            what: c.events.length ? "A black lacquered plate" : "The cult's painted angels",
            look: c.events.length ? "Set into the concrete, a plate of black lacquer. “Wounds do not bleed; they armor over into black lacquered plate.”"
              : "Older paint on the concrete: the cult's angels, black wings in a row, painted before the scripture." },
          { art: "readers", verse: [hymn], hymn: true, plank: 0,
            under: "names", what: `A name from the ring of the 999: ${child[0]}`,
            look: `A ring of names painted small on the concrete, most of them past reading. One still can be: ${child[0]}. Beside it, the one thing kept: ${child[1]}.` },
          { art: "sower", verse: ["THE OCHRE SOWER"], label: true, plank: 0 },
          { art: "watchers", verse: [c.taken ? "THE FOUR TAKEN" : "THE FOUR WATCHERS"], label: true, plank: 0,
            under: "two-marks", what: "TWO MARKS. NOT THREE.",
            look: "His hand again, on the bare wall: TWO MARKS. NOT THREE. Two strokes under it, and room left for a third." },
        ];
      }
      const list = [
        { art: "low", verse: ["The Low breathed what the Mountains breathed out."], plank: 1,
          under: "grille", what: "An air-handler grille",
          look: "Behind the verse of the Low, an air-handler grille set in the concrete, its slats still furred with dust." },
        { art: "halos", verse: ["Aleglethan set his halos round the Heart of the Mountain, and left a door."], plank: 0,
          under: "emitter", what: "A hard-light emitter stamped RCC",
          look: "Under the gold of the halos, a housing of grey metal with a dead lens: a hard-light emitter. Stamped on its plate: RCC." },
        { art: "breath", verse: ["And the Caged went up the Mountain on the Breath, and his heart was stilled, and the Breath came down."].concat(cagedLine(c, "Go home.")), plank: 1,
          under: "glass", what: "The hub's glass: PNL 3-C-117",
          look: "Not concrete here: the hub's own glass, plastered over. A scratch across it, and in its corner the etched code PNL 3-C-117." },
        { art: "scales", verse: ["He weighed the peace and it was even."], plank: 0,
          under: "pips", what: "Brass pip tokens set in the plaster",
          look: "Under the Scales, a stack of brass pip tokens pressed into the wet plaster when it was laid, and left there." },
        c.firstWord
          ? { art: "sky", verse: ["THE SKY-DAUGHTER"], label: true, plank: 1, under: "cycle", what: "CYCLE 41, stencilled",
            look: "Under her blue, stencilled on the concrete in the Age's letters: CYCLE 41." }
          : { art: "doorwarden", verse: ["THE DOORWARDEN"], label: true, plank: 1 },
        { art: null, verse: [hymn], hymn: true, doctrine: true, plank: 0,
          under: "tract", what: "A printed tract page: GO HOME.",
          look: "Under the hymn, a printed page pasted to the concrete, the tract the hymn came from. Its verse in his words: GO HOME." },
      ];
      return list;
    }

    // ---- state -----------------------------------------------------------------------------------------
    const keys = { left: false, right: false, mend: false };
    let S = null, wall = WALLS[0], capTimer = 0;
    function caption(t, ms) {
      capEl.textContent = t || ""; capEl.hidden = !t;
      clearTimeout(capTimer);
      if (t && ms) capTimer = setTimeout(() => { capEl.hidden = true; }, ms);
    }
    function hint(t, age) {
      if (!t) { hintEl.hidden = true; return; }
      hintEl.textContent = t; hintEl.hidden = false; hintEl.classList.toggle("age", !!age);
    }
    function build(w) {
      const rng = api.rng ? api.rng(w.id) : Math.random;
      const c = carry();
      const panels = panelsFor(w, c, rng);
      const cracks = [];
      panels.forEach((p, i) => {
        p.x = WALL0 + i * FRAME;
        if (!p.under) return;
        const cx = p.x + FRAME / 2 + Math.round((rng() - 0.5) * 180);
        const cy = p.plank === 0 ? 222 + Math.round((rng() - 0.5) * 30) : 506;
        cracks.push({ i: cracks.length, p: i, x: cx, y: cy, plank: p.plank, kind: CRACKS[(i + (w.n - 1)) % 3], state: "hidden", grow: 0 });
      });
      const L = WALL0 + panels.length * FRAME + 170;
      return {
        t: 0, x: 120, plank: 0, py: PLANK[0], climb: null, face: 1, moving: false, walkT: 0, cam: 0,
        light: w.light.x0, goto: null, panels, cracks, L, mendT: 0, mendIx: -1, look: null, ending: false, near: -1, other: -1,
        mended: 0, looked: 0, passed: 0, seen: [], told: {}, c,
      };
    }
    function startWall() {
      wall = WALLS[wallIx];
      S = build(wall);
      mode = "play";
      ov.hidden = true;
      caption(wall.title, 2600);
      hint("");
      syncPad();
    }

    // ---- input -----------------------------------------------------------------------------------------
    const KEYMAP = { ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right",
      ArrowUp: "climb", w: "climb", W: "climb", ArrowDown: "climb", s: "climb", S: "climb",
      m: "mend", M: "mend", " ": "mend", l: "look", L: "look", p: "pass", P: "pass", Escape: "back" };
    on(window, "keydown", (e) => {
      if (mode !== "play") return;
      const k = KEYMAP[e.key];
      if (!k || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (e.repeat && (k === "climb" || k === "look" || k === "pass")) return;
      press(k, true);
    });
    on(window, "keyup", (e) => { const k = KEYMAP[e.key]; if (k) press(k, false); });
    on(window, "blur", keysOff);
    function setDown(k, v) { const b = btn(k); if (b) b.classList.toggle("down", v); }
    function press(k, down) {
      if (k in keys) { keys[k] = down; setDown(k, down); if (down && S && S.look && (k === "left" || k === "right")) stepBack(); return; }
      if (!down) return;
      if (k === "climb") climb();
      else if (k === "look") { if (S && S.look) stepBack(); else look(); }
      else if (k === "pass") pass();
      else if (k === "back" && S && S.look) stepBack();
    }
    pad.querySelectorAll("button").forEach((b) => {
      const k = b.dataset.b;
      on(b, "pointerdown", (e) => { e.preventDefault(); if (mode !== "play" || b.disabled) return; try { b.setPointerCapture(e.pointerId); } catch {} press(k, true); if (!(k in keys)) { setDown(k, true); later(() => setDown(k, false), 140); } });
      const up = () => { if (k in keys) press(k, false); };
      on(b, "pointerup", up); on(b, "pointercancel", up); on(b, "lostpointercapture", up);
      on(b, "click", (e) => { if (e.detail === 0 && mode === "play") { press(k, true); if (k in keys) later(() => press(k, false), 160); } }); // keyboard activation of a focused pad button
    });
    // tapping the tablets drawn over a crack, or tapping the look view to step back
    let tablets = [];
    on(cv, "pointerdown", (e) => {
      if (mode !== "play" || !S) return;
      if (S.look) { if (S.look.t >= LOOK_MIN) stepBack(); return; }
      const r = cv.getBoundingClientRect();
      const px = (e.clientX - r.left) * dpr, py = (e.clientY - r.top) * dpr;
      const hit = tablets.find((t) => px >= t.x && px <= t.x + t.w && py >= t.y && py <= t.y + t.h);
      if (!hit) {
        // a tap elsewhere on the wall walks her there; a tap at the other plank's height climbs too
        if (S.ending) return;
        S.goto = clamp(px / K + S.cam, 90, S.L);
        const wyTap = (py - OY) / K;
        if (wyTap > 0 && wyTap < HW && (wyTap < 400 ? 0 : 1) !== S.plank) climb();
        return;
      }
      e.preventDefault();
      if (hit.k === "mend") { press("mend", true); try { cv.setPointerCapture(e.pointerId); } catch {} }
      else press(hit.k, true);
    });
    const cvUp = () => { if (keys.mend) press("mend", false); };
    on(cv, "pointerup", cvUp); on(cv, "pointercancel", cvUp);
    function keysOff() { for (const k in keys) { keys[k] = false; setDown(k, false); } }

    // ---- the verbs -------------------------------------------------------------------------------------
    const wet = (c) => c.x > S.light - 30;
    function climb() {
      if (!S || S.look || S.climb || S.ending || keys.mend) return;
      const to = 1 - S.plank;
      S.climb = { from: S.py, to, t: 0 };
    }
    function look() {
      if (!S || S.ending || S.near < 0 || S.climb) return;
      const c = S.cracks[S.near];
      if (c.state !== "open") return;
      const p = S.panels[c.p];
      c.state = "looked"; S.looked++;
      S.look = { i: c.i, t: 0 };
      keysOff();
      shared.set("fresco.looked", (num("fresco.looked", 0) | 0) + 1);
      shared.set("readings.balance", clamp(num("readings.balance", 10) + 3, 0, 60));
      const ledger = shared.get("fresco.seen", []);
      const entry = { what: p.what, wall: wall.wall };
      shared.set("fresco.seen", (Array.isArray(ledger) ? ledger : []).concat([entry]));
      S.seen.push(p.what);
      hint(p.look + "  ·  Step back: L, Esc, or tap.", true);
      syncPad();
    }
    function stepBack() {
      if (!S || !S.look || S.look.t < LOOK_MIN) return;
      S.look = null; hint(""); syncPad();
    }
    function pass() {
      if (!S || S.look || S.ending || S.near < 0) return;
      const c = S.cracks[S.near];
      if (c.state !== "open") return;
      c.state = "passed"; S.passed++;
      caption("Passed. A crack left is left.", 1800);
      syncPad();
    }
    function mended(c) {
      c.state = "mended"; S.mended++;
      S.mendT = 0; S.mendIx = -1;
      shared.set("fresco.mended", (num("fresco.mended", 0) | 0) + 1);
      shared.set("readings.balance", clamp(num("readings.balance", 10) - 3, 0, 60));
      caption("Mended. The verse is painted in again while the lime is wet.", 2000);
      keys.mend = false; setDown("mend", false);
      syncPad();
    }
    function syncPad() {
      const c = S && S.near >= 0 ? S.cracks[S.near] : null;
      const live = !!(S && mode === "play" && !S.ending);
      const can = live && !S.look && c && c.state === "open";
      btn("mend").disabled = !(can && wet(c));
      btn("look").disabled = !(live && (S.look || can));
      btn("look").firstChild.textContent = S && S.look ? "Back" : "Look";
      btn("pass").disabled = !can;
      btn("climb").disabled = !live || !!S.look;
    }

    // ---- update ----------------------------------------------------------------------------------------
    let lastSync = "";
    function update(dt) {
      S.t += dt;
      S.light = Math.min(S.L + 400, S.light + wall.light.v * dt);
      if (S.look) { S.look.t += dt; return; }
      // climbing between planks
      if (S.climb) {
        S.climb.t += dt / (RM ? CLIMB * 0.5 : CLIMB);
        const k = clamp(S.climb.t, 0, 1);
        S.py = S.climb.from + (PLANK[S.climb.to] - S.climb.from) * (1 - Math.cos(k * Math.PI)) / 2;
        if (k >= 1) { S.plank = S.climb.to; S.py = PLANK[S.plank]; S.climb = null; }
      }
      // walking (not while mending or climbing)
      let dir = 0;
      if (!S.climb && !keys.mend) dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      if (dir || keys.mend) S.goto = null;
      else if (S.goto != null && !S.climb) { if (Math.abs(S.goto - S.x) < 4) S.goto = null; else dir = S.goto > S.x ? 1 : -1; }
      const nx = clamp(S.x + dir * SPEED * dt, 90, S.L);
      S.moving = Math.abs(nx - S.x) > 0.01;
      if (dir) S.face = dir;
      S.x = nx;
      if (S.moving) S.walkT += dt;
      // cracks open as she comes near
      for (const c of S.cracks) {
        if (c.state === "hidden" && S.x > c.x - OPEN_AT) { c.state = "open"; c.grow = RM ? 1 : 0; }
        if (c.grow < 1) c.grow = Math.min(1, c.grow + dt * 1.6);
      }
      // which crack she can reach
      S.near = -1; S.other = -1;
      let best = REACH;
      for (const c of S.cracks) {
        const d = Math.abs(c.x - S.x);
        if (c.state !== "open" || d >= best) continue;
        if (!S.climb && c.plank === S.plank) { best = d; S.near = c.i; }
      }
      if (S.near >= 0 && S.goto != null && Math.abs(S.cracks[S.near].x - S.x) < 30) S.goto = null;
      if (S.near < 0) for (const c of S.cracks) if (c.state === "open" && Math.abs(c.x - S.x) < REACH && c.plank !== S.plank) S.other = c.i;
      // mending: a short held stroke while the patch is wet
      if (keys.mend && S.near >= 0 && !S.climb) {
        const c = S.cracks[S.near];
        if (S.mendIx !== c.i) { S.mendIx = c.i; S.mendT = 0; }
        if (wet(c)) { S.mendT += dt; if (S.mendT >= MEND_T) mended(c); }
        else { S.mendT = 0; if (!S.told["dry" + c.i]) { S.told["dry" + c.i] = true; caption("The patch has dried. It can be looked into or passed, not mended.", 2600); } }
      } else { S.mendT = 0; S.mendIx = -1; }
      // hints
      const c = S.near >= 0 ? S.cracks[S.near] : null;
      let h = "";
      if (c) h = wet(c) ? "A crack, and the plaster still wet. Hold MEND, or LOOK, or PASS." : "A crack in dry plaster. LOOK, or PASS.";
      else if (S.other >= 0) h = "A crack on the other plank. ▲▼ (W or S) to climb to it.";
      else if (S.x < 300 && S.t < 9) h = "Walk right along the scaffold. The light dries the wall behind it.";
      if (h !== lastSync) { hint(h); lastSync = h; }
      syncPad();
      // the end of the wall
      if (!S.ending && S.x >= S.L - 6) finish();
      S.cam += ((S.x - VW * 0.4) - S.cam) * Math.min(1, dt * 5);
      S.cam = clamp(S.cam, 0, Math.max(0, S.L + 230 - VW));
    }
    function finish() {
      S.ending = true; mode = "over"; keysOff();
      let left = 0;
      for (const c of S.cracks) if (c.state === "open" || c.state === "hidden") { c.state = "passed"; left++; }
      const unanswered = S.passed + left;
      const win = unanswered === 0;
      store.set("done" + wall.n, true);
      if (win) store.set("answered" + wall.n, true);
      const head = wall.n === 1 ? "The corridor is plastered to the store." : "Round the drum, and back to the door.";
      const rec = `Cracks ${S.cracks.length}: mended ${S.mended}, looked into ${S.looked}, passed ${S.passed}${left ? `, left ${left}` : ""}.`;
      const saw = S.seen.length ? ` Under the plaster she saw: ${S.seen.map((t) => t.replace(/[.\s]+$/, "")).join("; ")}.` : "";
      const tail = win ? " Every crack on this wall was answered." : " A crack left is left.";
      hint(""); syncPad();
      caption(wall.n === 1 ? "The store." : "The door.", 0);
      later(() => { if (!dead) api.end({ outcome: win ? "win" : "done", text: `${head} ${rec}${saw}${tail}` }); }, RM ? 150 : 900);
    }

    // ---- drawing ---------------------------------------------------------------------------------------
    function tileWall(id) {
      const r = raster(id, TILE * K, HW * K);
      const start = Math.floor((S.cam - WALL0) / TILE);
      for (let i = start; i <= start + 1 + Math.ceil(VW / TILE); i++) {
        const x = WALL0 + i * TILE;
        if (r) g.drawImage(r, wx(x), wy(0));
        else if (id.indexOf("scaffold") < 0) {
          g.fillStyle = LIME; g.fillRect(wx(x), wy(0), TILE * K, HW * K);
          g.fillStyle = wall.n === 1 ? RUST : "#5d7392"; g.fillRect(wx(x), wy(0), TILE * K, 44 * K);
          g.fillStyle = wall.n === 1 ? "#a7ad94" : RUST; g.fillRect(wx(x), wy(590), TILE * K, 130 * K);
          for (let f = 0; f < 4; f++) { g.strokeStyle = RUST; g.lineWidth = 4 * K; g.strokeRect(wx(x + f * FRAME + 50), wy(80), 540 * K, 450 * K); }
        } else {
          g.fillStyle = TIMBER;
          for (const y of PLANK) g.fillRect(wx(x), wy(y), TILE * K, 18 * K);
          for (let p = 0; p < 10; p++) g.fillRect(wx(x + 120 + p * 400), wy(PLANK[0] - 140), 14 * K, (HW - PLANK[0] + 140) * K);
        }
      }
    }
    function verse(parts, x, y, w, h, opts) {
      // painted lettering laid into the band's inner field (one line, or two when it will not fit);
      // null parts are blanks painted over in ochre
      const o = opts || {};
      const inner = (w * 0.8) * K;
      const toks = [];
      for (const p of parts) { if (p == null) toks.push(null); else p.split(/(?<= )/).forEach((t) => t && toks.push(t)); }
      const font = (s) => `${o.caps ? "600" : "italic 500"} ${s * K}px ${SERIF}`;
      const tw = (t) => (t == null ? 60 * K : g.measureText(t).width);
      const width = (ts) => ts.reduce((a, t) => a + tw(t), 0);
      let size = o.size || 22, lines = [toks];
      g.font = font(size);
      while (width(toks) > inner && size > 15) { size -= 1; g.font = font(size); }
      if (width(toks) > inner) {
        // two lines, split near the middle by width
        const half = width(toks) / 2; let acc = 0, cut = 1;
        for (let i = 0; i < toks.length; i++) { acc += tw(toks[i]); if (acc >= half) { cut = i + 1; break; } }
        lines = [toks.slice(0, cut), toks.slice(cut)];
        size = Math.min(o.size || 22, Math.floor(h * 0.36));
        g.font = font(size);
        while (Math.max(width(lines[0]), width(lines[1])) > inner && size > 8) { size -= 1; g.font = font(size); }
      }
      g.textBaseline = "middle"; g.textAlign = "left";
      lines.forEach((ln, li) => {
        let cx = wx(x + w / 2) - width(ln) / 2;
        const by = wy(y + h / 2) + (lines.length === 2 ? (li - 0.5) * size * 1.05 * K : 0);
        for (const t of ln) {
          if (t == null) {
            g.fillStyle = OCHRE; g.globalAlpha = 0.75;
            g.fillRect(cx + 4 * K, by - size * 0.32 * K, 50 * K, size * 0.62 * K);
            g.globalAlpha = 1; cx += 60 * K; continue;
          }
          g.fillStyle = o.color || RUST; g.fillText(t, cx, by);
          cx += tw(t);
        }
      });
    }
    function panelDraw(p) {
      const fx = p.x;
      if (wx(fx + FRAME) < 0 || wx(fx) > cv.width) return;
      if (p.art) {
        if (!spr("panel-" + p.art, fx + 80, 96, 480, 360)) {
          g.fillStyle = LIME2; g.fillRect(wx(fx + 80), wy(96), 480 * K, 360 * K);
          g.fillStyle = INK; g.font = `${18 * K}px ${SERIF}`; g.textAlign = "center"; g.fillText(p.art, wx(fx + 320), wy(276)); g.textAlign = "left";
        }
        if (p.niches && p.niches.length) {
          // the Many Shapes: the ledger's recorded forms lettered small into the niches (up to five)
          p.niches.slice(0, 5).forEach((e, k) => {
            const label = String((e && (e.form || e.trigger)) || "").slice(0, 14);
            g.save(); g.translate(wx(fx + 80 + 46 + k * 84), wy(300)); g.rotate(-Math.PI / 2);
            g.fillStyle = INK; g.globalAlpha = 0.7; g.font = `italic ${13 * K}px ${SERIF}`; g.textAlign = "center"; g.fillText(label, 0, 0);
            g.restore();
          });
        }
        if (!spr("verse-band", fx + 60, 462, 520, 64)) { g.fillStyle = "#e9d7a8"; g.fillRect(wx(fx + 60), wy(466), 520 * K, 56 * K); }
        verse(p.verse, fx + 60, 462, 520, 64, { caps: !!(p.label || p.hymn), size: p.label || p.hymn ? 20 : 19 });
      } else if (p.doctrine) {
        // the doctrine's verse band, painted large in its own frame
        if (!spr("verse-band", fx + 50, 200, 540, 84)) { g.fillStyle = "#e9d7a8"; g.fillRect(wx(fx + 50), wy(204), 540 * K, 76 * K); }
        verse(p.verse, fx + 50, 200, 540, 84, { caps: true, size: 30 });
        if (!spr("verse-band", fx + 60, 462, 520, 64)) { g.fillStyle = "#e9d7a8"; g.fillRect(wx(fx + 60), wy(466), 520 * K, 56 * K); }
        verse(p.verse, fx + 60, 462, 520, 64, { caps: true, size: 20 });
      }
    }
    function crackDraw(c) {
      if (c.state === "hidden") return;
      const s = 150, x = c.x - s / 2, y = c.y - s / 2;
      if (wx(x + s) < 0 || wx(x) > cv.width) return;
      if (c.state === "mended") {
        if (!spr("crack-mended", x, y, s, s)) { g.fillStyle = "#f4efe2"; g.fillRect(wx(c.x - 8), wy(y + 10), 16 * K, (s - 20) * K); }
        // the repainted verse shows fresh where the crack ran
        g.fillStyle = AMBER; g.globalAlpha = 0.18; g.fillRect(wx(x + 30), wy(y + 20), (s - 60) * K, (s - 40) * K); g.globalAlpha = 1;
        return;
      }
      if (c.state === "looked") {
        // a flaked hole, the Age's concrete showing in it
        const fw = 132, fh = 99;
        if (!spr("under-" + S.panels[c.p].under, c.x - fw / 2 + 8, c.y - fh / 2 + 8, fw - 16, fh - 16)) { g.fillStyle = TEAL; g.fillRect(wx(c.x - fw / 2 + 8), wy(c.y - fh / 2 + 8), (fw - 16) * K, (fh - 16) * K); }
        g.fillStyle = TEAL; g.globalAlpha = 0.25; g.fillRect(wx(c.x - fw / 2 + 8), wy(c.y - fh / 2 + 8), (fw - 16) * K, (fh - 16) * K); g.globalAlpha = 1;
        spr("flake", c.x - fw / 2, c.y - fh / 2, fw, fh);
        return;
      }
      const a = c.state === "passed" ? 0.75 : c.grow;
      g.save();
      if (c.grow < 1) { g.beginPath(); g.rect(wx(x), wy(y), s * K, s * c.grow * K); g.clip(); }
      if (!spr("crack-" + c.kind, x, y, s, s, a)) {
        g.strokeStyle = INK; g.lineWidth = 2 * K; g.globalAlpha = a;
        g.beginPath(); g.moveTo(wx(c.x + 10), wy(y)); g.lineTo(wx(c.x - 12), wy(c.y)); g.lineTo(wx(c.x + 6), wy(y + s)); g.stroke(); g.globalAlpha = 1;
      }
      g.restore();
      if (c.state === "open" && c.grow >= 1 && !RM) {
        // a fine dust of lime at an open crack, so it reads at small sizes
        g.strokeStyle = wet(c) ? RUST : INK; g.globalAlpha = 0.35 + 0.15 * Math.sin(S.t * 3 + c.i);
        g.lineWidth = 2 * K; g.setLineDash([5 * K, 6 * K]); g.strokeRect(wx(x + 6), wy(y + 6), (s - 12) * K, (s - 12) * K); g.setLineDash([]); g.globalAlpha = 1;
      }
    }
    function keeperDraw() {
      const pose = S.look ? "keeper-lean" : (keys.mend && S.near >= 0) ? "keeper-trowel" : "keeper";
      const bob = RM || !S.moving ? 0 : Math.abs(Math.sin(S.walkT * 8)) * 3;
      const x = S.x - FIG_W / 2, y = S.py - FIG_H - bob;
      g.save();
      if (S.face < 0) { g.translate(wx(S.x) * 2, 0); g.scale(-1, 1); }
      if (!spr(pose, x, y, FIG_W, FIG_H)) {
        g.fillStyle = "#6e4a35";
        g.beginPath(); g.moveTo(wx(S.x - 40), wy(S.py)); g.lineTo(wx(S.x - 18), wy(S.py - FIG_H + 20)); g.lineTo(wx(S.x + 10), wy(S.py - FIG_H));
        g.lineTo(wx(S.x + 26), wy(S.py - FIG_H + 40)); g.lineTo(wx(S.x + 40), wy(S.py)); g.closePath(); g.fill();
      }
      g.restore();
    }
    function tabletsDraw() {
      tablets = [];
      if (S.look || S.ending || S.near < 0 || S.climb) return;
      const c = S.cracks[S.near];
      if (c.state !== "open") return;
      const opts = wet(c) ? ["mend", "look", "pass"] : ["look", "pass"];
      const tw = 110, th = 44, gap = 10;
      const total = opts.length * tw + (opts.length - 1) * gap;
      let x0 = clamp(c.x - total / 2, S.cam + 8, S.cam + VW - total - 8);
      const ty = c.plank === 0 ? c.y - 75 - th - 8 : c.y - 75 - th - 4;
      opts.forEach((k, i) => {
        const x = x0 + i * (tw + gap);
        if (!spr("prompt-" + k, x, ty, tw, th)) {
          g.fillStyle = LIME; g.fillRect(wx(x), wy(ty), tw * K, th * K); g.strokeStyle = k === "look" ? TEAL : k === "mend" ? RUST : INK; g.lineWidth = 3 * K; g.strokeRect(wx(x), wy(ty), tw * K, th * K);
          g.fillStyle = g.strokeStyle; g.font = `600 ${18 * K}px ${SERIF}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(k.toUpperCase(), wx(x + tw / 2), wy(ty + th / 2)); g.textAlign = "left";
        }
        tablets.push({ k, x: wx(x), y: wy(ty), w: tw * K, h: th * K });
        if (k === "mend" && S.mendT > 0) {
          g.fillStyle = RUST; g.fillRect(wx(x + 8), wy(ty + th + 4), (tw - 16) * clamp(S.mendT / MEND_T, 0, 1) * K, 6 * K);
        }
      });
    }
    function lookDraw() {
      const c = S.cracks[S.look.i], p = S.panels[c.p];
      const k = RM ? 1 : clamp(S.look.t / 0.45, 0, 1);
      g.fillStyle = "rgba(30,34,35," + (0.75 * k).toFixed(3) + ")"; g.fillRect(0, 0, cv.width, cv.height);
      const reserve = hintEl.hidden ? 0 : hintEl.getBoundingClientRect().height * dpr + 24 * dpr;
      const availH = cv.height - reserve - 30 * dpr;
      const w = Math.min(cv.width * 0.86, availH * 4 / 3), h = w * 0.75;
      const cx = cv.width / 2, cy = 15 * dpr + availH / 2;
      g.save();
      g.translate(cx, cy);
      if (!RM) { g.rotate((1 - k) * -0.12 + Math.sin(S.t * 0.7) * 0.004); g.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k); }
      // the plaster round the hole, then the Age inside it
      const pg = g.createRadialGradient(0, 0, h * 0.3, 0, 0, w * 0.6);
      pg.addColorStop(0, LIME); pg.addColorStop(0.75, LIME); pg.addColorStop(1, "rgba(232,224,207,0)");
      g.fillStyle = pg; g.fillRect(-w * 0.6, -h * 0.6, w * 1.2, h * 1.2);
      g.save(); g.beginPath();
      [[-0.36, -0.4], [0.2, -0.43], [0.42, -0.2], [0.4, 0.3], [0.1, 0.42], [-0.36, 0.38], [-0.44, 0.05]].forEach(([a, b], i) => (i ? g.lineTo(a * w, b * h) : g.moveTo(a * w, b * h)));
      g.closePath(); g.clip();
      const r = raster("fresco-under-" + p.under, w, h);
      if (r) g.drawImage(r, -w / 2, -h / 2, w, h); else { g.fillStyle = TEAL; g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = LIME; g.font = `${20 * dpr}px monospace`; g.textAlign = "center"; g.fillText(p.what, 0, 0); g.textAlign = "left"; }
      // the Age's look: cold gray-teal and film grain, only here
      g.globalCompositeOperation = "multiply"; g.fillStyle = "#8fa3a4"; g.fillRect(-w / 2, -h / 2, w, h); g.globalCompositeOperation = "source-over";
      g.save(); g.beginPath(); g.rect(-w / 2, -h / 2, w, h); g.clip();
      const ox = RM ? 0 : Math.floor(Math.random() * 160), oyy = RM ? 0 : Math.floor(Math.random() * 160);
      g.globalAlpha = 0.5;
      for (let gx = -w / 2 - ox; gx < w / 2; gx += 160) for (let gy = -h / 2 - oyy; gy < h / 2; gy += 160) g.drawImage(grain, gx, gy);
      g.globalAlpha = 1; g.restore();
      g.restore();
      const fr = raster("fresco-flake", w * 1.08, h * 1.08);
      if (fr) g.drawImage(fr, -w * 0.54, -h * 0.54, w * 1.08, h * 1.08);
      else { g.strokeStyle = LIME; g.lineWidth = 14 * dpr; g.strokeRect(-w / 2, -h / 2, w, h); }
      g.restore();
    }
    function draw() {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = INK; g.fillRect(0, 0, cv.width, cv.height);
      if (!S) return;
      // above and below the wall band on a tall screen: the vault's shadow and the floor
      if (OY > 0) {
        g.fillStyle = LIME3; g.fillRect(0, 0, cv.width, OY);
        g.fillStyle = "#4a3a2c"; g.fillRect(0, OY + HW * K, cv.width, cv.height - OY - HW * K);
      }
      tileWall(wall.bg);
      // the giornate: each panel's patch is wet (darker, with its seam) until the daylight has passed it
      for (const p of S.panels) {
        if (wx(p.x + FRAME) < 0 || wx(p.x) > cv.width) continue;
        if (p.x + FRAME / 2 > S.light - 30) spr("wet-patch", p.x + 110, 70, 420, 480, 0.32);
      }
      for (const p of S.panels) panelDraw(p);
      for (const c of S.cracks) crackDraw(c);
      // the doors at each end of the wall
      for (const dx of [WALL0 - 150, S.L - 20]) {
        if (wx(dx + 140) < 0 || wx(dx) > cv.width) continue;
        g.fillStyle = "#4d4438"; g.beginPath(); g.moveTo(wx(dx), wy(640)); g.lineTo(wx(dx), wy(220)); g.quadraticCurveTo(wx(dx + 70), wy(120), wx(dx + 140), wy(220)); g.lineTo(wx(dx + 140), wy(640)); g.closePath(); g.fill();
        g.strokeStyle = OCHRE; g.lineWidth = 6 * K; g.stroke();
        if (dx > WALL0) { g.fillStyle = AMBER; g.globalAlpha = 0.55 + (RM ? 0 : 0.1 * Math.sin(S.t * 2)); g.beginPath(); g.arc(wx(dx + 70), wy(420), 16 * K, 0, 7); g.fill(); g.globalAlpha = 1; }
      }
      // the band of daylight, and the drier, paler wall behind it
      const lx = S.light;
      const dryTo = wx(lx - 210);
      if (dryTo > 0) { g.fillStyle = "#fffaf0"; g.globalAlpha = 0.1; g.fillRect(0, wy(0), Math.min(cv.width, dryTo), HW * K); g.globalAlpha = 1; }
      g.globalCompositeOperation = "screen";
      if (!spr("daylight", lx - 210, 0, 420, HW, 0.85)) {
        const gr = g.createLinearGradient(wx(lx - 210), 0, wx(lx + 210), 0);
        gr.addColorStop(0, "rgba(255,240,200,0)"); gr.addColorStop(0.5, "rgba(255,240,200,.35)"); gr.addColorStop(1, "rgba(255,240,200,0)");
        g.fillStyle = gr; g.fillRect(wx(lx - 210), wy(0), 420 * K, HW * K);
      }
      g.globalCompositeOperation = "source-over";
      tileWall("fresco-scaffold");
      keeperDraw();
      tabletsDraw();
      // progress: the wall's frames along the foot, lit as she passes, and the daylight's place on it
      const n = S.panels.length, bw = cv.width - 16 * dpr, by = OY + HW * K - 9 * K;
      for (let i = 0; i < n; i++) {
        const done = S.x > S.panels[i].x + FRAME / 2;
        g.fillStyle = done ? OCHRE : LIME2; g.globalAlpha = 0.9;
        g.fillRect(8 * dpr + (i / n) * bw, by, bw / n - 3 * dpr, 6 * K);
      }
      const lf = clamp((lx - WALL0) / (S.L - WALL0), 0, 1);
      g.fillStyle = "#fff6d8"; g.globalAlpha = 1; g.fillRect(8 * dpr + lf * bw - 3 * dpr, by - 4 * K, 6 * dpr, 14 * K);
      if (S.look) lookDraw();
    }

    let last = 0;
    function frame(ts) {
      if (dead) return;
      const dt = Math.min(0.05, last ? (ts - last) / 1000 : 0.016);
      last = ts;
      if (S && mode === "play") update(dt);
      try { draw(); } catch (e) { console.error(e); }
      raf = requestAnimationFrame(frame);
    }

    // ---- the how-to card -------------------------------------------------------------------------------
    function intro() {
      mode = "intro"; keysOff();
      const cards = WALLS.map((w, i) => `<button type="button" data-p="${i}" aria-pressed="${i === wallIx}">${w.n}. ${esc(w.title)}<small>${esc(w.chapter)}${store.get("done" + w.n, false) ? " · walked" : ""}</small></button>`).join("");
      ov.innerHTML = `<div class="${P}card" role="dialog" aria-label="Fresco walk: how to play">
        <div class="${P}kick" data-k></div>
        <h2>Fresco walk</h2>
        <blockquote class="${P}q">“${esc(QUOTE)}”<cite>Part III</cite></blockquote>
        <div class="${P}pages" role="group" aria-label="Choose a wall">${cards}</div>
        <p data-scene></p>
        <p><b>Goal.</b> <span data-goal></span></p>
        <ul class="${P}keys">
          <li><b>Walk</b><span>A · D · ← → · ◀ ▶ along the scaffold. ▲▼ (W · S · ↑ ↓) climbs to the other plank. Or tap the wall to walk there.</span></li>
          <li><b>Mend</b><span>Hold M · Space · Mend at a crack: fresh lime, the verse painted in again. Only while the plaster is wet, ahead of the light.</span></li>
          <li><b>Look</b><span>L · Look: lean in and see what is under the plaster. L, Esc or a tap steps back. The light keeps moving.</span></li>
          <li><b>Pass</b><span>P · Pass, or walk on. A crack left is left. You can also tap the tablets over a crack.</span></li>
        </ul>
        <button type="button" class="${P}go">Start</button></div>`;
      ov.hidden = false;
      const sync = () => {
        const w = WALLS[wallIx];
        ov.querySelector("[data-k]").textContent = w.chapter;
        ov.querySelector("[data-scene]").textContent = w.scene;
        ov.querySelector("[data-goal]").textContent = w.goal;
        ov.querySelectorAll("[data-p]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.p === wallIx)));
        wall = w; S = build(w); S.cam = 0;
      };
      ov.querySelectorAll("[data-p]").forEach((b) => b.addEventListener("click", () => { wallIx = +b.dataset.p; sync(); }));
      ov.querySelector("." + P + "go").addEventListener("click", startWall);
      sync();
      syncPad();
      ov.querySelector("." + P + "go").focus({ preventScroll: true });
    }
    intro();
    artReady.then(() => { if (!dead) for (const k in RAST) delete RAST[k]; });
    raf = requestAnimationFrame(frame);

    return {
      unmount() {
        dead = true;
        cancelAnimationFrame(raf);
        ro.disconnect();
        timers.forEach(clearTimeout); timers.clear();
        clearTimeout(capTimer);
        for (const [t, ev, fn, o] of listeners) t.removeEventListener(ev, fn, o);
        listeners.length = 0;
        for (const k in RAST) delete RAST[k];
        wrap.remove();
      },
    };
  },
};
