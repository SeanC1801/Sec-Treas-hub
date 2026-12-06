// Proposes due dates from the day a person starts, so deadlines follow when the work really begins.
//
//   npm run schedule -- --who treasurer --start 2026-12-09 [--days mon-sat] [--hours 4] [--order T1,T5] [--apply]
//
// Without --apply it only SHOWS the dates. Claude runs --apply only after the person says yes.
// With --apply it writes each task's "- Due:" line and the "Deadlines approved:" line in the person's task file.
// Those changes go on the review branch (T0 or S0), and Sean's merge puts them on main. PROGRESS.md reads due dates from main only.
//
// How the dates are worked out:
//   - A "day" of estimate is about 4 hours of work: Claude writes the code quickly; most time goes into checking
//     (desktop, phone, console, the task log). Hours per day scale this: 2 hours a day means a 1-day task takes 2 working days.
//   - Tasks are done one after another, in this order: the review (T0/S0), urgent tasks of your own, T1, T2, T5, T6, T7, T8, T9, T3, T4,
//     then your other own tasks. Use --order to change it.
//   - A task marked "senior check" is due one day after the work is done (on the next working day), to leave time for the senior's answer.
//   - Only the days you can work count (default Monday to Saturday).
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { parseTaskFile } from "./lib/tasks.mjs";

const root = process.env.PROGRESS_ROOT || join(dirname(fileURLToPath(import.meta.url)), "..");
const SPECS = join(root, "SecTreas - Harness", "01_SPECS");
const PEOPLE = { treasurer: { file: "treasurer.md", name: "Nico", letter: "T", base: [1, 2, 5, 6, 7, 8, 9, 3, 4] },
                 secretary: { file: "secretary.md", name: "Ian", letter: "S", base: [1, 2, 5, 6, 7, 8, 9, 3, 4] } };
const LAST_DUE = "2026-12-29", FINAL_CHECK = "2026-12-30";
const HOURS_PER_DAY_OF_ESTIMATE = 4;

// ---- arguments
const argv = process.argv.slice(2), opt = {};
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith("--")) { const k = argv[i].slice(2); const nxt = argv[i + 1]; if (!nxt || nxt.startsWith("--")) opt[k] = true; else { opt[k] = nxt; i++; } }
const die = (m, code = 1) => { console.error("Problem: " + m); process.exit(code); };
const person = PEOPLE[opt.who]; if (!person) die('Add --who treasurer (Nico) or --who secretary (Ian).');
if (!/^\d{4}-\d{2}-\d{2}$/.test(opt.start || "")) die("Add --start YYYY-MM-DD: the day you will start working, like --start 2026-12-09.");
const hours = opt.hours === undefined ? 4 : Number(opt.hours);
if (!(hours > 0 && hours <= 12)) die("--hours must be between 1 and 12 (hours you can work on the hub in a working day).");
const capacity = hours / HOURS_PER_DAY_OF_ESTIMATE;

// ---- dates (local, no time zone shifts)
const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const WD = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const SHORT = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const nice = (s) => new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" }).format(parse(s));
const today = /^\d{4}-\d{2}-\d{2}$/.test(process.env.PROGRESS_TODAY || "") ? process.env.PROGRESS_TODAY : iso(new Date());

const dayList = (opt.days === undefined ? "mon-sat" : String(opt.days)).toLowerCase().split(",").flatMap((p) => {
  const r = p.trim().match(/^([a-z]{3})-([a-z]{3})$/);
  if (!r) return [p.trim()];
  const a = SHORT.indexOf(r[1]), b = SHORT.indexOf(r[2]); if (a < 0 || b < 0) return [p.trim()];
  const out = []; for (let i = a; ; i = (i + 1) % 7) { out.push(SHORT[i]); if (i === b) break; } return out;
});
const workDays = new Set(dayList.map((d) => SHORT.indexOf(d.slice(0, 3))));
if ([...workDays].some((n) => n < 0) || !workDays.size) die('--days must be like mon-sat or mon,wed,fri.');
const daysText = dayList.map((d) => d[0].toUpperCase() + d.slice(1, 3)).join(", ");

// ---- the tasks that still need scheduling
const filePath = join(SPECS, person.file);
const text = readFileSync(filePath, "utf8");
const { tasks } = parseTaskFile(text);
const open = [...tasks.values()].filter((t) => t.status.rank < 3);
for (const t of open) if (t.estimate == null) die(`${t.id} has no "- Estimate:" line (like "- Estimate: 1 day"). Add one, then run this again.`);
const num = (id) => Number(id.slice(1));
const order = [];
const push = (t) => { if (t && !order.includes(t)) order.push(t); };
if (opt.order) String(opt.order).split(",").forEach((id) => push(tasks.get(id.trim().toUpperCase())));
push(tasks.get(`${person.letter}0`));
open.filter((t) => num(t.id) >= 10 && t.urgent).sort((a, b) => num(a.id) - num(b.id)).forEach(push);
person.base.forEach((n) => push(tasks.get(`${person.letter}${n}`)));
open.filter((t) => num(t.id) >= 10).sort((a, b) => num(a.id) - num(b.id)).forEach(push);
const todo = order.filter((t) => t && t.status.rank < 3);

// ---- the calculation
let cur = parse(opt.start), used = 0;
const EPS = 1e-9;
const nextWorkDay = () => { do { cur = addDays(cur, 1); } while (!workDays.has(cur.getDay())); used = 0; };
if (!workDays.has(cur.getDay())) { cur = addDays(cur, -1); nextWorkDay(); }
const rows = [];
for (const t of todo) {
  let remaining = t.estimate, finish = null;
  while (remaining > EPS) {
    if (capacity - used <= EPS) { nextWorkDay(); continue; }
    const take = Math.min(capacity - used, remaining);
    used += take; remaining -= take; finish = iso(cur);
  }
  let due = finish;
  if (t.senior) { // one extra day for the senior's answer, and never a due date on a day the person does not work
    let d = addDays(parse(finish), 1);
    while (!workDays.has(d.getDay())) d = addDays(d, 1);
    due = iso(d);
  }
  rows.push({ t, finish, due });
}

// ---- show it
const last = rows.reduce((m, r) => (r.due > m ? r.due : m), "0000");
const fits = rows.every((r) => r.due <= LAST_DUE);
console.log(`\nSchedule for ${person.name}: start ${nice(opt.start)}, works ${daysText}, ${hours} hours a day (1 day of estimate = ${HOURS_PER_DAY_OF_ESTIMATE} hours)\n`);
console.log("Task | Title                                            | Estimate         | Due");
console.log("-----|--------------------------------------------------|------------------|-----------------");
for (const { t, due } of rows) console.log(`${t.id.padEnd(4)} | ${t.title.slice(0, 48).padEnd(48)} | ${(t.estimate + (t.estimate > 1 ? " days" : " day") + (t.senior ? " + senior" : "")).padEnd(16)} | ${nice(due)}`);
console.log(`\nLast due date: ${nice(last)}. The latest allowed is ${nice(LAST_DUE)}; the final check on the live hub is ${nice(FINAL_CHECK)}.`);
console.log(fits ? "FITS: everything is due before January." : "DOES NOT FIT: some tasks are due after the latest allowed date. Start earlier, work more hours or days, or tell Sean which tasks to drop.");

// ---- apply (only after the person said yes)
if (opt.apply) {
  if (!fits) die("Not applied: the schedule does not fit. Change the start day or hours, or ask Sean.", 3);
  let out = text;
  for (const { t, due } of rows) {
    const h = out.match(new RegExp(`^## ${t.id}\\. [^\\n]*\\n`, "m"));
    const from = h.index + h[0].length, nxt = out.slice(from).search(/^## /m), to = nxt < 0 ? out.length : from + nxt;
    const block = out.slice(from, to).replace(/^- Due:.*$/m, `- Due: ${due} (${WD[parse(due).getDay()]})`);
    out = out.slice(0, from) + block + out.slice(to);
  }
  const approvedLine = `Deadlines approved: ${person.name} on ${today}. Start ${opt.start}; works ${daysText}; ${hours} hours a day.`;
  out = /^Deadlines approved:.*$/m.test(out) ? out.replace(/^Deadlines approved:.*$/m, approvedLine) : out.replace(/^(Deadline:.*\n)/m, `$1${approvedLine}\n`);
  writeFileSync(filePath, out);
  console.log(`\nApplied: ${rows.length} due dates and the approval line were written to ${person.file}. Commit them on the review branch.`);
} else console.log("\nNothing was written. If the person approves, run the same command again with --apply.");
