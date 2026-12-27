// Long lists, a part at a time: the first 60 rows are drawn at once and the next ones just before they scroll into view.
// The heading's count is the whole list's, and a list of 60 or fewer is drawn exactly as before.
// When the server is connected, grow() is where the next page of a list gets asked for (docs/backend-readiness.md).
const STEP = 60;
const shown = new Map(), lists = new Map(); // by the list's name: how many rows are drawn; its items and how to draw one
let watcher = null;

const more = (name) => `<li class="rows-more" data-rows="${name}" aria-hidden="true"></li>`;
export function rows(name, items, draw) {
  const n = Math.max(shown.get(name) || 0, STEP); lists.set(name, { items, draw });
  return items.slice(0, n).map(draw).join("") + (items.length > n ? more(name) : "");
}
function grow(mark) {
  const name = mark.dataset.rows, { items, draw } = lists.get(name), from = Math.max(shown.get(name) || 0, STEP), to = from + STEP;
  shown.set(name, to); mark.insertAdjacentHTML("beforebegin", items.slice(from, to).map(draw).join(""));
  if (to >= items.length) mark.remove();
}
// after a screen is drawn. around(f): what the drawing of more rows has to happen inside of
export function watchRows(scroller, around) {
  watcher?.disconnect(); const marks = scroller.querySelectorAll("[data-rows]"); if (!marks.length) return;
  watcher = new IntersectionObserver((seen) => seen.forEach((s) => {
    if (!s.isIntersecting || !s.target.isConnected) return;
    around(() => grow(s.target)); watcher.unobserve(s.target); if (s.target.isConnected) watcher.observe(s.target); // asks again: it may still be in view
  }), { root: scroller, rootMargin: "1200px 0px" });
  marks.forEach((m) => watcher.observe(m));
}
// the row someone is coming back to, however far down it is
export function findRow(selector, around) {
  for (;;) { const el = document.querySelector(selector), mark = document.querySelector("[data-rows]"); if (el || !mark) return el; around(() => grow(mark)); }
}
export const forgetRows = () => shown.clear();
