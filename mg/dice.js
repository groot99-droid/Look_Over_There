// Dice: the view (docs/MINIGAMES.md; the shape is mg/lockpick.js). The rules are shared/mg_dice.js: this file draws their state and sends inputs.
//
// Controls: up calls HIGHER, down calls LOWER (right and left do the same), a throws, x takes what the rung holds, y asks for a new mark. Every button on
// the stall can also be tapped. The dice tumble for a moment after a throw (not with reduced motion); the rules have the throw already, the view only shows
// it late, and the result is handed to the host when the dice lie still.
import {start, act, result, sum, canTake, canMark, held, TOP} from "../shared/mg_dice.js";

const TUMBLE = 0.42;                    // seconds the dice roll on screen
const PIPS = {1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8]};          // cells of a 3 x 3 grid
const money = n => n > 0 ? "+$" + n : "even";

export function mount(el, api) {
  let s = start(api.rng, api.level, api.stake), done = false, roll = 0, clock = 0;          // roll: seconds of tumbling left
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%"; el.appendChild(cv);
  const g = cv.getContext("2d");
  api.say("Call the next throw higher or lower than the mark (up / down), then confirm to throw. X takes what you hold. Y asks for a new mark, once.");

  function finish() { if (done) return; done = true; roll = 0; draw(); api.end(result(s)); }
  function tell(input) {
    const t = s.thrown, way = t && t.call > 0 ? "higher" : "lower";
    if (input.t === "take") return `You take ${held(s) > 0 ? "$" + held(s) : "your stake back"}.`;
    if (s.last === "mark") return `A new mark: ${sum(s.mark)}.`;
    if (s.last === "right") return s.over ? `${sum(t.dice)} against ${sum(t.mark)}. Four right: the top of the ladder.` : `${sum(t.dice)} against ${sum(t.mark)}. Right. ${canTake(s) ? `You hold ${money(held(s))}.` : "Nothing to take yet."}`;
    if (s.last === "tie") return `${sum(t.dice)} again. A tie on this call is thrown again: your call stands.`;
    if (s.last === "tielost") return `${sum(t.dice)} again. A tie on this call is the stall's.`;
    if (s.last === "wrong") return `${sum(t.dice)} against ${sum(t.mark)}, and you called ${way}.`;
    return "";
  }
  function apply(input) {
    if (done || s.over) return;
    const n = act(s, input);
    if (n === s) { if (input.t === "throw" && !s.call) api.say("Call it first: up for higher, down for lower."); return; }
    const threw = n.throws !== s.throws; s = n;
    if (threw && !api.reducedMotion) roll = TUMBLE;
    if (input.t === "call") api.say(`You call ${s.call > 0 ? "higher" : "lower"} than ${sum(s.mark)}. Confirm to throw.`); else api.say(tell(input));
    if (s.over && roll <= 0) finish(); else draw();
  }

  function layout() {
    const w = cv.clientWidth || 280, h = cv.clientHeight || 200, wide = w >= 520, bh = h < 250 ? 26 : 34, gap = 6;
    const rows = wide ? [["up", "down", "throw", "take", "mark"]] : [["up", "down", "throw"], ["take", "mark"]];
    const by = h - 8 - rows.length * bh - (rows.length - 1) * gap, buttons = [];
    rows.forEach((row, r) => { const bw = (w - 24 - gap * (row.length - 1)) / row.length; row.forEach((b, i) => buttons.push({b, x: 12 + i * (bw + gap), y: by + r * (bh + gap), w: bw, h: bh})); });
    const top = 8, bottom = by - 8, lw = Math.max(118, Math.min(210, w * 0.4)), rh = Math.min(44, (bottom - top - 18) / TOP);
    const rx = 12 + lw + 12, rw = w - 12 - rx, ds = Math.max(22, Math.min(62, (rw - 24) / 2, (bottom - top - 62) * 0.62));
    return {w, h, buttons, top, bottom, lw, rh, rx, rw, ds, bh};
  }
  function box(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function die(n, x, y, size) {
    box(x, y, size, size, size * 0.16); g.fillStyle = "#d9d6c3"; g.fill(); g.strokeStyle = "#77786f"; g.lineWidth = 1; g.stroke();
    g.fillStyle = "#1c1d22";
    for (const c of PIPS[n]) { g.beginPath(); g.arc(x + size * (0.25 + 0.25 * (c % 3)), y + size * (0.25 + 0.25 * Math.floor(c / 3)), size * 0.085, 0, Math.PI * 2); g.fill(); }
  }
  const tumbling = i => 1 + (Math.floor(clock * 17) * (i ? 5 : 1) + i * 2) % 6;          // any face, changing: only for show
  function arrow(cx, cy, r, d) { g.beginPath(); g.moveTo(cx, cy - r * d); g.lineTo(cx + r, cy + r * d); g.lineTo(cx - r, cy + r * d); g.closePath(); g.fill(); }

  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), L = layout();
    if (cv.width !== Math.round(L.w * dpr) || cv.height !== Math.round(L.h * dpr)) { cv.width = Math.round(L.w * dpr); cv.height = Math.round(L.h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, L.w, L.h);
    const rolling = roll > 0, t = s.thrown;
    const rung = rolling && s.last === "right" ? s.rung - 1 : s.rung, lost = s.over === "lost" && !rolling;          // while the dice roll the ladder still shows where you stood

    // the ladder, the top rung first: what each rung holds, and what a tie does on the call that reaches it
    g.font = "600 11px system-ui, sans-serif"; g.textBaseline = "middle"; g.textAlign = "left"; g.fillStyle = "#8a8a7c"; g.fillText(`THE LADDER  ·  STAKE $${s.stake}`, 12, L.top + 7);
    for (let r = TOP; r >= 1; r--) {
      const y = L.top + 18 + (TOP - r) * L.rh, got = r <= rung, next = r === rung + 1 && !s.over, pay = s.pay[r];
      box(12.5, y + 1.5, L.lw - 1, L.rh - 3, 4); g.fillStyle = got ? "#1d2a1e" : "#1c1d22"; g.fill();
      g.strokeStyle = next ? "#e0a040" : got ? "#3f8f4a" : "#3a3a32"; g.lineWidth = next ? 2 : 1; g.stroke();
      const two = L.rh >= 32, my = y + L.rh / 2;
      g.font = "700 13px system-ui, sans-serif"; g.textAlign = "left"; g.fillStyle = got ? "#7dd07a" : next ? "#ffd58a" : "#a8a898"; g.fillText(String(r), 20, my);
      g.font = "600 12px system-ui, sans-serif"; g.fillStyle = got ? "#7dd07a" : "#e6e6d6";
      g.fillText(pay == null ? (two ? "no take" : "none") : pay > 0 ? "+$" + pay * s.stake : "even", 36, two ? my - 7 : my);
      g.font = "600 10px system-ui, sans-serif"; g.fillStyle = s.tieLose[r - 1] ? "#c98a7c" : "#8a8a7c";
      const tie = two ? (s.tieLose[r - 1] ? "a tie loses" : "a tie: again") : s.tieLose[r - 1] ? "tie loses" : "tie: again";
      if (two) g.fillText(tie, 36, my + 8); else { g.textAlign = "right"; g.fillText(tie, 12 + L.lw - 7, my); }
    }

    // the mark: two dice and their sum
    const cx = L.rx + L.rw / 2, dy = L.top + 22, gapD = Math.max(6, L.ds * 0.18), x0 = cx - L.ds - gapD / 2;
    const markRolls = rolling && (s.last === "right" || s.last === "mark"), shown = rolling && s.last === "right" ? t.mark : s.mark;
    g.font = "600 11px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#8a8a7c";
    g.fillText(markRolls ? "THE THROW" : `THE MARK: ${sum(shown)}`, cx, L.top + 8);
    for (let i = 0; i < 2; i++) die(markRolls ? tumbling(i) : shown[i], x0 + i * (L.ds + gapD), dy, L.ds);
    // your call, then what the last throw was
    const cy = dy + L.ds + 14;
    g.font = "700 13px system-ui, sans-serif";
    if (s.over === "take") { g.fillStyle = "#7dd07a"; g.fillText(`TAKEN: ${money(s.net).toUpperCase()}`, cx, cy); }
    else if (s.over === "top" && !rolling) { g.fillStyle = "#7dd07a"; g.fillText(`THE TOP: +$${s.net}`, cx, cy); }
    else if (lost) { g.fillStyle = "#e0705a"; g.fillText("THE STALL'S", cx, cy); }
    else if (s.call || (rolling && t && s.last !== "mark")) {
      const c = s.call || t.call; g.fillStyle = "#ffd58a"; const label = c > 0 ? "HIGHER" : "LOWER", tw = g.measureText(label).width;
      g.fillText(label, cx + 8, cy); arrow(cx - tw / 2 - 4, cy, 5, c);
    } else { g.fillStyle = "#a8a898"; g.font = "600 12px system-ui, sans-serif"; g.fillText("HIGHER OR LOWER?", cx, cy); }
    if (t && s.last && s.last !== "mark" && L.bottom - cy > 24) {
      const ts = Math.max(14, Math.min(L.ds * 0.5, L.bottom - cy - 16)), ty = cy + 12, miss = s.last !== "right";
      g.font = "600 11px system-ui, sans-serif"; g.textBaseline = "middle";
      const text = rolling ? "" : s.last === "right" ? `${sum(t.dice)} AGAINST ${sum(t.mark)}: RIGHT` : s.last === "tie" ? `${sum(t.dice)}: A TIE, AGAIN` : s.last === "tielost" ? `${sum(t.dice)}: A TIE` : `${sum(t.dice)}: WRONG`;
      if (miss) {                                                      // the throw that did not become the mark, small, beside its verdict
        const tw = g.measureText(text).width, tx = cx - (ts * 2 + 4 + 8 + tw) / 2;
        for (let i = 0; i < 2; i++) die(rolling ? tumbling(i) : t.dice[i], tx + i * (ts + 4), ty, ts);
        g.textAlign = "left"; g.fillStyle = s.last === "tie" ? "#e6e6d6" : "#e0705a"; g.fillText(text, tx + ts * 2 + 12, ty + ts / 2);
      } else { g.textAlign = "center"; g.fillStyle = "#7dd07a"; g.fillText(text, cx, ty + ts / 2); }
    }

    // the stall's buttons
    for (const b of L.buttons) {
      const off = !!s.over || (b.b === "throw" && !s.call) || (b.b === "take" && !canTake(s)) || (b.b === "mark" && !canMark(s));
      const on = !off && ((b.b === "up" && s.call === 1) || (b.b === "down" && s.call === -1) || (b.b === "throw" && !!s.call));
      const label = b.b === "up" ? "HIGHER" : b.b === "down" ? "LOWER" : b.b === "throw" ? "THROW" : b.b === "take" ? (canTake(s) ? `TAKE ${money(held(s)).toUpperCase()}` : "TAKE") : `NEW MARK (${s.marks})`;
      g.globalAlpha = off ? 0.4 : 1;
      box(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1, 4); g.fillStyle = on ? "#3a2c12" : "#202127"; g.fill(); g.strokeStyle = on ? "#e0a040" : "#3a3a32"; g.lineWidth = on ? 2 : 1; g.stroke();
      g.fillStyle = on ? "#ffd58a" : "#e6e6d6"; g.font = `600 ${b.w < 76 ? 11 : 12}px system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
      const arrowed = b.b === "up" || b.b === "down";
      g.fillText(label, b.x + b.w / 2 + (arrowed ? 6 : 0), b.y + b.h / 2);
      if (arrowed) arrow(b.x + b.w / 2 - g.measureText(label).width / 2 - 4, b.y + b.h / 2, 4, b.b === "up" ? 1 : -1);
      if (b.b === "take" || b.b === "mark") { g.fillStyle = "#8a8a7c"; g.font = "600 10px system-ui, sans-serif"; g.textAlign = "right"; g.fillText(b.b === "take" ? "X" : "Y", b.x + b.w - 6, b.y + 9); }
      g.globalAlpha = 1;
    }
  }

  const INPUT = {up: {t: "call", d: 1}, down: {t: "call", d: -1}, throw: {t: "throw"}, take: {t: "take"}, mark: {t: "mark"}};
  function onPointer(e) {                                              // a tap on a button is that button
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const b = layout().buttons.find(b => x >= b.x && x <= b.x + b.w && y >= b.y - 3 && y <= b.y + b.h + 3);
    if (b) apply(INPUT[b.b]);
  }
  cv.addEventListener("pointerdown", onPointer);
  draw();

  return {
    input(action, down) {
      if (done || !down) return;
      if (action === "up" || action === "right") apply(INPUT.up);
      else if (action === "down" || action === "left") apply(INPUT.down);
      else if (action === "a") apply(INPUT.throw);
      else if (action === "x") apply(INPUT.take);
      else if (action === "y") apply(INPUT.mark);
    },
    tick(dt) { if (done) return; clock += dt; if (roll > 0) roll = Math.max(0, roll - dt); if (s.over && roll <= 0) finish(); else draw(); },
    destroy() { done = true; cv.removeEventListener("pointerdown", onPointer); cv.remove(); },
    state: () => s,
  };
}
