// The finished-document moment. The first time the owner sees a document after it was approved,
// the APPROVED stamp lands on it: one press (380 ms), the paper gives a little, and, only if they
// turned sound on, a stamp sound. After that the stamp is simply there.
// Budget Requests and Liquidation Reports: the stamp on the paper (#paperBox). Minutes and Certificates:
// the stamp in the "Approved by the Chair" note. Remembered per document and approval time on this device.
import { anim, sfx, reduced, T } from "./feel.js";

const KEY = "sectreas:seen:v1";
const seen = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
const remember = (k, at) => { seen[k] = at; try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch {} };
// on screen: rendered, and inside the view the person is looking at (not behind the hub while the app starts)
const onScreen = (el) => !!el && el.getClientRects().length > 0 && !el.closest("[hidden]") && (() => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; })();

export function landStamp(key, at, stamp, press = stamp && stamp.parentElement) {
  if (!key || !stamp || seen[key] === at || !onScreen(stamp)) return false;
  remember(key, at);
  requestAnimationFrame(() => {
    const rot = stamp.dataset.rot || "-6deg";
    // the strike (360 ms, ease-out): it comes in 1.2× and 3° past its tilt, meets the paper at 55%,
    // holds contact for about 100 ms, then settles to its own size with the smallest overshoot
    // pressed = approved (round 4, 3D): the stamp comes down along Z from above the paper, meets it at 55%,
    // presses a hair into it, and settles; its shadow is wide and soft high up and tight at contact
    const P = "perspective(700px)";
    anim(stamp, [
      { opacity: 0, transform: `${P} translateZ(90px) rotate(calc(${rot} - 3deg)) scale(1)` },
      { opacity: 1, transform: `${P} translateZ(0px) rotate(${rot}) scale(.985)`, offset: 0.55 },
      { opacity: 1, transform: `${P} translateZ(-3px) rotate(${rot}) scale(.99)`, offset: 0.83 },
      { opacity: 1, transform: `${P} translateZ(0px) rotate(${rot}) scale(1)` },
    ], { dur: 360 });
    if (!reduced() && stamp.offsetParent) {
      const sh = document.createElement("span"); sh.className = "bstamp-sh"; sh.setAttribute("aria-hidden", "true");
      Object.assign(sh.style, { left: stamp.offsetLeft + 8 + "px", top: stamp.offsetTop + 10 + "px", width: stamp.offsetWidth + "px", height: stamp.offsetHeight + "px" });
      stamp.before(sh);
      anim(sh, [{ opacity: 0, transform: "translate(14px,18px) scale(1.35)" }, { opacity: .55, transform: "translate(2px,3px) scale(1.02)", offset: 0.55 }, { opacity: 0, transform: "translate(0,0) scale(1)" }], { dur: 360 })
        ?.finished?.then(() => sh.remove(), () => sh.remove());
      setTimeout(() => sh.remove(), 600);
    }
    setTimeout(() => {
      sfx("approve");
      if (reduced() || !press) return;
      // contact: the sheet dips about 2 px and its shadow tightens for one beat
      anim(press, [{ transform: "translateY(0)" }, { transform: "translateY(2px)" }, { transform: "translateY(0)" }], { dur: 180 });
      let sh = press.querySelector(":scope > .contact-sh");
      if (!sh) { sh = document.createElement("span"); sh.className = "contact-sh"; sh.setAttribute("aria-hidden", "true"); press.append(sh); }
      anim(sh, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], { dur: 180 });
    }, reduced() ? 0 : 198);
  });
  return true;
}

// Budget Requests and Liquidation Reports announce an approved paper when it is shown (src/prototype.js)
addEventListener("doc:approved-shown", (e) => {
  const { key, at } = e.detail || {};
  // the paper can announce itself a moment before the document view is showing: wait a few frames for it
  let tries = 0;
  const go = () => {
    const box = document.querySelector("#paperBox");
    if (document.querySelector("#device")?.dataset.view !== "flow" || !box || !box.getClientRects().length) { if (tries++ < 30) requestAnimationFrame(go); return; }
    const first = landStamp(key, at, box.querySelector(".bstamp") || box.querySelector(".stamp"), box);
    if (first) evening();
  };
  go();
});

// The Bureau's finished moment: the first time the owner sees the approved paper, the office goes to evening
// (the sky dims to navy, 400 ms, after the stamp has settled on the bright sky) and one lamp lights the paper. It ends when they leave the document.
// No loop, no particles: the light simply stays while they look at what they finished.
function evening() {
  const dev = document.querySelector("#device"); if (!dev) return;
  if (!dev.querySelector(":scope > .b-lamp")) { const l = document.createElement("div"); l.className = "b-lamp"; l.setAttribute("aria-hidden", "true"); dev.querySelector(".sky")?.after(l); }
  // the lamp is centred on the stamped paper, wherever it sits on this screen
  const aim = () => { const p = document.querySelector("#paperBox"), d = dev.getBoundingClientRect(); if (!p || !d.width) return; const r = p.getBoundingClientRect();
    dev.style.setProperty("--lx", (((r.left + Math.min(r.width, 900) / 2 - d.left) / d.width) * 100).toFixed(1) + "%"); dev.style.setProperty("--ly", (((Math.max(r.top, d.top) + Math.min(r.height, d.height) / 2 - d.top) / d.height) * 100).toFixed(1) + "%"); };
  aim();
  // day first: the approved paper lands on the bright sky; once the stamp has settled, the office goes to evening
  setTimeout(() => { aim(); dev.classList.add("evening"); }, reduced() ? 0 : 520);
  const mo = new MutationObserver(() => { if (dev.dataset.view !== "flow") { dev.classList.remove("evening"); mo.disconnect(); } });
  mo.observe(dev, { attributes: true, attributeFilter: ["data-view"] });
}
