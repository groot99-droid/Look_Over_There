// Dealer's table: the view (docs/MINIGAMES.md; the shape is mg/lockpick.js). The rules are shared/mg_cards.js: this file draws their state and sends inputs.
//
// Controls: left / right choose HIT, STAND or DOUBLE, a plays the one chosen; x stands and y doubles straight away. A button can also be tapped.
// The dealer's cards are turned one at a time before the result is handed to the host (all at once with reduced motion): the rules have already settled the
// hand by then, the view only takes its time showing it.
import {start, act, result, total, rank, suit, canDouble, bonus, BUTTONS} from "../shared/mg_cards.js";

const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const LABEL = {hit: "HIT", stand: "STAND", double: "DOUBLE"}, KEY = {hit: "", stand: "X", double: "Y"};
const TURN = 0.42;                      // seconds between two of the dealer's cards

export function mount(el, api) {
  let s = start(api.rng, api.level, api.stake), done = false;
  let faces = 1, wait = TURN;          // faces: how many of the dealer's cards are face up on screen (the rules' `open` comes first; the screen follows)
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%"; el.appendChild(cv);
  const g = cv.getContext("2d"), top = bonus(s.stake);
  const rules = [`STAKE $${s.stake}`, `21 ON TWO CARDS PAYS $${top}`, s.h17 ? "DEALER HITS A SOFT 17" : "DEALER STANDS ON 17", ...(s.tie17 ? ["A TIE AT 17 IS THE DEALER'S"] : []),
    top > s.stake ? `DOUBLE ON ${s.dbl[0] === s.dbl[1] ? s.dbl[0] : s.dbl[0] + " OR " + s.dbl[1]}: ONE CARD, A WIN PAYS $${top}` : "NO DOUBLE AT $1"];
  api.say(s.over ? "" : "Left / right to choose, confirm to play it. X stands, Y doubles. Closer to 21 than the dealer wins.");

  function verdict() {
    const p = total(s.player).t, d = total(s.dealer).t;
    switch (s.over) {
      case "natural": return `Twenty-one on two cards. It pays $${top}.`;
      case "push": return `${p} each. Your stake comes back.`;
      case "dealer21": return "The dealer has twenty-one on two cards.";
      case "bust": return `${p}. Over twenty-one.`;
      case "dealerbust": return `The dealer goes over with ${d}. You have ${p}.`;
      case "win": return `You have ${p}, the dealer ${d}.`;
      default: return p === d ? "Seventeen each. At this table that is the dealer's." : `The dealer has ${d}. You have ${p}.`;
    }
  }
  function finish() { if (done) return; done = true; faces = s.dealer.length; draw(); api.say(verdict()); api.end(result(s)); }
  function apply(input) {
    if (done || s.over) return;
    const n = act(s, input); if (n === s) return;
    s = n;
    if (s.over) { if (api.reducedMotion) finish(); else { wait = TURN; api.say(s.over === "bust" ? "Over twenty-one." : "The dealer turns the card."); } }
    else if (input.t === "hit") api.say(`You have ${total(s.player).t}.`);
    draw();
  }

  function layout() {
    const w = cv.clientWidth || 280, h = cv.clientHeight || 200, small = h < 250;
    g.font = "600 11px system-ui, sans-serif";
    const lines = []; let line = "";                                   // the table's rules, wrapped to the width
    for (const r of rules) { const next = line ? line + "  ·  " + r : r; if (line && g.measureText(next).width > w - 24) { lines.push(line); line = r; } else line = next; }
    lines.push(line);
    const head = 8 + lines.length * 14, bh = small ? 30 : 40, by = h - bh - 8, rowH = (by - 6 - head) / 2;
    const ch = Math.max(26, Math.min(92, rowH - 20)), cw = Math.round(ch * 0.7), gap = 8, bw = (w - 24 - gap * 2) / 3;
    return {w, h, lines, head, bh, by, rowH, ch, cw, bw, gap, buttons: BUTTONS.map((b, i) => ({b, x: 12 + i * (bw + gap), y: by, w: bw, h: bh}))};
  }
  function pip(kind, cx, cy, r) {                                      // the four suits, drawn: 0 spade, 1 heart, 2 diamond, 3 club
    g.beginPath();
    if (kind === 1) { g.moveTo(cx, cy + r); g.bezierCurveTo(cx - r * 1.5, cy - r * 0.1, cx - r * 0.75, cy - r * 1.25, cx, cy - r * 0.45); g.bezierCurveTo(cx + r * 0.75, cy - r * 1.25, cx + r * 1.5, cy - r * 0.1, cx, cy + r); }
    else if (kind === 2) { g.moveTo(cx, cy - r); g.lineTo(cx + r * 0.72, cy); g.lineTo(cx, cy + r); g.lineTo(cx - r * 0.72, cy); g.closePath(); }
    else {
      if (kind === 0) { g.moveTo(cx, cy - r); g.bezierCurveTo(cx - r * 1.5, cy + r * 0.1, cx - r * 0.75, cy + r * 1.05, cx, cy + r * 0.3); g.bezierCurveTo(cx + r * 0.75, cy + r * 1.05, cx + r * 1.5, cy + r * 0.1, cx, cy - r); }
      else for (const [dx, dy] of [[0, -0.48], [-0.5, 0.18], [0.5, 0.18]]) { g.moveTo(cx + dx * r + r * 0.44, cy + dy * r); g.arc(cx + dx * r, cy + dy * r, r * 0.44, 0, Math.PI * 2); }
      g.moveTo(cx, cy + r * 0.1); g.lineTo(cx + r * 0.36, cy + r); g.lineTo(cx - r * 0.36, cy + r); g.closePath();
    }
    g.fill();
  }
  function box(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function card(c, x, y, L, up) {
    const r = Math.max(3, L.cw * 0.09);
    box(x, y, L.cw, L.ch, r); g.fillStyle = up ? "#d9d6c3" : "#262833"; g.fill(); g.strokeStyle = up ? "#77786f" : "#3a3a32"; g.lineWidth = 1; g.stroke();
    if (!up) {                                                         // the back: a plain frame and a diamond
      box(x + 4, y + 4, L.cw - 8, L.ch - 8, r * 0.6); g.strokeStyle = "#6b5326"; g.stroke();
      g.fillStyle = "#6b5326"; pip(2, x + L.cw / 2, y + L.ch / 2, L.cw * 0.2); return;
    }
    const red = suit(c) === 1 || suit(c) === 2, fs = Math.max(11, Math.round(L.ch * 0.26));
    g.fillStyle = red ? "#b8442f" : "#1c1d22"; g.font = `700 ${fs}px system-ui, sans-serif`; g.textAlign = "left"; g.textBaseline = "top";
    g.fillText(RANKS[rank(c)], x + L.cw * 0.1, y + L.ch * 0.06);
    pip(suit(c), x + L.cw * 0.5, y + L.ch * 0.64, L.cw * 0.24);
  }
  function hand(cards, y, L, name, up, note) {
    const n = cards.length, stepX = n > 1 ? Math.min(L.cw + 8, (L.w - 28 - L.cw) / (n - 1)) : 0;
    const x0 = Math.max(14, (L.w - (L.cw + (n - 1) * stepX)) / 2);     // the hand sits in the middle of the table
    g.font = "600 12px system-ui, sans-serif"; g.textBaseline = "middle"; g.textAlign = "left"; g.fillStyle = "#a8a898"; g.fillText(name, x0, y + 8);
    if (note) { g.fillStyle = note.colour; g.fillText(note.text, x0 + g.measureText(name).width + 10, y + 8); }
    cards.forEach((c, i) => card(c, x0 + i * stepX, y + 18, L, i < up));
  }
  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), L = layout();
    if (cv.width !== Math.round(L.w * dpr) || cv.height !== Math.round(L.h * dpr)) { cv.width = Math.round(L.w * dpr); cv.height = Math.round(L.h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, L.w, L.h);
    g.font = "600 11px system-ui, sans-serif"; g.textBaseline = "middle"; g.textAlign = "left"; g.fillStyle = "#8a8a7c";
    L.lines.forEach((t, i) => g.fillText(t, 12, 12 + i * 14));
    // the dealer's hand, then yours
    const seen = s.dealer.slice(0, faces), dt = total(seen).t, p = total(s.player);
    const all = faces >= s.dealer.length && s.over, good = "#7dd07a", bad = "#e0705a", plain = "#e6e6d6";
    hand(s.dealer.slice(0, Math.max(2, faces)), L.head, L, "DEALER", faces, {text: String(dt) + (all && dt > 21 ? "  OVER" : ""), colour: all ? (dt > 21 ? good : plain) : "#a8a898"});
    const tag = p.t > 21 ? "  OVER" : s.over === "natural" ? "  TWENTY-ONE" : s.doubled ? "  DOUBLED" : p.soft && !s.over ? "  (soft)" : "";
    hand(s.player, L.head + L.rowH, L, "YOU", s.player.length, {text: p.t + tag, colour: p.t > 21 ? bad : all ? (s.net > 0 ? good : s.net < 0 ? bad : plain) : plain});
    // the three buttons: the cursor is amber, a double that is not offered is dim
    for (const b of L.buttons) {
      const off = !!s.over || (b.b === "double" && !canDouble(s)), on = !off && BUTTONS[s.cur] === b.b;
      g.globalAlpha = off ? 0.4 : 1;
      box(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1, 4); g.fillStyle = on ? "#3a2c12" : "#202127"; g.fill(); g.strokeStyle = on ? "#e0a040" : "#3a3a32"; g.lineWidth = on ? 2 : 1; g.stroke();
      g.fillStyle = on ? "#ffd58a" : "#e6e6d6"; g.font = "600 13px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(LABEL[b.b], b.x + b.w / 2, b.y + b.h / 2);
      if (KEY[b.b]) { g.fillStyle = "#8a8a7c"; g.font = "600 10px system-ui, sans-serif"; g.textAlign = "right"; g.fillText(KEY[b.b], b.x + b.w - 7, b.y + 10); }
      g.globalAlpha = 1;
    }
  }

  function onPointer(e) {                                              // a tap on a button plays it
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const b = layout().buttons.find(b => x >= b.x && x <= b.x + b.w && y >= b.y - 4 && y <= b.y + b.h + 4);
    if (b) apply({t: b.b});
  }
  cv.addEventListener("pointerdown", onPointer);
  if (s.over && api.reducedMotion) finish(); else draw();

  return {
    input(action, down) {
      if (done || !down) return;
      if (action === "left") apply({t: "move", d: -1});
      else if (action === "right") apply({t: "move", d: 1});
      else if (action === "a") apply({t: "go"});
      else if (action === "x") apply({t: "stand"});
      else if (action === "y") apply({t: "double"});
    },
    tick(dt) {                                                         // nothing in the rules is timed: this only turns the dealer's cards over, one at a time
      if (done) return;
      if (!s.over) { draw(); return; }                                 // (drawn every frame so a turned phone or a resized window is followed)
      wait -= dt; if (wait > 0) { draw(); return; }
      wait = TURN;
      if (faces < s.dealer.length) { faces++; draw(); if (faces >= s.dealer.length) wait = TURN * 0.8; } else finish();
    },
    destroy() { done = true; cv.removeEventListener("pointerdown", onPointer); cv.remove(); },
    state: () => s,
  };
}
