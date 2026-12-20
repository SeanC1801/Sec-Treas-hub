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
    const end = getComputedStyle(stamp).transform, rot = stamp.dataset.rot || "-6deg";
    anim(stamp, [
      { opacity: 0, transform: `rotate(calc(${rot} - 8deg)) scale(1.45)` },
      { opacity: 0.95, transform: `rotate(calc(${rot} - .5deg)) scale(.97)`, offset: 0.72 },
      { opacity: 1, transform: end === "none" ? `rotate(${rot})` : end },
    ], { dur: T.stamp });
    setTimeout(() => {
      sfx("approve");
      if (!reduced() && press) anim(press, [{ transform: "translateY(0)" }, { transform: "translateY(1.5px)" }, { transform: "translateY(0)" }], { dur: 160 });
    }, reduced() ? 0 : Math.round(T.stamp * 0.7));
  });
  return true;
}

// Budget Requests and Liquidation Reports announce an approved paper when it is shown (src/prototype.js)
addEventListener("doc:approved-shown", (e) => {
  const { key, at } = e.detail || {};
  const box = document.querySelector("#paperBox");
  if (document.querySelector("#device")?.dataset.view !== "flow") return;
  landStamp(key, at, box && box.querySelector(".stamp"), box);
});
