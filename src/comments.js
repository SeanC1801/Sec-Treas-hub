// The Chair's comments on a document: on a piece of its text, or on the document as a whole.
// Demo only: they are kept in this browser, and who may see them is decided here, on screen. A real rule needs the server.
// Private to two people: the Chair, and the officer in charge of that document (the one it says prepared it).
// Every screen reads comments through commentsFor() and openCount(), so there is one rule and no way around it in the interface.
// A comment never touches the document: not its text, not its stage, not its history.
import { DEMO } from "./mode.js";
import { me, getSession, workRole } from "./session.js";

const KEY = "sectreas:comments:v1";
const load = () => { try { const d = JSON.parse(localStorage.getItem(KEY) || "null"); if (d && d.v === 1 && Array.isArray(d.list)) return d.list; } catch {} return []; };
let LIST = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, list: LIST })); } catch {} };

// d: a document of the hub's list (key, kind, prep)
export const ownerRole = (d) => (d.kind === "mn" || d.kind === "ct" ? "secretary" : "treasurer");
export const mayComment = () => DEMO && !!getSession() && me().role === "president";
export const inCharge = (d) => DEMO && !!d && !!getSession() && workRole() === ownerRole(d) && me().name === d.prep;
export const maySee = (d) => !!d && (mayComment() || inCharge(d));

export const commentsFor = (d) => (maySee(d) ? LIST.filter((c) => c.key === d.key).sort((a, b) => a.at - b.at) : []);
export const hasComments = (d) => commentsFor(d).length > 0;
export const openCount = (d) => commentsFor(d).filter((c) => !c.done).length;
export function addComment(d, text, anchor) {
  if (!mayComment() || !text.trim()) return null;
  const c = { id: "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), key: d.key, by: me().name, at: Date.now(), text: text.trim(), anchor: anchor || null, done: null };
  LIST.push(c); save(); return c;
}
export function resolveComment(d, id, on) { const c = commentsFor(d).find((x) => x.id === id); if (c) { c.done = on ? { by: me().name, at: Date.now() } : null; save(); } return c; }
export function removeComment(d, id) { if (!mayComment()) return null; const c = commentsFor(d).find((x) => x.id === id); if (c) { LIST = LIST.filter((x) => x !== c); save(); } return c; }
export function restoreComment(c) { if (!mayComment()) return; LIST.push(c); save(); }

/* ---------------- where a comment sits in the text ----------------
   The paper is redrawn all the time, so a comment remembers words, not elements: the passage, where it started, and the text on both
   sides. If the words are no longer there, the comment says so and never jumps to a passage that only looks the same. */
const NOT_TEXT = ".demo-mark,.bstamp,.rv-num,.rv-new,.sr,[aria-hidden='true'],style,script,svg";
const textNodes = (root) => { const out = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (w.nextNode()) if (!w.currentNode.parentElement.closest(NOT_TEXT)) out.push(w.currentNode); return out; };
const BLOCK = "p,li,td,th,h1,h2,h3,div,section";
// as a person reads it: a space between two cells or two lines, and no layout gaps
const readable = (parts) => { let s = "", last = null; for (const [n, t] of parts) { const b = n.parentElement.closest(BLOCK); if (last && b !== last) s += " "; s += t; last = b; } return s.replace(/\s+/g, " "); };
function cut(nodes, from, to) { const out = []; let at = 0; for (const n of nodes) { const a = Math.max(from - at, 0), b = Math.min(to - at, n.data.length); if (b > a) out.push([n, n.data.slice(a, b), a, b]); at += n.data.length; } return out; }

// a Range inside the paper → what the comment remembers (null when no words are selected)
export function anchorOf(root, range) {
  const nodes = textNodes(root), all = nodes.map((n) => n.data).join("");
  let at = 0, from = -1, to = -1;
  for (const n of nodes) {
    if (range.intersectsNode(n)) {
      const a = n === range.startContainer ? range.startOffset : 0, b = n === range.endContainer ? range.endOffset : n.data.length;
      if (b > a) { if (from < 0) from = at + a; to = at + b; }
    }
    at += n.data.length;
  }
  if (from < 0) return null;
  while (from < to && /\s/.test(all[from])) from++;
  while (to > from && /\s/.test(all[to - 1])) to--;
  if (to <= from) return null;
  // the words on both sides, whole, with a space where the next cell or line begins
  const L = cut(nodes, Math.max(0, from - 64), from), M = cut(nodes, from, to), R = cut(nodes, to, to + 64), blk = (x) => x?.[0].parentElement.closest(BLOCK);
  const before = readable(L).replace(from > 64 ? /^\S*\s/ : /^\s+/, "") + (L.length && blk(L.at(-1)) !== blk(M[0]) ? " " : ""), after = (R.length && blk(R[0]) !== blk(M.at(-1)) ? " " : "") + readable(R).replace(to + 64 < all.length ? /\s\S*$/ : /\s+$/, "");
  return { from, quote: all.slice(from, to), pre: all.slice(Math.max(0, from - 48), from), post: all.slice(to, to + 48), say: readable(M).trim(),
    before: before.replace(/ +/g, " "), after: after.replace(/ +/g, " ") };
}
const tail = (a, b) => { let n = 0; while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++; return n; };
const head = (a, b) => { let n = 0; while (n < a.length && n < b.length && a[n] === b[n]) n++; return n; };
function find(all, a) {
  let best = -1, score = -1;
  for (let i = all.indexOf(a.quote); i >= 0; i = all.indexOf(a.quote, i + 1)) {
    const p = tail(all.slice(Math.max(0, i - 48), i), a.pre), q = head(all.slice(i + a.quote.length, i + a.quote.length + 48), a.post);
    // the text around it has to agree on one side at least, or the passage has to be long enough to be itself
    const sure = p >= Math.min(8, a.pre.length) && a.pre.length > 0 || q >= Math.min(8, a.post.length) && a.post.length > 0 || a.quote.length >= 24;
    const s = p + q - Math.min(Math.abs(i - a.from) / 1000, 1);
    if (sure && s > score) { best = i; score = s; }
  }
  return best;
}
// mark one comment's passage on the paper; false when its words are not there any more
export function paint(root, id, anchor, cls = "") {
  const nodes = textNodes(root), i = find(nodes.map((n) => n.data).join(""), anchor); if (i < 0) return false;
  for (const [n, , a, b] of cut(nodes, i, i + anchor.quote.length)) {
    if (!n.data.slice(a, b).trim()) continue; // the gaps between table cells
    const r = document.createRange(), m = document.createElement("mark");
    m.className = "cm-hl" + (cls ? " " + cls : ""); m.dataset.cm = id; r.setStart(n, a); r.setEnd(n, b); r.surroundContents(m);
  }
  return true;
}
