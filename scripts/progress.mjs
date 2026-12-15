// Builds PROGRESS.md (repo root) from the task files in "SecTreas - Harness/01_SPECS/".
//
//   npm run progress                          preview: writes PROGRESS.preview.md (not committed)
//   node scripts/progress.mjs --branches --write   what the GitHub Action runs on main: reads main and
//                                                  every treasurer/* and secretary/* branch, writes PROGRESS.md
//
// It only reads what is written in the task files (Due, Status, From, Pull request lines),
// so the table never says more than the task files do.
//
// Status values:  not started | in progress | returned YYYY-MM-DD: <reason> | submitted YYYY-MM-DD | verified YYYY-MM-DD
// Only Sean writes "verified" (after checking the rubric). "verified" is ignored on branches.
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { parseTaskFile } from "./lib/tasks.mjs";

const root = process.env.PROGRESS_ROOT || join(dirname(fileURLToPath(import.meta.url)), "..");
const SPECS_REL = "SecTreas - Harness/01_SPECS";
const PEOPLE = [
  { file: "treasurer.md", who: "Nico", role: "Treasurer", prefix: "treasurer", letter: "T" },
  { file: "secretary.md", who: "Ian", role: "Secretary", prefix: "secretary", letter: "S" },
];
const USE_BRANCHES = process.argv.includes("--branches");
// Only the GitHub Action passes --write. Local runs write PROGRESS.preview.md (ignored by git),
// so a preview can never end up in an officer's commit.
const OUT = process.argv.includes("--write") ? "PROGRESS.md" : "PROGRESS.preview.md";

const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// PROGRESS_TODAY=YYYY-MM-DD previews another day (testing only). The Action sets TZ=Asia/Manila.
const today = /^\d{4}-\d{2}-\d{2}$/.test(process.env.PROGRESS_TODAY || "") ? process.env.PROGRESS_TODAY : iso(new Date());
const days = (a, b) => Math.round((new Date(b + "T00:00") - new Date(a + "T00:00")) / 86400000);
const nice = (s) => new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" }).format(new Date(s + "T00:00"));
const git = (...a) => execFileSync("git", a, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });

// Every pushed branch counts, whatever its name. A push means "please check this": the tasks it touches show as
// "Submitted" on the day of the last push, until Sean verifies or returns them. A branch belongs to a person when its
// name says treasurer/secretary or it changes that person's task file. The tasks it touches are: a task number in the
// branch name (treasurer/T1-...), task numbers in its commit messages ("T1: ..."), and tasks whose Status line it changed.
const MAIN_REF = "origin/main";
const branchRefs = () => { try { return git("for-each-ref", "--format=%(refname:short)", "refs/remotes/origin/").split("\n").filter((r) => r && r !== MAIN_REF && r !== "origin/HEAD" && r !== "origin"); } catch { return []; } };
const pushDay = (ref) => git("log", "-1", "--date=format-local:%Y-%m-%d", "--format=%cd", ref).trim(); // TZ=Asia/Manila in the Action
const unlinked = []; // pushed work that names no task, so Sean still sees it
function branchInfo(ref) {
  let base; try { base = git("merge-base", MAIN_REF, ref).trim(); } catch { return null; }
  const files = git("diff", "--name-only", base, ref).split("\n").filter(Boolean);
  if (!files.length) return null; // nothing new on this branch
  const msgs = git("log", "--format=%s%n%b", `${base}..${ref}`);
  const last = git("log", "-1", "--format=%s", ref).trim();
  return { base, files, msgs, last, day: pushDay(ref), branch: ref.replace(/^origin\//, "") };
}
const INFO = USE_BRANCHES ? new Map(branchRefs().map((r) => [r, branchInfo(r)]).filter(([, i]) => i)) : new Map();

function readPerson(p) {
  const main = parseTaskFile(readFileSync(join(root, SPECS_REL, p.file), "utf8"));
  if (!USE_BRANCHES) return { ...p, ...main };
  const fileRel = `${SPECS_REL}/${p.file}`;
  for (const [ref, info] of INFO) {
    const nameSays = new RegExp(`^${p.prefix}\\b`, "i").test(info.branch);
    const otherSays = PEOPLE.some((o) => o !== p && new RegExp(`^${o.prefix}\\b`, "i").test(info.branch));
    if (!nameSays && (otherSays || !info.files.includes(fileRel))) continue; // not this person's branch
    info.owner = p.who;
    let b = { tasks: new Map() };
    try { b = parseTaskFile(git("show", `${ref}:${fileRel}`)); } catch {}
    const before = (() => { try { return parseTaskFile(git("show", `${info.base}:${fileRel}`)).tasks; } catch { return new Map(); } })();
    const touched = new Set();
    for (const m of (info.branch.match(new RegExp(`\\b${p.letter}\\d+\\b`, "gi")) || [])) touched.add(m.toUpperCase());
    for (const m of (info.msgs.match(new RegExp(`\\b${p.letter}\\d+\\b`, "g")) || [])) touched.add(m);
    for (const t of b.tasks.values()) { const o = before.get(t.id); if (t.status.key !== "none" && (!o || o.status.label !== t.status.label || o.status.date !== t.status.date)) touched.add(t.id); }
    // tasks added on the branch show up (with no due date until the review is merged)
    for (const t of b.tasks.values()) if (!main.tasks.has(t.id)) main.tasks.set(t.id, { ...t, due: null, status: t.status.key === "verified" ? { ...t.status, key: "submitted", rank: 3, label: "Submitted" } : t.status, source: info.branch });
    let linked = 0;
    for (const id of touched) {
      const m = main.tasks.get(id); if (!m) continue; linked++;
      if (m.status.key === "verified") continue; // only Sean verifies, on main
      const bt = b.tasks.get(id);
      if (m.status.key === "dropped" || (bt && bt.status.key === "dropped")) continue; // dropped tasks stay dropped
      if (m.status.key === "returned" && m.status.date && m.status.date >= info.day) continue; // returned after this push: wait for the next push
      if (m.status.key === "submitted" && m.source !== "main" && m.status.date && m.status.date >= info.day) continue; // a later push already counted
      // a Status line on the branch that already says "submitted <date>" keeps that date (never later than the push)
      const day = bt && bt.status.key === "submitted" && bt.status.date && bt.status.date <= info.day ? bt.status.date : info.day;
      main.tasks.set(id, { ...m, status: { key: "submitted", rank: 3, date: day, label: "Submitted" }, pr: (bt && bt.pr) || m.pr, source: info.branch });
    }
    if (!linked) unlinked.push(info);
  }
  return { ...p, ...main };
}
const effDue = (t) => t.due || null;
const dueCell = (t) => (t.due ? nice(t.due) : "Not set (not approved yet)");
const isLate = (t) => t.due && t.status.rank < 3 && t.due < today;
function leftCell(t) {
  const d = t.due;
  if (t.status.key === "verified") return "Done";
  if (t.status.key === "dropped") return "Not needed";
  if (t.status.key === "submitted") return t.status.date && d && t.status.date > d ? `Submitted ${days(d, t.status.date)} day(s) late` : "Waiting for Sean";
  if (!d) return "Waiting for approval";
  const n = days(today, d);
  return n < 0 ? `**Late by ${-n} day${n === -1 ? "" : "s"}**` : n === 0 ? "**Due today**" : `${n} day${n === 1 ? "" : "s"}`;
}
const statusCell = (s) => (s.key === "returned" || s.key === "dropped" ? `${s.label}${s.reason ? `: ${s.reason}` : ""}` : s.label);
const cell = (v) => String(v ?? "").replace(/\|/g, "/");

const people = PEOPLE.map(readPerson);
let md = `# Progress\n\nGenerated on ${today} by \`npm run progress${USE_BRANCHES ? " -- --branches" : ""}\`, from the task files in \`${SPECS_REL}/\`${USE_BRANCHES ? " on main and on every pushed branch" : ""}. Do not edit this file by hand: it is rebuilt automatically.\n\n`;
md += `Deadline: everything is finished before January 2027 (last due date Tue, Dec 29, final check Wed, Dec 30). Each person's due dates are calculated from the day they start and approved by them; they are read from main only. Details: [timeline.md](SecTreas%20-%20Harness/01_SPECS/timeline.md).\n\n`;
md += `A task is **finished only when Sean has verified it** against the [rubric](SecTreas%20-%20Harness/00_CORE/rubric.md). "Submitted" means the work was pushed and is waiting for Sean: every push marks the tasks it touches as submitted on that day.\n\n`;
md += `## Summary\n\n| Who | Deadlines approved | Verified | Submitted (waiting for Sean) | Tasks left | Late | Next due |\n|---|---|---|---|---|---|---|\n`;
for (const p of people) {
  const all = [...p.tasks.values()].filter((t) => t.status.key !== "dropped"); // dropped tasks don't count
  const verified = all.filter((t) => t.status.key === "verified").length;
  const submitted = all.filter((t) => t.status.key === "submitted").length;
  const open = all.filter((t) => t.status.rank < 3).sort((a, b) => (effDue(a) || "9").localeCompare(effDue(b) || "9"));
  const late = open.filter(isLate).length;
  const next = open[0];
  const appDate = (p.approved.text.match(/on (\d{4}-\d{2}-\d{2})/) || [])[1];
  const approvedCell = p.approved.ok ? `Yes${appDate ? ` (${nice(appDate)})` : ""}` : "Not yet";
  const nextCell = !open.length ? "All done" : !p.approved.ok ? "Waiting for start day and approval" : next ? cell(`${next.id} ${next.title}: ${dueCell(next)}`) : "All submitted";
  md += `| ${p.who} (${p.role}) | ${approvedCell} | ${verified} of ${all.length} | ${submitted} | ${all.length - verified} | ${late} | ${nextCell} |\n`;
}
for (const p of people) {
  md += `\n## ${p.who} (${p.role})\n\nTask file: [${p.file}](SecTreas%20-%20Harness/01_SPECS/${p.file})\n\n| Task | Title | Estimate | Due | Status | Days left | Submitted | Verified | From | Pull request | Read from |\n|---|---|---|---|---|---|---|---|---|---|---|\n`;
  const rows = [...p.tasks.values()].sort((a, b) => (effDue(a) || "9").localeCompare(effDue(b) || "9") || a.id.localeCompare(b.id, undefined, { numeric: true }));
  for (const t of rows) {
    md += `| ${t.id} | ${cell(t.title)} | ${t.estimate ? t.estimate + (t.estimate > 1 ? " days" : " day") : ""} | ${cell(dueCell(t))} | ${cell(statusCell(t.status))} | ${leftCell(t)} | ${t.status.key === "submitted" && t.status.date ? nice(t.status.date) : ""} | ${t.status.key === "verified" && t.status.date ? nice(t.status.date) : ""} | ${cell(t.from)} | ${cell(t.pr)} | ${t.source} |\n`;
  }
}
// pushed work that names no task (or no person): listed so nothing pushed goes unseen
for (const [, info] of INFO) if (!info.owner && !unlinked.includes(info)) unlinked.push(info);
if (USE_BRANCHES) {
  md += `\n## Pushed work not linked to a task\n\n`;
  md += unlinked.length
    ? `These branches have new work, but no task number in the branch name, the commit messages or a Status line. Sean checks them by hand; the officer's Claude can link them by adding a task (like T10) and naming it in the commit message.\n\n| Branch | Whose | Last push | Last commit | Files changed |\n|---|---|---|---|---|\n` + unlinked.map((i) => `| ${cell(i.branch)} | ${i.owner || "Unknown"} | ${nice(i.day)} | ${cell(i.last)} | ${i.files.length} |`).join("\n") + "\n"
    : `None. Every pushed branch is linked to a task.\n`;
}
md += `\n## How this file is made\n\n- Each row comes from a task heading (like \`## T1. ...\`) and its \`- Due:\`, \`- Estimate:\`, \`- Status:\`, \`- From:\` and \`- Pull request:\` lines. Due dates and the \`Deadlines approved:\` line are read from main only, so they count once Sean has merged the person's review.\n- A GitHub Action rebuilds it after every push to any branch, after every merge, and every hour. Each push marks the tasks it touches as "Submitted" on the day of the push ("Read from" shows the branch): a task number in the branch name, task numbers in commit messages, or a changed Status line. "Verified" only counts from main, and a task Sean returned counts as submitted again only after a newer push.\n- "Days left" is counted from the day the file was generated, in Manila time.\n`;
writeFileSync(join(root, OUT), md);

// The Action (--write) also refreshes the "Progress" block in README.md, between the PROGRESS markers.
let readmeNote = "";
if (OUT === "PROGRESS.md") {
  const readmePath = join(root, "README.md");
  let readme = ""; try { readme = readFileSync(readmePath, "utf8"); } catch {}
  const START = "<!-- PROGRESS:START -->", END = "<!-- PROGRESS:END -->";
  const a = readme.indexOf(START), b = readme.indexOf(END);
  if (a !== -1 && b > a) {
    const body = md.slice(md.indexOf("## Summary"), md.indexOf("\n## How this file is made")).trim().replace(/^## /gm, "### ");
    const block = `${START}\n_Updated ${today}. A task is finished only when Sean has verified it against the [rubric](SecTreas%20-%20Harness/00_CORE/rubric.md)._\n\n${body}\n${END}`;
    writeFileSync(readmePath, readme.slice(0, a) + block + readme.slice(b + END.length));
    readmeNote = " and README.md";
  }
}
console.log(`${OUT}${readmeNote} written (${people.map((p) => `${p.who}: ${p.tasks.size} tasks`).join(", ")}${USE_BRANCHES ? ", branches read" : ""}).`);
