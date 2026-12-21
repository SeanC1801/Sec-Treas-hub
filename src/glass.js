// Glass on three controls (round 4, section G; the approved mockup is prototypes/directions-v2/glass.html).
//   (a) the document dock: "Send to the AUF-ACM Chair" splits into Cancel / Send (clip 1), and merges back
//   (b) the Events switches: a lens that slides and stretches between segments
//   (c) phones: the routing slip folds into a bar with a grabber (clip 2); tap or drag
// Only transform and opacity animate. Reduced motion turns each morph into a 150 ms cross-fade.
// tune() keeps every label at 4.5:1 or better over what is really behind the glass; refraction is Chromium-only
// decoration and never needed for legibility.
import { reduced } from "./feel.js";

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const html = document.documentElement;
const EASE = "cubic-bezier(.22,1,.36,1)", SPRING = "cubic-bezier(.34,1.25,.64,1)";
const a = (list, el, frames, dur, delay = 0, easing = EASE) => { const an = el.animate(frames, { duration: dur, delay, easing, fill: "both" }); list.push(an); return an; };
const settle = (list, then) => Promise.all(list.map((x) => x.finished.catch(() => {}))).then(() => { list.forEach((x) => x.cancel()); then?.(); });

/* ---------- legibility: the tint follows what is behind ---------- */
const lin = (c) => { c /= 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; };
const Lum = ([r, g, b]) => .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b);
const CR = (x, y) => { const p = Lum(x), q = Lum(y); return (Math.max(p, q) + .05) / (Math.min(p, q) + .05); };
const mix = (top, bot, al) => top.map((v, i) => v * al + bot[i] * (1 - al));
const rgb = (s) => { const m = String(s).match(/[\d.]+/g); return m ? m.slice(0, 4).map(Number) : null; };
const TINT = [236, 246, 255], PTINT = [18, 55, 102], MIN = .62, MAX = .94;
const needFor = (fg, tint, bg) => { for (let al = MIN; al <= MAX + 1e-9; al += .01) if (CR(fg, mix(tint, bg, al)) >= 4.5) return al; return null; };
const pale = (bg) => { for (let al = MIN; al <= MAX + 1e-9; al += .01) if (Lum(mix(TINT, bg, al)) >= .68) return al; return 1; };
function under(x, y) {
  const els = document.elementsFromPoint(x, y).filter((el) => !el.closest(".glass,.g-slipwrap,.dock-wrap"));
  let text = null;
  for (const el of els) {
    if (!text && [...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())) text = rgb(getComputedStyle(el).color);
    if (el.classList.contains("sky") && el.closest(".evening")) return { bg: [10, 35, 66], text }; // the evening layer is a pseudo-element the point test cannot see
    const cs = getComputedStyle(el), bg = rgb(cs.backgroundColor);
    if (bg && (bg[3] === undefined || bg[3] > .9)) return { bg: bg.slice(0, 3), text };
    const stops = (cs.backgroundImage.match(/rgba?\([^)]+\)|#[0-9a-f]{6}/gi) || []).map((s) => (s[0] === "#" ? [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)) : rgb(s))).filter((c) => c && (c[3] === undefined || c[3] > .9));
    if (stops.length) return { bg: stops.reduce((m, c) => (Lum(c) < Lum(m) ? c : m)).slice(0, 3), text };
  }
  return { bg: [98, 182, 242], text }; // the AUF-ACM sky
}
export function tune(g) {
  const r = g.getBoundingClientRect(); if (!r.width || !r.height) return null;
  const fgs = [...new Set($$("button,span,b,em,i,li,div", g).filter((el) => el.offsetParent && !el.closest("[inert],.key") && [...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())).map((el) => getComputedStyle(el).color))].map((c) => rgb(c).slice(0, 3));
  let al = MIN, busy = false; const bgs = [];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
    const p = under(r.left + (r.width * (i + .5)) / 5, r.top + (r.height * (j + .5)) / 3);
    let bg = p.bg; if (p.text) { busy = true; bg = mix(p.text.slice(0, 3), bg, .25); } // blurred text ≈ a quarter of the pixels
    bgs.push(bg); al = Math.max(al, pale(bg));
    for (const fg of fgs) al = Math.max(al, needFor(fg, TINT, bg) ?? 1);
  }
  if (busy) al = Math.min(1, al + .06);
  // over navy even 0.87 reads as a solid pale bar, not glass (checked by eye, round 4): say so and use the solid bar there
  const dark = bgs.filter((bg) => Lum(bg) < .05).length >= bgs.length / 2;
  const solid = al > MAX || dark; g.classList.toggle("g-op", solid); if (!solid) g.style.setProperty("--g-a", al.toFixed(2));
  let pa = .9; for (const bg of bgs) pa = Math.max(pa, needFor([255, 255, 255], PTINT, bg) ?? 1);
  g.style.setProperty("--p-a", Math.min(1, pa).toFixed(2));
  const eff = solid ? 1 : al, worst = Math.min(99, ...bgs.flatMap((bg) => fgs.map((fg) => CR(fg, mix(solid ? [238, 246, 254] : TINT, bg, eff)))));
  g.dataset.tint = solid ? "opaque" : al.toFixed(2); g.dataset.worst = worst.toFixed(2);
  return { al: +al.toFixed(2), solid, busy, worst: +worst.toFixed(2) };
}

/* ---------- rung 2: edge refraction (Chromium only). The filter is written into the DOM before --refract names it. ---------- */
export const refractOK = !!(navigator.userAgentData?.brands || []).some((b) => /Chromium/.test(b.brand)) && CSS.supports("backdrop-filter", "url(#x)");
html.classList.toggle("g-refract", refractOK);
function edgeMap(w, h, r, band) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"), im = x.createImageData(w, h);
  const sd = (px, py) => { const qx = Math.abs(px - w / 2) - (w / 2 - r), qy = Math.abs(py - h / 2) - (h / 2 - r); return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const d = -sd(i + .5, j + .5), k = (j * w + i) * 4; let dx = 0, dy = 0;
    if (d > 0 && d < band) { const t = (1 - d / band) ** 2, gx = sd(i + 1.5, j + .5) - sd(i - .5, j + .5), gy = sd(i + .5, j + 1.5) - sd(i + .5, j - .5), gl = Math.hypot(gx, gy) || 1; dx = (gx / gl) * t; dy = (gy / gl) * t; }
    im.data[k] = 128 + dx * 127; im.data[k + 1] = 128 + dy * 127; im.data[k + 2] = 128; im.data[k + 3] = 255;
  }
  x.putImageData(im, 0, 0); return c.toDataURL();
}
function refract(el) {
  if (!refractOK || !el.hasAttribute("data-refract")) return;
  const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight); if (!w || !h || w > 900) return;
  const r = Math.min(h / 2, parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0), band = Math.min(12, h / 3), sc = 12;
  const id = `edge-${w}x${h}-r${Math.round(r)}-b${Math.round(band)}-s${sc}-v1`; // a new map gets a new id (browsers cache filters by id)
  if (!document.getElementById(id)) {
    const ns = "http://www.w3.org/2000/svg", f = document.createElementNS(ns, "filter");
    f.id = id; for (const [k, v] of Object.entries({ x: 0, y: 0, width: w, height: h, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" })) f.setAttribute(k, v);
    f.innerHTML = `<feImage href="${edgeMap(w, h, r, band)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/><feDisplacementMap in="SourceGraphic" in2="m" scale="${sc}" xChannelSelector="R" yChannelSelector="G"/>`;
    $("#gfx defs").appendChild(f);
  }
  el.style.setProperty("--refract", `url(#${id})`);
}
let tq = 0;
export function tuneAll() { cancelAnimationFrame(tq); tq = requestAnimationFrame(() => $$(".glass").forEach((g) => { refract(g); tune(g); })); }
addEventListener("resize", tuneAll); document.addEventListener("scroll", tuneAll, { capture: true, passive: true });

/* =========================================================
   (a) the dock: Send → Cancel / Send, and back
   ========================================================= */
export function slotHTML(label) {
  return `<div class="g-slot" id="gSlot"><div class="g-one"><button class="key" type="button" id="submitBtn"><span>${label}</span></button></div>
    <div class="g-pair" inert><button class="ghost" type="button" id="sendCancel">Cancel</button><button class="key" type="button" id="sendConfirm">Send</button></div>
    <div class="g-goo" aria-hidden="true"><i></i><i></i><i></i></div></div>`;
}
function slotGeo(slot) {
  const one = $(".g-one .key", slot), [c, s] = $$(".g-pair button", slot), meas = (b) => { const k = b.cloneNode(true); k.style.cssText = "position:absolute;visibility:hidden;width:auto"; slot.appendChild(k); const w = Math.ceil(k.getBoundingClientRect().width); k.remove(); return w; };
  const wO = meas(one), wC = meas(c), wS = meas(s), W = Math.max(wO, wC + 6 + wS);
  slot.style.width = W + "px"; c.style.width = wC + "px"; s.style.width = wS + "px";
  const px = W - (wC + 6 + wS); // the pair sits where the pill's right end was
  const g = { one: [W - wO, wO], c: [px, wC], s: [px + wC + 6, wS] };
  const [b0, b1, b2] = $$(".g-goo i", slot); [[b0, g.one], [b1, g.c], [b2, g.s]].forEach(([b, [x, w]]) => { b.style.left = 14 + x + "px"; b.style.width = w + "px"; });
  return g;
}
export function prepDock(dock) { const slot = $("#gSlot", dock); if (slot) slotGeo(slot); updateSlip(); tuneAll(); }
addEventListener("resize", () => updateSlip());
function morph(dock, toPair) {
  const slot = $("#gSlot", dock); if (!slot) return [];
  const one = $(".g-one", slot), pair = $(".g-pair", slot), goo = $(".g-goo", slot), [b0, b1, b2] = $$("i", goo), side = $$(":scope > :not(#gSlot):not(.tot):not(.msg):not(span)", dock);
  const g = slotGeo(slot), from = toPair ? one : pair, to = toPair ? pair : one, L = [];
  const cx = g.one[0] + g.one[1] / 2, dc = cx - (g.c[0] + g.c[1] / 2), ds = cx - (g.s[0] + g.s[1] / 2);
  if (reduced()) { a(L, from, [{ opacity: 1 }, { opacity: 0 }], 150); a(L, to, [{ opacity: 0 }, { opacity: 1 }], 150); }
  else if (toPair) { // clip 1: brighten, widen, bulge, split (≈900 ms in the clip, 380 ms here)
    a(L, from, [{ opacity: 1 }, { opacity: 0 }], 90);
    a(L, goo, [{ opacity: 0 }, { opacity: 1, offset: .18 }, { opacity: 1, offset: .8 }, { opacity: 0 }], 380, 0, "linear");
    a(L, b0, [{ transform: "scaleX(1)", opacity: 1 }, { transform: "scaleX(.9)", opacity: 1, offset: .35 }, { transform: "scaleX(.35)", opacity: 0 }], 220, 40);
    for (const [b, d] of [[b1, dc], [b2, ds]]) a(L, b, [{ transform: `translateX(${d}px) scaleX(.5)`, opacity: 0 }, { transform: `translateX(${d * .35}px) scaleX(.95)`, opacity: 1, offset: .35 }, { transform: "translateX(0) scaleX(1)", opacity: 1 }], 300, 60, SPRING);
    a(L, to, [{ opacity: 0 }, { opacity: 1 }], 110, 270);
  } else { // merge back
    a(L, from, [{ opacity: 1 }, { opacity: 0 }], 90);
    a(L, goo, [{ opacity: 0 }, { opacity: 1, offset: .18 }, { opacity: 1, offset: .8 }, { opacity: 0 }], 380, 0, "linear");
    for (const [b, d] of [[b1, dc], [b2, ds]]) a(L, b, [{ transform: "translateX(0) scaleX(1)", opacity: 1 }, { transform: `translateX(${d * .7}px) scaleX(.9)`, opacity: 1, offset: .6 }, { transform: `translateX(${d}px) scaleX(.5)`, opacity: 0 }], 260, 30);
    a(L, b0, [{ transform: "scaleX(.4)", opacity: 0 }, { transform: "scaleX(1.04)", opacity: 1, offset: .7 }, { transform: "scaleX(1)", opacity: 1 }], 240, 120, SPRING);
    a(L, to, [{ opacity: 0 }, { opacity: 1 }], 110, 270);
  }
  one.inert = toPair; pair.inert = !toPair; dock.classList.toggle("confirming", toPair);
  side.forEach((el) => { el.classList.add("g-side"); el.inert = toPair; });
  settle(L);
  ($(toPair ? "#sendCancel" : "#submitBtn", dock))?.focus({ preventScroll: true });
  return L;
}
export const askSend = (dock) => morph(dock, true);
export const cancelSend = (dock) => morph(dock, false);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") { const d = $("#dock.confirming"); if (d) { e.stopPropagation(); cancelSend(d); } } }, true);

/* =========================================================
   (b) the switches: the lens slides and stretches (re-rendered screens animate from where the lens was)
   ========================================================= */
const lastLens = new Map(); // switch name → [x, w] before the click
const lensAt = (seg, b) => [b.offsetLeft + 4, b.offsetWidth - 8];
document.addEventListener("pointerdown", (e) => { const seg = e.target.closest(".seg.glass"); if (seg) remember(seg); }, true);
document.addEventListener("keydown", (e) => { const seg = e.target.closest?.(".seg.glass"); if (seg && /^(Enter| |Arrow)/.test(e.key)) remember(seg); }, true);
function remember(seg) { const cur = $("[aria-checked=true]", seg); if (cur) lastLens.set(seg.getAttribute("aria-label"), lensAt(seg, cur)); }
export function segs(root = document) {
  $$(".seg.glass", root).forEach((seg) => {
    let lens = $(".g-lens", seg); if (!lens) { lens = document.createElement("span"); lens.className = "g-lens"; lens.setAttribute("aria-hidden", "true"); seg.prepend(lens); }
    const cur = $("[aria-checked=true]", seg); if (!cur) return;
    const [x1, w1] = lensAt(seg, cur), key = seg.getAttribute("aria-label"), prev = lastLens.get(key); lastLens.delete(key);
    lens.style.width = w1 + "px"; lens.style.transform = `translateX(${x1}px)`; seg.classList.add("g-ready");
    if (prev && (prev[0] !== x1 || prev[1] !== w1)) {
      const [x0, w0] = prev;
      if (reduced()) lens.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: EASE });
      else { const left = Math.min(x0, x1), span = Math.max(x0 + w0, x1 + w1) - left, mx = left + (span - span * .78) / 2;
        lens.animate([{ transform: `translateX(${x0}px) scaleX(${w0 / w1}) scaleY(1)` }, { transform: `translateX(${mx}px) scaleX(${(span * .78) / w1}) scaleY(.9)`, offset: .45 }, { transform: `translateX(${x1}px) scaleX(1) scaleY(1)` }], { duration: 240, easing: "cubic-bezier(.3,1.2,.5,1)" }); }
    }
    // arrow keys move between the options, as in any radio group
    if (!seg.dataset.keys) { seg.dataset.keys = "1"; seg.addEventListener("keydown", (e) => { const bs = $$("button", seg), i = bs.indexOf(document.activeElement), d = /Right|Down/.test(e.key) ? 1 : /Left|Up/.test(e.key) ? -1 : 0; if (i < 0 || !d) return; e.preventDefault(); bs[(i + d + bs.length) % bs.length].click(); }); }
    $$("button", seg).forEach((b) => (b.tabIndex = b === cur ? 0 : -1));
  });
  tuneAll();
}

/* =========================================================
   (c) phones: the routing slip as a bar with a grabber
   ========================================================= */
let slipOpen = false, slipY = 0, H = 300, BAR = 52;
const sc = (v) => `scaleY(${(H - Math.max(0, Math.min(H - BAR, v))) / H})`;
function slipEls() {
  let w = $("#gSlip");
  if (!w) {
    w = document.createElement("div"); w.className = "g-slipwrap"; w.id = "gSlip";
    w.innerHTML = `<div class="g-shade" aria-hidden="true"></div><div class="g-slipbox"><div class="glass slip" role="region" aria-label="Who has it"><button type="button" class="g-grab" aria-expanded="false" aria-controls="gSlipBody"><span></span></button><div class="g-body" id="gSlipBody" inert></div></div></div>`;
    $("#dockWrap").before(w);
    const grab = $(".g-grab", w); let drag = null;
    grab.addEventListener("pointerdown", (e) => { drag = { y0: e.clientY, from: slipY, moved: 0, t: performance.now() }; grab.setPointerCapture(e.pointerId); });
    grab.addEventListener("pointermove", (e) => { if (!drag) return; const dy = e.clientY - drag.y0; drag.moved = Math.max(drag.moved, Math.abs(dy)); let v = drag.from + dy; const D = H - BAR; if (v < 0) v /= 3; if (v > D) v = D + (v - D) / 3; setY(v); $(".g-body", w).style.opacity = String(1 - Math.min(1, Math.max(0, v / D))); });
    grab.addEventListener("pointerup", (e) => { if (!drag) return; const d = drag; drag = null; if (d.moved < 6) { slipTo(!slipOpen); return; } const vel = (e.clientY - d.y0) / (performance.now() - d.t); slipTo(vel < -.3 ? true : vel > .3 ? false : slipY < (H - BAR) / 2); });
    grab.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); slipTo(!slipOpen); } });
    w.addEventListener("keydown", (e) => { if (e.key === "Escape" && slipOpen) { slipTo(false); grab.focus(); } });
  }
  return { w, slip: $(".slip", w), shade: $(".g-shade", w), body: $(".g-body", w), grab: $(".g-grab", w) };
}
function setY(v) { const { slip, shade } = slipEls(); slipY = v; slip.style.transform = `translateY(${v}px)`; shade.style.transform = sc(v); }
export function slipTo(open) {
  const { slip, shade, body, grab } = slipEls(), from = slipY, to = open ? 0 : H - BAR, L = [];
  slipOpen = open; grab.setAttribute("aria-expanded", open); body.inert = !open;
  if (reduced()) { a(L, slip, [{ opacity: 0, transform: `translateY(${to}px)` }, { opacity: 1, transform: `translateY(${to}px)` }], 150); a(L, body, [{ opacity: open ? 0 : 1 }, { opacity: open ? 1 : 0 }], 150); }
  else {
    a(L, shade, [{ transform: sc(from) }, { transform: sc(to) }], 320, 0, open ? "cubic-bezier(.3,.7,.2,1)" : "cubic-bezier(.4,0,.2,1)");
    if (open) { a(L, slip, [{ transform: `translateY(${from}px) scaleX(.97)` }, { transform: "translateY(-6px) scaleX(1.005)", offset: .7 }, { transform: "translateY(0) scaleX(1)" }], 320, 0, "cubic-bezier(.3,.7,.2,1)"); a(L, body, [{ opacity: 0 }, { opacity: 1 }], 180, 120); }
    else { a(L, body, [{ opacity: 1 }, { opacity: 0 }], 120); a(L, slip, [{ transform: `translateY(${from}px) scaleX(1)` }, { transform: `translateY(${to}px) scaleX(.97)`, offset: .85 }, { transform: `translateY(${to}px) scaleX(1)` }], 320, 0, "cubic-bezier(.4,0,.2,1)"); }
  }
  setY(to); body.style.opacity = open ? "1" : "0";
  settle(L, tuneAll); return L;
}
// called after the routing slip is drawn: on phones (no rail), the same desks live in the slip above the dock
export function updateSlip() {
  const route = $("#railRoute"), rail = route?.closest(".rail"), dev = $("#device"), dock = $("#dockWrap");
  const phone = !!route && !!rail && getComputedStyle(rail).display === "none" && dev?.dataset.view === "flow";
  const { w, body, grab } = slipEls();
  w.classList.toggle("on", phone); html.classList.toggle("g-slip-on", phone); if (!phone) return;
  // the phone's status card lives in the slip: its status line on top, then the desks
  const ol = $("ol", route), stN = $("#stNow")?.textContent || "", stS = $("#stSub")?.textContent || "";
  body.innerHTML = (stS ? `<p class="g-st">${stS}</p>` : "") + (ol ? ol.outerHTML : "");
  const lis = $$("li", body), now = lis.findIndex((li) => li.classList.contains("now")), all = lis.length;
  const name = now >= 0 ? $("b", lis[now]).textContent : "CSC", st = now >= 0 ? $("span", lis[now]).textContent : "Approved";
  $("span", grab).innerHTML = now === 0 ? `${stN || "Draft"} <em>· with you</em>` : now > 0 ? `With the ${name} <em>· ${now + 1} of ${all}</em>` : `Approved <em>· all ${all} desks</em>`;
  H = Math.min(340, 52 + 14 + lis.length * 40 + (stS ? 30 : 0) + 8); w.style.setProperty("--slip-h", H + "px");
  // sit just above the dock
  const dh = dock ? dock.offsetHeight : 76; w.style.bottom = Math.round(dh + 8) + "px"; w.style.height = H + "px";
  if (!slipOpen) setY(H - BAR); else setY(0);
  tuneAll();
}
// the status line and the desks change as the document moves: keep the slip in step (one update per frame)
let sq = 0; const slipSoon = () => { cancelAnimationFrame(sq); sq = requestAnimationFrame(updateSlip); };
for (const id of ["statusBar", "railRoute"]) { const el = document.getElementById(id); if (el) new MutationObserver(slipSoon).observe(el, { subtree: true, childList: true, characterData: true }); }
new MutationObserver(slipSoon).observe(document.getElementById("device"), { attributes: true, attributeFilter: ["data-view"] });
