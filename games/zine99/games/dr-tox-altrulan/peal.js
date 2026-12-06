// Dr. Tox: Altrulan / The Peal (1D, change ringing; DESIGN.md section 11, `g1_peal`; scenes s1_peal_1 (four bells, the
// lower loft), s1_peal_2 (six bells, the crown) and s1_peal_3 (the shrine's cap, the closing touch)).
// Repoussé gold: a gold sheet hammered up from behind: bells as domed bosses, the rows of a touch chased in, the treble's
// path raised as a ridge, hammer marks over all.
//
// The rules, from DESIGN.md. The bells are numbered from the treble (1) to the tenor. Each row is an order in which every
// bell strikes once; the first is rounds. Each change swaps one or more pairs of neighbouring places, no bell moving more
// than one place. No row may come twice; the touch ends when it comes back to rounds. The player sets each change by
// tapping the pairs to swap (or, at a lead end in the extent, by calling PLAIN or BOB) and rings it; the striking is drawn
// as the bells swing. The treble's path through the rows is raised as a ridge. A repeated row makes the touch false: the
// page lets it finish, ringing the bells home to rounds itself, rung false. Failure: none.
//
//   Peal 1 (four bells): plain hunt (8 rows) taught, then the choice to go on into the extent, plain bob minimus (all 24
//   rows, a fresh touch from rounds). peal.true_1: extent (3 more pilgrims called), course (1), false (none).
//   Peal 2 (six bells): plain hunt on six (12 rows), faster: the sally falls while a change is set, and when it is down the
//   bells ring whatever is set. A change with no pair set rings the same row twice. True: peal.true_2, and the shrine's
//   hour is heard across the city: shrine.crowd = following / 2 + 20, else following / 4.
//   Peal 3 (six bells): call changes from rounds to queens and home, one pair a change. No way to ring it false. If the
//   store is spent (sacrament 0), the tenor is leathered and rings half-muffled (peal.muffled).
//
// Inputs: tap a pair (the arc between two places in the punched row); tap PLAIN or BOB at a lead end; RING. Keys: 1 to 5
// toggle the pair after that place, P plain, B bob, Enter or R rings, Esc clears. Hint (Peal 1 only): after five seconds
// on one change, the pair the method wants glows in the gold.
//
// Reads (data/flags.json): following (default 60), sacrament (default 32), stamp.read_aloud. Writes: peal.true_1,
// pilgrims.called, peal.true_2, shrine.crowd, peal.muffled. A replay overwrites; nothing is counted twice. No HUD.
//
// Art (games/dr-tox-altrulan/art/ASSET_MAP.md, "The Peal"): peal-sheet, peal-bell, peal-bell-muffled, peal-dot, peal-row,
// peal-ridge-node, peal-pair-hint, peal-punch, peal-sally, peal-call-plain, peal-call-bob. Every id falls back to a
// drawing made here when the bundle lacks it. No sound: the other Dr. Tox modules make none.
//
// Added for the game (not in DESIGN.md; the author approves or strikes): the extent is rung as a fresh touch from rounds
// after the plain course stands; a false extent leaves the first peal false (going on is a risk); a true touch that comes
// round before the extent's 24 rows (a bob at the first lead end) counts as the course; the page refuses a change that
// would bring the bells round before the plain course's length (8 rows on four, 12 on six); Peal 2's sally (eight
// seconds a change, twelve with reduced motion) and its stand after 36 changes, rung false; the false touch rung home by
// the page in neighbour swaps; Peal 3 rung on six bells, its queens 135246; the hint also glows PLAIN at a lead end; that
// the page is won when no touch played was rung false; all captions.

const P = "dta-pe-";
const GOLD = "#D9B45A", LEAF = "#F3DE9A", CHASE = "#A9852F", DEEP = "#6E5418", INK = "#3d2b0b", BACK = "#2a2013", AMBER = "#D99A2B";
const SERIF = "'Cormorant Garamond','EB Garamond',Georgia,'Times New Roman',serif";
const HINT_AFTER = 5000;
const STRIKE_MS = 150;     // a bell's stroke in the drawn striking
const PILGRIMS = ["Pim Vos", "Linnet Corrie", "Mateus Lune"];   // data/flags.json, pilgrims.called, in order
const QUEENS = [1, 3, 5, 2, 4, 6];

const TOUCHES = [
  { n: 1, scene: "s1_peal_1", bells: 4, place: "The lower loft", chapter: "Chapter II: The Bells", min: 8 },
  { n: 2, scene: "s1_peal_2", bells: 6, place: "The crown", chapter: "Chapter IV: The Mountain", min: 12, window: 8000, windowRM: 12000, cap: 36 },
  { n: 3, scene: "s1_peal_3", bells: 6, place: "The shrine's cap", chapter: "Chapter VI: The Ascent", calls: true },
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rounds = (n) => Array.from({ length: n }, (_, i) => i + 1);
const key = (row) => row.join("");
const swapRow = (row, pairs) => { const r = row.slice(); pairs.forEach((k) => { const t = r[k]; r[k] = r[k + 1]; r[k + 1] = t; }); return r; };
// "x": every pair from the lead (12, 34, 56); "1n": the inner pairs (23, 45), the treble's lead and the back bell lying
const crossPairs = (n) => { const a = []; for (let k = 0; k + 1 < n; k += 2) a.push(k); return a; };
const innerPairs = (n) => { const a = []; for (let k = 1; k + 1 < n - 1; k += 2) a.push(k); return a; };

function css() {
  return `
.${P}page{position:absolute;inset:0;overflow:auto;background:${BACK};color:${INK};font-family:${SERIF};-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.${P}sheet{position:relative;box-sizing:border-box;margin:0 auto;width:100%;max-width:1280px;height:100%;min-height:480px;padding:clamp(18px,4.2vh,40px) clamp(18px,4.4vw,60px) clamp(14px,3.2vh,30px);display:flex;flex-direction:column;gap:8px;background:${GOLD} center/cover no-repeat}
.${P}sheet.${P}nf{background:radial-gradient(ellipse at 30% 20%,${LEAF},${GOLD} 55%,${CHASE});box-shadow:inset 0 0 0 6px ${CHASE},inset 0 0 0 9px ${LEAF}}
.${P}ch{color:${DEEP};text-shadow:0 1px 0 rgba(255,246,220,.7),0 -1px 0 rgba(60,40,8,.35)}
.${P}head{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;padding:4px 8px 0}
.${P}title{margin:0;font:700 clamp(24px,3.6vw,34px) ${SERIF};letter-spacing:.16em;text-transform:uppercase;color:${INK}!important}
.${P}where{font:italic 600 clamp(13px,1.6vw,16px) ${SERIF}}
.${P}count{margin-left:auto;font:600 clamp(13px,1.5vw,16px) ${SERIF};letter-spacing:.06em}
.${P}bells{display:flex;justify-content:center;gap:clamp(2px,1.2vw,18px);padding:0 26px}
.${P}bell{position:relative;width:var(--bs,104px);display:flex;flex-direction:column;align-items:center}
.${P}bell .${P}boss{position:relative;width:100%;aspect-ratio:1;transform-origin:50% 12%;transition:transform .14s ease-out,filter .14s}
.${P}bell .${P}boss img{display:block;width:100%;height:100%;pointer-events:none}
.${P}bell .${P}boss b{position:absolute;inset:12% 10% 18%;border-radius:46% 46% 12% 12%;background:radial-gradient(ellipse at 35% 30%,${LEAF},${GOLD} 60%,${CHASE});box-shadow:0 3px 0 ${DEEP}}
.${P}bell.${P}strike .${P}boss{transform:rotate(-14deg);filter:brightness(1.18) drop-shadow(0 0 8px ${LEAF})}
.${P}bell.${P}strike.${P}rm .${P}boss{transform:none}
.${P}dots{display:flex;flex-wrap:wrap;justify-content:center;gap:1px;margin-top:-6px;max-width:100%;min-height:12px}
.${P}dots img,.${P}dots i{width:var(--ds,14px);height:var(--ds,14px);display:block}
.${P}dots i{border-radius:50%;background:${DEEP};box-shadow:inset 0 1px 1px rgba(0,0,0,.5),0 1px 0 rgba(255,246,220,.6)}
.${P}main{display:flex;gap:12px;align-items:stretch;flex:1 1 auto;min-height:0;padding:0 18px}
.${P}side{position:relative;flex:0 0 auto;width:clamp(44px,5vw,70px);display:flex;flex-direction:column;align-items:center;gap:6px}
.${P}sally{position:relative;width:100%;flex:1 1 auto;min-height:120px;max-height:360px;overflow:hidden}
.${P}sally img,.${P}sally b{position:absolute;left:0;right:0;top:0;width:100%;height:100%;object-fit:contain;transition:transform .22s ease-in-out}
.${P}sally b{left:38%;right:38%;width:auto;background:repeating-linear-gradient(135deg,${CHASE} 0 6px,${GOLD} 6px 12px);border-radius:8px}
.${P}sally.${P}pull img,.${P}sally.${P}pull b{transform:translateY(12%)}
.${P}time{width:8px;flex:0 0 90px;border-radius:4px;background:rgba(110,84,24,.35);position:relative;overflow:hidden;box-shadow:inset 0 1px 2px rgba(0,0,0,.4)}
.${P}time i{position:absolute;left:0;right:0;bottom:0;background:${AMBER}}
.${P}col{position:relative;flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:4px}
.${P}rows{position:relative;width:var(--rw,480px);max-width:100%;margin:0 auto;flex:1 1 0;min-height:120px;overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;scrollbar-color:${CHASE} transparent}
.${P}rin{position:relative}
.${P}ridge{position:absolute;left:0;top:0;width:100%;pointer-events:none;z-index:1;overflow:visible}
.${P}row{position:relative;box-sizing:border-box;height:var(--rh,34px);padding:0 4%;display:grid;grid-template-columns:repeat(var(--n,4),1fr);align-items:center;background:center/100% 100% no-repeat}
.${P}row.${P}rf{border-bottom:1px solid rgba(110,84,24,.45)}
.${P}row span{position:relative;z-index:2;text-align:center;font:600 calc(var(--rh,34px)*.62) ${SERIF};color:${DEEP};text-shadow:0 1px 0 rgba(255,246,220,.75),0 -1px 0 rgba(60,40,8,.4)}
.${P}row span.${P}tr{color:${INK}}
.${P}row em{position:absolute;left:4px;top:50%;transform:translateY(-50%);font:italic 600 11px ${SERIF};color:${CHASE};font-style:italic}
.${P}row.${P}false{background-color:rgba(61,43,11,.18)}
.${P}row.${P}false::after{content:"";z-index:3;position:absolute;left:3%;right:3%;top:50%;border-top:2px solid ${DEEP};transform:rotate(-1.2deg)}
.${P}row.${P}home span{opacity:.6}
.${P}row.${P}lead{box-shadow:inset 0 -3px 0 rgba(110,84,24,.5)}
.${P}next{position:relative;width:var(--rw,480px);max-width:100%;margin:0 auto;flex:0 0 auto;box-sizing:border-box;height:calc(var(--rh,34px)*1.9);padding:0 4%;border-radius:8px;background:rgba(243,222,154,.35);box-shadow:inset 0 0 0 2px ${CHASE},inset 0 2px 6px rgba(60,40,8,.35)}
.${P}next .${P}nums{position:absolute;inset:0 4%;display:grid;grid-template-columns:repeat(var(--n,4),1fr);align-items:center;pointer-events:none}
.${P}next .${P}nums span{text-align:center;font:700 calc(var(--rh,34px)*.78) ${SERIF};color:${DEEP};text-shadow:0 1px 0 rgba(255,246,220,.8),0 -1px 0 rgba(60,40,8,.4);transition:transform .15s}
.${P}next .${P}nums span.${P}mv{color:${INK}}
.${P}punch{position:absolute;left:-4px;top:50%;width:calc(var(--rh,34px)*.9);height:calc(var(--rh,34px)*.9);transform:translate(-60%,-50%);pointer-events:none}
.${P}punch img,.${P}punch i{display:block;width:100%;height:100%}
.${P}punch i{border-radius:50%;border:3px solid ${CHASE};box-sizing:border-box;background:radial-gradient(circle,${DEEP} 0 32%,transparent 34%)}
.${P}pair{position:absolute;top:0;bottom:0;padding:0;margin:0;border:0;background:transparent;cursor:pointer;touch-action:manipulation;font-family:${SERIF}}
.${P}pair svg{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none}
.${P}pair .${P}hint{position:absolute;inset:-14% -8%;width:116%;height:128%;pointer-events:none;opacity:0;transition:opacity .4s}
.${P}pair.${P}want .${P}hint{opacity:1}
.${P}pair:disabled{cursor:default}
.${P}pair:focus-visible{outline:3px solid ${DEEP};outline-offset:-2px;border-radius:10px}
.${P}pair:hover:not(:disabled) svg path.${P}arc{stroke:${DEEP}}
.${P}foot{display:flex;gap:10px;align-items:stretch;flex-wrap:wrap;padding:0 18px 8px}
.${P}cap{flex:1 1 300px;box-sizing:border-box;min-height:58px;padding:8px 12px;border-radius:10px;background:rgba(243,222,154,.45);box-shadow:inset 0 0 0 2px ${CHASE};display:flex;align-items:center}
.${P}cap p{margin:0;font:600 clamp(13.5px,1.5vw,16px)/1.35 ${SERIF};color:${INK}}
.${P}cap.${P}warn{box-shadow:inset 0 0 0 3px ${DEEP};background:rgba(110,84,24,.2)}
.${P}acts{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.${P}btn{font:700 15px ${SERIF};letter-spacing:.12em;text-transform:uppercase;color:${INK};background:linear-gradient(${LEAF},${GOLD});border:2px solid ${CHASE};border-radius:10px;padding:8px 14px;min-height:44px;cursor:pointer;box-shadow:0 2px 0 ${DEEP}}
.${P}btn:disabled{opacity:.45;cursor:default;box-shadow:none}
.${P}btn:focus-visible,.${P}call:focus-visible{outline:3px solid ${DEEP};outline-offset:2px}
.${P}btn.${P}go{background:linear-gradient(${GOLD},${CHASE});color:#fff8e2;text-shadow:0 1px 0 ${DEEP}}
.${P}call{position:relative;padding:0;border:0;background:transparent;cursor:pointer;width:clamp(96px,12vw,150px);aspect-ratio:240/88;border-radius:12px}
.${P}call img{display:block;width:100%;height:100%;pointer-events:none}
.${P}call span{display:flex;width:100%;height:100%;align-items:center;justify-content:center;box-sizing:border-box;border:3px solid ${CHASE};border-radius:12px;background:linear-gradient(${LEAF},${GOLD});font:700 18px ${SERIF};letter-spacing:.14em;color:${DEEP}}
.${P}call.${P}on{box-shadow:0 0 0 3px ${DEEP},0 0 14px ${LEAF}}
.${P}call.${P}want{animation:${P}glow 1.6s ease-in-out infinite}
.${P}call:disabled{opacity:.4;cursor:default}
@keyframes ${P}glow{0%,100%{filter:none}50%{filter:brightness(1.2) drop-shadow(0 0 8px ${LEAF})}}
.${P}intro,.${P}pop{position:absolute;inset:0;z-index:20;display:grid;place-items:start center;padding:14px;background:rgba(30,22,10,.62);overflow:auto}
.${P}pop{place-items:center}
.${P}card{position:relative;box-sizing:border-box;width:100%;max-width:640px;margin:auto 0;padding:18px 20px;border-radius:12px;background:radial-gradient(ellipse at 30% 10%,${LEAF},${GOLD} 70%);box-shadow:inset 0 0 0 3px ${CHASE},inset 0 0 0 6px ${LEAF},0 8px 24px rgba(0,0,0,.5);color:${INK}}
.${P}card .${P}kick{font:italic 600 13px ${SERIF};letter-spacing:.08em;color:${DEEP}}
.${P}card h2{margin:2px 0 8px;font:600 32px ${SERIF};letter-spacing:.16em;text-transform:uppercase;color:${DEEP};text-shadow:0 1px 0 rgba(255,246,220,.7)}
.${P}card p{margin:0 0 8px;font:500 15.5px/1.42 ${SERIF}}
.${P}card ul{margin:0 0 10px;padding:0;list-style:none}
.${P}card li{display:grid;grid-template-columns:104px 1fr;gap:8px;padding:5px 0;border-top:1px solid rgba(110,84,24,.45);font:500 14.5px/1.38 ${SERIF}}
.${P}card li b{color:${DEEP}}
.${P}btns{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
@media (max-width:760px){
 .${P}sheet{padding:8px 8px 8px;gap:6px}
 .${P}head{padding:4px 8px 0;gap:6px}
 .${P}count{margin-left:0;flex-basis:100%}
 .${P}bells{padding:0 4px}
 .${P}main{padding:0 4px;gap:6px}
 .${P}side{width:26px}
 .${P}sally{min-height:80px}
 .${P}foot{padding:0 4px 6px;gap:6px}
 .${P}cap{flex-basis:100%;min-height:50px;padding:6px 10px}
 .${P}acts{width:100%;justify-content:flex-end}
 .${P}card{padding:14px}
 .${P}card h2{font-size:26px}
 .${P}card li{grid-template-columns:78px 1fr}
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
    const store = api.store || { get: (k, d) => d, set() {} };
    const sget = (k, d) => { try { const v = shared.get(k, d); return v === undefined || v === null ? d : v; } catch { return d; } };
    const sset = (k, v) => { try { shared.set(k, v); } catch { /* storage off */ } };

    const timers = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
    const offs = [];
    const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); offs.push(() => el.removeEventListener(ev, fn, opt)); };
    const mk = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
    const svgn = (tag, attrs, parent) => { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
    const pic = (id, parent, alt) => { if (!has(id)) return null; const im = mk("img", null, parent); im.src = url(id); im.alt = alt || ""; im.draggable = false; return im; };
    let dead = false;

    const style = mk("style", null, root); style.textContent = css();
    const page = mk("div", P + "page", root);
    page.tabIndex = -1;
    page.setAttribute("aria-label", "The Peal: change ringing on a gold sheet, the rows of each touch chased in");

    // ---- state ---------------------------------------------------------------------------------------
    // mode: intro | play | striking | homing | card | over
    let mode = "intro", T = TOUCHES[0], solo = false;
    let n = 4, phase = "hunt";              // Peal 1: hunt (plain hunt) | extent
    let rows = [], seen = new Set(), sel = [], call = null;
    let falseAt = -1, homeFrom = -1, lastCommit = 0, hintOn = false, deadline = 0, muffled = false, target = null, reachedQueens = false;
    const results = {};
    const dom = {};
    let focusMemo = { pair: null, ring: false };

    const cur = () => rows[rows.length - 1];
    const changes = () => rows.length - 1;
    const atRounds = (r) => key(r) === key(rounds(n));
    const leadEnd = () => T.n === 1 && phase === "extent" && (changes() + 1) % 8 === 0;
    // the change the method wants next: plain hunt alternates x and 1n; plain bob's lead end is 12 (plain)
    function wanted() {
      if (T.calls) return null;
      if (leadEnd()) return { call: "plain" };
      const c = changes() + 1;
      return { pairs: c % 2 === 1 ? crossPairs(n) : innerPairs(n) };
    }
    const callPairs = (c) => (c === "plain" ? [2] : [1]);     // minimus: plain 12 (3-4 swap), bob 14 (2-3 swap)
    const pending = () => (leadEnd() ? (call ? callPairs(call) : []) : sel.slice().sort((a, b) => a - b));

    function setupTouch(i) {
      T = TOUCHES[i]; n = T.bells; phase = "hunt";
      muffled = T.n === 3 && Number(sget("sacrament", 32)) <= 0;
      startRows();
    }
    function startRows() {
      rows = [rounds(n)]; seen = new Set([key(rows[0])]); sel = []; call = null;
      falseAt = -1; homeFrom = -1; hintOn = false; reachedQueens = false;
      target = T.calls ? QUEENS.slice(0, n) : null;
      lastCommit = performance.now();
      deadline = 0;     // the sally starts to fall once the first change is rung
    }

    // ---- drawing -------------------------------------------------------------------------------------
    function sizes() {
      const w = page.clientWidth || 800, h = page.clientHeight || 700, narrow = w <= 760;
      const bs = clamp(Math.floor(((narrow ? w - 24 : Math.min(w, 1280) - 260) / n) - (narrow ? 4 : 18)), 44, narrow ? 84 : 112);
      page.style.setProperty("--bs", bs + "px");
      page.style.setProperty("--ds", clamp(Math.floor(bs / 7.5), 7, 14) + "px");
      page.style.setProperty("--n", String(n));
      const rh = narrow ? 28 : clamp(Math.floor(h / 22), 28, 38);
      page.style.setProperty("--rh", rh + "px");
      // the row strip keeps its own proportion (720 x 56): the column of rows is as wide as a strip at this height
      page.style.setProperty("--rw", Math.round(rh * 720 / 56) + "px");
      return { narrow, rh };
    }

    function buildStage() {
      page.textContent = "";
      const sheet = mk("div", P + "sheet", page); dom.sheet = sheet;
      if (has("peal-sheet")) sheet.style.backgroundImage = `url("${url("peal-sheet")}")`; else sheet.classList.add(P + "nf");
      const head = mk("div", P + "head", sheet);
      mk("h1", P + "title " + P + "ch", head, "The Peal");
      mk("span", P + "where " + P + "ch", head, `${T.place}. ${n} bells${T.n === 3 && muffled ? ", the tenor half-muffled" : ""}.`);
      dom.count = mk("span", P + "count " + P + "ch", head);
      dom.count.setAttribute("aria-live", "polite");
      dom.bells = mk("div", P + "bells", sheet);
      dom.bellEl = {};
      for (let b = 1; b <= n; b++) {
        const el = mk("div", P + "bell" + (RM ? " " + P + "rm" : ""), dom.bells);
        el.setAttribute("role", "img");
        const muff = muffled && b === n;
        el.setAttribute("aria-label", b === 1 ? "The treble, bell 1" : b === n ? `The tenor, bell ${b}${muff ? ", half-muffled" : ""}` : `Bell ${b}`);
        const boss = mk("div", P + "boss", el);
        if (!pic(muff && has("peal-bell-muffled") ? "peal-bell-muffled" : "peal-bell", boss)) { const f = mk("b", null, boss); if (muff) f.style.filter = "saturate(.4) brightness(.8)"; }
        const dots = mk("div", P + "dots", el);
        for (let d = 0; d < b; d++) { if (!pic("peal-dot", dots)) mk("i", null, dots); }
        dom.bellEl[b] = el;
      }
      const main = mk("div", P + "main", sheet);
      const side = mk("div", P + "side", main);
      dom.sally = mk("div", P + "sally", side); dom.sally.setAttribute("aria-hidden", "true");
      if (!pic("peal-sally", dom.sally)) mk("b", null, dom.sally);
      dom.time = T.window ? mk("div", P + "time", side) : null;
      if (dom.time) { dom.timeFill = mk("i", null, dom.time); dom.timeFill.style.height = "100%"; dom.time.setAttribute("aria-hidden", "true"); }
      const col = mk("div", P + "col", main);
      dom.rows = mk("div", P + "rows", col); dom.rows.setAttribute("role", "list"); dom.rows.setAttribute("aria-label", "The rows of the touch");
      dom.rin = mk("div", P + "rin", dom.rows);
      dom.next = mk("div", P + "next", col);
      const foot = mk("div", P + "foot", sheet);
      dom.cap = mk("div", P + "cap", foot);
      dom.capP = mk("p", null, dom.cap); dom.capP.setAttribute("aria-live", "polite");
      dom.acts = mk("div", P + "acts", foot);
    }

    function say(text, warn) { if (!dom.capP) return; dom.capP.textContent = text; dom.cap.classList.toggle(P + "warn", !!warn); }

    function render() {
      if (!dom.rin) return;
      // keep the keyboard's place across the redraw
      const ae = document.activeElement;
      if (ae && ae !== page && page.contains(ae)) focusMemo = { pair: ae.dataset && ae.dataset.pair != null ? ae.dataset.pair : null, ring: ae === dom.ring };
      const inside = ae && page.contains(ae);
      const fpair = focusMemo.pair, fring = focusMemo.ring;
      const { rh } = sizes();
      // the rows chased in
      dom.rin.textContent = "";
      const rowUrl = url("peal-row");
      rows.forEach((r, i) => {
        const el = mk("div", P + "row" + (rowUrl ? "" : " " + P + "rf") + (i === falseAt ? " " + P + "false" : "") + (homeFrom >= 0 && i > homeFrom ? " " + P + "home" : "") + (T.n === 1 && phase === "extent" && i > 0 && i % 8 === 0 ? " " + P + "lead" : ""), dom.rin);
        if (rowUrl) el.style.backgroundImage = `url("${rowUrl}")`;
        el.setAttribute("role", "listitem");
        el.setAttribute("aria-label", `Row ${i + 1}: ${r.join(" ")}${i === 0 ? ", rounds" : ""}${i === falseAt ? ", a row rung twice" : ""}`);
        r.forEach((b) => mk("span", b === 1 ? P + "tr" : null, el, String(b)));
      });
      drawRidge(rh);
      // the punched row: the change being set
      renderNext();
      renderActs();
      renderCount();
      if (inside && (!page.contains(document.activeElement) || document.activeElement === page)) {
        const f = (fpair != null && dom.next.querySelector(`[data-pair="${fpair}"]:not(:disabled)`)) || (fring && dom.ring && !dom.ring.disabled ? dom.ring : null)
          || dom.next.querySelector("button:not(:disabled)") || dom.acts.querySelector("button:not(:disabled)") || page;
        try { f.focus({ preventScroll: true }); } catch { /* not focusable */ }
      }
      requestAnimationFrame(() => { if (!dead && dom.rows) dom.rows.scrollTop = dom.rows.scrollHeight; });
    }

    function drawRidge(rh) {
      const W = dom.rin.clientWidth || 600;
      const pad = W * 0.04, cw = (W - 2 * pad) / n;
      const H = rows.length * rh;
      const svg = svgn("svg", { class: P + "ridge", width: W, height: H, viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true" }, dom.rin);
      svg.style.height = H + "px";
      const pts = rows.map((r, i) => ({ x: pad + (r.indexOf(1) + 0.5) * cw, y: i * rh + rh / 2 }));
      if (pts.length > 1) {
        const d = pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
        const sw = clamp((W / 720) * 10, 4, 10);
        // raised from behind: a shadow below right, the ridge, a burnish along its top
        svgn("path", { d, fill: "none", stroke: DEEP, "stroke-width": sw + 2, "stroke-linejoin": "round", "stroke-linecap": "round", opacity: ".6", transform: "translate(1.5 2)" }, svg);
        svgn("path", { d, fill: "none", stroke: GOLD, "stroke-width": sw, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
        svgn("path", { d, fill: "none", stroke: LEAF, "stroke-width": Math.max(2, sw * 0.4), "stroke-linejoin": "round", "stroke-linecap": "round", transform: "translate(-1 -1.5)" }, svg);
      }
      const ns = rh * 0.86, node = url("peal-ridge-node");
      pts.forEach((p) => {
        if (node) svgn("image", { href: node, x: p.x - ns / 2, y: p.y - ns / 2, width: ns, height: ns }, svg);
        else svgn("circle", { cx: p.x, cy: p.y, r: ns * 0.32, fill: LEAF, stroke: CHASE, "stroke-width": 1.5 }, svg);
      });
    }

    function renderNext() {
      const nx = dom.next; nx.textContent = "";
      const play = mode === "play";
      const pend = pending();
      const shown = play ? swapRow(cur(), pend) : cur();
      const moved = new Set(); pend.forEach((k) => { moved.add(k); moved.add(k + 1); });
      const punch = mk("div", P + "punch", nx); if (!pic("peal-punch", punch)) mk("i", null, punch);
      const nums = mk("div", P + "nums", nx);
      shown.forEach((b, i) => mk("span", moved.has(i) ? P + "mv" : null, nums, String(b)));
      if (target) nums.setAttribute("title", `Queens: ${target.join("")}`);
      const W = nx.clientWidth || 600, pad = W * 0.04, cw = (W - 2 * pad) / n;
      const want = hintOn && play ? wanted() : null;
      const lead = leadEnd();
      for (let k = 0; k + 1 < n; k++) {
        const b = mk("button", P + "pair", nx); b.type = "button"; b.dataset.pair = String(k);
        b.style.left = (pad + (k + 0.5) * cw + cw * 0.08) + "px"; b.style.width = (cw * 0.84) + "px";
        const on1 = pend.includes(k);
        b.setAttribute("aria-pressed", on1 ? "true" : "false");
        b.setAttribute("aria-label", `Swap places ${k + 1} and ${k + 2}${on1 ? ", set" : ""} (key ${k + 1})`);
        b.disabled = !play || lead;
        if (want && want.pairs && want.pairs.includes(k)) b.classList.add(P + "want");
        const hint = pic("peal-pair-hint", b); if (hint) hint.className = P + "hint";
        else { const g = mk("i", P + "hint", b); g.style.background = `radial-gradient(ellipse,rgba(255,244,204,.85),rgba(255,244,204,0) 70%)`; }
        const s = svgn("svg", { viewBox: "0 0 100 60", preserveAspectRatio: "none" }, b);
        if (on1) {
          svgn("path", { d: "M8,18 C40,18 60,44 92,44", fill: "none", stroke: DEEP, "stroke-width": 4, "stroke-linecap": "round", "vector-effect": "non-scaling-stroke" }, s);
          svgn("path", { d: "M8,44 C40,44 60,18 92,18", fill: "none", stroke: DEEP, "stroke-width": 4, "stroke-linecap": "round", "vector-effect": "non-scaling-stroke" }, s);
        } else if (!lead || !play) {
          svgn("path", { class: P + "arc", d: "M14,14 Q50,-2 86,14", fill: "none", stroke: CHASE, "stroke-width": 2.5, "stroke-dasharray": "3 4", "stroke-linecap": "round", "vector-effect": "non-scaling-stroke" }, s);
        }
        on(b, "click", () => togglePair(k));
      }
    }

    function renderActs() {
      const a = dom.acts; a.textContent = "";
      const play = mode === "play";
      if (leadEnd()) {
        const want = hintOn && play ? wanted() : null;
        for (const c of ["plain", "bob"]) {
          const b = mk("button", P + "call" + (call === c ? " " + P + "on" : "") + (want && want.call === c ? " " + P + "want" : ""), a); b.type = "button";
          if (!pic(c === "plain" ? "peal-call-plain" : "peal-call-bob", b, c.toUpperCase())) mk("span", null, b, c.toUpperCase());
          b.setAttribute("aria-label", c === "plain" ? "Call PLAIN: the lead end 12 (key P)" : "Call BOB: the lead end 14 (key B)");
          b.setAttribute("aria-pressed", call === c ? "true" : "false");
          b.disabled = !play;
          on(b, "click", () => setCall(c));
        }
      }
      const ring = mk("button", P + "btn " + P + "go", a, "Ring"); ring.type = "button"; dom.ring = ring;
      ring.disabled = !play || (leadEnd() && !call && !T.window);
      ring.setAttribute("aria-label", "Ring the change (Enter)");
      on(ring, "click", () => ring_());
    }

    function renderCount() {
      if (!dom.count) return;
      if (T.n === 3) { dom.count.textContent = `Change ${changes()} · ${reachedQueens ? "home to rounds" : "to queens, " + QUEENS.join("")}`; return; }
      const len = T.n === 1 ? (phase === "extent" ? 24 : 8) : 12;
      dom.count.textContent = `${phase === "extent" ? "The extent" : "Plain hunt"} · row ${rows.length} · ${phase === "extent" ? "lead " + (Math.floor(changes() / 8) + 1) + " of 3 · " : ""}the touch is ${len}`;
    }

    // ---- setting a change ------------------------------------------------------------------------------
    function touched() { lastCommit = performance.now(); if (hintOn) { hintOn = false; } }
    function togglePair(k) {
      if (mode !== "play" || leadEnd() || k < 0 || k + 1 >= n) return;
      touched();
      if (sel.includes(k)) sel = sel.filter((x) => x !== k);
      else if (T.calls) sel = [k];
      else sel = sel.filter((x) => Math.abs(x - k) > 1).concat(k);
      render();
      if (sel.length) { const nr = swapRow(cur(), pending()); say(`Set: ${sel.slice().sort((a, b) => a - b).map((x) => `${x + 1}–${x + 2}`).join(", ")}. The next row would be ${nr.join(" ")}. Ring it.`); }
      else say("No pair set. Tap the arc between two places to swap them.");
    }
    function setCall(c) {
      if (mode !== "play" || !leadEnd()) return;
      touched(); call = call === c ? null : c; render();
      if (call) say(call === "plain" ? "PLAIN: the treble leads, the second bell lies, the back two swap (12). Ring it." : "BOB: the treble leads, the fourth lies, the middle two swap (14). Ring it.");
    }

    function ring_(auto) {
      if (mode !== "play") return;
      const pend = pending();
      if (!auto && leadEnd() && !call) { say("A lead end: call PLAIN or BOB, then ring.", true); return; }
      if (!auto && !pend.length) { say(T.calls ? "Call a change: tap one pair to swap, then ring." : "Set at least one pair to swap: a change moves bells. Then ring.", true); return; }
      const next = swapRow(cur(), pend);
      const k = key(next);
      const home = atRounds(next);
      // too soon to come round: the band rings at least the course's length
      if (home && !T.calls && pend.length && changes() + 1 < T.min) {
        if (auto) { /* the sally fell: the row is rung twice instead */ }
        else { sel = []; call = null; render(); say(`Too soon to come round. The band rings at least ${T.min} rows before it stands. Set another change.`, true); return; }
      }
      sel = []; call = null; hintOn = false;
      if (T.calls) {
        rows.push(next); strike(next, () => afterCalls());
        return;
      }
      const repeat = !home ? seen.has(k) : changes() + 1 < T.min;
      rows.push(next); seen.add(k);
      if (repeat) { falseAt = rows.length - 1; strike(next, () => ringHome()); return; }
      if (home) { strike(next, () => touchDone(true)); return; }
      if (T.cap && changes() >= T.cap) { falseAt = rows.length - 1; strike(next, () => ringHome(true)); return; }
      strike(next, () => { mode = "play"; deadline = T.window ? performance.now() + (RM ? T.windowRM : T.window) : 0; lastCommit = performance.now(); render(); nudge(); });
    }

    // the striking, drawn: each bell in the row's order swings and strikes
    function strike(row, then) {
      mode = "striking"; render();
      if (dom.sally) { dom.sally.classList.add(P + "pull"); later(() => { if (dom.sally) dom.sally.classList.remove(P + "pull"); }, RM ? 10 : 260); }
      const step = RM ? 0 : (T.window ? STRIKE_MS * 0.7 : STRIKE_MS);
      if (!step) { later(() => { if (!dead) then(); }, 30); return; }
      row.forEach((b, i) => {
        later(() => { const el = dom.bellEl[b]; if (el) { el.classList.add(P + "strike"); later(() => el.classList.remove(P + "strike"), step * 1.3); } }, i * step);
      });
      later(() => { if (!dead) then(); }, row.length * step + step);
    }

    function nudge() {
      if (T.calls) {
        const r = cur(), goal = reachedQueens ? rounds(n) : target;
        const left = inversions(r, goal);
        say(reachedQueens ? `Queens is rung. Now home: ${left} ${left === 1 ? "change" : "changes"} back to rounds at the fewest.` : `Toward queens (${QUEENS.join("")}): ${left} ${left === 1 ? "change" : "changes"} at the fewest. Call one pair a change.`);
        return;
      }
      if (leadEnd()) { say(`A lead end, after row ${rows.length}. Call PLAIN or BOB, then ring.${T.n === 1 ? " The extent wants a plain at every lead end." : ""}`); return; }
      const c = changes();
      if (c === 0) { say(T.n === 1 && phase === "hunt" ? "Rounds. Set the first change: swap every pair from the lead (1–2 and 3–4), then ring." : T.n === 2 ? "Rounds on six. Set the first change and ring it when ready. After that the sally falls while each change is set, and when it is down the bells ring what is set." : "Rounds. Set the first change, then ring."); return; }
      say(`Row ${rows.length}: ${cur().join(" ")}. Set the next change.${T.n === 1 && phase === "hunt" && c < 3 ? " Plain hunt swaps every pair, then the inner pairs, by turns." : ""}`);
    }
    // distance in neighbour swaps from one row to another
    function inversions(a, b) {
      const pos = {}; b.forEach((x, i) => { pos[x] = i; });
      const s = a.map((x) => pos[x]); let c = 0;
      for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) if (s[i] > s[j]) c++;
      return c;
    }

    // a false touch is finished by the page: the bells are rung home in neighbour swaps
    function ringHome(stood) {
      mode = "homing"; homeFrom = rows.length - 1; render();
      say(stood ? `The band stands after ${T.cap} changes without coming round: rung false. The page rings them home.` : `Row ${rows.length} was rung before: ${cur().join(" ")}. The touch is false. The page lets it finish and rings the bells home.`, true);
      const stepHome = () => {
        if (dead) return;
        const r = cur();
        if (atRounds(r)) { later(() => { if (!dead) touchDone(false); }, RM ? 200 : 700); return; }
        const pairs = [];
        const par = (rows.length - homeFrom) % 2;
        for (let k = par; k + 1 < n; k += 2) if (r[k] > r[k + 1]) pairs.push(k);
        if (!pairs.length) for (let k = 1 - par; k + 1 < n; k += 2) if (r[k] > r[k + 1]) pairs.push(k);
        rows.push(swapRow(r, pairs)); render();
        later(stepHome, RM ? 120 : 420);
      };
      later(stepHome, RM ? 200 : 900);
    }

    function afterCalls() {
      mode = "play";
      const r = cur();
      if (!reachedQueens && key(r) === key(target)) { reachedQueens = true; render(); say("Queens. The bells ring in their open order, odd and even. Now call them home to rounds."); return; }
      if (reachedQueens && atRounds(r)) { touchDone(true); return; }
      render(); nudge();
    }

    // ---- results -------------------------------------------------------------------------------------
    function touchDone(isTrue) {
      mode = "card";
      const len = changes() - (homeFrom >= 0 ? changes() - homeFrom : 0);
      if (T.n === 1) {
        if (phase === "hunt") {
          if (!isTrue) { record1("false"); return; }
          coursePop(len); return;
        }
        record1(!isTrue ? "false" : len >= 24 && seen.size >= 24 ? "extent" : "course");
        return;
      }
      if (T.n === 2) {
        const following = Math.max(0, Number(sget("following", 60)) || 0);
        const crowd = isTrue ? Math.floor(following / 2) + 20 : Math.floor(following / 4);
        sset("peal.true_2", !!isTrue); sset("shrine.crowd", crowd);
        results[2] = { true: !!isTrue, crowd, rows: rows.length };
        try { store.set("peal2", isTrue ? "true" : "false"); } catch { /* storage off */ }
        resultPop(2, isTrue ? `Twelve rows, rung true, back to rounds. The shrine's hour is heard across the city: ${crowd} of the faithful come to the shrine door.` : `Rung false. The hour is heard ragged, and fewer come: ${crowd} of the faithful at the shrine door.`);
        return;
      }
      sset("peal.muffled", !!muffled);
      results[3] = { true: true, muffled };
      try { store.set("peal3", "rung"); } catch { /* storage off */ }
      resultPop(3, muffled ? "Rounds to queens and home, the tenor half-muffled, as for a death: its clapper leathered, because the store is spent." : "Rounds to queens and home, every bell open. The closing touch is rung.");
    }

    function record1(v) {
      const called = v === "extent" ? 3 : v === "course" ? 1 : 0;
      sset("peal.true_1", v); sset("pilgrims.called", called);
      results[1] = { v, called };
      try { store.set("peal1", v); } catch { /* storage off */ }
      const who = called ? PILGRIMS.slice(0, called).join(", ") : "";
      const text = v === "extent" ? `The extent: all 24 rows of plain bob minimus, none twice, home to rounds. The bells carry down the road, and three more come to the foot of the towers: ${who}.`
        : v === "course" ? `The plain course, rung true. One more comes to the foot of the towers: ${who}.`
        : "Rung false: a row came twice. The bells sound, but no one more comes down the road.";
      resultPop(1, text);
    }

    function coursePop(len) {
      const box = mk("div", P + "pop", page);
      const card = mk("div", P + "card", box);
      card.setAttribute("role", "dialog"); card.setAttribute("aria-label", "The plain course is rung");
      mk("div", P + "kick", card, `${T.chapter}. ${T.place}.`);
      mk("h2", null, card, "Rounds");
      mk("p", null, card, `The plain course: ${len} rows, none twice, home to rounds. The treble's ridge runs out to the back and home again.`);
      mk("p", null, card, "The band can stand here, and the course calls one more pilgrim. Or ring on into the extent: plain bob minimus, every one of the 24 rows four bells can make, from rounds again. At each lead end you call PLAIN or BOB. True, it calls three; a row rung twice, and the first peal is false.");
      const bt = mk("div", P + "btns", card);
      const go = mk("button", P + "btn " + P + "go", bt, "Go on into the extent"); go.type = "button";
      const st = mk("button", P + "btn", bt, "Stand: the course"); st.type = "button";
      on(go, "click", () => { box.remove(); phase = "extent"; startRows(); mode = "play"; buildStage(); render(); say("The extent. Rounds again. Within each lead the method is plain hunt; at every eighth change, a lead end, call PLAIN or BOB."); });
      on(st, "click", () => { box.remove(); record1("course"); });
      later(() => { if (!dead) go.focus({ preventScroll: true }); }, 30);
    }

    function resultPop(tn, text) {
      if (solo || tn === 3) { finish(text); return; }
      const box = mk("div", P + "pop", page);
      const card = mk("div", P + "card", box);
      card.setAttribute("role", "dialog"); card.setAttribute("aria-label", `Peal ${tn} rung`);
      mk("div", P + "kick", card, `${T.chapter}. ${T.place}.`);
      mk("h2", null, card, tn === 1 ? "The bells call" : "The shrine's hour");
      mk("p", null, card, text);
      mk("p", null, card, tn === 1 ? "The next touch is in the crown, at dawn: plain hunt on six bells, faster." : "The last touch is at the shrine's cap: call changes, rounds to queens and home.");
      const go = mk("button", P + "btn " + P + "go", card, tn === 1 ? "Next: six bells" : "Next: the closing touch"); go.type = "button";
      on(go, "click", () => { box.remove(); begin(tn, false); });
      later(() => { if (!dead) go.focus({ preventScroll: true }); }, 30);
    }

    function finish(lastText) {
      mode = "over";
      const played = Object.keys(results).map(Number);
      const anyFalse = (results[1] && results[1].v === "false") || (results[2] && !results[2].true);
      const parts = [];
      if (played.length > 1) {
        if (results[1]) parts.push(results[1].v === "extent" ? "Four bells: the extent." : results[1].v === "course" ? "Four bells: the plain course." : "Four bells: rung false.");
        if (results[2]) parts.push(results[2].true ? "Six bells: true." : "Six bells: rung false.");
        if (results[3]) parts.push(results[3].muffled ? "The closing touch: half-muffled." : "The closing touch: open.");
      }
      const text = `${lastText}${parts.length ? " " + parts.join(" ") : ""}${anyFalse ? " The gold keeps the false row chased in with the rest." : " No row came twice."}`;
      later(() => { if (!dead) api.end({ outcome: anyFalse ? "done" : "win", text }); }, RM ? 100 : 500);
    }

    // ---- input ---------------------------------------------------------------------------------------
    on(page, "keydown", (e) => {
      if (mode !== "play" || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key;
      if (/^[1-9]$/.test(k)) { const p = Number(k) - 1; if (p + 1 < n) { togglePair(p); e.preventDefault(); } }
      else if (k === "p" || k === "P") { if (leadEnd()) { setCall("plain"); e.preventDefault(); } }
      else if (k === "b" || k === "B") { if (leadEnd()) { setCall("bob"); e.preventDefault(); } }
      else if (k === "Enter" || k === "r" || k === "R") {
        // Enter rings from anywhere on the page (Space still presses the focused pair or call)
        e.preventDefault(); ring_();
      } else if (k === "Escape") { sel = []; call = null; touched(); render(); say("Cleared."); e.preventDefault(); }
    });
    let rzT = null;
    const onResize = () => { if (dom.rin && mode !== "intro") { clearTimeout(rzT); rzT = setTimeout(render, 60); } };
    window.addEventListener("resize", onResize); offs.push(() => { window.removeEventListener("resize", onResize); clearTimeout(rzT); });

    // the hint (Peal 1 only) and the sally's fall (Peal 2)
    const tick = setInterval(() => {
      if (dead || mode !== "play") return;
      const now = performance.now();
      if (T.n === 1 && !hintOn && now - lastCommit > HINT_AFTER) { hintOn = true; render(); }
      if (T.window && deadline) {
        const left = clamp((deadline - now) / (RM ? T.windowRM : T.window), 0, 1);
        if (dom.timeFill) dom.timeFill.style.height = (left * 100).toFixed(1) + "%";
        if (dom.sally) { const im = dom.sally.firstChild; if (im && !dom.sally.classList.contains(P + "pull")) im.style.transform = `translateY(${((1 - left) * 18).toFixed(1)}%)`; }
        if (left <= 0) {
          deadline = 0;
          if (!pending().length) say("The sally is down with no change set: the bells ring the same row again.", true);
          ring_(true);
        }
      }
    }, 100);
    offs.push(() => clearInterval(tick));

    // ---- flow ----------------------------------------------------------------------------------------
    function begin(i, only) {
      solo = only;
      setupTouch(i); mode = "play"; buildStage(); render();
      if (T.n === 3) {
        const lines = ["The closing touch at the shrine's cap. Call changes: one pair a change, rounds to queens (135246) and home. Nothing here can be rung false."];
        if (muffled) lines.push("The store is spent: the tenor's clapper is leathered, as for a death.");
        if (sget("stamp.read_aloud", false)) lines.push("The three letters were read at the door before it.");
        say(lines.join(" "));
      } else nudge();
      later(() => { if (!dead) { const f = dom.next && dom.next.querySelector("button:not(:disabled)"); if (f) f.focus({ preventScroll: true }); } }, 40);
    }

    function intro() {
      mode = "intro";
      const box = mk("div", P + "intro", page);
      const card = mk("div", P + "card", box);
      card.setAttribute("role", "dialog"); card.setAttribute("aria-label", "The Peal: how to play");
      mk("div", P + "kick", card, "1D · Chapters II, IV and VI · Repoussé gold");
      mk("h2", null, card, "The Peal");
      mk("p", null, card, "The bells call. A city with no clock keeps time by them and gathers by them. Change ringing is music made of exact rules, and the rows of each touch are chased into the gold as they are rung, the treble's path raised as a ridge.");
      const ul = mk("ul", null, card);
      for (const [a, b] of [
        ["Rows", "Each row is an order in which every bell strikes once. The first is rounds: 1234, or 123456."],
        ["Change", "Tap the arc between two neighbouring places to swap them; set one or more pairs that do not touch, then RING. Keys: 1 to 5 (or Space on a focused arc) set the pair after that place, Enter or R rings, Esc clears."],
        ["True", "No row may come twice. The touch ends when the bells come back to rounds. A row rung twice makes the touch false: the page rings it home."],
        ["Calls", "In the extent, every eighth change is a lead end: call PLAIN or BOB (keys P and B), then ring."],
        ["Hint", "On four bells, after five seconds the pair the method wants glows in the gold."],
      ]) { const li = mk("li", null, ul); mk("b", null, li, a); mk("span", null, li, b); }
      mk("p", null, card, "Three touches: four bells in the lower loft (plain hunt, then the extent if you go on), six bells in the crown (the sally falls as you set each change), and the closing touch at the shrine. There is no failing; the gold keeps what was rung.");
      const bt = mk("div", P + "btns", card);
      const go = mk("button", P + "btn " + P + "go", bt, "Start: four bells"); go.type = "button";
      const two = mk("button", P + "btn", bt, "Six bells"); two.type = "button";
      const three = mk("button", P + "btn", bt, "The closing touch"); three.type = "button";
      on(go, "click", () => { box.remove(); begin(0, false); });
      on(two, "click", () => { box.remove(); begin(1, true); });
      on(three, "click", () => { box.remove(); begin(2, true); });
      later(() => { if (!dead) go.focus({ preventScroll: true }); }, 30);
    }

    page.__peal = { get mode() { return mode; }, get rows() { return rows; }, get T() { return T; }, get phase() { return phase; }, wanted, togglePair, setCall, ring: () => ring_(), leadEnd, get sel() { return sel; } };
    intro();

    return {
      unmount() {
        dead = true;
        timers.forEach(clearTimeout); timers.clear();
        offs.forEach((f) => f()); offs.length = 0;
        root.innerHTML = "";
      },
    };
  },
};
