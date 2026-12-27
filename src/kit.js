// The kit's shared script (src/kit.js): the segmented control's lens, which follows the chosen option even when the options
// wrap onto two lines; escaping that keeps hyphenated names whole; the status marks. The app and the mockups use this same file.
export const stress = new URLSearchParams(location.search).has("stress");
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("rm");
// the lens slides and stretches as the List / Grid switch does (src/glass.js), also when choosing draws the whole screen again:
// "last" holds where it was, by the switch's name, for the length of one click
const last = new Map(), nameOf = (seg) => seg.getAttribute("aria-label") || seg.getAttribute("aria-labelledby");
function slide(lens, a, b) {
  if (reduced()) { lens.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: "cubic-bezier(.22,1,.36,1)" }); return; }
  const left = Math.min(a[0], b[0]), span = Math.max(a[0] + a[2], b[0] + b[2]) - left, at = (x, y, sx, sy) => `translate(${x}px,${y}px) scale(${sx},${sy})`;
  lens.animate([{ transform: at(a[0], a[1], a[2] / b[2], 1) }, { transform: at(left + span * .11, (a[1] + b[1]) / 2, (span * .78) / b[2], .9), offset: .45 }, { transform: at(b[0], b[1], 1, 1) }], { duration: 240, easing: "cubic-bezier(.3,1.2,.5,1)" });
}
function place(seg, animate) {
  const lens = seg.querySelector(".k-lens"), b = seg.querySelector('[aria-checked="true"]'); if (!lens || !b) return;
  const from = lens.dataset.at ? lens.dataset.at.split(",").map(Number) : null, to = [b.offsetLeft, b.offsetTop, b.offsetWidth, b.offsetHeight];
  Object.assign(lens.style, { width: to[2] + "px", height: to[3] + "px", transform: `translate(${to[0]}px,${to[1]}px)` }); lens.dataset.at = to.join(",");
  const a = animate ? from : last.get(nameOf(seg)); if (!a || !to[2] || a.join() === to.join()) return;
  if (!animate) last.delete(nameOf(seg));
  slide(lens, a, to);
}
export function segs(root = document) {
  root.querySelectorAll(".k-seg").forEach((seg) => {
    if (!seg.querySelector(".k-lens")) seg.insertAdjacentHTML("afterbegin", '<span class="k-lens" aria-hidden="true"></span>');
    if (seg.dataset.on) { place(seg, false); return; }
    place(seg, false); seg.dataset.on = "1";
    new ResizeObserver(() => place(seg, false)).observe(seg);
    seg.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b || b.disabled) return; const lens = seg.querySelector(".k-lens"), n = nameOf(seg); if (lens?.dataset.at) { last.set(n, lens.dataset.at.split(",").map(Number)); setTimeout(() => last.delete(n)); } seg.querySelectorAll("button").forEach((x) => x.setAttribute("aria-checked", x === b)); place(seg, true); seg.dispatchEvent(new CustomEvent("pick", { detail: b.dataset.v })); });
    seg.addEventListener("keydown", (e) => { const bs = [...seg.querySelectorAll("button")], i = bs.indexOf(document.activeElement), d = /Right|Down/.test(e.key) ? 1 : /Left|Up/.test(e.key) ? -1 : 0; if (i < 0 || !d) return; e.preventDefault(); const n = bs[(i + d + bs.length) % bs.length]; n.focus(); n.click(); });
  });
}
export const peso = (n) => "₱" + n.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// escaped, and every hyphenated word kept whole so a name never breaks at its hyphen
export const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])).replace(/\S+-\S+/g, (w) => `<span class="k-nw">${w}</span>`);
export const MARK = {
  todo: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 5V4a1 1 0 0 1 1-1H6l1.4 1.4h5.1a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/></svg>',
  prog: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 5V4a1 1 0 0 1 1-1H6l1.4 1.4h5.1a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1Z" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M2.5 9h11v3a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1Z" fill="currentColor"/></svg>',
  wait: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 5V4a1 1 0 0 1 1-1H6l1.4 1.4h5.1a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1Z" fill="currentColor"/><path d="M5.5 8.8h5M9 7l1.8 1.8L9 10.6" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  done: '<svg viewBox="0 0 16 16" aria-hidden="true"><g transform="rotate(-8 8 8)" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><rect x="2" y="2" width="12" height="12" rx="2"/><path d="M5 8.2l2 2 4-4.4"/></g></svg>',
  ret: '<svg viewBox="0 0 16 16" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 5V4a1 1 0 0 1 1-1H6l1.4 1.4h5.1a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1Z"/><path d="M10.5 7.5H7a1.4 1.4 0 0 0 0 2.8h2.6M8.6 9.2l1.4 1.1-1.4 1.1"/></g></svg>',
};
MARK.over = MARK.ret;
export const WORD = { todo: "Not started", prog: "In progress", wait: "Sent", done: "Approved", ret: "Returned", over: "Over budget" };
export const mark = (k, label) => `<span class="k-mark ${k}">${MARK[k]}${label ? esc(label) + " · " : ""}${WORD[k]}</span>`;

// fields that grow: a one-line value wraps instead of being cut (field-sizing where the browser has it; height by hand elsewhere)
const fit = (t) => { if (CSS.supports("field-sizing", "content")) return; t.style.height = "auto"; t.style.height = t.scrollHeight + "px"; };
export function grow(root = document) { root.querySelectorAll("textarea.k-grow").forEach(fit); }
document.addEventListener("input", (e) => { if (e.target.matches?.("textarea.k-grow")) fit(e.target); });
document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.matches?.("textarea.k-grow")) e.preventDefault(); }); // one line of meaning: Enter does not add a line
