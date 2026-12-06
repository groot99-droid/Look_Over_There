// Dr. Tox: Altrulan: loading screen, title and menu look.
// The Glass Mountains at dawn in the seventh year (art `loading-mountains`), graded over the still; the title
// lettering (`title-altrulan`); a carved caption, "The seventh year of the Breath" (DESIGN.md section 14); and
// one animated element from the game's own register: the breath line cut into limestone, the trilogy's
// monitor line become scripture. It starts stilled (`loading-breath-still`), swells into slow waves by half
// way (`loading-breath-rising`) and runs even and gilded when the game has loaded (`loading-breath-even`),
// while a soft raking light crosses the strip once a breath (six seconds, the city's steady breath, section
// 10). The episode strip (`title-episodes`) shows Rise, Fall and the Finale played and Altrulan open.
//
// Quoted line, verbatim from the author's bible as DESIGN.md section 3 quotes it:
//   dr-tox/source/Dr_Tox_Compiled_Bible_Obsidian.md, Part III, The Altrulan myth-distortion
//   "they aren't lying, they genuinely remember it that way now"
//
// The menu's four ending cards come from data/endings.json through the app, in the resolver's order (The
// Stamp, The Last Toad, Two Readings, Scripture Kept). None is as written: the bible gives Altrulan no ending.
// Each card leads with its cost (DESIGN.md section 13): the code-drawn cards (`ending-<id>`, ASSET_MAP.md)
// already do, and this module sets the cost before the summary in the menu's text. The cards are set on the
// catalog entries the app reads, and only where the catalog has no generated image.
//
// finale() is not exported: the long puzzle's payoff belongs to the endings, which the menu lists.

import catalog from "../../data/catalog.js";

const SLUG = "dr-tox-altrulan";

export const meta = {
  cover: "assets/stills/dr-tox-altrulan/06-the-foot-of-the-mountains.jpg",
  palette: { bg: "#2B261E", fg: "#E8E0CF", accent: "#D9B45A" },
  fonts: "family=Marcellus+SC&family=Spectral:ital,wght@0,400;0,600;1,400",
  display: "'Marcellus SC', 'Trajan Pro', Georgia, serif",
  body: "'Spectral', Georgia, 'Times New Roman', serif",
  menuIntro: "Episode 4 of 4. The seventh year of the Breath. The keeper of the holy cave at Snakehead takes the year's pilgrims through the breathing city to the Light Bringer's shrine, with a companion nobody sees and a store of sacrament nobody can make again. She measures it out, keeps the scripture's plaster or looks into its cracks, and decides what she writes.",
};

const QUOTE = "they aren't lying, they genuinely remember it that way now";
const CITE = "Part III, The Altrulan myth-distortion";
const CAPTION = "The seventh year of the Breath";
const TIPS = [
  "The Measure: three unmarked vessels, of 3, 5 and 8 lulls. Fill, pour one into another, pour into the bowl. A pilgrim's bowl takes four lulls, no more.",
  "The Measure: nothing returns to the Toad. What stays in a vessel is carried to the next pilgrim; what goes to the earth is gone.",
  "The Measure: the Last Toad holds six lulls under its seal. There will never be more.",
  "Root-way: on the in-breath the vines swell into bridges; on the out-breath they slacken. Nobody falls; they wait on the ledge.",
  "Root-way: brace a span to hold it swollen one breath longer for whoever is on it. Sit at a rest to hear one pilgrim's crack.",
  "Fresco walk: at a crack, mend it while the plaster is wet, lean in and look, or pass. A crack left is left.",
  "Rubbing: weight the sheet's corners first. The wax wears down, so choose which fields to spend it on.",
  "The Mill: each of his mills is a sign, each of yours a verse. You can play to win, or leave a line open so he can tell you more.",
  "The Peal: only neighbours change places, no row comes twice, and the touch ends back in rounds.",
];

// ---- the menu's ending text: the cost first (DESIGN.md section 13) -----------------------------------
function game() { return (catalog.games || []).find((g) => g.slug === SLUG) || null; }
(function costFirst() {
  const g = game();
  if (!g || !Array.isArray(g.endings)) return;
  for (const e of g.endings) {
    if (!e.cost) continue;
    e.summary = `Cost: ${e.cost} ${e.summary || ""}`.trim();
    e.cost = "";
  }
})();

// ---- the art bundle (the same file the app gives the modes as api.art) ------------------------------
let artP = null;
function loadArt() {
  if (artP) return artP;
  const g = game();
  const url = (g && g.art) || `assets/art/${SLUG}.json`;
  artP = fetch(url).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  return artP;
}
const urls = {};
function artUrl(data, id) {
  if (!data || !data[id] || !data[id].s) return "";
  return urls[id] || (urls[id] = URL.createObjectURL(new Blob([data[id].s], { type: "image/svg+xml" })));
}
// Fallback ending cards for the menu, only where no generated card exists. The ids map directly:
// the_stamp -> ending-the-stamp, two_readings -> ending-two-readings.
function fillEndingCards(data) {
  const g = game();
  if (!g || !Array.isArray(g.endings)) return;
  for (const e of g.endings) {
    if (e.image) continue;
    const u = artUrl(data, "ending-" + String(e.id || "").replace(/_/g, "-"));
    if (u) e.image = u;
  }
}

// A breath line cut in stone, drawn by code, for when the art bundle is missing.
function wave(amp, x0, x1, y, waves) {
  let d = "";
  for (let i = 0; i <= 240; i++) {
    const t = i / 240;
    const x = x0 + (x1 - x0) * t;
    d += (i ? " L" : "M") + x.toFixed(1) + "," + (y - amp(t) * Math.sin(t * 2 * Math.PI * waves)).toFixed(1);
  }
  return d;
}
function fallbackStrip(amp, color, beadT) {
  const ay = 78 - amp(beadT) * Math.sin(beadT * 2 * Math.PI * 6);
  return `<svg viewBox="0 0 1200 140" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><rect width="1200" height="140" fill="#C7BCA4"/><rect width="1200" height="8" fill="#A89C84"/><rect y="132" width="1200" height="8" fill="#A89C84"/><path d="${wave(amp, 120, 1200 - 40, 78, 6)}" fill="none" stroke="#574d3d" stroke-width="11" stroke-linecap="round"/><path d="${wave(amp, 120, 1200 - 40, 76, 6)}" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round"/><text x="22" y="84" font-family="serif" font-size="17" letter-spacing="2" fill="#574d3d">THE BREATH</text><circle cx="${(120 + beadT * 1040).toFixed(1)}" cy="${ay.toFixed(1)}" r="9" fill="#D99A2B" stroke="#6B5530" stroke-width="2"/></svg>`;
}

const GRAIN = "url(\"data:image/svg+xml;utf8," + encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.75' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .55  0 0 0 0 .5  0 0 0 0 .42  0 0 0 .5 0'/></filter><rect width='160' height='160' filter='url(%23n)'/></svg>") + "\")";

export function render(root, ctx) {
  const P = "altr-load-";
  const reduce = !!ctx.reducedMotion;
  const el = document.createElement("div");
  el.className = P + "root";
  const css = document.createElement("style");
  css.textContent = `
.${P}root{position:absolute;inset:0;overflow:hidden;background:#2B261E;color:#E8E0CF;font-family:'Spectral',Georgia,'Times New Roman',serif}
.${P}room,.${P}still{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.${P}room{filter:saturate(.9) brightness(.9) contrast(1.04)}
.${P}still{opacity:.18;filter:sepia(.55) contrast(1.1) brightness(.75);mix-blend-mode:multiply}
.${P}shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(43,38,30,.25),rgba(43,38,30,.05) 34%,rgba(43,38,30,.74) 66%,rgba(30,26,20,.95) 88%,#1e1a14)}
.${P}grain{position:absolute;inset:-20px;background-image:${GRAIN};opacity:.22;mix-blend-mode:overlay;pointer-events:none}
.${P}col{position:absolute;left:16px;right:16px;top:clamp(14px,4vh,44px);bottom:0;display:flex;flex-direction:column;align-items:center}
.${P}col>*{flex-shrink:0}
.${P}cap{align-self:flex-start;font-family:'Marcellus SC','Trajan Pro',Georgia,serif;font-size:14px;letter-spacing:.16em;background:linear-gradient(180deg,#E8E0CF,#CFC4AE);color:#574d3d;padding:6px 14px 5px;border-radius:3px;box-shadow:inset 0 1px 0 rgba(255,255,255,.6),inset 0 -2px 0 rgba(87,77,61,.35),0 4px 14px rgba(0,0,0,.45);text-shadow:0 1px 0 rgba(255,255,255,.55);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.${P}title{width:min(720px,100%,calc(36vh * 2.857));margin-top:clamp(8px,2.5vh,26px);aspect-ratio:1200/420;box-shadow:0 18px 60px rgba(0,0,0,.5)}
.${P}title img{width:100%;height:100%;display:block}
.${P}title.fb{display:flex;flex-direction:column;align-items:center;justify-content:center;background:linear-gradient(180deg,#DCD3BF,#C7BCA4);color:#574d3d}
.${P}title.fb b{font-family:'Marcellus SC',Georgia,serif;font-weight:400;font-size:clamp(22px,4.5vw,48px);letter-spacing:.3em}
.${P}title.fb i{font-style:normal;font-family:'Marcellus SC',Georgia,serif;color:#A9852F;letter-spacing:.12em;line-height:1;font-size:clamp(44px,10vw,118px);text-shadow:0 1px 0 #F3DE9A,0 -1px 0 #6E5418}
.${P}quote{width:min(760px,100%);margin:clamp(12px,3vh,28px) 0 0;font-size:clamp(16px,1.9vw,20px);font-style:italic;line-height:1.45;color:#E8E0CF;border-left:3px solid #D9B45A;padding:2px 0 2px 14px;text-wrap:pretty;text-shadow:0 1px 8px rgba(0,0,0,.6)}
.${P}quote cite{display:block;font-style:normal;font-family:'Marcellus SC',Georgia,serif;font-size:12px;letter-spacing:.12em;color:#CFC4AE;margin-top:6px}
.${P}eps{width:min(600px,100%);margin-top:clamp(10px,2.4vh,22px);aspect-ratio:1200/180;opacity:.95}
.${P}eps img{width:100%;height:100%;display:block}
.${P}eps.fb{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;aspect-ratio:auto}
.${P}eps.fb span{font-family:'Marcellus SC',Georgia,serif;font-size:13px;letter-spacing:.12em;text-align:center;padding:6px 2px;border:1px solid #A89C84;color:#CFC4AE;background:rgba(43,38,30,.6)}
.${P}eps.fb span.on{border-color:#D9B45A;color:#F3DE9A}
.${P}foot{margin-top:auto;width:min(900px,100%);padding-bottom:clamp(12px,3vh,30px)}
.${P}line{position:relative;width:100%;aspect-ratio:1200/140;border-radius:3px;overflow:hidden;background:#C7BCA4;box-shadow:0 6px 20px rgba(0,0,0,.5)}
.${P}line>div{position:absolute;inset:0}
.${P}line img{width:100%;height:100%;display:block;object-fit:cover;object-position:left center}
.${P}line svg{width:100%;height:100%;display:block}
.${P}still-l{opacity:1}.${P}rise-l,.${P}even-l{opacity:0}
.${P}rake{position:absolute;top:0;bottom:0;left:0;width:22%;background:linear-gradient(90deg,rgba(243,222,154,0),rgba(243,222,154,.30) 50%,rgba(243,222,154,0));mix-blend-mode:soft-light;pointer-events:none;will-change:transform}
.${P}row{display:flex;justify-content:space-between;gap:12px;margin-top:8px;font-family:'Marcellus SC',Georgia,serif;font-size:12px;letter-spacing:.14em;color:#CFC4AE}
.${P}tip{margin-top:8px;font-size:clamp(14px,1.55vw,16px);line-height:1.45;min-height:2.9em;transition:opacity .45s}
.${P}tip b{font-family:'Marcellus SC',Georgia,serif;font-weight:400;color:#D9B45A;font-size:.8em;letter-spacing:.16em;margin-right:.7em}
@media (max-width:620px){.${P}line{aspect-ratio:auto;height:76px}.${P}cap{font-size:12px}.${P}eps{width:100%}.${P}quote{font-size:16px}}
@media (max-height:560px){.${P}eps{display:none}}
`;
  el.appendChild(css);

  const room = document.createElement("img");
  room.className = P + "room"; room.alt = "";
  const still = document.createElement("img");
  still.className = P + "still"; still.alt = ""; still.src = ctx.still || meta.cover;
  still.onerror = () => { still.remove(); };
  const shade = document.createElement("div"); shade.className = P + "shade";
  const grain = document.createElement("div"); grain.className = P + "grain";
  el.append(room, still, shade, grain);

  const col = document.createElement("div");
  col.className = P + "col";
  col.innerHTML = `<div class="${P}cap"></div>
<div class="${P}title" role="img"></div>
<blockquote class="${P}quote"><span></span><cite></cite></blockquote>
<div class="${P}eps" role="img" aria-label="Episode 4, Altrulan, open. Rise, Fall and the Finale are played."></div>
<div class="${P}foot">
  <div class="${P}line" role="progressbar" aria-label="Loading" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
    <div class="${P}even-l"></div><div class="${P}rise-l"></div><div class="${P}still-l"></div><i class="${P}rake"></i>
  </div>
  <div class="${P}row"><span class="${P}state">The breath stilled</span><span class="${P}label"></span></div>
  <div class="${P}tip" aria-live="polite"></div>
</div>`;
  el.appendChild(col);
  const q = (c) => col.querySelector("." + P + c);
  const label = ctx.label && ctx.label !== "Loading" ? ctx.label : "";
  q("cap").textContent = label ? `${CAPTION}. ${label}.` : `${CAPTION}.`;
  const titleBox = q("title");
  titleBox.setAttribute("aria-label", ctx.title || "Dr. Tox: Altrulan");
  q("quote").querySelector("span").textContent = `“${QUOTE}”`;
  q("quote").querySelector("cite").textContent = CITE;
  q("label").textContent = label || "Episode 4 of 4";
  const eps = q("eps"), line = q("line"), stillL = q("still-l"), riseL = q("rise-l"), evenL = q("even-l"), rake = q("rake"), state = q("state");
  if (reduce) rake.style.display = "none";

  let closed = false;
  const fallbacks = () => {
    if (!titleBox.firstChild) { titleBox.classList.add("fb"); titleBox.innerHTML = "<b>DR. TOX</b><i>ALTRULAN</i>"; }
    if (!eps.firstChild) { eps.classList.add("fb"); eps.innerHTML = "<span>RISE</span><span>FALL</span><span>FINALE</span><span class=\"on\">ALTRULAN</span>"; }
    if (!stillL.firstChild) stillL.innerHTML = fallbackStrip((t) => 26 * Math.max(0, 1 - t * 7), "#8a7f69", 0.008);
    if (!riseL.firstChild) riseL.innerHTML = fallbackStrip((t) => 30 * Math.min(1, t * 1.6) * (1 - Math.max(0, t - 0.62) * 2.4), "#8a7f69", 0.46);
    if (!evenL.firstChild) evenL.innerHTML = fallbackStrip(() => 28, "#D9B45A", 0.92);
  };
  const img = (src) => { const i = document.createElement("img"); i.alt = ""; i.src = src; i.draggable = false; return i; };
  loadArt().then((data) => {
    fillEndingCards(data);
    if (closed) return;
    const u = (id) => artUrl(data, id);
    if (u("loading-mountains")) room.src = u("loading-mountains"); else room.remove();
    if (u("title-altrulan")) titleBox.appendChild(img(u("title-altrulan")));
    if (u("title-episodes")) eps.appendChild(img(u("title-episodes")));
    if (u("loading-breath-still")) stillL.appendChild(img(u("loading-breath-still")));
    if (u("loading-breath-rising")) riseL.appendChild(img(u("loading-breath-rising")));
    if (u("loading-breath-even")) evenL.appendChild(img(u("loading-breath-even")));
    fallbacks();
  });
  // Draw the fallbacks if the bundle is slow, so the screen is never empty.
  const fbTimer = setTimeout(() => { if (!closed) fallbacks(); }, 900);

  const tip = q("tip");
  let tipI = Math.floor(Math.random() * TIPS.length);
  const showTip = () => { tip.innerHTML = "<b>How it plays</b><span></span>"; tip.querySelector("span").textContent = TIPS[tipI % TIPS.length]; tipI++; };
  showTip();
  let fadeTimer = 0;
  const tipTimer = setInterval(() => {
    if (reduce) { showTip(); return; }
    tip.style.opacity = "0";
    fadeTimer = setTimeout(() => { showTip(); tip.style.opacity = "1"; }, 420);
  }, 2800);
  root.appendChild(el);

  // The breath line: stilled at 0, rising by 0.5, even and gilded at 1 (ASSET_MAP.md). The raking light crosses
  // the strip once a breath, six seconds, and is left out under reduced motion.
  let shown = 0, target = 0, raf = 0, lastState = "";
  const t0 = performance.now();
  const frame = (now) => {
    shown += (target - shown) * (reduce ? 1 : 0.1);
    const r = shown <= 0.5 ? shown / 0.5 : 1;
    const e = shown <= 0.5 ? 0 : (shown - 0.5) / 0.5;
    stillL.style.opacity = (1 - r).toFixed(3);
    riseL.style.opacity = (shown <= 0.5 ? r : 1 - e).toFixed(3);
    evenL.style.opacity = e.toFixed(3);
    line.setAttribute("aria-valuenow", String(Math.round(shown * 100)));
    const s = shown >= 0.99 ? "The breath even" : shown > 0.25 ? "The breath rising" : "The breath stilled";
    if (s !== lastState) { state.textContent = s; lastState = s; }
    if (!reduce) {
      const w = line.clientWidth;
      const x = ((((now - t0) / 6000) % 1) * 1.3 - 0.25) * w;
      rake.style.transform = `translateX(${x.toFixed(1)}px)`;
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return {
    progress(p) { target = Math.max(target, Math.min(1, p || 0)); },
    close() {
      closed = true;
      cancelAnimationFrame(raf); clearInterval(tipTimer); clearTimeout(fadeTimer); clearTimeout(fbTimer);
      el.remove();
    },
  };
}
