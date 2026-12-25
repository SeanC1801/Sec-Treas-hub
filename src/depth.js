// Real depth, with a meaning (round 4, section B). CSS 3D only: perspective, preserve-3d, rotateX/rotateY, translateZ.
//   lifted  = on your desk   (sign-in: the folder that waits on you sits highest; status decides the height)
//   open    = being read     (opening a document: the folder's cover swings back and the paper lifts out)
//   pressed = approved       (the stamp comes down along Z onto the paper: src/moments.js)
// Light comes from the top left, so every shadow falls down and to the right. Text keeps its real size at rest.
// Only transform and opacity animate. Reduced motion: no tilt, no swing; the same depths are drawn flat, with the same shadows.
import { reduced } from "./feel.js";

const $ = (s, r = document) => r.querySelector(s);
const EASE = "cubic-bezier(.22,1,.36,1)";

/* ---------- sign-in: the board tilts a few degrees toward the pointer ---------- */
const MAX = 4; // degrees
let raf = 0, want = null;
function tilt() {
  raf = 0; const b = $("#signin .b-board"); if (!b || !want) return;
  b.style.transform = `rotateX(${want.x.toFixed(2)}deg) rotateY(${want.y.toFixed(2)}deg)`;
}
document.addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse" || reduced()) return;
  const hero = e.target.closest?.("#signin .b-hero"); const b = $("#signin .b-board"); if (!hero || !b) return;
  const r = b.getBoundingClientRect(), nx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 2))), ny = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height / 2)));
  want = { x: -ny * MAX, y: nx * MAX }; b.classList.add("d3-live"); if (!raf) raf = requestAnimationFrame(tilt);
}, { passive: true });
document.addEventListener("pointerout", (e) => {
  if (!e.target.closest?.("#signin .b-hero") || e.relatedTarget?.closest?.("#signin .b-hero")) return;
  const b = $("#signin .b-board"); if (!b) return; want = null; b.classList.remove("d3-live"); b.style.transform = "";
});

/* ---------- opening a document: the cover swings back, the paper lifts out (≤ 400 ms) ---------- */
function openFolder() {
  const main = $("#main"); if (!main || reduced() || !main.getClientRects().length) return;
  const cover = document.createElement("div"); cover.className = "d3-cover"; cover.setAttribute("aria-hidden", "true"); main.append(cover);
  const kids = [...main.children].filter((k) => k !== cover && k.getClientRects().length);
  cover.animate([{ transform: "perspective(1100px) rotateX(0deg)", opacity: 1 }, { transform: "perspective(1100px) rotateX(-62deg)", opacity: 1, offset: .6 }, { transform: "perspective(1100px) rotateX(-96deg)", opacity: 0 }], { duration: 300, easing: "cubic-bezier(.4,0,.2,1)", fill: "both" })
    .finished.then(() => cover.remove(), () => cover.remove());
  kids.forEach((k) => k.animate([{ transform: "perspective(1100px) translate3d(0,16px,-40px)", opacity: 0 }, { transform: "perspective(1100px) translate3d(0,0,0)", opacity: 1 }], { duration: 320, delay: 80, easing: EASE, fill: "backwards" }));
}
const dev = $("#device");
if (dev) {
  let last = dev.dataset.view;
  new MutationObserver(() => { const v = dev.dataset.view; if (v === "flow" && last && last !== "flow") requestAnimationFrame(openFolder); last = v; }).observe(dev, { attributes: true, attributeFilter: ["data-view"] });
}
export { openFolder };
