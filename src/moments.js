// The finished-document moment. The first time the owner sees a document after it was approved,
// the APPROVED stamp lands on their own paper: one press (380 ms), the paper gives a little, and,
// only if they turned sound on, a stamp sound. After that the stamp is simply there.
// Remembered per document and approval time on this device; nothing else is stored.
import { anim, sfx, reduced, T } from "./feel.js";

const KEY = "sectreas:seen:v1";
const seen = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
const remember = (k, at) => { seen[k] = at; try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch {} };

addEventListener("doc:approved-shown", (e) => {
  const { key, at } = e.detail || {};
  if (!key || seen[key] === at) return;
  const box = document.querySelector("#paperBox"), stamp = box && box.querySelector(".stamp");
  // only counts as seen when the paper is really on screen (not rendered behind the hub while the app starts)
  if (!stamp || document.querySelector("#device")?.dataset.view !== "flow" || !box.getClientRects().length) return;
  remember(key, at);
  // wait one frame so the paper is on screen before the stamp comes down
  requestAnimationFrame(() => {
    anim(stamp, [
      { opacity: 0, transform: "rotate(-14deg) scale(1.45)" },
      { opacity: 0.95, transform: "rotate(-6.5deg) scale(.97)", offset: 0.72 },
      { opacity: 0.88, transform: "rotate(-6deg) scale(1)" },
    ], { dur: T.stamp });
    setTimeout(() => {
      sfx("approve");
      if (!reduced()) anim(box, [{ transform: "translateY(0)" }, { transform: "translateY(1.5px)" }, { transform: "translateY(0)" }], { dur: 160 });
    }, reduced() ? 0 : Math.round(T.stamp * 0.7));
  });
});
