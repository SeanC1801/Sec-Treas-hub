// How the sidebar moves (Dec 28, 2026; Sean's reference: a recording of a dashboard whose rail opens into a panel).
// Opening and closing: the panel's edge slides and carries its round button, the mark on the current page stretches from a circle
// into a bar, the icons travel to their places and the names fade in after them. A click slides the mark to the page you chose.
// The mouse: one highlight glides from item to item, and beside the narrow rail a small tag names the icon.
// src/hub.js draws the sidebar; this file only moves it, with transform and opacity. At rest nothing here is on screen.
import { EASE, reduced } from "./feel.js";

const DUR = 340, SLIDE = 260;
const device = document.querySelector("#device"), side = document.querySelector("#side");
side.innerHTML = `<button class="icon-btn side-min-btn" type="button" id="sideMin"><svg class="i" aria-hidden="true"><use href="#i-collapse"/></svg></button>
  <div class="side-clip"><div class="side-in"><span class="side-glide" aria-hidden="true"><i></i></span><span class="side-hov" aria-hidden="true"></span><div class="side-body"></div></div></div>
  <span class="side-tip" aria-hidden="true"></span>`;
const $ = (s) => side.querySelector(s), btn = $("#sideMin"), clip = $(".side-clip"), inner = $(".side-in"), glide = $(".side-glide"), hov = $(".side-hov"), tip = $(".side-tip");
export const sideBody = $(".side-body");

const zoom = () => side.currentCSSZoom || 1;
const box = (el) => { const z = zoom(), a = inner.getBoundingClientRect(), r = el.getBoundingClientRect(); return { x: (r.left - a.left) / z, y: (r.top - a.top) / z + inner.scrollTop, w: r.width / z, h: r.height / z }; };
const current = () => sideBody.querySelector('.side-nav [aria-current="page"]');
const keyOf = (b) => b && (b.dataset.tab || b.dataset.tool);
const wideEnough = () => device.clientWidth >= 960 && side.offsetParent !== null;
const move = (x, y) => `translate(${x}px,${y}px)`;

let playing = null; // { anims, done }: what is moving now, and how to put everything at its end at once
export const settle = () => { const p = playing; if (!p) return; playing = null; p.anims.forEach((a) => a.cancel()); p.done(); };
function run(steps, done) {
  const anims = steps.map(([el, frames, o]) => el.animate(frames, { duration: DUR, easing: EASE, fill: "both", ...o }));
  const me = (playing = { anims, done });
  // always ends: a screen may cancel one of its own movements, or be slow to draw, and the sidebar must not stay half open
  const end = () => { if (playing === me) settle(); };
  Promise.allSettled(anims.map((a) => a.finished)).then(end); setTimeout(end, DUR + 400);
}
function markAt(r, el) { Object.assign(glide.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px", borderRadius: getComputedStyle(el).borderRadius }); }

// what the sidebar looked like before it was drawn again
export function before() {
  settle();
  const c = current(), on = wideEnough() && !!c;
  return { on, min: device.classList.contains("side-min"), key: keyOf(c), at: on ? box(c) : null };
}
// it was drawn again: move from what it was to what it is
export function after(was) {
  hush();
  if (!was.on || !wideEnough() || reduced()) return;
  const min = device.classList.contains("side-min"), c = current();
  if (was.min !== min) return morph(min);
  if (c && was.key !== keyOf(c)) slideMark(was.at, c, was.key);
}

function morph(min) {
  const parts = () => [...sideBody.querySelectorAll(".side-nav button,.side-foot .av,#sideOut,.side-docs,.side-end")];
  const spot = (el) => box((el.matches("button") && el.querySelector(".nav-ic")) || el);
  const c = current(), page = [...device.querySelectorAll("#hubMain,#app,#dockWrap,#sec,#cert,#apphead")].filter((el) => el.offsetParent), mids = () => page.map((el) => { const r = el.getBoundingClientRect(); return (r.left + r.right) / 2 / zoom(); });
  const look = () => ({ page: mids(), w: side.offsetWidth, at: parts().map(spot), c: c && box(c) });
  device.classList.add("side-min"); const N = look(); // narrow
  device.classList.remove("side-min"); const W = look(); // wide: the whole movement is drawn in this layout
  const d = W.w - N.w, steps = [], go = (el, narrow, wide, o) => steps.push([el, min ? [wide, narrow] : [narrow, wide], o]);
  const slide = (el, x, y) => go(el, { transform: move(x, y) }, { transform: "none" });
  slide(clip, -d, 0); slide(inner, d, 0); slide(btn, -d, 0); // the edge moves, what is inside stays where it is
  // a group moves up or down as one, and its buttons add only what is their own
  const ps = parts(), groups = ps.filter((el) => el.matches(".side-docs,.side-end")), downOf = (el) => { const i = ps.indexOf(el); return i < 0 ? 0 : N.at[i].y - W.at[i].y; };
  ps.forEach((el, i) => { const g = groups.find((x) => x !== el && x.contains(el)); slide(el, groups.includes(el) ? 0 : N.at[i].x - W.at[i].x, downOf(el) - (g ? downOf(g) : 0)); });
  const names = [...sideBody.querySelectorAll(".side-nav .lbl,.side-brand .lbl,.side-foot .lbl,.side-docs-l,.logos,.side-view")];
  names.forEach((el, i) => go(el, { opacity: 0 }, { opacity: 1 }, min ? { duration: 110 } : { duration: 180, delay: 90 + i * 10 }));
  if (c) {
    markAt(W.c, c); const x = N.c.x + N.c.w - W.c.x - W.c.w; // its right end travels; its left end follows the icon
    slide(glide, x, N.c.y - W.c.y); slide(glide.firstChild, N.c.x - W.c.x - x, 0);
  }
  page.forEach((el, i) => { const far = (N.page[i] - W.page[i]) * (min ? -1 : 1); if (far) steps.push([el, [{ transform: move(far, 0) }, { transform: "none" }]]); }); // laid out once, then it slides over with the edge
  side.classList.add("moving");
  if (min) device.style.setProperty("--side-w", "88px");
  run(steps, () => { side.classList.remove("moving"); device.classList.toggle("side-min", min); device.style.removeProperty("--side-w");
    if (min) sideBody.querySelectorAll(".logos,.side-view").forEach((el) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: EASE })); });
}

// the mark leaves the old page, stretches toward the new one, and settles there
function slideMark(a, c, oldKey) {
  const b = box(c), dy = a.y - b.y, far = Math.abs(dy), reach = Math.min(far * 0.45, b.h * 0.9), down = dy < 0;
  if (!far) return;
  markAt(b, c); side.classList.add("sliding");
  const mid = down ? dy * 0.55 : dy * 0.55 - reach; // the leading end runs ahead
  const old = [...sideBody.querySelectorAll(".side-nav button")].find((x) => keyOf(x) === oldKey);
  run([
    [glide, [{ transform: `${move(a.x - b.x, dy)} scale(${a.w / b.w},1)` }, { transform: `${move((a.x - b.x) / 2, mid)} scale(${(a.w / b.w + 1) / 2},${(b.h + reach) / b.h})`, offset: 0.35 }, { transform: "none" }], { duration: SLIDE }],
    ...[...c.children].map((el) => [el, [{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay: 70 }]),
    ...(old ? [...old.children].map((el) => [el, [{ opacity: 0.25 }, { opacity: 1 }], { duration: 180 }]) : []),
  ], () => side.classList.remove("sliding"));
}

/* ---------------- phones: the mark on the bottom bar slides the way the switches do ---------------- */
const tabs = document.querySelector("#phoneTabs"), tabNow = () => tabs.querySelector(':scope > [aria-current="page"]');
const tabKey = (b) => b && (b.id || b.dataset.tab || b.dataset.tool), tabBox = (b) => [b.offsetLeft, b.offsetWidth];
export function drawTabs(html) {
  const b = tabNow(), key = tabKey(b), a = b?.offsetParent ? tabBox(b) : null;
  tabs.innerHTML = html; tabs.classList.remove("sliding");
  const c = tabNow(); if (!a || !c?.offsetParent || tabKey(c) === key || reduced()) return;
  const [x0, w0] = a, [x1, w1] = tabBox(c), left = Math.min(x0, x1), span = Math.max(x0 + w0, x1 + w1) - left, lens = document.createElement("span");
  lens.className = "tb-lens"; lens.setAttribute("aria-hidden", "true"); Object.assign(lens.style, { left: x1 + "px", top: c.offsetTop + "px", width: w1 + "px", height: c.offsetHeight + "px" });
  tabs.prepend(lens); tabs.classList.add("sliding");
  const reach = Math.min(span * 0.78, w1 * 2.2), mid = left + (span - reach) / 2; // a long trip stretches, but not across the whole bar
  lens.animate([{ transform: `translateX(${x0 - x1}px) scale(${w0 / w1},1)` }, { transform: `translateX(${mid - x1}px) scale(${reach / w1},.9)`, offset: 0.45 }, { transform: "none" }], { duration: 240, easing: "cubic-bezier(.3,1.2,.5,1)" })
    .finished.catch(() => {}).then(() => { if (lens.isConnected) { lens.remove(); tabs.classList.remove("sliding"); } });
  [...c.children].forEach((el) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay: 60, easing: EASE, fill: "backwards" }));
}

/* ---------------- the mouse, and the keyboard on the rail ---------------- */
const isMin = () => device.classList.contains("side-min");
let hovOn = false, tipOn = false;
function place(el, on, r, extra) { // the first time it appears where it is needed; after that it glides there
  if (!on) { el.style.transition = "none"; }
  Object.assign(el.style, extra, { transform: move(r.x, r.y) });
  if (!on) { void el.offsetWidth; el.style.transition = ""; }
  el.classList.add("on");
}
export function hush() { hov.classList.remove("on"); tip.classList.remove("on"); hovOn = tipOn = false; }
function showTip(b) {
  if (!(isMin() || b === btn) || playing || !wideEnough()) { tip.classList.remove("on"); tipOn = false; return; }
  tip.textContent = b.getAttribute("aria-label");
  const z = zoom(), s = side.getBoundingClientRect(), r = b.getBoundingClientRect();
  place(tip, tipOn, { x: (b === btn ? r.right : s.right) / z - s.left / z + (b === btn ? 0 : 8), y: ((r.top + r.bottom) / 2 - s.top) / z - tip.offsetHeight / 2 }); tipOn = true;
}
side.addEventListener("pointerover", (e) => {
  if (e.pointerType !== "mouse" || playing) return;
  const b = e.target.closest(".side-nav button"), any = b || e.target.closest("#sideMin,#sideOut");
  if (b && !b.hasAttribute("aria-current")) { const r = box(b); place(hov, hovOn, r, { width: r.w + "px", height: r.h + "px", borderRadius: getComputedStyle(b).borderRadius }); hovOn = true; }
  else { hov.classList.remove("on"); hovOn = false; }
  if (any) showTip(any); else { tip.classList.remove("on"); tipOn = false; }
});
side.addEventListener("pointerleave", hush);
side.addEventListener("focusin", (e) => { const b = e.target.closest("button"); if (b?.matches(":focus-visible")) showTip(b); });
side.addEventListener("focusout", () => { tip.classList.remove("on"); tipOn = false; });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") { tip.classList.remove("on"); tipOn = false; } });

// the page you chose comes up into place
export function pageIn(el) { if (el && !reduced()) el.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: EASE }); }
