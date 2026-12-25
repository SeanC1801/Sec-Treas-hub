// Secretary · Certificates. Front-end draft: saved on this device.
// Flow: Details → Names → Preview & print. One design for every type, copied
// from "Certificate Facilitators GA.pdf": A4 landscape, the chapter artwork
// (public/assets/cert-bg.jpg, text removed), Libre Baskerville in #1800AD.
// When it’s ready, the Secretary sends the batch to the AUF-ACM Chair, who approves it (src/review.js).
import { TR } from "./prototype.js";
import { me, workRole } from "./session.js";
import { DEMO, DEMO_MARK } from "./mode.js";
import { landStamp } from "./moments.js";
import { SEC_CHAIN, sendSec, secUpgrade, secLabel, secCls, secNote, secReturned, secDock, CHAIR, longDate } from "./review.js";

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const ORG = TR.ORG;
const KEY = "sectreas:certs:v1";

export const TYPES = {
  facilitator: { label: "Facilitator", title: ["CERTIFICATE OF", "RECOGNITION"],
    reason: (ev) => `In grateful recognition of their invaluable service as Facilitator of the ${ev} of the AUF-ACM Student Chapter. Their commitment to open dialogue and collaborative governance reflects the chapter's spirit of leadership, teamwork, and service to the computing community.` },
  participation: { label: "Participation", title: ["CERTIFICATE OF", "PARTICIPATION"],
    reason: (ev) => `In recognition of their active participation in the ${ev} of the AUF-ACM Student Chapter. Their enthusiasm and willingness to learn reflect the chapter's spirit of growth, collaboration, and service to the computing community.` },
  winner: { label: "Winner", title: ["CERTIFICATE OF", "ACHIEVEMENT"],
    reason: (ev) => `In recognition of their outstanding performance, placing {award} in the ${ev} of the AUF-ACM Student Chapter. Their skill and dedication reflect the chapter's spirit of excellence, creativity, and service to the computing community.` },
};

/* ---------------- data ---------------- */
const SAMPLE = () => ({
  id: "c-ga-fac", type: "facilitator", event: "General Assembly", date: "2026-10-06", venue: "EYA-CLI Building Angeles University Foundation, Angeles City, Philippines",
  reason: TYPES.facilitator.reason("General Assembly"), reasonEdited: false,
  names: "JUAN DELA CRUZ\nMARIA SANTOS\nJOSE REYES\nANA GARCIA\nMIGUEL BAUTISTA", // fictional (Dec 22)
  left: { name: "LAUREN KAILEY FRANCISCO", title: "AUF-ACM CHAIR" },
  right: { name: "MS. MELISSA M. PANTIG, MCS", title: "AUF-ACM ADVISER" },
  updated: Date.parse("2026-10-06T09:00:00"),
});
const blank = () => ({
  id: "c" + Date.now().toString(36), type: "participation", event: "", date: (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })(),
  venue: "EYA-CLI Building Angeles University Foundation, Angeles City, Philippines", reason: TYPES.participation.reason("[event]"), reasonEdited: false, names: "",
  left: { name: String(ORG.president).toUpperCase(), title: "AUF-ACM CHAIR" },
  right: { name: "MS. " + String(ORG.adviser).toUpperCase() + ", MCS", title: "AUF-ACM ADVISER" },
  updated: Date.now(), preparedBy: workRole() === "secretary" ? me().name : null,
  stage: 0, log: [], review: null, marks: null, submitted: null,
});
let DB = load();
function load() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(KEY) || "null"); } catch {}
  if (!(d && d.v === 1)) d = { v: 1, list: DEMO ? [SAMPLE()] : [], cur: null, step: "list", at: 0 };
  d.list.forEach((c) => secUpgrade(c, c.id === "c-ga-fac")); // the sample batch was given in October, so it counts as approved
  return d;
}
let saveT;
function save(touch = true) {
  const c = cur(); if (c && touch) c.updated = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch {}
  const b = $("#certSave"); if (b) { b.classList.add("saving"); b.querySelector(".t").textContent = "Saving…"; clearTimeout(saveT); saveT = setTimeout(() => { b.classList.remove("saving"); b.querySelector(".t").textContent = "Saved"; }, 600); }
}
const cur = () => DB.list.find((c) => c.id === DB.cur) || null;
export const certList = () => DB.list;
export const saveCerts = () => save(false);

/* ---------------- names: one per line; "Name — 1st Place" for winners ---------------- */
function people(c) {
  const seen = new Map(), out = [];
  String(c.names || "").split("\n").forEach((raw, i) => {
    const line = raw.trim(); if (!line) return;
    const m = line.split(/\s+[—–-]\s+|\t/);
    // names always print in capitals, like the chapter's certificates; the Names box keeps what was typed
    const name = m[0].trim().replace(/\s+/g, " ").toLocaleUpperCase("en-PH"), award = (m[1] || "").trim(), k = name.toLowerCase();
    const dup = seen.has(k); seen.set(k, true);
    out.push({ name, award, dup, line: i + 1 });
  });
  return out;
}
// names listed more than once: which ones, and how many extra lines
function repeats(P) { const names = [...new Set(P.filter((p) => p.dup).map((p) => p.name))]; return { names, extra: P.filter((p) => p.dup).length }; }
// keeps the first line of each name (as typed) and drops the repeats; blank lines go too
function withoutRepeats(text) { const seen = new Set(); return String(text || "").split("\n").filter((raw) => { const line = raw.trim(); if (!line) return false; const k = line.split(/\s+[—–-]\s+|\t/)[0].trim().replace(/\s+/g, " ").toLocaleUpperCase("en-PH").toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).join("\n"); }
// a batch prints only when every name fits and each name is listed once
const blockers = (P) => ({ long: P.filter((p) => tooLong(p.name)), reps: repeats(P) });
const MAX_NAME_PT = 34, MIN_NAME_PT = 22; // the name line is 640pt wide on a 842pt page
let ctx;
function namePt(name) {
  ctx = ctx || document.createElement("canvas").getContext("2d");
  ctx.font = `700 ${MAX_NAME_PT}px "Libre Baskerville", Georgia, serif`;
  const w = ctx.measureText(name).width;
  return Math.max(MIN_NAME_PT, Math.min(MAX_NAME_PT, (MAX_NAME_PT * 640) / Math.max(w, 1)));
}
const widthAt = (name, pt) => { namePt(name); ctx.font = `700 ${pt}px "Libre Baskerville", Georgia, serif`; return ctx.measureText(name).width; };
// a name too wide for one line at the smallest size wraps onto two lines (never cut off);
// only a name too long even for two lines is an error, and the batch can't print until it's shortened
const twoLines = (name) => widthAt(name, MIN_NAME_PT) > 640;
const tooLong = (name) => {
  if (!twoLines(name)) return false;
  const words = name.split(" "); let best = Infinity; // the most balanced break into two lines
  for (let i = 1; i < words.length; i++) best = Math.min(best, Math.max(widthAt(words.slice(0, i).join(" "), MIN_NAME_PT), widthAt(words.slice(i).join(" "), MIN_NAME_PT)));
  return best > 640;
};

/* ---------------- the certificate ---------------- */
const ord = (n) => { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + "<sup>" + (s[(v - 20) % 10] || s[v] || s[0]) + "</sup>"; };
function givenLine(c) {
  if (!c.date) return "";
  const d = new Date(c.date + "T00:00");
  const month = new Intl.DateTimeFormat("en-US", { month: "long" }).format(d);
  return `<span data-rv="c.date">Given this ${ord(d.getDate())} of ${month}, ${d.getFullYear()}</span> at <span data-rv="c.venue">${esc(c.venue)}</span>.`;
}
function reasonHTML(c, award) {
  let h = esc(c.reason.replace("{award}", award || "{award}"));
  const bold = [c.event, "AUF-ACM Student Chapter", award].filter((x) => x && x.trim());
  for (const b of bold) h = h.split(esc(b)).join(`<b>${esc(b)}</b>`);
  return h;
}
function certHTML(c, p) {
  const T = TYPES[c.type];
  const pt = namePt(p.name), two = twoLines(p.name);
  return `<div class="cpg">${DEMO_MARK}<div class="c-in">
    <div class="c-title" data-rv="c:type"><span>${T.title[0]}</span><span>${T.title[1]}</span></div>
    <div class="c-to">is presented to</div>
    <div class="c-name${two ? " two" : ""}" style="font-size:calc(100cqi*${pt.toFixed(2)}/842.25)" data-rv="nm:${p.line}.name">${esc(p.name)}</div>
    <div class="c-body"><p data-rv="c.reason">${reasonHTML(c, p.award)}</p><p>${givenLine(c)}</p></div>
    <div class="c-sig l"><b data-rv="c.left.name">${esc(c.left.name)}</b><span data-rv="c.left.title">${esc(c.left.title)}</span></div>
    <div class="c-sig r"><b data-rv="c.right.name">${esc(c.right.name)}</b><span data-rv="c.right.title">${esc(c.right.title)}</span></div>
  </div></div>`;
}


/* ---------------- the review screen (src/review.js): the AUF-ACM Chair checks the batch ---------------- */
// a name's path is its line in the Names box ("nm:3" is line 3), so it stays put while other lines change
export const curCerts = () => (DB.step === "list" ? null : cur()?.id) || null; // the batch on screen (src/hub.js)
export function certsReview(id, { onEdit, isOwner, onClose }) {
  const c = DB.list.find((x) => x.id === id);
  const raw = () => String(c.names || "").split("\n");
  const at = (n) => people(c).find((p) => p.line === n);
  const setRaw = (n, v) => { const R = raw(); if (v === null) R.splice(n - 1, 1); else R[n - 1] = v; c.names = R.join("\n"); };
  const C = { event: ["Event", "text", true], date: ["Given on", "date", true], venue: ["Given at", "text", true], reason: ["Why it’s given", "long", true],
    "left.name": ["Left signatory", "text", true], "left.title": ["Left signatory, title", "text"], "right.name": ["Right signatory", "text", true], "right.title": ["Right signatory, title", "text"] };
  return {
    ...SEC_CHAIN, kind: "ct", type: "Certificates", st: c, isOwner, onEdit, onClose,
    names: { "c:type": `Certificate type (${TYPES[c.type].label})` },
    title: () => batchTitle(c),
    paper() {
      const P = people(c), award = c.type === "winner";
      return `<div class="cpaper">${P.length ? certHTML(c, P[0]) : ""}</div>
        <div class="rv-names"><h3>Names in this batch (${P.length})</h3><p>Each name prints on its own certificate, like the one above. Tap a name to correct its spelling or remove it.</p>
        <ol>${P.map((p) => `<li><span data-rv="nm:${p.line}.name">${esc(p.name)}</span>${award ? ` — <span data-rv="nm:${p.line}.award">${esc(p.award) || "no place yet"}</span>` : ""}</li>`).join("")}</ol></div>`;
    },
    field(path) {
      if (path.startsWith("c.")) {
        const k = path.slice(2), F = C[k]; if (!F) return null;
        const [a, b] = k.split(".");
        return { name: F[0], type: F[1], required: F[2], get: () => (b ? c[a][b] : c[a]) ?? "",
          set: (v) => { if (b) c[a][b] = v; else c[a] = v; if (a === "event" && !c.reasonEdited) c.reason = TYPES[c.type].reason(v || "[event]"); if (a === "reason") c.reasonEdited = true; } };
      }
      const m = /^nm:(\d+)\.(name|award)$/.exec(path); if (!m) return null;
      const n = +m[1], p = at(n); if (!p) return null;
      return m[2] === "name"
        ? { name: `Name on line ${n}`, type: "text", required: true, get: () => at(n).name, set: (v) => setRaw(n, at(n).award ? `${v} — ${at(n).award}` : v) }
        : { name: `Place for ${p.name}`, type: "text", get: () => at(n).award, set: (v) => setRaw(n, v ? `${at(n).name} — ${v}` : at(n).name) };
    },
    line(path) {
      const m = /^nm:(\d+)$/.exec(path); if (!m) return null;
      const n = +m[1], p = at(n); if (!p) return null;
      return { index: n, name: `Name “${p.name}”`, get: () => at(n).name, remove: () => setRaw(n, null) };
    },
    show: (path, v) => (path === "c.date" ? longDate(v) : String(v ?? "")),
    canSend: () => sendProblem(c),
    send: () => sendSec(c),
    save: () => save(false),
    refresh: () => { if (document.querySelector("#device").dataset.view === "cert") render(); },
  };
}
// why a batch can't go to the Chair yet ("" when it can)
function sendProblem(c) {
  if (!stepDone(c, "details")) return "Add the event, date and venue first";
  const P = people(c); if (!P.length) return "Add names first";
  const B = blockers(P);
  if (B.reps.extra) return "Remove the repeated names first";
  if (B.long.length) return "Shorten the names that are too long first";
  return "";
}

/* ---------------- flow UI ---------------- */
const STEPS = [["details", "Details"], ["names", "Names"], ["review", "Preview & print"]];
const root = $("#cert");
const dShort = (d) => (d ? new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", year: "numeric" }).format(new Date(d + "T00:00")) : "No date");
const batchTitle = (c) => `${TYPES[c.type].label} · ${c.event || "Untitled event"}`;

export function openCerts(id) { DB.back = id ? "hub" : null; DB.cur = id || null; DB.step = id ? "review" : "list"; DB.at = 0; save(false); render(); root.scrollTop = 0; }
export const showCerts = () => render();
// start a batch from an event: the event, its date and its id come in
export function newBatch(pre) {
  const n = { ...blank(), ...pre }; n.reason = TYPES[n.type].reason(n.event || "[event]");
  DB.list.unshift(n); DB.cur = n.id; DB.back = "hub"; DB.step = "details"; DB.at = 0; save(); render(); root.scrollTop = 0;
}
function go(step) { DB.step = step; save(false); render(); root.scrollTop = 0; $("#certMain h2")?.focus({ preventScroll: true }); }

function stepDone(c, k) {
  if (!c) return false;
  if (k === "details") return !!(c.event.trim() && c.date && c.venue.trim());
  if (k === "names") return people(c).length > 0;
  return false;
}
function render() {
  const c = cur(), list = DB.step === "list" || !c;
  root.dataset.list = list; dispatchEvent(new CustomEvent("hub:where")); // the sidebar follows (src/hub.js)
  const idx = STEPS.findIndex((s) => s[0] === DB.step);
  const title = list ? "Certificates" : batchTitle(c);
  const n = c ? people(c).length : 0;
  const tabs = list ? "" : `<nav class="tabs" aria-label="Steps"><div><ol>${STEPS.map(([k, l], i) => `<li><button class="stepbtn" type="button" data-cgo="${k}"${i === idx ? ' aria-current="step"' : ""} data-done="${stepDone(c, k)}">${l === "Preview & print" ? "Preview" : l}</button></li>`).join("")}</ol></div></nav>`;
  const rail = list
    ? `<div class="kicker">Secretary</div><h1>Certificates</h1><p class="rail-p">A batch of certificates from one list of names, in the chapter’s design.</p>`
    : `<div class="kicker">Certificates · ${secLabel(c)}</div><h1>${esc(c.event || "Untitled event")}</h1>
       <dl><dt>Given</dt><dd>${esc(dShort(c.date))}</dd><dt>Names</dt><dd id="cRailN">${n}</dd></dl>
       <ol class="steps">${STEPS.map(([k, l], i) => `<li><button class="rstep" type="button" data-cgo="${k}"${i === idx ? ' aria-current="step"' : ""}><span class="n">${i + 1}</span><span class="lb">${l}</span><span class="mark">${stepDone(c, k) ? '<span class="ok">Done</span>' : i === idx ? '<span class="now">In progress</span>' : ""}</span></button></li>`).join("")}</ol>`;
  root.innerHTML = `
    <header class="topbar surf"><div class="tb-row"><button class="icon-btn" type="button" data-cclose aria-label="Close. Your certificates are saved"><svg class="i"><use href="#i-x"/></svg></button>
      <div class="tb-t"><div class="tb-title">${esc(title)}</div><div class="tb-sub">${list ? "Secretary" : `Certificates · ${n} ${n === 1 ? "name" : "names"}`}</div></div>
      ${list ? "" : `<span data-cmslot="short"></span>`}<span class="save" id="certSave" role="status" aria-live="polite"><span class="dot" aria-hidden="true"></span><span class="t">Saved</span></span></div>${tabs}</header>
    <div class="layout"><aside class="rail">${rail}${list ? "" : `<span data-cmslot></span>`}<div class="closeline"><button class="textbtn" type="button" data-cclose>Close</button></div></aside>
      <main class="main" id="certMain">${list ? listView() : note(c) + (DB.step !== "review" && c.stage >= 1 ? `<fieldset class="m-locked" disabled>${{ details: detailsView, names: namesView }[DB.step](c)}</fieldset>` : { details: detailsView, names: namesView, review: reviewView }[DB.step](c))}</main></div>
    <div class="dock-wrap"><div class="dock surf">${dockView(c, list)}</div></div>`;
  root.querySelectorAll("textarea.grow-ta").forEach(grow);
  // the first look after the Chair approved it: the stamp in the note lands (src/moments.js)
  const ok = root.querySelector(".m-lock.ok"); if (ok && c) landStamp("ct:" + c.id, +ok.dataset.at, ok.querySelector(".lock-stamp"), ok);
}
// a batch with the Chair, or approved, is locked: nothing changes until it's unsent or goes back to draft
const note = (c) => secNote(c, "This batch", { review: "data-creview", unsend: 'id="cUnsend"', unlock: 'id="cUnlock"' });
function dockView(c, list) {
  if (list) return `<span style="flex:1"></span><button class="key" type="button" id="cNew">New batch<svg class="i"><use href="#i-arrow"/></svg></button>`;
  const P = people(c);
  if (DB.step === "review")
    return secDock(c, "c", P.length ? `${Math.min(DB.at, P.length - 1) + 1} of ${P.length} · A4` : "No names")
      .replace(/(id="cPrint")/, `$1${P.length && !blockers(P).long.length && !blockers(P).reps.extra ? "" : ' aria-disabled="true"'}`).replace(/Print<\/button>/, `Print all ${P.length || ""}</button>`);
  const i = STEPS.findIndex((s) => s[0] === DB.step), nx = STEPS[i + 1];
  return `<div class="tot"><div class="l">Next</div><div class="s">${nx[1]}</div></div><button class="key" type="button" data-cgo="${nx[0]}">Continue<svg class="i"><use href="#i-arrow"/></svg></button>`;
}
function listView() {
  const rows = DB.list.slice().sort((a, b) => b.updated - a.updated).map((c) => `<li class="hrow"><button class="go" type="button" data-copen="${c.id}"><span><span class="nm">${esc(c.event || "Untitled event")}</span><span class="mt">${TYPES[c.type].label} · ${esc(dShort(c.date))} · ${people(c).length} names</span></span></button><span class="stbtn ${secCls(c)}" style="text-decoration:none;cursor:default">${secLabel(c)}</span></li>`).join("");
  return `<section class="sheet"><div class="sheet-h"><h2>Batches</h2><p class="lede">One batch is one event and one type. Tap one to print it again.</p></div><ul class="rows">${rows || '<li><p class="empty">No batches yet.</p></li>'}</ul></section>`;
}
function detailsView(c) {
  const types = Object.entries(TYPES).map(([k, t]) => `<button type="button" class="tagbtn" role="radio" aria-checked="${c.type === k}" data-ctype="${k}">${t.label}</button>`).join("");
  return `<section class="sheet sheet-pad"><h2 tabindex="-1">Certificate details</h2><p class="lede">Every certificate in this batch shares these.</p>
    <div class="fields"><div class="field"><span class="lab" id="ctL">Type</span><div class="tags" role="radiogroup" aria-labelledby="ctL">${types}</div></div>
      <div class="field"><label for="cEv">Event</label><input class="line-in" id="cEv" data-cf="event" autocomplete="off" placeholder="e.g. General Assembly" value="${esc(c.event)}"></div>
      <div class="two"><div class="field"><label for="cDate">Given on</label><input class="line-in" id="cDate" type="date" data-cf="date" value="${esc(c.date)}"></div>
      <div class="field"><label for="cVen">Given at</label><input class="line-in" id="cVen" data-cf="venue" autocomplete="off" value="${esc(c.venue)}"></div></div>
      <div class="field"><label for="cWhy">Why it’s given</label><textarea class="line-in grow-ta" id="cWhy" data-cf="reason" rows="3">${esc(c.reason)}</textarea>
        <p class="lede fhelp">${c.type === "winner" ? "{award} becomes each winner’s place from the names list. " : ""}The event and the chapter name print in bold.${c.reasonEdited ? ` <button class="textbtn" type="button" id="cWhyReset" style="margin:0;padding:0">Use the standard wording</button>` : ""}</p></div></div></section>
  <section class="sheet sheet-pad"><h2>Signed by</h2><p class="lede">From Settings. Change them here for this batch only.</p>
    <div class="fields"><div class="two"><div class="field"><label for="cLn">Left</label><input class="line-in" id="cLn" data-cs="left.name" autocomplete="off" value="${esc(c.left.name)}"></div>
      <div class="field"><label for="cLt">Left title</label><input class="line-in" id="cLt" data-cs="left.title" autocomplete="off" value="${esc(c.left.title)}"></div></div>
      <div class="two"><div class="field"><label for="cRn">Right</label><input class="line-in" id="cRn" data-cs="right.name" autocomplete="off" value="${esc(c.right.name)}"></div>
      <div class="field"><label for="cRt">Right title</label><input class="line-in" id="cRt" data-cs="right.title" autocomplete="off" value="${esc(c.right.title)}"></div></div></div>
    <div class="m-foot"><span></span><button class="textbtn danger" type="button" id="cDel"><svg class="i"><use href="#i-trash"/></svg>Delete this batch</button></div></section>`;
}
function namesView(c) {
  const P = people(c), bad = P.filter((p) => !p.dup && tooLong(p.name)), R = repeats(P);
  const hint = c.type === "winner" ? "One per line, with the place after a dash: “Juan Dela Cruz — 1st Place”." : "One per line. Paste straight from a sheet or the attendance list.";
  const rep = R.extra ? `<li class="c-rep"><span><b>${R.names.length === 1 ? "1 name is" : R.names.length + " names are"} repeated</b> (${R.extra} extra ${R.extra === 1 ? "line" : "lines"}): ${R.names.map(esc).join(", ")}. The batch can’t print until each name is listed once.</span><button class="ghost sm" type="button" id="cDedup">Remove repeats</button></li>` : "";
  const flags = bad.length || R.extra ? `<ul class="c-flags">${rep}${bad.map((p) => `<li>Line ${p.line}: <b>${esc(p.name)}</b> is too long, even on two lines. Shorten the middle name or use an initial. The batch can’t print until it fits.</li>`).join("")}</ul>` : "";
  const shrunk = P.filter((p) => !p.dup && namePt(p.name) < MAX_NAME_PT - 0.5 && !twoLines(p.name)).length;
  const wrapped = P.filter((p) => twoLines(p.name) && !tooLong(p.name)).length;
  return `<section class="sheet sheet-pad"><h2 tabindex="-1">Names <span class="opt">(${P.length})</span></h2><p class="lede">${hint}</p>
    <div class="fields"><div class="field"><label for="cNames" class="sr">Names</label><textarea class="line-in grow-ta c-names" id="cNames" data-cf="names" rows="6" placeholder="${c.type === "winner" ? "e.g. Juan Dela Cruz — 1st Place" : "e.g. Juan Dela Cruz"}">${esc(c.names)}</textarea></div></div>
    <div id="cFlags">${flags}${shrunk ? `<p class="lede fhelp">${shrunk} long ${shrunk === 1 ? "name is" : "names are"} set a little smaller so ${shrunk === 1 ? "it fits" : "they fit"} on one line.</p>` : ""}${wrapped ? `<p class="lede fhelp">${wrapped} very long ${wrapped === 1 ? "name prints" : "names print"} on two lines.</p>` : ""}</div></section>`;
}
function reviewView(c) {
  const P = people(c);
  if (!P.length) return `<h2 class="sr" tabindex="-1">Preview</h2><section class="sheet sheet-pad"><h2>No names yet</h2><p class="lede">Add names to see the certificates.</p><button class="ghost" type="button" data-cgo="names" style="margin-top:var(--s4)">Add names</button></section>`;
  DB.at = Math.min(DB.at || 0, P.length - 1);
  const p = P[DB.at];
  return `<h2 class="sr" tabindex="-1">Preview and print</h2><div class="cpaper" aria-label="Certificate for ${esc(p.name)}">${certHTML(c, p)}</div>
    <div class="c-flip"><button class="ghost sm" type="button" id="cPrev" aria-label="Previous name">←</button><span><b>${esc(p.name)}</b>${p.dup ? ' <span class="c-warn">Repeated. Remove it in Names</span>' : ""}${tooLong(p.name) ? ' <span class="c-warn">Too long to fit. Shorten it in Names</span>' : ""}</span><button class="ghost sm" type="button" id="cNext" aria-label="Next name">→</button></div>
    <p class="hint">A4 landscape. Print all saves one PDF with a page per name.</p>`;
}

/* ---------------- events ---------------- */
function grow(t) { t.style.height = "auto"; t.style.height = t.scrollHeight + 2 + "px"; }
root.addEventListener("input", (e) => {
  const c = cur(), t = e.target; if (!c) return;
  if (t.matches("textarea.grow-ta")) grow(t);
  if (t.dataset.cf) {
    const f = t.dataset.cf; c[f] = t.value;
    if (f === "event" && !c.reasonEdited) { c.reason = TYPES[c.type].reason(c.event || "[event]"); const w = $("#cWhy"); if (w) { w.value = c.reason; grow(w); } }
    if (f === "reason") c.reasonEdited = true;
    save();
    if (f === "names") { const P = people(c); $("#cFlags").outerHTML = `<div id="cFlags">${namesView(c).split('<div id="cFlags">')[1].split("</section>")[0]}`; $(".sheet h2 .opt", root).textContent = `(${P.length})`; const rn = $("#cRailN"); if (rn) rn.textContent = P.length; $(".tb-sub", root).textContent = `Certificates · ${P.length} ${P.length === 1 ? "name" : "names"}`; }
    if (f === "event") $(".tb-title", root).textContent = batchTitle(c);
    return;
  }
  if (t.dataset.cs) { const [side, k] = t.dataset.cs.split("."); c[side][k] = t.value; save(); }
});
root.addEventListener("click", (e) => {
  const c = cur(), q = (s) => e.target.closest(s);
  if (q("[data-cclose]")) {
    if (DB.step !== "list" && !DB.back) { DB.step = "list"; DB.cur = null; save(false); render(); TR.toast("Saved. Back to your batches"); }
    else { DB.back = null; DB.step = "list"; DB.cur = null; save(false); dispatchEvent(new CustomEvent("hub:home")); }
    return;
  }
  const g = q("[data-cgo]"); if (g) { go(g.dataset.cgo); return; }
  const o = q("[data-copen]"); if (o) { DB.back = null; DB.cur = o.dataset.copen; DB.at = 0; go("review"); return; }
  if (q("#cNew")) { DB.back = null; const n = blank(); DB.list.unshift(n); DB.cur = n.id; go("details"); return; }
  if (!c) return;
  const ty = q("[data-ctype]");
  if (ty) { c.type = ty.dataset.ctype; if (!c.reasonEdited) c.reason = TYPES[c.type].reason(c.event || "[event]"); save(); render(); return; }
  if (q("#cWhyReset")) { c.reason = TYPES[c.type].reason(c.event || "[event]"); c.reasonEdited = false; save(); render(); return; }
  if (q("#cDel")) {
    const i = DB.list.indexOf(c); DB.list.splice(i, 1); DB.cur = null; DB.step = "list"; save(); render();
    TR.toast("Batch deleted", () => { DB.list.splice(i, 0, c); DB.cur = c.id; DB.step = "details"; save(); render(); });
    return;
  }
  if (q("#cDedup")) {
    const was = c.names, n = repeats(people(c)).extra; c.names = withoutRepeats(was); DB.at = 0; save(); render(); $("#cNames")?.focus();
    TR.toast(`Removed ${n} repeated ${n === 1 ? "line" : "lines"}`, () => { c.names = was; save(); render(); });
    return;
  }
  if (q("#cSend")) { const why = sendProblem(c); if (why) { TR.toast(why); go(stepDone(c, "details") ? "names" : "details"); return; } sendSec(c); save(); render(); TR.toast(`Sent to the ${CHAIR}`); return; }
  if (q("#cUnsend")) { c.stage = 0; c.submitted = null; c.review = c.marks = null; TR.logStage(c, 0, "Unsent"); save(); render(); TR.toast("Unsent. It’s back to draft"); return; }
  if (q("#cUnlock")) { c.stage = 0; c.submitted = null; c.review = c.marks = null; TR.logStage(c, 0, "Back to draft"); save(); render(); TR.toast("Back to draft. Send it to the Chair again when it’s ready"); return; }
  if (q("[data-creview]")) { dispatchEvent(new CustomEvent("hub:review", { detail: "ct:" + c.id })); return; }
  if (q("#cPrev")) { if (!DB.at) { TR.toast("This is the first name"); return; } DB.at = Math.max(0, DB.at - 1); save(false); render(); $("#cPrev")?.focus(); return; }
  if (q("#cNext")) { if (DB.at >= people(cur()).length - 1) { TR.toast("This is the last name"); return; } DB.at = DB.at + 1; save(false); render(); $("#cNext")?.focus(); return; }
  if (q("#cPrint")) {
    const P = people(c); if (!P.length) { TR.toast("Add names first"); return; }
    const B = blockers(P);
    if (B.reps.extra) { TR.toast(`${B.reps.names.length === 1 ? "1 name is" : B.reps.names.length + " names are"} repeated. Remove the repeats in Names first`); DB.at = P.findIndex((p) => p.dup); render(); return; }
    const bad = B.long; if (bad.length) { TR.toast(`${bad.length === 1 ? "1 name is" : bad.length + " names are"} too long to fit. Shorten ${bad.length === 1 ? "it" : "them"} in Names first`); DB.at = P.indexOf(bad[0]); render(); return; }
    $("#printArea").innerHTML = `<div class="cpaper cprint">${P.map((p) => certHTML(c, p)).join("")}</div>`;
    $("#pageSize").textContent = "@page{size:297mm 210mm;margin:0}";
    window.print();
  }
});
root.addEventListener("keydown", (e) => {
  if (DB.step !== "review" || e.target.matches("input,textarea")) return;
  if (e.key === "ArrowRight") $("#cNext")?.click();
  if (e.key === "ArrowLeft") $("#cPrev")?.click();
});
