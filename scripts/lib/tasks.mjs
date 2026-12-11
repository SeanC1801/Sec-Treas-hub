// Reads the harness task files. Shared by progress.mjs, check-harness.mjs and schedule.mjs.

export function parseStatus(raw) {
  const s = (raw || "").trim().toLowerCase();
  const date = (s.match(/(\d{4}-\d{2}-\d{2})/) || [])[1] || null;
  if (s.startsWith("verified")) return { key: "verified", rank: 4, date, label: "Verified" };
  if (/^(submitted|done|finished|complete)/.test(s)) return { key: "submitted", rank: 3, date, label: "Submitted" };
  // "dropped 2026-12-10: reason". Sean's call: the task no longer counts, and pushes don't reopen it
  if (s.startsWith("dropped")) return { key: "dropped", rank: 5, date, label: "Dropped", reason: (raw.split(":").slice(1).join(":") || "").trim() };
  if (s.startsWith("returned")) return { key: "returned", rank: 1, date, label: "Returned", reason: (raw.split(":").slice(1).join(":") || "").trim() };
  if (s.startsWith("in progress")) return { key: "progress", rank: 1, date: null, label: "In progress" };
  return { key: "none", rank: 0, date: null, label: "Not started" };
}

// "- Estimate: 1 day", "0.5 day", "2 days, senior check"  ->  { days: 2, senior: true }
export function parseEstimate(raw) {
  const m = String(raw || "").match(/(\d+(?:\.\d+)?)\s*day/i);
  return { days: m ? Number(m[1]) : null, senior: /senior/i.test(raw || "") };
}

export function parseTaskFile(text) {
  // "Deadlines approved: not yet ..." until the person approves a schedule; then "Deadlines approved: Nico on 2026-12-09. ..."
  const am = text.match(/^Deadlines approved:\s*(.*)$/m);
  const approvedText = am ? am[1].trim() : "";
  const approved = { ok: !!am && !/^not yet/i.test(approvedText), text: approvedText };
  const tasks = new Map();
  const heads = [...text.matchAll(/^## ([TS]\d+)\. (.+)$/gm)];
  heads.forEach((h, i) => {
    const body = text.slice(h.index, i + 1 < heads.length ? heads[i + 1].index : text.length).split(/^## (?![TS]\d)/m)[0];
    const line = (k) => (body.match(new RegExp(`^- ${k}:\\s*(.*)$`, "m")) || [, ""])[1].trim();
    const est = parseEstimate(line("Estimate"));
    tasks.set(h[1], {
      id: h[1], title: h[2].trim(),
      due: (line("Due").match(/^(\d{4}-\d{2}-\d{2})/) || [])[1] || null,
      estimate: est.days, senior: est.senior, urgent: /^urgent/i.test(line("Priority")),
      status: parseStatus(line("Status")), from: line("From"), pr: line("Pull request"), source: "main",
    });
  });
  return { tasks, approved };
}
