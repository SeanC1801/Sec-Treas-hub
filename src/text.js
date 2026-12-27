// Text and dates, shared by every screen.
// esc(): anything a person typed goes through it before it is put in HTML, in the text and inside quotes alike.
// scripts/safe-check.mjs types HTML into every saved field and fails if any of it runs.
const HTML = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => HTML[c]);

// a date format is slow to make and quick to use, so each one is made once: dtf("en-PH", { month: "short" }).format(date)
const made = new Map();
export function dtf(locale, how) {
  const k = locale + JSON.stringify(how); let f = made.get(k);
  if (!f) made.set(k, (f = new Intl.DateTimeFormat(locale, how)));
  return f;
}
