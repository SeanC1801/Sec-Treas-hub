// The hub shell around the Treasurer flows: Sign in, Events, Templates and guides,
// Settings and the approval path panel. Front-end draft only: everything is
// kept on this device until the backend exists (see docs/design/UX_MAP.md).
import { ORIGINALS, logoHTML } from "./logo.js";
import { DEMO, resetDemo } from "./mode.js";
import { TR } from "./prototype.js";
import { inbox, listRow, inboxHTML, openReview, brReview, lrReview, CHAIR, secLabel, secCls } from "./review.js";
import { ROLES, getSession, setSession, me, TEST_NAMES, testUser, isTester, workRole } from "./session.js";
import { openMail } from "./mail.js";
import { commentsFor, maySee, mayComment, openCount, hasComments, ownerRole } from "./comments.js";
import { sideBody, before as sideBefore, after as sideAfter, drawTabs, pageIn } from "./side.js";
import { startMessages, canWrite, draftOpen, closeDraft, inboxMessages, messagesFor, waitingMessages, urgentRefs, urgentStrip } from "./messages.js";
import { minutesList, openMinutes, showMinutes, newMinutes, minutesReview, saveMinutes, curMinutes } from "./minutes.js";
import { certList, openCerts, showCerts, newBatch, certsReview, saveCerts, curCerts, TYPES as CERT_TYPES } from "./certs.js";
import { PHOTOS, loadPhotos, addPhoto, dropPhoto, keepPhoto } from "./photos.js";
import { feel, setSound, setVolume, setMotion, sfx } from "./feel.js";
import { KEYS, load, save, onFull } from "./store.js";
import { rows as inParts, watchRows, findRow, forgetRows } from "./rows.js";
import { segs } from "./glass.js";
import { segs as ksegs, esc as kesc, mark as kmark, grow as kgrow } from "./kit.js";
import { eventList, eventById, addEvent, updateEvent, removeEvent, restoreEvent, sameEvent, meetingText, namesOf, lrDue, brDue } from "./events.js";
import { esc, dtf } from "./text.js";

const $ = (s) => document.querySelector(s);
const nf = new Intl.NumberFormat("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const peso = (n) => "₱" + nf.format(Number(n) || 0);
const dShort = (d) => (d ? dtf("en-PH", { month: "short", day: "numeric", year: "numeric" }).format(new Date(d.length === 10 ? d + "T00:00" : d)) : "");
const when = (t) => dtf("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(t));
const { S, L, LRS, REQS, ORG, STAGE } = TR;
const device = $("#device");

/* ---------------- logos: AUF College of Computer Studies + AUF-ACM ---------------- */
document.querySelectorAll(".hd-mark").forEach((a) => a.insertAdjacentHTML("afterbegin", logoHTML("light"))); // the pale top bar

/* ---------------- UI state (per viewer convenience) ---------------- */
const ui = Object.assign({ view: "hub", tab: "events", q: "", filter: "all", type: "all" }, load(KEYS.ui) || {});
delete ui.lens; // the test user's view is part of who is signed in now (src/session.js)
function keep() { save(KEYS.ui, ui); }

/* ---------------- Settings: officers and signatories (editable, on this device) ---------------- */
const ORG0 = JSON.parse(JSON.stringify(ORG));
(function loadOrg() {
  const o = load(KEYS.org);
  if (o && o.v === 1) {
    ORG.to = o.to; ORG.through = o.through; ORG.president = o.president; ORG.treasurer = o.treasurer; ORG.adviser = o.adviser; ORG.officers = o.officers;
    if (o.treasurers) ORG.treasurers = o.treasurers; if (o.secretaries) ORG.secretaries = o.secretaries;
  }
})();
function saveOrg() {
  save(KEYS.org, { v: 1, to: ORG.to, through: ORG.through, president: ORG.president, treasurer: ORG.treasurer, adviser: ORG.adviser, officers: ORG.officers, treasurers: ORG.treasurers, secretaries: ORG.secretaries });
}


/* ---------------- documents ---------------- */
// Drawing a screen asks for the same lists over and over, once or more for every event. While one screen is being drawn nothing
// changes a record, so each list is made once and shared until the drawing ends. Outside a drawing every call looks again.
let once = null;
const drawing = (f) => { if (once) return f(); once = {}; try { return f(); } finally { once = null; } };
const kept = (k, make) => (once ? (once[k] ??= make()) : make());
// the Adviser sees a Budget Request or Liquidation Report only once the Chair has signed it (stage 2 on)
const notYetTheirs = (st) => me().role === "adviser" && st.stage < 2;
// stage: 0 Draft · 1 With the Chair · 2 With Adviser · 3 With CSC · 4 Approved
const NEXT = { 1: "president", 2: "adviser", 3: "treasurer" }; // who moves it forward (CSC stages recorded by the Treasurer)
const lastLog = (st) => (st.log && st.log.length ? st.log[st.log.length - 1] : null);
const lastAt = (st) => (st && st.log && st.log.length ? st.log[st.log.length - 1].at : 0);
const isReturned = (st) => st.stage === 0 && /^Returned/.test(lastLog(st)?.note || "");

function lrState(id) {
  if (L.req && L.req.id === id) return L;
  if (!LRS[id]) { const e = TR.evData(id); LRS[id] = { items: e.items, budget: [], uid: e.items.length, stage: 0, submitted: null, log: [] }; }
  return LRS[id];
}
const docs = () => kept("docs", allDocs);
function allDocs() {
  const out = [];
  for (const ev of TR.brList()) {
    const b = TR.brState(ev), e = eventById(ev), sum = b.items.reduce((a, i) => a + (Number(i.amt) || 0), 0);
    if (notYetTheirs(b)) continue;
    out.push({
      key: "br:" + ev, kind: "br", ev, title: b.d.name || (e && e.name) || "Untitled budget request", type: "Budget request",
      meta: [b.d.date ? dShort(b.d.date) : "No date yet", b.items.length ? peso(sum) : "No lines yet"].join(" · "), prep: TR.prep(b),
      at: b.updated || lastAt(b) || Date.now(), st: () => TR.brState(ev), open: () => openBR(ev),
    });
  }
  for (const r of REQS.filter((x) => x.ok)) {
    const e = TR.evData(r.id), A = TR.evAllot(r), T = e.items.reduce((a, b) => a + TR.lTot(b), 0);
    if (notYetTheirs(e)) continue;
    out.push({
      key: "lr:" + r.id, kind: "lr", id: r.id, title: r.short || r.name, type: "Liquidation report",
      meta: A == null ? `${e.items.length ? peso(T) + " so far" : "Not started"} · budget not approved yet` : e.items.length ? `${peso(T)} of ${peso(A)}` : `Not started · ${peso(A)} allotted`, prep: TR.prep(lrState(r.id)),
      at: (LRS[r.id] || (L.req && L.req.id === r.id ? L : {})).updated || lastAt(lrState(r.id)) || Date.parse((r.date || "2026-10-15") + "T12:00"),
      st: () => lrState(r.id), open: () => { TR.BACK.hub = true; openFlow("liq", r.id); },
    });
  }
  for (const r of REQS.filter((x) => x.ok && !x.fromBR && !x.provisional)) {
    out.push({
      key: "bp:" + r.id, kind: "bp", id: r.id, title: r.short || r.name, type: "Budget request", past: true,
      meta: `Approved${r.approved ? " " + r.approved : ""} · ${peso(TR.reqTot(r))}`, prep: TR.prep(null),
      at: Date.parse("2026-09-18T12:00"), st: () => ({ stage: 4, log: [], submitted: null }), open: () => openPast(r.id),
    });
  }
  for (const m of minutesList()) {
    out.push({
      key: "mn:" + m.id, kind: "mn", id: m.id, title: `Meeting, ${m.date ? dShort(m.date) : "no date"}`, type: "Minutes",
      meta: `${m.location || "No location"} · ${m.present.length} present`, prep: m.preparedBy || ORG.secretaries[0],
      at: m.updated || Date.parse(m.date + "T12:00"), st: () => m, save: saveMinutes, open: () => { setView("sec"); openMinutes(m.id); },
    });
  }
  for (const c of certList()) {
    const n = String(c.names || "").split("\n").filter((x) => x.trim()).length;
    out.push({
      key: "ct:" + c.id, kind: "ct", id: c.id, title: c.event || "Untitled event", type: "Certificates",
      meta: `${CERT_TYPES[c.type].label} · ${n} ${n === 1 ? "name" : "names"}`, prep: c.preparedBy || ORG.secretaries[0],
      at: c.updated || Date.parse(c.date + "T12:00"), st: () => c, save: saveCerts, open: () => { setView("cert"); openCerts(c.id); },
    });
  }
  return out;
}
const doc = (key) => (once ? kept("byKey", () => new Map(docs().map((d) => [d.key, d]))).get(key) : docs().find((d) => d.key === key));
const stageOf = (d) => d.st().stage;
// the Secretary's documents (Minutes, Certificates) go to the AUF-ACM Chair only: Draft → With the Chair → Approved
const isSec = (d) => d.kind === "mn" || d.kind === "ct";
function statusLabel(d) { if (d.label) return d.label; const st = d.st(); return isSec(d) ? secLabel(st) : isReturned(st) ? "Returned" : STAGE[st.stage].b; }
const statusCls = (d) => (isSec(d) ? secCls(d.st()) : isReturned(d.st()) ? "ret" : "s" + stageOf(d));
const saveDoc = (d) => (d.save ? d.save() : TR.saved());
// who moves it on next, and whose document it is (the one who fixes it when it comes back)
const nextRole = (d) => (isSec(d) ? (stageOf(d) === 1 ? "president" : null) : NEXT[stageOf(d)]);
const ownerNow = (d) => lensRole() === ownerRole(d);
const ownerName = (d) => (isSec(d) ? "Secretary" : "Treasurer");
// signed (or approved) with changes: it waits for its owner to confirm before anything else happens
const toConfirm = (st) => st.review?.kind === "confirm";
const needsMe = (d) => !d.past && ((nextRole(d) === lensRole() && !toConfirm(d.st())) || (ownerNow(d) && (isReturned(d.st()) || toConfirm(d.st()))));
// Budget Requests, Minutes and Certificates open on the review screen: for a signer whose turn it is, and for the owner while there are marks
const reviewable = (d) => !!d && (d.kind === "br" || isSec(d)) && (ownerNow(d) ? !!d.st().review : signerRole() && needsMe(d));
function review(d, start) {
  const from = device.dataset.view; // opened from inside Minutes or Certificates: closing goes back there
  const onClose = from === "sec" ? () => showMinutes() : from === "cert" ? () => showCerts() : null;
  const o = { isOwner: () => ownerNow(d), onClose };
  const A = adapterOf(d, o); if (A) openReview(A, start);
}
function adapterOf(d, o) {
  const A = d.kind === "br" ? brReview(d.ev, { ...o, onEdit: () => { openBR(d.ev); TR.go("review", { force: true, instant: true, noFocus: true }); } })
    : d.kind === "bp" ? brReview(null, { ...o, past: d.id })
      : d.kind === "lr" ? lrReview(d.id, o)
        : d.kind === "mn" ? minutesReview(d.id, { ...o, onEdit: () => { setView("sec"); openMinutes(d.id); } })
          : d.kind === "ct" ? certsReview(d.id, { ...o, onEdit: () => { setView("cert"); openCerts(d.id); } }) : null;
  return A && Object.assign(A, { doc: d });
}
/* ---- the Chair's comments (src/comments.js): the same paper, with its comments beside it, for every kind of document ----
   Whoever is due to mark the paper gets the marking screen, which has the comments too; otherwise it is only for reading. */
function openComments(key) {
  const d = doc(key); if (!maySee(d)) return;
  if (reviewable(d)) return review(d, { comments: true });
  const from = document.activeElement?.closest?.("[data-comments]")?.dataset.comments;
  const onClose = () => { if (device.dataset.view === "hub") renderHub(); else renderChrome(); fillSlots(); [...document.querySelectorAll(`[data-comments="${from}"]`)].find((b) => b.offsetParent)?.focus(); };
  openReview(adapterOf(d, { isOwner: () => ownerNow(d), onClose }), { read: true, comments: true });
}
// the document on screen, whatever opened it
function openKey() {
  const v = device.dataset.view;
  if (v === "sec") return curMinutes() && "mn:" + curMinutes();
  if (v === "cert") return curCerts() && "ct:" + curCerts();
  if (v !== "flow" || device.classList.contains("trk")) return null;
  if (TR.area() === "liq") return L.req ? "lr:" + L.req.id : null;
  return !S.ev ? null : S.past ? "bp:" + String(S.ev).replace(/^past:/, "") : "br:" + S.ev;
}
// the Comments button inside a document: always for the Chair, and for the officer in charge once there is a comment
function commentsBtn(d, cls = "", short = false) {
  if (!maySee(d)) return "";
  const n = openCount(d), any = mayComment() || hasComments(d); if (!any) return "";
  return `<button class="ghost sm cm-btn ${cls}" type="button" data-comments="${esc(d.key)}" aria-label="Comments, ${n} open"><svg class="i" aria-hidden="true"><use href="#i-comment"/></svg>${short ? "" : "Comments"}${n ? `<span class="cm-c-n">${n}</span>` : ""}</button>`;
}
const fillSlots = () => drawing(() => { const k = getSession() ? openKey() : null, d = k ? doc(k) : null; document.querySelectorAll("[data-cmslot]").forEach((s) => { s.innerHTML = d ? commentsBtn(d, "", s.dataset.cmslot === "short") : ""; }); });
document.addEventListener("click", (e) => { const b = e.target.closest("[data-comments]"); if (b) { closePath(); openComments(b.dataset.comments); } });
addEventListener("hub:review", (e) => { const d = doc(e.detail); if (d) review(d); });

/* ---------------- views ---------------- */
function setView(v) {
  ui.view = v; keep();
  device.dataset.view = v;
  device.dataset.role = me().role;
  if (v === "hub") renderHub(); else if (v !== "signin") renderChrome();
  if (v === "signin") renderSignin();
  if (v === "sec") showMinutes();
  if (v === "cert") showCerts();
}
addEventListener("hub:home", () => setView("hub"));
const backLabel = () => { if (ui.tab === "br") TR.BACK.label = "Budget Requests"; }; // where "Back to …" goes
function openBR(ev, pre) { backLabel(); TR.openBR(ev, pre); openFlow("req"); }
function openFlow(area, lrId) {
  setView("flow");
  if (area === "liq") {
    TR.setArea("liq", { force: true });
    if (lrId) { const st = lrState(lrId); TR.openEvent(lrId); if (st.stage > 0) TR.go("done", { force: true, instant: true, noFocus: true }); }
  } else {
    TR.setArea("req", { force: true });
  }
}
addEventListener("hub:close", () => { const past = TR.S.past; TR.BACK.label = null; setView("hub"); TR.toast(past ? "You’re back at the hub" : "Saved. You’re back at the hub"); });
// an approved budget request from before the hub opens as its paper, stamped, not as a card that only says Approved (Dec 21)
function openPast(id) { backLabel(); TR.openPastBR(id); openFlow("req"); TR.go("done", { force: true, instant: true, noFocus: true }); }
$("#apphead .hd-mark")?.addEventListener("click", (e) => { e.preventDefault(); setView("hub"); });

/* ---------------- hub chrome: the sidebar and the phone tabs (Events is the landing page) ---------------- */
const ALL_TABS = [["events", "Events", "i-cal"], ["inbox", "Inbox", "i-inbox"], ["tracker", "Budget Tracker", "i-sheet"], ["profile", "Settings", "i-sliders"]]; // "profile" is only the saved key; the page is Settings
const trackerOK = () => trackerView() || (!signerRole() && lensRole() !== "secretary"); // the Budget Tracker is the Treasurer's to work in, and the Chair's to look at
const trackerView = () => me().role === "president"; // the Chair: the same figures and documents, view only, to show to the faculty
// every officer has an Inbox: the Treasurer's documents, the Secretary's, and the signers' (src/review.js)
const inboxRole = () => (signerRole() ? me().role : lensRole() === "secretary" ? "secretary" : "treasurer");
// for an officer: their documents with a comment still open (the Chair sees the same as "Comments still open")
const commented = () => (mayComment() ? [] : docs().filter((d) => openCount(d)));
const waitingCount = () => myInbox().count + waitingMessages() + commented().length;
const myInbox = () => inbox(docs(), inboxRole(), isReturned);
const tabsNow = () => ALL_TABS.filter((t) => t[0] !== "tracker" || trackerOK());
const signerRole = () => me().role === "president" || me().role === "adviser";
// each side's own documents, in the sidebar for whoever works as that role. kind: a hub page ("tab") or a list screen ("tool")
const DOC_NAV = {
  treasurer: [["br", "Budget Requests", "i-request", "tab"], ["lr", "Liquidation Reports", "i-receipt", "tool"]],
  secretary: [["minutes", "Minutes", "i-doc", "tool"], ["certs", "Certificates", "i-cert", "tool"]],
};
const docNav = () => (signerRole() ? [] : DOC_NAV[lensRole()] || []); // the Chair and the Adviser open documents from the Inbox
const roleWord = () => (lensRole() === "secretary" ? "Secretary" : "Treasurer");
// where the person is, whatever opened it: a hub page, one of the list screens, or a document of that kind
function whereNow() {
  const v = device.dataset.view;
  const k = v === "flow" ? (device.dataset.folder === "liq" ? "lr" : "br") : v === "sec" ? "minutes" : v === "cert" ? "certs" : ui.tab;
  const isDoc = v === "flow" ? !device.classList.contains("trk") : v === "sec" ? $("#sec").dataset.list !== "true" : v === "cert" ? $("#cert").dataset.list !== "true" : false;
  return { k: v === "hub" || docNav().some((d) => d[0] === k) ? k : ui.tab, isDoc, out: v !== "hub" };
}
// beside a document the sidebar is a narrow rail; beside a list it keeps the width you chose, when there is room
const WIDE = 1364; // in the app's own px: a window about 1350 wide
const sideMinNow = (w) => !!ui.sideMin || w.isDoc || (w.out && device.clientWidth < WIDE);
let chromeKey = "", sideHTML = "", sideWas = null, tabsHTML = "";
const chromeNow = () => { const w = whereNow(); return [w.k, w.isDoc, w.out, sideMinNow(w)].join(); };
// the demo's test user moves between the four views from here; beside the narrow sidebar each is one letter
const VIEWS = [["treasurer", "Treasurer"], ["secretary", "Secretary"], ["president", "Chair"], ["adviser", "Adviser"]];
const viewSwitch = () => (!isTester() ? "" : `<div class="side-view"><span class="lbl side-view-l" aria-hidden="true">Demo view</span><div class="k-seg" role="radiogroup" aria-label="Demo view">${VIEWS.map(([k, l]) => `<button type="button" role="radio" data-lens="${k}" aria-checked="${me().role === k}" tabindex="${me().role === k ? 0 : -1}" aria-label="${l}" title="${l}"><span class="lbl">${l}</span><span class="ini" aria-hidden="true">${l[0]}</span></button>`).join("")}</div></div>`);
function changeView(role) {
  if (!isTester() || !TEST_NAMES[role] || role === me().role) return;
  closeDraft(); setSession(testUser(role)); // a message half written belongs to the view it was written in
  goTab(ui.tab); $(`#side [data-lens="${role}"]`)?.focus({ preventScroll: true }); TR.toast(`Now viewing as the ${VIEWS.find((v) => v[0] === role)[1]}`);
}
/* the sidebar: brand, the shared pages, the role's own documents, then guides, settings and you */
const renderChrome = () => drawing(drawChrome);
function drawChrome() {
  if (ui.tab === "library") ui.tab = "events"; // Library is now part of Events
  const pages = [...tabsNow().map((t) => t[0]), "guides", ...docNav().filter((d) => d[3] === "tab").map((d) => d[0])];
  if (!pages.includes(ui.tab)) ui.tab = "events";
  const u = me(), where = whereNow(), min = sideMinNow(where);
  chromeKey = chromeNow();
  const cur = (k) => (k === where.k ? ' aria-current="page"' : "");
  const waiting = waitingCount();
  const initials = u.name.replace(/^(Ms\.|Mr\.)\s*/, "").split(/\s+/).filter((w) => /^[A-Z]/.test(w)).map((w) => w[0]).slice(0, 2).join("");
  const item = ([k, l, i, kind = "tab"]) => `<button type="button" data-${kind}="${k}"${cur(k)}${min ? ` aria-label="${l}${k === "inbox" && waiting ? `, ${waiting} waiting` : ""}"` : ""}><span class="nav-ic"><svg class="i" aria-hidden="true"><use href="#${i}"/></svg></span><span class="lbl">${l}</span>${k === "inbox" && waiting ? `<span class="lbl nav-count">${waiting} waiting</span>` : ""}</button>`;
  const mine = docNav();
  const had = document.activeElement?.closest?.("#side button"), hadKey = had && (had.dataset.lens ? `[data-lens="${had.dataset.lens}"]` : had.id ? "#" + had.id : had.dataset.tool ? `[data-tool="${had.dataset.tool}"]` : `[data-tab="${had.dataset.tab}"]`);
  const html = `<div class="side-brand">${logoHTML("dark")}<span class="wm lbl">sectreas hub</span></div>
    <nav class="side-nav" aria-label="Hub">${tabsNow().filter((t) => t[0] !== "profile").map(item).join("")}
      ${mine.length ? `<div class="side-docs" role="group" aria-labelledby="sideDocsL"><span class="side-docs-l" id="sideDocsL"><span>${roleWord()}</span> documents</span>${mine.map(item).join("")}</div>` : ""}</nav>
    <nav class="side-nav side-end" aria-label="Help and settings">${[["guides", "Templates and guides", "i-book"], ...tabsNow().filter((t) => t[0] === "profile")].map(item).join("")}</nav>${viewSwitch()}
    <div class="side-foot"><div class="me"><span class="av" aria-hidden="true">${esc(initials)}</span><span class="lbl"><b>${esc(u.name)}</b><span>${esc(ROLES[u.role])}</span></span></div><button class="icon-btn" type="button" id="sideOut" aria-label="Sign out" title="Sign out"><svg class="i"><use href="#i-out"/></svg></button></div>`;
  const toggle = $("#sideMin"), say = min ? "Expand the sidebar" : "Collapse the sidebar";
  toggle.hidden = where.isDoc || (where.out && !ui.sideMin && min); toggle.setAttribute("aria-label", say); toggle.setAttribute("aria-pressed", String(min));
  if (html !== sideHTML || min !== sideWas) { // drawn again only when something changed, so a movement is never cut short (src/side.js)
    const was = sideBefore(); device.classList.toggle("side-min", min);
    if (html !== sideHTML) sideBody.innerHTML = html;
    ksegs(sideBody);
    sideHTML = html; sideWas = min; sideAfter(was);
    if (hadKey) $("#side " + hadKey)?.focus({ preventScroll: true }); // redrawing never drops the keyboard
  }
  // phones: Events, Inbox (with its count), the role's documents, and More (the full menu).
  // The Secretary's two are tabs of their own; the Treasurer also has the Tracker, so their two open from one Documents tab
  const tb = ([k, l, i, kind = "tab"], short) => `<button type="button" data-${kind}="${k}"${cur(k)}><span class="ic"><svg class="i" aria-hidden="true"><use href="#${i}"/></svg>${k === "inbox" && waiting ? `<span class="tb-n" aria-hidden="true">${waiting}</span>` : ""}</span><span>${short || l}</span>${k === "inbox" && waiting ? `<span class="sr">, ${waiting} waiting</span>` : ""}</button>`;
  const docsTab = mine.some((d) => d[0] === where.k);
  const bar = tb(["events", "Events", "i-cal"]) + tb(["inbox", "Inbox", "i-inbox"])
    + (!mine.length ? (trackerOK() ? tb(["tracker", "Tracker", "i-sheet"]) : "") : !trackerOK() ? mine.map((d) => tb(d)).join("")
      : `<button type="button" id="tbDocs" aria-expanded="false" aria-controls="tbDocsMenu"${docsTab ? ' aria-current="page"' : ""}><span class="ic"><svg class="i" aria-hidden="true"><use href="#i-lib"/></svg></span><span>Documents</span></button>${tb(["tracker", "Tracker", "i-sheet"])}`)
    + `<button type="button" id="tbMore" aria-controls="side" aria-expanded="false"><span class="ic"><svg class="i" aria-hidden="true"><use href="#i-menu"/></svg></span><span>More</span></button>`
    + (mine.length && trackerOK() ? `<div class="tb-docs" id="tbDocsMenu" role="group" aria-label="${roleWord()} documents" hidden><span class="side-docs-l" aria-hidden="true">${roleWord()} documents</span>${mine.map(item).join("")}</div>` : "");
  if (bar !== tabsHTML) drawTabs(tabsHTML = bar); else docsMenu(false); // the same bar: only its Documents menu closes
}
// a document opened, a list opened, or the window changed width: the sidebar follows
const syncChrome = () => { if (getSession() && device.dataset.view && device.dataset.view !== "signin" && chromeNow() !== chromeKey) renderChrome(); };
addEventListener("hub:where", () => queueMicrotask(() => { syncChrome(); fillSlots(); }));
new ResizeObserver(() => syncChrome()).observe(device);
// to a hub page, from anywhere (work is saved as it is typed)
function goTab(k) {
  const other = ui.tab !== k || !!ui.evPage || device.dataset.view !== "hub";
  ui.tab = k; ui.evPage = null; TR.BACK.hub = false; TR.BACK.label = null; keep(); closeSide(false); if (other) forgetRows();
  if (device.dataset.view === "hub") renderHub(); else setView("hub");
  $("#hub").scrollTop = 0; $("#hubMain h1")?.focus?.();
  if (other) pageIn($("#hubMain"));
}
// to a list screen: the keyboard stays on the item in the sidebar, or goes to the screen's heading when the sidebar is away
function goTool(k) {
  const other = whereNow().k !== k || whereNow().isDoc; closeSide(false); openTool(k); if (other) pageIn($(k === "lr" ? "#app" : k === "minutes" ? "#secMain" : "#certMain"));
  const b = $(`#side [data-tool="${k}"]`); if (b?.offsetParent) b.focus(); else $(k === "lr" ? "#hT" : k === "minutes" ? "#secMain h2" : "#certMain h2")?.focus({ preventScroll: true });
}
const docsMenu = (open) => { const m = $("#tbDocsMenu"); if (!m) return; m.hidden = !open; $("#tbDocs").setAttribute("aria-expanded", String(open)); if (open) m.querySelector("button").focus(); };
// phones: the menu button opens the sidebar as a drawer
let sideFrom = null;
function openSide() { sideFrom = document.activeElement; $("#side").classList.add("open"); $("#sideScrim").hidden = false; $("#menuBtn").setAttribute("aria-expanded", "true"); $("#side [aria-current]")?.focus(); }
function closeSide(focusBack = true) { if (!$("#side").classList.contains("open")) return; $("#side").classList.remove("open"); $("#sideScrim").hidden = true; $("#menuBtn").setAttribute("aria-expanded", "false"); if (focusBack) sideFrom?.focus?.(); }
$("#menuBtn").addEventListener("click", () => ($("#side").classList.contains("open") ? closeSide() : openSide()));
$("#phoneTabs").addEventListener("click", (e) => {
  const c = (q) => e.target.closest(q);
  if (c("#tbMore")) { docsMenu(false); openSide(); return; }
  if (c("#tbDocs")) { docsMenu($("#tbDocsMenu").hidden); return; }
  const t = c("[data-tab]"); if (t) goTab(t.dataset.tab);
});
document.addEventListener("click", (e) => { const m = $("#tbDocsMenu"); if (m && !m.hidden && !e.target.closest("#tbDocsMenu,#tbDocs")) docsMenu(false); });
$("#sideScrim").addEventListener("click", () => closeSide());
document.addEventListener("keydown", (e) => { if (e.key !== "Escape") return; if ($("#side").classList.contains("open")) closeSide(); else if ($("#tbDocsMenu")?.hidden === false) { docsMenu(false); $("#tbDocs").focus(); } });
$("#side").addEventListener("click", (e) => {
  const c = (s) => e.target.closest(s);
  const t = c("[data-tab]"); if (t) { goTab(t.dataset.tab); return; }
  if (c("#sideMin")) { ui.sideMin = !ui.sideMin; keep(); renderChrome(); return; }
  if (c("#sideOut")) { closeSide(false); setSession(null); closeDraft(); TR.toast("Signed out"); setView("signin"); }
});
document.addEventListener("click", (e) => {
  const t = e.target.closest("#hub [data-tab]:not(#hubMain)"); if (t) { /* #hubMain carries data-tab for styling; it is not a tab button */ ui.tab = t.dataset.tab; keep(); renderHub(); $("#hub").scrollTop = 0; return; }
  const l = e.target.closest("[data-lens]");
  if (l) changeView(l.dataset.lens);
});

function titleBlock(kicker, h1, extra = "") {
  return `<div class="hub-title">${kicker ? `<div class="kicker">${esc(kicker)}</div>` : ""}<h1 tabindex="-1">${esc(h1)}</h1>${extra}</div>`;
}
const renderHub = () => drawing(drawHub);
function drawHub() {
  renderChrome();
  const T = { events: renderEvents, inbox: renderInbox, tracker: renderTracker, br: renderRequests, profile: renderSettings, guides: renderGuides }[ui.tab] || renderEvents;
  $("#hubMain").innerHTML = T(); $("#hubMain").dataset.tab = ui.evPage && ui.tab === "events" ? "event" : ui.tab;
  segs($("#hubMain")); ksegs($("#hubMain")); kgrow($("#hubMain")); watchRows($("#hub"), drawing);
}

/* ---- Inbox (src/review.js) ---- */
function renderInbox() {
  const role = inboxRole();
  const notes = docs().filter((d) => openCount(d)), chair = mayComment(), ms = inboxMessages();
  const cs = notes.length ? `<section class="sheet inbox-sheet${chair ? "" : " desk-folder"}"><h2 class="${chair ? "lgrp" : "ftab"}">${chair ? "Comments still open" : "Comments from the Chair"}<span>${notes.length}</span></h2><ul class="ibrows">${notes.map((d) => `<li class="ibrow"><button class="go" type="button" data-comments="${esc(d.key)}"><span class="ibt"><span class="nm">${esc(d.title)}</span><span class="mt">${esc(d.type)} · ${openCount(d)} open ${openCount(d) === 1 ? "comment" : "comments"}</span></span><span class="ib-vb">Read</span></button></li>`).join("")}</ul></section>` : "";
  const acts = (canWrite() && !draftOpen() ? `<button class="key" type="button" data-msnew><svg class="i" aria-hidden="true"><use href="#i-pen"/></svg>New message</button>` : "") + (DEMO ? `<button class="ghost" type="button" data-mail>Email preview</button>` : "");
  const write = acts ? `<div class="ms-start">${acts}</div>` : "";
  return titleBlock("", "Inbox", write) + ms.top + (chair ? "" : cs) + inboxHTML(myInbox(), role, !!(waitingMessages() || (!chair && notes.length))) + (chair ? cs : "") + ms.end;
}

// the emails this person would have been sent for what is in their Inbox now (src/mail.js). Demo only, and nothing is sent
function showMail() {
  const open = (m) => { if (m.msg) { goTab("inbox"); $("#msT,#msConv")?.focus(); return; } const d = m.key && doc(m.key); if (!d) return; if (reviewable(d)) review(d); else if (needsMe(d) && !ownerNow(d)) { goTab("inbox"); openPath(d); } else d.open(); };
  drawing(() => openMail({ role: me().role, name: me().name, waiting: waitingCount(), box: myInbox(), ms: messagesFor().filter((m) => m.to.includes(me().role) && !m.ack[me().role]),
    notes: commented().map((d) => { const c = commentsFor(d).filter((x) => !x.done).pop(); return { d, at: c?.at, by: c?.by }; }), open }));
}
document.addEventListener("click", (e) => { if (DEMO && e.target.closest("[data-mail]")) showMail(); });

/* ---- Budget Requests (Treasurer only): every request there is, by where it stands, and the events that have none yet.
   The rows are the Inbox's, and "Start" is the one each event already has. ---- */
function renderRequests() {
  const all = docs().filter((d) => d.kind === "br" || d.kind === "bp").sort((a, b) => b.at - a.at);
  const mine = (d) => !d.past && (isReturned(d.st()) || toConfirm(d.st()));
  const G = [["In draft", (d) => stageOf(d) === 0], ["Sent, with others", (d) => stageOf(d) >= 1 && stageOf(d) <= 3], ["Approved", (d) => stageOf(d) === 4]];
  const wait = all.filter(mine), none = eventList().filter((e) => { const x = eventDocs(e); return !x.b && !x.bp; });
  const list = (g, ds) => `<ul class="ibrows">${inParts("br-" + g, ds, (d) => listRow(d, isReturned, mine(d) ? (toConfirm(d.st()) ? "Confirm" : "Fix") : ""))}</ul>`;
  const start = (e) => `<li class="ibrow"><button class="go" type="button" data-evbrnew="${e.id}" aria-label="Start the budget request, ${esc(e.name)}"><span class="ibt"><span class="nm">${esc(e.name)}</span><span class="mt">${esc(evMeta(e))}</span></span><span class="ib-vb">Start</span></button></li>`;
  const rest = G.map(([t, f]) => [t, all.filter((d) => !mine(d) && f(d))]).filter((g) => g[1].length).map(([t, ds]) => `${lgrp(t, ds.length)}${list(t[0], ds)}`).join("") + (none.length ? `${lgrp("No budget request yet", none.length)}<ul class="ibrows">${inParts("br-none", none, start)}</ul>` : "");
  return titleBlock("", "Budget Requests") + (wait.length ? `<section class="sheet inbox-sheet desk-folder"><h2 class="ftab">Waiting on you<span>${wait.length}</span></h2>${list("wait", wait)}</section>` : "")
    + `<section class="sheet inbox-sheet">${rest || `<p class="lnone"><b>No events yet.</b>Add the chapter’s first activity in Events. Its budget request starts from there or from this page.</p>`}</section>`;
}

/* ---- rows ---- */
const urgentNow = () => kept("urgent", urgentRefs);
function docRow(d) {
  const cls = statusCls(d);
  return `<li class="hrow"><button class="go" type="button" data-open="${d.key}"><span><span class="nm">${esc(d.title)}</span><span class="mt">${esc(d.type)} · ${esc(d.meta)}</span></span></button>
    <button class="stbtn ${cls}" type="button" data-path="${d.key}" aria-label="${esc(statusLabel(d))}. See who signs">${esc(statusLabel(d))}</button>${urgentStrip(urgentNow().filter((r) => r.key === d.key), d.title)}</li>`;
}
document.addEventListener("click", (e) => {
  const o = e.target.closest("[data-open]");
  if (o && o.closest("#hub")) { const d = doc(o.dataset.open); if (d) { if (reviewable(d)) review(d); else if (needsMe(d) && !ownerNow(d)) openPath(d); else d.open(); } return; }
  const p = e.target.closest("[data-path]");
  if (p && p.closest("#hub")) { const d = doc(p.dataset.path); if (d) openPath(d); return; }
  const tl = e.target.closest("[data-tool]");
  if (tl) goTool(tl.dataset.tool);
});

/* ---- open the list of one kind of document ---- */
function openTool(k) {
  if (k === "br") return goTab("br");
  if (k === "lr") { TR.BACK.hub = false; openFlow("liq"); TR.go("tracker", { force: true, instant: true, noFocus: true }); return; }
  if (k === "minutes") { setView("sec"); openMinutes(null); return; }
  if (k === "certs") { setView("cert"); openCerts(null); return; }
}
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const lensRole = workRole;

/* ---- dates and due dates (Home was retired 2026-11-07; Events is the landing page) ---- */
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
// a document's due date, stated plainly (Dec 20, 2026: no late warnings; the date is enough)
const dueText = (due) => (!due ? "" : due === todayISO() ? "due today" : `due ${dShort(due)}`);

const markSetup = (k) => { const n = me().name; ui.setup = { ...(ui.setup || {}), [n]: { ...((ui.setup || {})[n] || {}), [k]: true } }; keep(); };

const GUIDE = {
  treasurer: ["In Events, open an event and tap Budget Request. Send it to the AUF-ACM Chair once every line has an amount.",
    "The Chair signs, the Adviser notes, the CSC Treasurer receives it and the CSC approves. Record the CSC’s steps here.",
    "The day after the event, liquidate it: add each receipt, and the winners’ IDs if there were cash prizes.",
    "Send the liquidation report the same way. Finished documents live in Events."],
  secretary: ["After each meeting, write the minutes: details, attendance, notes and action items. Send them to the AUF-ACM Chair from Preview; they’re final once approved.",
    "Before an event, open it in Events, tap Certificates to start a batch, and paste the names.",
    "Check each name in the preview, send the batch to the Chair, and print all as one PDF.",
    "If the Chair marks changes, confirm them from your Inbox. Approved minutes and certificates live in Events, under their event."],
  president: ["In Events, tap Needs action to see the documents waiting for your signature.", "Open one, check it, then mark it as signed or return it with a note.", "Events shows where every document stands."],
  adviser: ["In Events, tap Needs action to see the documents waiting for your note.", "Open one, check it, then mark it as noted or return it with a note.", "Events shows where every document stands."],
};

const KIND = { todo: ["not started", "pencil"], prog: ["in progress", "ink"], wait: ["waiting on a signature", "cyan"], ret: ["returned", "sun"], done: ["done", "leaf"] };
// a thin bar showing how a group splits by status, with the same in words for screen readers
function statusBar(kinds) {
  if (!kinds.length) return "";
  const n = {}; kinds.forEach((k) => (n[k] = (n[k] || 0) + 1));
  const order = ["ret", "todo", "prog", "wait", "done"].filter((k) => n[k]);
  const words = order.map((k) => `${n[k]} ${KIND[k][0]}`).join(", ");
  return `<span class="sbar" role="img" aria-label="${esc(words)}" title="${esc(words)}">${order.map((k) => `<span class="${KIND[k][1]}" style="flex:${n[k]}"></span>`).join("")}</span>`;
}
async function copyLink(key) {
  const url = location.origin + location.pathname + "#doc=" + encodeURIComponent(key);
  try { await navigator.clipboard.writeText(url); TR.toast("Link copied. Paste it in the group chat"); }
  catch { if (navigator.share) navigator.share({ url }).catch(() => {}); else TR.toast(url); }
}
document.addEventListener("click", (e) => {
  const c = (s) => e.target.closest(s); if (!e.target.closest("#hub")) return;
  const cp = c("[data-copy]"); if (cp) { e.stopPropagation(); copyLink(cp.dataset.copy); return; }
  if (c("[data-open],[data-path]") && signerRole()) markSetup("opened");
});

/* ---- filters (status and tool) used by the Events tab ---- */
const FILTERS = [["all", "All"], ["draft", "Drafts"], ["mine", "Needs action"], ["sub", "Submitted"], ["ok", "Approved"], ["ret", "Returned"]];
const TYPES_F = [["all", "All types"], ["br", "Budget requests"], ["lr", "Liquidation"], ["mn", "Minutes"], ["ct", "Certificates"]];
const filtersOn = () => ui.q.trim() || ui.filter !== "all" || ui.type !== "all";
function libMatch(d) {
  const st = d.st(), q = ui.q.trim().toLowerCase();
  if (q && !(d.title + " " + d.type + " " + d.meta).toLowerCase().includes(q)) return false;
  if (ui.type === "br" && d.kind !== "br" && d.kind !== "bp") return false;
  if (ui.type === "lr" && d.kind !== "lr") return false;
  if (ui.type === "mn" && d.kind !== "mn") return false;
  if (ui.type === "ct" && d.kind !== "ct") return false;
  return { all: true, draft: st.stage === 0 && !isReturned(st), mine: needsMe(d), sub: st.stage >= 1 && st.stage <= 3, ok: st.stage === 4, ret: isReturned(st) }[ui.filter];
}
// the Events toolbar: search, filters, the view menu (List / Grid) and New event, in one bar
function filterBar() {
  const tag = (k, l, grp, cur) => `<button type="button" class="tagbtn" role="radio" aria-checked="${cur === k}" data-${grp}="${k}">${l}</button>`;
  const on = ui.filter !== "all" || ui.type !== "all", sum = [ui.filter !== "all" && FILTERS.find((f) => f[0] === ui.filter)[1], ui.type !== "all" && TYPES_F.find((f) => f[0] === ui.type)[1]].filter(Boolean).join(" · ");
  const bar = `<div class="ev-tools">
      <div class="search ev-q"><svg class="i" aria-hidden="true"><use href="#i-search"/></svg><input id="libQ" type="search" autocomplete="off" placeholder="Search" aria-label="Search events and documents" value="${esc(ui.q)}"></div>
      <button class="tool-btn${on ? " on" : ""}" type="button" id="libF" aria-expanded="${!!ui.showF}" aria-controls="libCtl" aria-label="Filters${on ? ", on" : ""}" title="Filters"><svg class="i" aria-hidden="true"><use href="#i-sliders"/></svg>${on ? '<span class="dot" aria-hidden="true"></span>' : ""}</button>
      ${ui.evAdding ? "" : `<button class="key sm ev-addbtn" type="button" id="evAdd"><svg class="i"><use href="#i-plus"/></svg><span>New event</span></button>`}</div>`;
  const ctl = ui.showF || on ? `<div class="lib-ctl" id="libCtl">${ui.showF ? `
      <div class="tags" role="radiogroup" aria-label="Status">${FILTERS.map(([k, l]) => tag(k, l, "flt", ui.filter)).join("")}</div>
      <div class="tags" role="radiogroup" aria-label="Tool">${TYPES_F.map(([k, l]) => tag(k, l, "typ", ui.type)).join("")}</div>` : ""}
      ${on ? `<div class="lib-on"><span class="lib-sum">Showing: ${esc(sum)}</span><button class="textbtn" type="button" id="libClear" style="margin:0">Clear</button></div>` : ""}</div>` : "";
  return `<section class="sheet lib-top">${bar}${ctl}</section>`;
}
document.addEventListener("input", (e) => { if (e.target.id === "libQ") { ui.q = e.target.value; keep(); $("#evList").innerHTML = drawing(eventsBody); watchRows($("#hub"), drawing); } });
document.addEventListener("click", (e) => {
  if (e.target.closest("#libF")) { ui.showF = !ui.showF; keep(); renderHub(); $("#libF")?.focus(); return; }
  if (e.target.closest("#libClear")) { ui.filter = "all"; ui.type = "all"; keep(); renderHub(); return; }
  const f = e.target.closest("[data-flt],[data-typ]");
  if (!f || !f.closest("#hub")) return;
  if (f.dataset.flt) ui.filter = f.dataset.flt; else ui.type = f.dataset.typ;
  keep(); renderHub();
});

/* ---- Events: each activity, and every document that belongs to it ---- */
const textOf = (m) => { const all = kept("texts", () => new Map()); let t = all.get(m); if (t == null) all.set(m, (t = meetingText(m))); return t; };
function eventDocs(e) {
  const b = TR.brState(e.id), r = REQS.find((x) => x.id === e.id && x.ok);
  const bp = r && !r.fromBR && !r.provisional ? r : null;
  let lr = r ? { r, e: TR.evData(r.id) } : null;
  if (lr && notYetTheirs(lr.e)) lr = null;
  const certs = certList().filter((c) => c.evId === e.id || (!c.evId && sameEvent(e, c.event)));
  const names = namesOf(e), mins = minutesList().filter((m) => { const t = textOf(m); return names.some((n) => t.includes(n)); });
  return { b: b && notYetTheirs(b) ? null : b, bp, lr, certs, mins };
}
const brLabel = (st) => (isReturned(st) ? "Returned" : STAGE[st.stage].b);
const docBtn = (attrs, label, sub, status, cls = "") => `<li><button class="ev-doc" type="button" ${attrs}><span><span class="k">${esc(label)}</span><span class="s">${esc(sub)}</span></span>${status ? `<span class="stbtn ${cls}" style="text-decoration:none">${esc(status)}</span>` : ""}</button></li>`;
const addBtn = (attrs, label) => `<li><button class="ev-doc add" type="button" ${attrs}><svg class="i" aria-hidden="true"><use href="#i-plus"/></svg><span class="k">${esc(label)}</span></button></li>`;
// a tool that has nothing yet: tap to start its draft (for the officer whose tool it is)
const startBtn = (attrs, label, sub) => `<li><button class="ev-doc start" type="button" ${attrs}><span><span class="k">${esc(label)}</span><span class="s">${esc(sub)}</span></span><span class="stbtn start" style="text-decoration:none"><svg class="i" aria-hidden="true"><use href="#i-plus"/></svg>Start draft</span></button></li>`;
const OWNER = { br: "treasurer", lr: "treasurer", certs: "secretary", mins: "secretary" };
const canStart = (k) => !signerRole() && lensRole() === OWNER[k];
const notYet = (k, what) => me().role === "adviser" && OWNER[k] === "treasurer" ? "Not with you yet" : canStart(k) ? what :`${what} · ${OWNER[k] === "treasurer" ? "the Treasurer’s" : "the Secretary’s"} tool`;
const withDue = (t, due) => (due ? `${t} · ${dueText(due)}` : t);
const noteRow = (label, sub) => `<li><div class="ev-doc off"><span><span class="k">${esc(label)}</span><span class="s">${esc(sub)}</span></span></div></li>`;
function eventDrop(e, x) {
  const parts = {
    br: x.b ? docBtn(`data-evbr="${e.id}"`, "Budget Request", [x.b.d.date ? dShort(x.b.d.date) : "No date yet", x.b.items.length ? peso(x.b.items.reduce((a, i) => a + (Number(i.amt) || 0), 0)) : "No lines yet", x.b.stage === 0 && brDue(e) ? dueText(brDue(e)) : ""].filter(Boolean).join(" · "), brLabel(x.b), isReturned(x.b) ? "ret" : "s" + x.b.stage)
      : x.bp ? docBtn(`data-evbp="${x.bp.id}"`, "Budget Request", [x.bp.approved, peso(TR.reqTot(x.bp))].filter(Boolean).join(" · "), "Approved", "s4")
      : canStart("br") ? startBtn(`data-evbrnew="${e.id}"`, "Budget Request", withDue("Not started", brDue(e))) : noteRow("Budget Request", notYet("br", "Not started")),
    lr: x.lr ? docBtn(`data-evlr="${e.id}"`, "Liquidation Report", x.lr.r.provisional ? `Draft · budget not approved yet` : x.lr.e.items.length ? `${peso(x.lr.e.items.reduce((a, b) => a + TR.lTot(b), 0))} of ${peso(TR.evAllot(x.lr.r))}` : `Not started · ${peso(TR.evAllot(x.lr.r))} allotted`, x.lr.e.items.length ? STAGE[x.lr.e.stage].b : x.lr.r.provisional ? "Draft" : "Start", "s" + x.lr.e.stage)
      : canStart("lr") ? startBtn(`data-evlrnew="${e.id}"`, "Liquidation Report", withDue("Not started", lrDue(e))) : noteRow("Liquidation Report", notYet("lr", "Not started")),
    certs: x.certs.map((c) => { const n = String(c.names || "").split("\n").filter((v) => v.trim()).length; return docBtn(`data-evct="${c.id}"`, "Certificates · " + CERT_TYPES[c.type].label, plural(n, "name", "names"), secLabel(c), secCls(c)); }).join("")
      + (canStart("certs") ? (x.certs.length ? addBtn(`data-evctnew="${e.id}"`, "Another certificate batch") : startBtn(`data-evctnew="${e.id}"`, "Certificates", "None yet")) : x.certs.length ? "" : noteRow("Certificates", notYet("certs", "None yet"))),
    mins: x.mins.map((m) => docBtn(`data-evmn="${m.id}"`, `Minutes · Meeting, ${dShort(m.date)}`, "Talks about this event", secLabel(m), secCls(m))).join("")
      + (canStart("mins") ? (x.mins.length ? addBtn(`data-evmnnew="${e.id}"`, "Minutes for another meeting") : startBtn(`data-evmnnew="${e.id}"`, "Minutes", "Not discussed in any minutes yet")) : x.mins.length ? "" : noteRow("Minutes", notYet("mins", "Not discussed in any minutes yet"))),
  };
  // minutes belong where their meeting falls: planning meetings before the event, the evaluation after
  const minsAt = (when) => x.mins.filter((m) => (e.date && m.date && m.date > e.date ? "after" : "before") === when)
    .map((m) => docBtn(`data-evmn="${m.id}"`, `Minutes · Meeting, ${dShort(m.date)}`, m.date && e.date ? relTo(m.date, e.date) : "Talks about this event", secLabel(m), secCls(m))).join("");
  const minsAdd = canStart("mins") ? (x.mins.length ? addBtn(`data-evmnnew="${e.id}"`, "Minutes for another meeting") : startBtn(`data-evmnnew="${e.id}"`, "Minutes", "Not discussed in any minutes yet")) : x.mins.length ? "" : noteRow("Minutes", notYet("mins", "Not discussed in any minutes yet"));
  const t = todayISO(), at = !e.date ? "" : t < e.date ? "before" : t === e.date ? "day" : "after";
  const phase = (k, title, sub, rows) => rows ? `<li class="ph${at === k ? " now" : ""}"><div class="ph-h"><b>${title}</b><span>${esc(sub)}</span>${at === k ? '<span class="ph-you">Now</span>' : ""}</div><ul class="ev-docs">${rows}</ul></li>` : "";
  const bd = brDue(e), ld = lrDue(e);
  const phases = phase("before", "Before", bd ? `Budget request due ${dShort(bd)}` : x.bp || (x.b && x.b.stage >= 1) ? "" : "Set the budget request's due date in Edit", parts.br + minsAt("before") + minsAdd)
    + phase("day", "On the day", e.date ? `${dLong(e.date)} · ${relDay(e.date)}` : "No date yet", parts.certs)
    + phase("after", "After", ld ? `Liquidation report due ${dShort(ld)}, the day after` : "Due the day after the event", parts.lr + minsAt("after"));
  const edit = ui.evEdit === e.id
    ? `<div class="ev-edit"><div class="field"><label for="evN">Event</label><input class="line-in" id="evN" autocomplete="off" value="${esc(e.name)}"></div>
        <div class="two"><div class="field"><label for="evD">Date</label><input class="line-in" id="evD" type="date" value="${esc(e.date)}"></div><div class="field"><label for="evV">Venue</label><input class="line-in" id="evV" autocomplete="off" value="${esc(e.venue)}"></div></div>
        <div class="field"><label for="evB">Budget request due <span class="opt">(set by the Treasurer)</span></label><input class="line-in" id="evB" type="date" value="${esc(e.budgetDue || "")}"></div>
        <div class="m-foot" style="margin-top:0"><button class="textbtn danger" type="button" data-evdel="${e.id}"><svg class="i"><use href="#i-trash"/></svg>Delete event</button><button class="ghost sm" type="button" data-evdone="${e.id}">Done</button></div></div>`
    : `<div class="ev-foot"><button class="textbtn" type="button" data-evedit="${e.id}">Edit name, dates or venue</button></div>`;
  return `<ol class="ev-phases">${phases}</ol>${edit}`;
}
// an event's documents as one status bar (budget, liquidation, each certificate batch, each set of minutes)
function eventKinds(x) {
  const k = [];
  k.push(x.bp || (x.b && x.b.stage === 4) ? "done" : x.b ? (isReturned(x.b) ? "ret" : x.b.stage >= 1 ? "wait" : "prog") : "todo");
  k.push(x.lr && x.lr.e.stage === 4 ? "done" : x.lr && x.lr.e.stage >= 1 ? "wait" : x.lr && x.lr.e.items.length ? "prog" : "todo");
  const sec = (st) => (st.stage === 4 ? "done" : secCls(st) === "ret" ? "ret" : st.stage >= 1 ? "wait" : "prog");
  x.certs.forEach((c) => k.push(sec(c)));
  x.mins.forEach((m) => k.push(sec(m)));
  return k;
}
/* ---- when, and what next (Dec 15): countdowns, the one thing an event needs from you, and its documents in words ---- */
const daysFrom = (a, b) => Math.round((new Date(b + "T00:00") - new Date(a + "T00:00")) / 864e5);
const dLong = (d) => dtf("en-US", { weekday: "short", month: "short", day: "numeric" }).format(new Date(d + "T00:00"));
// "today", "tomorrow", "in 6 days", "in 3 weeks", "yesterday", "5 days ago", "2 months ago"
function relDay(iso) {
  const n = daysFrom(todayISO(), iso), a = Math.abs(n);
  if (n === 0) return "today"; if (n === 1) return "tomorrow"; if (n === -1) return "yesterday";
  const [v, u] = a < 14 ? [a, "day"] : a < 60 ? [Math.round(a / 7), "week"] : [Math.round(a / 30), "month"];
  return n > 0 ? `in ${v} ${u}${v === 1 ? "" : "s"}` : `${v} ${u}${v === 1 ? "" : "s"} ago`;
}
// a meeting's date against the event's: "3 days before the event"
const relTo = (d, ev) => { const n = daysFrom(ev, d); return n === 0 ? "On the event day" : `${Math.abs(n)} ${Math.abs(n) === 1 ? "day" : "days"} ${n < 0 ? "before" : "after"} the event`; };
// what this event has waiting on the person looking, if anything (it puts the event under "Waiting on you")
function evNext(e, x) {
  const mine = eventKeys(e, x).map(doc).filter((d) => d && needsMe(d));
  if (!mine.length) return null;
  const d = mine[0], st = d.st();
  return { text: `${d.type}: ${toConfirm(st) ? "confirm the changes" : statusLabel(d) === "Returned" ? "returned to you" : "waiting for you"}` };
}
// the keys of every document that belongs to an event (to filter, and to find the ones with no event)
function eventKeys(e, x) {
  return [x.b && "br:" + e.id, x.bp && "bp:" + x.bp.id, x.lr && "lr:" + x.lr.r.id, ...x.certs.map((c) => "ct:" + c.id), ...x.mins.map((m) => "mn:" + m.id)].filter(Boolean);
}
// the ledger's document columns: the owner's own documents first
const LCOLS = () => (lensRole() === "secretary" ? ["Certificates", "Minutes", "Budget", "Liquidation"] : ["Budget", "Liquidation", "Minutes", "Certificates"]);
const MK_WORD = { todo: "Not started", prog: "In progress", wait: "Sent", done: "Approved", ret: "Returned" };
const mkWord = (k, label = "") => `<span class="lst k-${k}"><span class="mk ${k}" aria-hidden="true"></span>${label ? `<span class="lbl">${esc(label)} · </span>` : ""}${MK_WORD[k]}</span>`;
function evCells(x) {
  const k = eventKinds(x), worst = (list) => ["ret", "prog", "wait", "todo", "done"].find((w) => list.includes(w)) || "todo";
  const certs = k.slice(2, 2 + x.certs.length), mins = k.slice(2 + x.certs.length), sec = lensRole() === "secretary";
  const v = { Budget: k[0], Liquidation: k[1], Certificates: x.certs.length ? worst(certs) : sec ? "todo" : null, Minutes: x.mins.length ? worst(mins) : sec ? "todo" : null };
  return LCOLS().map((c) => `<span class="lc">${v[c] ? mkWord(v[c], c) : ""}</span>`).join("");
}
const wdOf = (d) => dtf("en-US", { weekday: "short" }).format(new Date(d + "T00:00"));
const mdOf = (d) => dtf("en-US", { month: "short", day: "numeric" }).format(new Date(d + "T00:00"));
function evRow(e, x, next) {
  const dt = e.date ? `<span class="ldt tab"><span>${wdOf(e.date)}</span><b>${mdOf(e.date)}</b><span>${e.date.slice(0, 4)}</span></span>` : `<span class="ldt nd">No date</span>`;
  return `<li class="evl-r"><button class="lgo" type="button" data-evpage="${e.id}">${dt}
    <span class="lnm"><span class="nm">${esc(e.name)}</span><span class="mt">${esc([e.venue || "No venue yet", e.date ? relDay(e.date) : ""].filter(Boolean).join(" · "))}</span></span>
    ${evCells(x)}${next && !/returned to you$/.test(next.text) ? `<span class="lnext">${esc(next.text)}</span>` : ""}</button>${evXBtn(e, "on-row")}${urgentOn(e, x)}</li>`;
}
// an urgent message about this event or one of its documents (src/messages.js), for whoever it was sent to
const urgentOn = (e, x) => { const keys = eventKeys(e, x); return urgentStrip(urgentNow().filter((r) => (r.ev && eventById(r.ev) ? r.ev === e.id : keys.includes(r.key))), e.name); };
// Grid view: each event is a folder card; the cover photo if there is one, the date tile, and each document's status in words
function evCard(e, x, next) {
  const u = e.photo && PHOTOS.get(e.photo), k = eventKinds(x), worst = (list) => ["ret", "prog", "wait", "todo", "done"].find((w) => list.includes(w)) || "todo";
  const certs = k.slice(2, 2 + x.certs.length), mins = k.slice(2 + x.certs.length), sec = lensRole() === "secretary";
  const v = { Budget: k[0], Liquidation: k[1], Certificates: x.certs.length ? worst(certs) : sec ? "todo" : null, Minutes: x.mins.length ? worst(mins) : sec ? "todo" : null };
  const top = LCOLS().find((c) => v[c] && v[c] !== "done"), TINT = { Budget: "budget", Liquidation: "liq", Minutes: "min", Certificates: "cert" };
  const tab = top ? `<span class="evg-tab" style="--f:var(--f-${TINT[top]})">${top} on top</span>` : `<span class="evg-tab" style="--f:var(--f-cert)">All filed</span>`;
  return `<li class="evg-i">${tab}<button class="evg" type="button" data-evpage="${e.id}">${u ? `<span class="evg-ph" style="background-image:url('${u}')" aria-hidden="true"></span>` : ""}
    <span class="evg-top">${evStub(e)}<span class="evg-t"><span class="nm">${esc(e.name)}</span><span class="mt">${esc([e.venue || "No venue yet", e.date ? relDay(e.date) : ""].filter(Boolean).join(" · "))}</span></span></span>
    <span class="evg-docs">${next && !/returned to you$/.test(next.text) ? `<span class="lnext">${esc(next.text)}</span>` : ""}${LCOLS().filter((c) => v[c]).map((c) => mkWord(v[c], c)).join("")}</span></button>${evXBtn(e, "on-card")}${urgentOn(e, x)}</li>`;
}
// List (the ledger) or Grid (folder cards); the last choice is remembered. Never remove either view without asking Sean.
const evView = () => (ui.evView === "grid" ? "grid" : "list");
const lgrp = (title, n) => `<h2 class="lgrp">${esc(title)}<span>${n}</span></h2>`;
function eventsBody() {
  const all = docs(), byKey = new Map(all.map((d) => [d.key, d])), used = new Set(), on = filtersOn(), q = ui.q.trim().toLowerCase();
  const shown = [];
  for (const e of eventList()) {
    const x = eventDocs(e), keys = eventKeys(e, x); keys.forEach((k) => used.add(k));
    const ds = keys.map((k) => byKey.get(k)).filter(Boolean);
    const nameHit = q && (e.name + " " + (e.venue || "")).toLowerCase().includes(q);
    const ok = !on || ds.some(libMatch) || (nameHit && ui.filter === "all" && ui.type === "all");
    if (ok) shown.push({ e, x });
  }
  // grouped plainly: Waiting on you (only when something is), Coming up (soonest first), Past (newest first), Not scheduled yet
  const t = todayISO();
  shown.forEach((it) => { it.next = evNext(it.e, it.x); it.g = it.next ? "now" : !it.e.date ? "none" : it.e.date >= t ? "soon" : "past"; });
  const G = [["now", "Waiting on you"], ["soon", "Coming up"], ["past", "Past"], ["none", "Not scheduled yet"]];
  const order = { now: (a, b) => (a.e.date || "9").localeCompare(b.e.date || "9"), soon: (a, b) => a.e.date.localeCompare(b.e.date), past: (a, b) => b.e.date.localeCompare(a.e.date), none: (a, b) => a.e.name.localeCompare(b.e.name) };
  const groups = G.map(([g, title]) => ({ g, title, rows: shown.filter((it) => it.g === g).sort(order[g]) })).filter((x) => x.rows.length);
  const other = all.filter((d) => !used.has(d.key) && (!on || libMatch(d))).sort((a, b) => b.at - a.at);
  if (!groups.length && !other.length) {
    return `<section class="sheet evl"><p class="lnone">${on ? "<b>Nothing matches.</b>Try another status, or clear the search." : "<b>No events yet.</b>Add the chapter’s first activity. Its budget request, liquidation report, minutes and certificates are kept under it."}</p></section>`;
  }
  // The Bureau: what waits on you sits in its own folder above the list (cyan edge, a tab with its name)
  const now = groups.find((x) => x.g === "now"), rest = groups.filter((x) => x.g !== "now");
  if (evView() === "grid") {
    const cards = (g, rows) => `<ul class="evg-list">${inParts("card-" + g, rows, ({ e, x, next }) => evCard(e, x, next))}</ul>`;
    let g = now ? `<section class="sheet evl desk-folder evg-sec"><h2 class="ftab">${esc(now.title)}<span>${now.rows.length}</span></h2>${cards("now", now.rows)}</section>` : "";
    g += rest.length ? `<section class="sheet evl evg-sec">${rest.map(({ g, title, rows }) => `${lgrp(title, rows.length)}${cards(g, rows)}`).join("")}</section>` : "";
    if (other.length) g += `<section class="sheet evl other">${lgrp("Other documents", other.length)}<ul class="rows">${inParts("other", other, docRow)}</ul></section>`;
    return g;
  }
  let html = now ? `<section class="sheet evl desk-folder"><h2 class="ftab">${esc(now.title)}<span>${now.rows.length}</span></h2><ul class="lrows">${now.rows.map(({ e, x, next }) => evRow(e, x, next)).join("")}</ul></section>` : "";
  html += rest.length ? `<section class="sheet evl"><div class="evl-h" aria-hidden="true"><span>Date</span><span>Activity</span>${LCOLS().map((c) => `<span>${c}</span>`).join("")}<span></span></div>
    ${rest.map(({ g, title, rows }) => `${lgrp(title, rows.length)}<ul class="lrows">${inParts("row-" + g, rows, ({ e, x, next }) => evRow(e, x, next))}</ul>`).join("")}</section>` : "";
  // documents that belong to no event: newest first
  if (other.length) html += `<section class="sheet evl other">${lgrp("Other documents", other.length)}<ul class="rows">${inParts("other", other, docRow)}</ul></section>`;
  return html;
}
/* ---- grid view: a card per event, with its photo (or chapter blue and its initials) ---- */
// "Chapter Hackathon 2026" → CH, "Night Code Sprint" → NC (capitalised words first)
const evInitials = (n) => { const w = String(n).split(/\s+/), cap = w.filter((x) => /^[A-Z]/.test(x)), use = cap.length ? cap : w.filter((x) => /^[a-z]/i.test(x)); return use.map((x) => x[0].toUpperCase()).slice(0, 2).join("") || "•"; };
const evMeta = (e) => [e.date ? dShort(e.date) : "", e.venue].filter(Boolean).join(" · ") || "No date or venue yet";
// no photo yet: a date tile (day and month on a calendar), or the initials when there's no date
function evPhoto(e, cls) {
  const u = e.photo && PHOTOS.get(e.photo);
  if (u) return `<span class="${cls} has" style="background-image:url('${u}')" aria-hidden="true"></span>`;
  const d = e.date ? new Date(e.date + "T00:00") : null;
  const face = d ? `<b>${d.getDate()}</b><span>${dtf("en-US", { month: "short" }).format(d)}</span>` : `<b class="ini">${esc(evInitials(e.name))}</b><span>No date</span>`;
  return `<span class="${cls} none" aria-hidden="true"><span class="cal-tile"><svg class="cal-ic" viewBox="0 0 120 110"><rect x="6" y="14" width="108" height="90" rx="10"/><path d="M6 36h108M32 4v20M88 4v20"/></svg><span class="cal-face">${face}</span></span></span>`;
}
function evStub(e) {
  if (!e.date) return `<span class="ev-stub nd" aria-hidden="true">No<br>date</span>`;
  const d = new Date(e.date + "T00:00");
  return `<span class="ev-stub" aria-hidden="true"><span class="wd">${dtf("en-US", { weekday: "short" }).format(d)}</span><b>${d.getDate()}</b><span class="mo">${dtf("en-US", { month: "short" }).format(d)}</span></span>`;
}
// the coloured rule under a card's photo: its documents' status bar, full width
// an X that appears when an officer hovers an event (always faint on touch screens, which cannot hover)
// the bin says what it does (the × read as "close" on phones, where it is always shown)
const evXBtn = (e, cls) => signerRole() ? "" : `<button class="ev-x ${cls}" type="button" data-evdel="${e.id}" aria-label="Delete ${esc(e.name)}" title="Delete event"><svg class="i" aria-hidden="true"><use href="#i-trash"/></svg></button>`;
/* the event page: photo banner, then its four tools (opened from a grid card) */
function renderEventPage(e) {
  const x = eventDocs(e), u = e.photo && PHOTOS.get(e.photo), officer = !signerRole();
  const ctl = officer ? `<div class="ev-phctl"><button class="ghost sm" type="button" data-evphoto="${e.id}"><svg class="i"><use href="#i-camera"/></svg>${u ? "Change photo" : "Add photo"}</button>${u ? `<button class="ghost sm" type="button" data-evphotodel="${e.id}">Remove</button>` : ""}<input type="file" accept="image/*" id="evPhIn" data-ev="${e.id}" hidden></div>` : "";
  return `<div class="ev-back"><button class="textbtn" type="button" data-evback="1"><svg class="i back" aria-hidden="true"><use href="#i-chev"/></svg>All events</button></div>
    <section class="sheet ev-page">${u ? `<div class="ev-banner-wrap">${evPhoto(e, "ev-banner")}${ctl}</div>` : ""}
      <div class="ev-pagehead v2">${evStub(e)}<div class="ev-ph-t"><h1 tabindex="-1">${esc(e.name)}</h1><p class="mt">${esc(e.venue || "No venue yet")}</p>${(() => { const n = evNext(e, x); return n ? `<p class="ev-next">${esc(n.text)}</p>` : ""; })()}${urgentOn(e, x)}</div>${u ? "" : ctl}</div>
      ${eventDrop(e, x)}</section>`;
}
function renderEvents() {
  const pg = ui.evPage && eventById(ui.evPage); if (pg) return renderEventPage(pg);
  ui.evPage = null;
   const vw = evView(), vbtn = (k, l) => `<button type="button" role="radio" data-evview="${k}" aria-checked="${vw === k}">${l}</button>`;
  const vsw = `<div class="glass seg ev-view" data-refract role="radiogroup" aria-label="View" id="evView">${vbtn("list", "List")}${vbtn("grid", "Grid")}</div>`;
  const head = titleBlock("", "Events", `<div class="who-row"><div class="ev-sws">${vsw}</div></div>`);
  const add = ui.evAdding
    ? `<section class="sheet sheet-pad ev-new"><h2>New event</h2><div class="fields"><div class="field"><label for="evNewN">Event</label><input class="line-in" id="evNewN" autocomplete="off" placeholder="e.g. Christmas Party"></div>
        <div class="two"><div class="field"><label for="evNewD">Date</label><input class="line-in" id="evNewD" type="date"></div><div class="field"><label for="evNewV">Venue <span class="opt">(optional)</span></label><input class="line-in" id="evNewV" autocomplete="off" placeholder="e.g. EYA-CLI Laboratory"></div></div></div>
        <div class="m-foot"><button class="textbtn" type="button" id="evNewNo">Cancel</button><button class="key" type="button" id="evNewGo">Add event</button></div></section>`
    : "";
  const bar = filterBar();
  return head + bar + add + `<div class="lib-months" id="evList">${eventsBody()}</div>`;
}
document.addEventListener("click", (e) => {
  const c = (s) => e.target.closest(s); if (!e.target.closest("#hub")) return;
  const t = c("[data-evtoggle]"); if (t) { markSetup("events"); ui.evOpen = ui.evOpen === t.dataset.evtoggle ? null : t.dataset.evtoggle; ui.evEdit = null; keep(); renderHub(); document.querySelector(`[data-evtoggle="${t.dataset.evtoggle}"]`)?.focus(); return; }
  const vb = c("[data-evview]"); if (vb) { ui.evView = vb.dataset.evview; keep(); renderHub(); $(`[data-evview="${ui.evView}"]`)?.focus(); return; }
  const pgb = c("[data-evpage]"); if (pgb) { markSetup("events"); ui.evPage = pgb.dataset.evpage; ui.evOpen = ui.evPage; ui.evEdit = null; keep(); renderHub(); $("#hub").scrollTop = 0; $("#hubMain h1")?.focus({ preventScroll: true }); return; }
  if (c("[data-evback]")) { const id = ui.evPage; ui.evPage = null; ui.evEdit = null; keep(); renderHub(); const card = findRow(`[data-evpage="${id}"]`, drawing); card?.scrollIntoView({ block: "center" }); card?.focus({ preventScroll: true }); return; }
  const ph = c("[data-evphoto]"); if (ph) { $("#evPhIn")?.click(); return; }
  const pd = c("[data-evphotodel]"); if (pd) {
    const ev = eventById(pd.dataset.evphotodel), old = ev.photo; updateEvent(ev.id, { photo: "" }); dropPhoto(old); renderHub();
    TR.toast("Photo removed", () => { keepPhoto(old); updateEvent(ev.id, { photo: old }); renderHub(); }); return;
  }
  if (c("#evAdd")) { ui.evAdding = true; renderHub(); $("#evNewN").focus(); return; }
  if (c("#evNewNo")) { ui.evAdding = false; renderHub(); return; }
  if (c("#evNewGo")) {
    const n = $("#evNewN").value.trim(); if (!n) { $("#evNewN").focus(); TR.toast("Give the event a name"); return; }
    const ev = addEvent({ name: n, date: $("#evNewD").value, venue: $("#evNewV").value });
    ui.evAdding = false; ui.evOpen = ev.id; ui.evPage = ev.id; keep(); renderHub(); $("#hub").scrollTop = 0; TR.toast("Event added"); return;
  }
  const ed = c("[data-evedit]"); if (ed) { ui.evEdit = ed.dataset.evedit; renderHub(); $("#evN").focus(); return; }
  const dn = c("[data-evdone]"); if (dn) { ui.evEdit = null; renderHub(); return; }
  const dl = c("[data-evdel]"); if (dl) {
    const tgt = eventById(dl.dataset.evdel); if (!tgt) return;
    const n = eventKeys(tgt, eventDocs(tgt)).length;
    if (!confirm(`Delete “${tgt.name}”?\n\nAre you sure? This removes the event.${n ? `\n\nIts ${plural(n, "document", "documents")} will no longer belong to any event and may be permanently deleted once you confirm.` : ""}`)) return;
    const was = removeEvent(dl.dataset.evdel); ui.evOpen = null; ui.evPage = null; ui.evEdit = null; keep(); renderHub(); TR.toast(`Deleted “${was.e.name}”`, () => { restoreEvent(was); ui.evOpen = was.e.id; renderHub(); }); return; }
  const ev = (k) => eventById(c(`[data-${k}]`).dataset[k.replace(/-([a-z])/g, (_, x) => x.toUpperCase())]);
  // signers go to the approval panel when a document is waiting on them
  const signer = (key) => { const d = doc(key); if (reviewable(d)) { markSetup("opened"); review(d); return true; } if (signerRole() && d && needsMe(d)) { markSetup("opened"); openPath(d); return true; } return false; };
  if (c("[data-evbr]")) { const id = c("[data-evbr]").dataset.evbr; if (!signer("br:" + id)) openBR(id); return; }
  if (c("[data-evbrnew]")) { const x = eventById(c("[data-evbrnew]").dataset.evbrnew); markSetup("started"); openBR(x.id, { name: x.name, date: x.date, venue: x.venue }); TR.toast("Budget request started for " + x.name); return; }
  if (c("[data-evbp]")) { openPast(c("[data-evbp]").dataset.evbp); return; }
  if (c("[data-evlr]")) { const id = c("[data-evlr]").dataset.evlr; if (signer("lr:" + id)) return; TR.BACK.hub = true; openFlow("liq", id); return; }
  if (c("[data-evlrnew]")) { const x = eventById(c("[data-evlrnew]").dataset.evlrnew); markSetup("started"); TR.ensureReq(x.id, { name: x.name, date: x.date, venue: x.venue }); TR.BACK.hub = true; openFlow("liq", x.id); return; }
  if (c("[data-evmnnew]")) { const x = eventById(c("[data-evmnnew]").dataset.evmnnew); markSetup("started"); setView("sec"); newMinutes(true, { objectives: `To discuss ${x.name}.` }); return; }
  if (c("[data-evct]")) { const id = c("[data-evct]").dataset.evct; if (signer("ct:" + id)) return; setView("cert"); openCerts(id); return; }
  if (c("[data-evctnew]")) { const x = eventById(c("[data-evctnew]").dataset.evctnew); markSetup("started"); setView("cert"); newBatch({ event: x.name, date: x.date || todayISO(), evId: x.id }); return; }
  if (c("[data-evmn]")) { const id = c("[data-evmn]").dataset.evmn; if (signer("mn:" + id)) return; setView("sec"); openMinutes(id); return; }
});
// a new background photo for an event (shrunk and kept on this device, like proof photos)
document.addEventListener("change", async (e) => {
  if (e.target.id !== "evPhIn") return;
  const f = e.target.files && e.target.files[0], ev = eventById(e.target.dataset.ev); if (!f || !ev) return;
  try { const id = await addPhoto(f, 1600), old = ev.photo; updateEvent(ev.id, { photo: id }); if (old) dropPhoto(old); renderHub(); TR.toast("Photo added"); }
  catch { TR.toast("That file couldn’t be read as a photo"); }
});
loadPhotos().then(() => { if (device.dataset.view === "hub" && ui.tab === "events") renderHub(); });
document.addEventListener("input", (e) => {
  const id = ui.evEdit; if (!id || !e.target.closest(".ev-edit")) return;
  updateEvent(id, { name: $("#evN").value, date: $("#evD").value, venue: $("#evV").value, budgetDue: $("#evB").value });
});
document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.id && e.target.id.startsWith("evNew")) { e.preventDefault(); $("#evNewGo")?.click(); } });

/* ---- Templates and guides (monday.com's "Knowledge files", our version) ---- */
function renderGuides() {
  // the shelf: the files stand on a rail; the guide is one folder with two tabs (How it works, Deadlines)
  const gk = signerRole() ? me().role : lensRole() === "secretary" ? "secretary" : "treasurer", tab = ui.guideTab === "due" ? "due" : "how";
  const file = (href, fmt, name, tint) => `<div class="k-folder sh-file" style="--f:var(--k-f-${tint})"><span class="k-tab">${esc(fmt)}</span><div class="k-fbody"><b>${kesc(name)}</b><a class="k-btn ghost" href="${href}" download>Download</a></div></div>`;
  const opt = (k, l) => `<button type="button" role="radio" data-gtab="${k}" aria-checked="${tab === k}">${l}</button>`;
  const due = (a, b, t, x) => `<div class="sh-due"><span class="sh-day"><b>${a}</b>${b}</span><div class="sh-txt"><b>${t}</b><span class="k-meta">${x}</span></div></div>`;
  return `<div class="k k-scr"><header class="k-head"><h1 class="k-title" tabindex="-1">Templates and guides</h1></header>
    <div class="k-panel"><div class="sh-shelf">${file("/assets/letterhead.png", "PNG · Long bond, 8.5 × 13 in", "Chapter letterhead", "budget")}${file("/assets/cert-bg.jpg", "JPG · A4 landscape", "Certificate background", "cert")}${file(ORIGINALS.acm, "PNG, transparent", "AUF-ACM logo", "min")}${file(ORIGINALS.ccs, "PNG, transparent", "AUF CCS logo", "min")}</div></div>
    <div class="k-folder white sh-guide"><span class="k-tab">Guide</span><div class="k-fbody">
      <div class="k-seg" role="radiogroup" aria-label="Guide">${opt("how", "How it works")}${opt("due", "Deadlines")}</div>
      ${tab === "how" ? `<ol class="sh-steps">${GUIDE[gk].map((g) => `<li><span>${kesc(g)}</span></li>`).join("")}</ol>`
        : `<div class="sh-dues">${due("Day after", "the event", "Liquidation report", "Due the day after the event (chapter meeting, Sep 11, 2026).")}${due("Set per", "event", "Budget request", "Due on the date the Treasurer sets for each event, in Events → Edit.")}</div>`}
    </div></div></div>`;
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-gtab]"); if (!b || !b.closest("#hub")) return; ui.guideTab = b.dataset.gtab; keep(); renderHub(); $(`[data-gtab="${ui.guideTab}"]`)?.focus(); });

/* Ctrl/⌘ K: jump to the search box on Events (the one search in the hub) */
document.addEventListener("keydown", (e) => {
  if (!((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && device.dataset.view === "hub")) return;
  e.preventDefault(); if (ui.tab !== "events" || ui.evPage) { ui.tab = "events"; ui.evPage = null; keep(); renderHub(); }
  $("#libQ")?.focus(); $("#libQ")?.select();
}, true);

/* ---- Settings ---- */
const SIGN = [
  ["president", "AUF-ACM Chair", () => ORG.president, (v) => (ORG.president = v)],
  ["t0", "Treasurer", () => ORG.treasurers[0], (v) => { ORG.treasurers[0] = v; ORG.treasurer = v; }],
  ["t1", "Treasurer", () => ORG.treasurers[1], (v) => (ORG.treasurers[1] = v)],
  ["s0", "Secretary", () => ORG.secretaries[0], (v) => (ORG.secretaries[0] = v)],
  ["s1", "Secretary", () => ORG.secretaries[1], (v) => (ORG.secretaries[1] = v)],
  ["adviser", "Adviser", () => ORG.adviser, (v) => (ORG.adviser = v)],
  ["through", "CSC Treasurer (the letter goes through)", () => ORG.through.name, (v) => (ORG.through.name = v)],
  ["to", "CSC President (the letter is addressed to)", () => ORG.to.name, (v) => (ORG.to.name = v)],
];
// the roster: one card per person, grouped (the chapter's officers, then the CSC), each name editable in place
const ROSTER_ROLE = { president: "AUF-ACM Chair", adviser: "Adviser", t0: "Treasurer · 1", t1: "Treasurer · 2", s0: "Secretary · 1", s1: "Secretary · 2", through: "CSC Treasurer", to: "CSC President" };
// what each signer does to the paper, on their stamp
const ROSTER_VERB = { president: "Signs", adviser: "Notes", t0: "Prepares", t1: "Prepares", s0: "Prepares", s1: "Prepares", through: "Receives", to: "Approves" };
/* ---- Budget Tracker (the Treasurer's; the Chair views it): the chapter's Breakdown of Expenses sheet, same columns and merged cells.
   It fills itself from the liquidation reports; nothing is typed here. ---- */
const amt = (n) => (n < 0 ? `(${nf.format(-n)})` : nf.format(n));
// the tracker's rows: every request in the tracker, with its receipts and totals
function trackerRows() {
  return REQS.map((r) => { const ev = eventById(r.id), name = (ev && ev.name) || r.short || r.name, { items } = TR.evData(r.id), Al = TR.evAllot(r); return { r, name, items, Al, Tt: items.reduce((x, i) => x + TR.lTot(i), 0), pend: items.some((i) => !TR.lp(i)) }; });
}
// each event's two documents, as the tracker offers them: open it if it exists, else start it
function trackerDocs(r, Al, items) {
  const br = TR.brState(r.id), past = !br && r.ok && !r.fromBR && !r.provisional;
  const lrOk = Al != null || r.provisional;
  return {
    br: { open: !!br || past, status: br ? brLabel(br) : past ? "Approved" : "Not started" },
    lr: { open: lrOk && items.length > 0, status: !lrOk ? "Not started" : items.length ? (r.provisional ? "Draft" : STAGE[lrState(r.id).stage].b) : "Not started" },
  };
}
function renderTracker() {
  const { T, A } = TR.semTotals(), df = A - T, see = trackerView();
  const head = `<header class="k-head"><p class="k-kicker">1st semester, A.Y. 2026–27${see ? " · View only" : ""}</p><h1 class="k-title" tabindex="-1">Budget Tracker</h1></header>`;
  const data = trackerRows();
  const nOver = data.filter((x) => x.Al != null && x.Tt > x.Al).length;
  const stats = `<div class="k-stats"><div class="k-stat"><span>Allotted</span><b>${peso(A)}</b></div><div class="k-stat"><span>Spent</span><b>${peso(T)}</b></div><div class="k-stat${df < 0 ? " over" : ""}"><span>${df < 0 ? "Deficit" : "Excess"}</span><b>${peso(Math.abs(df))}</b></div>${nOver ? `<div class="k-stat"><span>Events</span>${kmark("over", String(nOver))}</div>` : ""}</div>`;
  // one view at a time, so no total shows twice: the drawer (the answer) or the chapter's own sheet (for printing)
  const v = ui.tkView === "sheet" ? "sheet" : "glance", opt = (k, l) => `<button type="button" role="radio" data-tkview="${k}" aria-checked="${v === k}">${l}</button>`;
  const sw = `<div class="k-seg" role="radiogroup" aria-label="Show">${opt("glance", "At a glance")}${opt("sheet", "Chapter sheet")}</div>`;
  // the drawer: a folder's height is its allotted budget; the pale ink inside is what was spent; over budget shows above the dashed line.
  // Clicking the folder opens its liquidation report; its budget request has its own button (Dec 21: documents open directly)
  const max = Math.max(1, ...data.map((x) => x.Al || 0));
  const fold = ({ r, name, items, Al, Tt }) => {
    const d = trackerDocs(r, Al, items);
    const lr = `<button class="k-btn ghost dr-lr" type="button" data-tkdoc="lr:${r.id}" aria-label="${d.lr.open ? "Liquidation report" : "Start the liquidation report"}, ${esc(name)}"><span>${d.lr.open ? "Liquidation" : "Start liquidation"}</span></button>`;
    const br = `<button class="k-btn ghost dr-br" type="button" data-tkdoc="br:${r.id}" aria-label="${d.br.open ? "Budget request" : "Start the budget request"}, ${esc(name)}"><span>${d.br.open ? "Budget request" : "Start budget request"}</span></button>`;
    // view only: the documents there are, with where each one is; nothing is started here
    const seen = (k, name0, x) => (x.open ? `<button class="k-btn ghost dr-${k}" type="button" data-tkdoc="${k}:${r.id}" aria-label="View the ${name0}, ${esc(name)}, ${esc(x.status)}"><span>${k === "lr" ? "Liquidation" : "Budget request"}</span></button>` : `<p class="k-meta dr-no">No ${name0} yet</p>`);
    // the two documents sit below the drawer's floor, so a folder's height stays its budget
    const docs = `<div class="dr-docs">${see ? seen("br", "budget request", d.br) + seen("lr", "liquidation report", d.lr) : br + lr}</div>`;
    if (Al == null) return `<div class="dr-col"><div class="k-folder dr-f dr-none"><span class="k-tab">${kesc(name)}</span><div class="k-fbody" style="--h:72px"><span class="k-meta">${r.provisional ? "Budget not approved yet" : "No approved budget yet"}</span></div></div>${docs}</div>`;
    const over = Tt > Al, h = Math.round(96 + (Al / max) * 160), fill = Al ? Math.round(Math.min(1, Tt / Al) * 100) : 0;
    const body = !items.length ? `<span class="k-num">Nothing spent of ${peso(Al)}</span>` : `${over ? `<div class="dr-over">${kmark("over")}<span class="k-num">${peso(Tt - Al)} over</span></div>` : ""}<span class="k-num">${peso(Tt)} of ${peso(Al)}</span>${over ? "" : `<span class="k-meta k-num">${peso(Al - Tt)} left</span>`}`;
    return `<div class="dr-col"><div class="k-folder dr-f" style="--f:var(--k-f-budget)"><span class="k-tab">${kesc(name)}</span><div class="k-fbody" style="--h:${h}px;--fill:${fill}%">${body}</div></div>${docs}</div>`;
  };
  const drawer = `<div class="k-panel white"><div class="dr-files">${data.map(fold).join("")}</div><p class="k-meta">A folder’s height is its allotted budget; the pale ink inside is what was spent. Over budget shows above the dashed line.</p></div>`;
  // the chapter's Breakdown of Expenses sheet, without sideways scrolling (Dec 21): one header band per event with its totals and
  // documents, then its receipts in four columns. Every one of the chapter's 13 column titles stays on screen, grouped where the
  // sheet merges them; the CSV download carries the 13 columns as they are.
  const fig = (t, v, cls = "") => `<div class="tks-fig"><dt>${t}</dt><dd class="k-num${cls}">${v}</dd></div>`;
  const docCell = (t, key, d) => `<div class="tk-doc"><span class="k-meta">${t}</span>${see ? `<span class="k-meta tk-st8">${esc(d.status)}</span>` : ""}${see && !d.open ? "" : `<button class="k-btn ghost" type="button" data-tkdoc="${key}"><span>${see ? "View" : d.open ? "Open" : "Start"}</span></button>`}</div>`;
  const ITEMS_HEAD = `<thead><tr><th scope="col">Particulars</th><th scope="col">Brand / Store<span class="tk-sub">Invoice Number</span></th><th scope="col" class="n">Units × Unit Price</th><th scope="col" class="n">Total Unit Price</th></tr></thead>`;
  const events = data.map(({ r, name, items, Al, Tt, pend }) => {
    const d = trackerDocs(r, Al, items), dd = Al == null ? null : Al - Tt;
    const band = `<div class="tk-band"><div class="tk-name"><span class="k-meta">Event</span><h3 class="k-h">${kesc(name)}</h3></div>
      <dl class="tks-figs">${fig("Total Actual Expense", items.length ? nf.format(Tt) : "—")}${fig("Allotted Budget", Al == null ? "—" : nf.format(Al))}${fig("Excess (Deficit)", Al == null || !items.length ? "—" : pend ? "pending" : amt(dd), !pend && dd < 0 && items.length ? " neg" : "")}</dl>
      <div class="tk-docs">${docCell("Budget Request Document", "br:" + r.id, d.br)}${docCell("Liquidation Report Document", "lr:" + r.id, d.lr)}</div></div>`;
    if (!items.length || Al == null) return `<section class="tk-ev">${band}<p class="k-meta tk-none">${Al == null ? (r.provisional ? "Draft · budget not approved yet" : "No approved budget yet") : "No receipts yet"}</p></section>`;
    const rcs = TR.rcBlocks(items).map((blk) => {
      const r0 = blk.rows[0], bt = blk.rows.reduce((a, i) => a + TR.lTot(i), 0), m = blk.rows.length, store = r0.store || r0.ref || "";
      const st = `<td class="tk-st" rowspan="${m}">${store ? `<b>${kesc(store)}</b>` : "—"}${r0.inv ? `<span class="k-meta">${kesc(r0.inv)}</span>` : ""}</td>`;
      const rows = blk.rows.map((i, k) => `<tr><td class="tk-p">${kesc(i.name)}</td>${k === 0 ? st : ""}<td class="n tk-u">${esc(i.units)} × ${TR.lp(i) ? nf.format(i.price) : "—"}</td><td class="n tk-t">${TR.lp(i) ? nf.format(TR.lTot(i)) : "needs a price"}</td></tr>`).join("");
      return `<tbody class="tk-rc">${rows}<tr class="tk-rt"><th scope="row" colspan="3">Receipt Total</th><td class="n">${nf.format(bt)}</td></tr></tbody>`;
    }).join("");
    return `<section class="tk-ev">${band}<table class="tk-items"><caption class="sr">Receipts for ${esc(name)}</caption>${ITEMS_HEAD}${rcs}</table></section>`;
  }).join("");
  const sheet = `<div class="k-panel white tks-sheet"><div class="tk-top"><h2 class="k-h">AUF-ACM Student Chapter Breakdown of Expenses, A.Y. <span class="k-nw">2026–27</span></h2><button class="k-btn ghost" type="button" id="tkCsv"><span>Download as CSV</span></button></div>
    ${events}
    <section class="tk-ev tks-sum"><div class="tk-band"><div class="tk-name"><h3 class="k-h">Semester total</h3></div><dl class="tks-figs">${fig("Total Actual Expense", nf.format(T))}${fig("Allotted Budget", nf.format(A))}${fig("Excess (Deficit)", amt(df), df < 0 ? " neg" : "")}</dl></div></section></div>`;
  return `<div class="k k-scr">${head}<div class="k-panel">${stats}<div>${sw}</div></div>${v === "sheet" ? sheet : drawer}</div>`;
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-tkview]"); if (!b || !b.closest("#hub")) return; ui.tkView = b.dataset.tkview; keep(); renderHub(); $(`[data-tkview="${ui.tkView}"]`)?.focus(); });
// the chapter's sheet as a file, with its 13 columns as they are: merged cells carry their value on the group's first row
const SHEET_COLS = ["Event", "Invoice Number", "Brand / Store", "Unit Price", "Particulars", "Units", "Total Unit Price", "Receipt Total", "Total Actual Expense", "Allotted Budget", "Excess (Deficit)", "Budget Request Document", "Liquidation Report Document"];
function sheetCSV() {
  const q = (v) => { const t = String(v ?? ""); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }, n2 = (v) => (Number(v) || 0).toFixed(2);
  const out = [SHEET_COLS];
  for (const { r, name, items, Al, Tt, pend } of trackerRows()) {
    const d = trackerDocs(r, Al, items), ev = [name], tail = [items.length ? n2(Tt) : "", Al == null ? "" : n2(Al), Al == null || !items.length ? "" : pend ? "pending" : (Al - Tt < 0 ? `(${n2(Tt - Al)})` : n2(Al - Tt)), d.br.status, d.lr.status];
    if (!items.length) { out.push([...ev, "", "", "", "", "", "", "", ...tail]); continue; }
    let first = true;
    for (const blk of TR.rcBlocks(items)) {
      const r0 = blk.rows[0], bt = blk.rows.reduce((a, i) => a + TR.lTot(i), 0);
      blk.rows.forEach((i, k) => { out.push([first ? name : "", k === 0 ? r0.inv || "" : "", k === 0 ? r0.store || r0.ref || "" : "", TR.lp(i) ? n2(i.price) : "", i.name, i.units, TR.lp(i) ? n2(TR.lTot(i)) : "", k === 0 ? n2(bt) : "", ...(first ? tail : ["", "", "", "", ""])]); first = false; });
    }
  }
  const { T, A } = TR.semTotals();
  out.push(["Semester total", "", "", "", "", "", "", "", n2(T), n2(A), A - T < 0 ? `(${n2(T - A)})` : n2(A - T), "", ""]);
  return "\ufeff" + out.map((row) => row.map(q).join(",")).join("\r\n") + "\r\n";
}
document.addEventListener("click", (e) => {
  if (!e.target.closest("#tkCsv")) return;
  const u = URL.createObjectURL(new Blob([sheetCSV()], { type: "text/csv;charset=utf-8" })), a = document.createElement("a");
  a.href = u; a.download = "AUF-ACM Breakdown of Expenses AY 2026-27.csv"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000);
  TR.toast("Sheet downloaded with its 13 columns");
});
// Budget Tracker → the document itself, in the same viewer Events uses (its stamp when approved; Copy as image, Download, Print)
function openTrackerDoc(key) {
  if (trackerView()) return viewTrackerDoc(key);
  const [kind, id] = key.split(":"), r = REQS.find((x) => x.id === id), ev = eventById(id) || r || {}, pre = { name: ev.name || (r && r.name) || "", date: ev.date || "", venue: ev.venue || "" };
  TR.BACK.label = "Budget Tracker";
  if (kind === "br") {
    const d = doc("br:" + id); if (d && reviewable(d)) { review(d); return; }
    const st = TR.brState(id);
    if (st) { openBR(id); TR.go(st.stage > 0 ? "done" : st.items.length ? "review" : st.step, { force: true, instant: true, noFocus: true }); return; }
    if (r && r.ok && !r.fromBR && !r.provisional) { openPast(id); return; }
    markSetup("started"); openBR(id, pre); TR.toast("Budget request started for " + (pre.name || "this event")); return;
  }
  if (!r || !r.ok) { markSetup("started"); TR.ensureReq(id, pre); }
  TR.BACK.hub = true; openFlow("liq", id);
  const st = lrState(id); if (st.stage === 0 && TR.evData(id).items.length) TR.go("review", { force: true, instant: true, noFocus: true });
}
// the Chair's: the same paper as it prints, with Print, Download and Copy, and nothing to change, sign or start.
// Comments and marks are the officers' own business, so they stay off a paper the faculty may be looking at
function viewTrackerDoc(key) {
  const [kind, id] = key.split(":"), d = kind === "br" ? doc("br:" + id) || doc("bp:" + id) : doc("lr:" + id); if (!d) return;
  const area = TR.area(), done = () => { TR.showArea(area); renderHub(); $(`#hub [data-tkdoc="${key}"]`)?.focus({ preventScroll: true }); };
  const A = adapterOf(d, { isOwner: () => false, onClose: done }); A.doc = null; TR.showArea(kind === "lr" ? "liq" : "req");
  openReview(A, { read: true, view: statusLabel(d) });
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-tkdoc]"); if (!b || !b.closest("#hub")) return; openTrackerDoc(b.dataset.tkdoc); });
// said on the sign-in screen and in Settings, so sample records are never taken for the chapter's own
const DEMO_NOTE = DEMO ? `<p class="demo-note"><b>Demo</b><span>Fictional records and test users, kept only in this browser. Nothing here is real or official.</span></p>` : "";
function renderSettings() {
  const u = me();
  // the desk: a nameplate for whoever is signed in, sound and motion, the signatories (a stamp says what each does), and the footer list
  const seg = (k, l) => `<button type="button" role="radio" data-motion="${k}" aria-checked="${feel.motion === k}">${l}</button>`;
  const plate = `<div class="dk-set"><div class="k-plate"><span class="k-plate-role">${kesc(ROLES[u.role])}</span><b class="k-plate-name">${kesc(u.name)}</b><span class="k-plate-acc">${DEMO ? "Test user (demo)" : "@auf.edu.ph Google account"}</span></div><div class="k-acts"><button class="k-btn ghost" type="button" id="signOut">Sign out</button>${DEMO ? `<button class="k-btn ghost" type="button" id="demoReset">Reset the demo</button>` : ""}</div>${DEMO_NOTE}</div>`;
  const set = `<div class="k-panel dk-set"><h2 class="k-h">Sound and motion</h2><ul>
    <li class="k-pair"><span class="st-t"><b id="fsL">Sound</b><span class="k-meta" id="fsD">Paper and stamp sounds when you add a line, send, or see a document approved.</span></span><button class="k-btn ghost st-sw" type="button" role="switch" id="fSound" aria-checked="${feel.sound}" aria-labelledby="fsL" aria-describedby="fsD">${feel.sound ? "On" : "Off"}</button></li>
    ${feel.sound ? `<li class="k-pair"><label for="fVol"><b>Volume</b></label><div class="dk-vol"><input type="range" id="fVol" min="0" max="1" step="0.05" value="${feel.volume}"><button class="k-btn ghost" type="button" id="fTest">Play a sample</button></div></li>` : ""}
    <li class="k-pair"><span class="st-t"><b id="fmL">Motion</b><span class="k-meta" id="fmD">System follows this device’s own setting.</span></span><div class="k-seg" role="radiogroup" aria-labelledby="fmL" aria-describedby="fmD">${seg("system", "System")}${seg("full", "Full")}${seg("reduced", "Reduced")}</div></li></ul></div>`;
  const sig = (k) => { const [, , g] = SIGN.find((x) => x[0] === k); return `<li class="k-row dk-sig"><div class="k-row-in"><span class="k-stamp">${ROSTER_VERB[k]}</span><div class="k-field"><label for="sg-${k}">${esc(ROSTER_ROLE[k])}</label><textarea class="k-grow" rows="1" id="sg-${k}" data-sign="${k}" autocomplete="off" spellcheck="false">${esc(g())}</textarea></div></div></li>`; };
  const sigs = `<div class="k-panel white"><h2 class="k-h">Document signatories</h2><p class="k-meta">Who signs. Printed on every Budget Request and Liquidation report, with the officer who prepared it.</p><ul>${["president", "adviser", "t0", "t1", "s0", "s1", "through", "to"].map(sig).join("")}</ul></div>`;
  const offs = `<div class="k-panel"><h2 class="k-h">Printed in the letterhead footer</h2><ul id="offRows">${ORG.officers.map(offRow).join("")}</ul>
    <div class="k-acts"><button class="k-btn ghost" type="button" id="offAdd">Add an officer</button><button class="k-btn quiet" type="button" id="orgReset">Restore the chapter’s defaults</button></div></div>`;
  markSetup("profile");
  return `<div class="k k-scr"><header class="k-head"><h1 class="k-title" tabindex="-1">Settings</h1></header><div class="dk-top">${plate}${set}</div>${sigs}${offs}</div>`;
}
const offRow = (o, i) => `<li class="k-row dk-off" data-off="${i}"><div class="k-row-in"><div class="dk-off-f">
  <div class="k-field"><label class="sr" for="of-n${i}">Name</label><textarea class="k-grow" rows="1" id="of-n${i}" data-of="0" autocomplete="off" spellcheck="false" placeholder="Full name">${esc(o[0])}</textarea></div>
  <div class="k-field"><label class="sr" for="of-p${i}">Position</label><textarea class="k-grow" rows="1" id="of-p${i}" data-of="1" autocomplete="off" spellcheck="false" placeholder="Position">${esc(o[1])}</textarea></div>
  <div class="k-field"><label class="sr" for="of-s${i}">Section</label><textarea class="k-grow" rows="1" id="of-s${i}" data-of="2" autocomplete="off" spellcheck="false" placeholder="e.g. BSCS 3A">${esc(o[2])}</textarea></div></div>
  <button class="k-btn icon quiet" type="button" data-offdel="${i}" aria-label="Remove ${esc(o[0] || "this officer")}"><svg class="i" aria-hidden="true"><use href="#i-trash"/></svg></button></div></li>`;
document.addEventListener("input", (e) => {
  if (e.target.id === "fVol") { setVolume(e.target.value); return; }
  const s = e.target.closest("[data-sign]");
  if (s) { SIGN.find((x) => x[0] === s.dataset.sign)[3](s.value); saveOrg(); TR.saved(); return; }
  const o = e.target.closest("[data-of]");
  if (o) { const i = Number(o.closest("[data-off]").dataset.off); ORG.officers[i][Number(o.dataset.of)] = o.value; saveOrg(); }
});
document.addEventListener("click", (e) => {
  if (e.target.closest("#fSound")) { setSound(!feel.sound); renderHub(); $("#fSound")?.focus(); return; }
  if (e.target.closest("#fTest")) { sfx("approve"); return; }
  const mo = e.target.closest("[data-motion]"); if (mo) { setMotion(mo.dataset.motion); renderHub(); $(`[data-motion="${mo.dataset.motion}"]`)?.focus(); return; }
  if (e.target.closest("#demoReset")) { if (confirm("Reset the demo?\n\nEvery change made in this browser is removed and the sample data comes back.")) resetDemo(); return; }
  if (e.target.closest("#signOut")) { setSession(null); closeDraft(); TR.toast("Signed out"); setView("signin"); return; }
  if (e.target.closest("#offAdd")) { ORG.officers.push(["", "", ""]); saveOrg(); renderHub(); $(`#of-n${ORG.officers.length - 1}`)?.focus(); return; }
  const d = e.target.closest("[data-offdel]");
  if (d) {
    const i = Number(d.dataset.offdel), was = ORG.officers.splice(i, 1)[0]; saveOrg(); renderHub();
    TR.toast(`Removed “${was[0] || "officer"}”`, () => { ORG.officers.splice(i, 0, was); saveOrg(); renderHub(); });
    return;
  }
  if (e.target.closest("#orgReset")) {
    const before = JSON.parse(JSON.stringify({ to: ORG.to, through: ORG.through, president: ORG.president, treasurer: ORG.treasurer, adviser: ORG.adviser, officers: ORG.officers, treasurers: ORG.treasurers, secretaries: ORG.secretaries }));
    Object.assign(ORG, JSON.parse(JSON.stringify(ORG0))); saveOrg(); renderHub();
    TR.toast("Chapter defaults restored", () => { Object.assign(ORG, before); saveOrg(); renderHub(); });
  }
});

/* ---------------- Sign in (draft: no real Google yet) ---------------- */
let signAs = "treasurer", signWait = false; // the view the demo starts in; signWait: the screen for someone nobody has confirmed yet
const DOES = {
  treasurer: "Prepares budget requests and liquidation reports, and keeps the Budget Tracker.",
  secretary: "Prepares minutes and certificates, and runs Meeting mode.",
  president: "Signs or returns every document, and writes to the officers.",
  adviser: "Notes budget requests and liquidation reports once the Chair has signed them.",
};
const DOT = { ok: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8.4l2.6 2.6L12 5.4"/></svg>` };
// after a school sign-in, until an admin confirms the person is an officer. The demo shows the screen; the backend decides it
const waitHTML = () => `<h2 tabindex="-1" id="wtT">Waiting for confirmation</h2><p>Your school account works, but the hub doesn’t know yet if you’re an officer.</p>
      <ol class="wt-steps">${[["ok", "School account checked", "You signed in with an AUF Google account."], ["now", "Officer confirmation", "An admin checks your name and gives you your role. You’ll get an email once it’s done."], ["", "Into the hub", "You’ll see your own name, your role and your Inbox."]].map(([c, t, d]) => `<li class="${c}"${c === "now" ? ' aria-current="step"' : ""}><span class="wt-dot" aria-hidden="true">${DOT[c] || ""}</span><span><b>${t}</b><span>${d}</span></span></li>`).join("")}</ol>
      <p>Until then, you can’t see any records.</p>
      <p class="demo-note"><b>Demo</b><span>This only shows the screen. No one is signed in, and nobody was asked to confirm anything.</span></p>
      <button class="key light" type="button" id="wtBack">Back to sign-in</button>`;
function renderSignin() {
  // The Bureau's first screen: the name in display type on the sky; three real folders on a visible grid,
  // tied by the cyan routing string; the navy panel holds sign-in and the sound choice (nothing plays until chosen)
  // depth carries the status: waiting on you = on your desk (lifted), sent = with someone else (lower), approved = filed flat
  const fold = (k, kind, ev, st) => `<div class="bfold" data-depth="${st === "done" ? "flat" : st === "wait" ? "away" : "desk"}" style="--f:var(--f-${k})"><span class="bf-tab">${kind}</span><b>${ev}</b>${mkWord(st)}</div>`;
  const soundP = feel.sound ? "Sound is on. Settings can turn it off." : feel.asked ? "Sound is off. Settings can turn it on." : `<b>Sound is off.</b> Soft paper and stamp sounds can play when you add a line, send, or see a document approved. Nothing plays until you choose.`;
  $("#signin").innerHTML = `<div class="b-land">
    <div class="b-hero"><div class="si-mark">${logoHTML("light")}</div>
      <p class="b-kick">AUF-ACM Student Chapter · Treasurer and Secretary</p>
      <h1 class="b-display">SecTreas Hub</h1>
      <p class="b-lede">Budget requests, liquidation reports, minutes and certificates, from the first draft to the last signature.</p>
      <div class="b-board" aria-hidden="true"><svg class="b-string" viewBox="0 0 100 40" preserveAspectRatio="none"><path d="M4 30 C 22 30, 22 8, 40 8 S 60 32, 78 32 S 92 12, 97 12" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>
        ${fold("budget", "Budget request", "General Assembly", "wait")}${fold("liq", "Liquidation report", "Night Code Sprint", "ret")}${fold("min", "Minutes", "Hackathon 2026", "done")}</div></div>
    <div class="b-panel">${signWait ? waitHTML() : `
      <h2>${DEMO ? "Demo sign-in" : "Sign in"}</h2><p>${DEMO ? "One test user, four views. There is no password." : "With your AUF Google account."}</p>${DEMO_NOTE}
      <div class="si-view"><h3 id="siV">Start as</h3><div class="k-seg" role="radiogroup" aria-labelledby="siV">${VIEWS.map(([k, l]) => `<button type="button" role="radio" data-as="${k}" aria-checked="${k === signAs}" tabindex="${k === signAs ? 0 : -1}">${l}</button>`).join("")}</div>
        <p class="si-does" aria-live="polite">${DOES[signAs]}</p></div>
      <button class="key light" type="button" id="siGo"><span>Open as the ${siWord()}</span><svg class="i"><use href="#i-arrow"/></svg></button>
      <div class="si-real"><h3>When the hub goes live</h3><p>Officers sign in with their own AUF Google account. Their name and role appear after an admin confirms them.</p><button class="textbtn" type="button" id="wtShow">See the waiting screen</button></div>
      ${DEMO ? `<button class="ghost light" type="button" id="demoResetSi">Reset the demo</button>` : ""}<div class="b-gate" role="group" aria-label="Sound"><p>${soundP}</p>${feel.sound || feel.asked ? "" : `<div><button class="ghost light" type="button" data-sgate="on">Turn sound on</button><button class="ghost light" type="button" data-sgate="off">Keep it quiet</button></div>`}</div>`}
    </div></div>`;
  ksegs($("#signin"));
}
const siWord = () => VIEWS.find((v) => v[0] === signAs)[1];
document.addEventListener("click", (e) => {
  const g = e.target.closest("[data-sgate]"); if (!g) return;
  feel.asked = true; setSound(g.dataset.sgate === "on"); if (feel.sound) sfx("open");
  const box = g.closest(".b-gate"); if (box) { box.innerHTML = `<p tabindex="-1">${g.dataset.sgate === "on" ? "Sound is on. Settings can turn it off." : "Sound stays off. Settings can turn it on."}</p>`; box.querySelector("p").focus(); }
});
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-as]");
  if (a) { // only what changes is drawn again, so the switch can slide
    signAs = a.dataset.as; document.querySelectorAll("[data-as]").forEach((b) => { b.tabIndex = b === a ? 0 : -1; });
    $(".si-does").textContent = DOES[signAs]; $("#siGo span").textContent = `Open as the ${siWord()}`; return;
  }
  if (e.target.closest("#wtShow")) { signWait = true; renderSignin(); $(".b-panel").scrollTop = 0; $("#wtT").focus(); return; }
  if (e.target.closest("#wtBack")) { signWait = false; renderSignin(); $("#wtShow").focus(); return; }
  if (e.target.closest("#demoResetSi")) { if (confirm("Reset the demo?\n\nEvery change made in this browser is removed and the sample data comes back.")) resetDemo(); return; }
  if (e.target.closest("#siGo")) {
    setSession(testUser(signAs));
    $("#toast").classList.remove("show"); // the "Signed out" message from before doesn't follow you in
    ui.tab = "events";
    setView("hub");
  }
});

/* ---------------- approval path panel ---------------- */
let apKey = null, apFrom = null, apReturning = false;
function openPath(d) { apKey = d.key; apFrom = document.activeElement; apReturning = false; renderPath(); $("#apScrim").hidden = false; $("#apSheet").hidden = false; $("#apSheet").querySelector("h2").focus(); }
function closePath() { $("#apScrim").hidden = true; $("#apSheet").hidden = true; apKey = null; apFrom && apFrom.focus && apFrom.focus(); }
function renderPath() {
  const d = doc(apKey); if (!d) return closePath();
  const st = d.st(), sg = st.stage, u = me(), ret = isReturned(st);
  const sec = isSec(d), owner = ownerName(d);
  const ROWS = sec ? [ // the Secretary's documents: the AUF-ACM Chair approves them, nobody else
    [1, "Secretary", d.prep, "Prepares and submits", "Submitted"],
    [4, CHAIR, ORG.president, "Approves", "Approved"],
  ] : [
    [1, "Treasurer", TR.prep(st), "Prepares and submits", "Submitted"],
    [2, CHAIR, ORG.president, "Signs", "Signed"],
    [3, "Adviser", ORG.adviser, "Notes", "Noted"],
    [4, "CSC Treasurer", ORG.through.name, "Receives", "Received"],
    [4, "CSC", ORG.to.name, "Approves", "Approved"],
  ];
  const ROLE_KEY = { Treasurer: "treasurer", Secretary: "secretary", [CHAIR]: "president", Adviser: "adviser" }; // "recorded by" shows only when someone else recorded it
  const logFor = (to) => (st.log || []).filter((x) => x.to === to).pop();
  const nextIdx = ROWS.findIndex(([at]) => sg < at);
  const rows = ROWS.map(([at, role, name, does, past], i) => {
    const done = sg >= at || d.past, next = i === nextIdx && !d.past, lg = done && logFor(at);
    const cls = done ? "done" : next ? (ret && i === 0 ? "ret" : "next") : "";
    const stx = done ? past : next ? (ret && i === 0 ? "Returned" : "Next") : "Waiting";
    const det = lg ? `${esc(past)} ${when(lg.at)}${lg.by && lg.role !== ROLE_KEY[role] ? ` · recorded by <b>${esc(lg.by)}</b>` : ""}` : esc(does);
    return `<li class="${cls}"><span class="dot" aria-hidden="true"></span><span><span class="r">${esc(role)}</span><span class="d" style="display:block">${esc(name)}</span><span class="d" style="display:block">${det}</span></span><span class="st">${stx}</span></li>`;
  }).join("");
  const who = nextRole(d), mineNow = !d.past && who === lensRole() && !toConfirm(st);
  let now;
  if (d.past) now = `<b>Approved</b>A past budget request. Its approved amounts feed the Liquidation tracker.`;
  else if (toConfirm(st)) now = `<b>${sec ? "Approved" : "Signed"} with changes</b>${esc(st.review.by)} changed the document. Waiting for the ${owner} to confirm.`;
  else if (ret) now =`<b>Returned to draft</b>${esc((lastLog(st).note || "").replace(/^Returned:?\s*/, "")) || "No note."} · ${esc(lastLog(st).by)}, ${when(lastLog(st).at)}`;
  else if (sg === 0) now = `<b>Draft</b>Not sent yet. ${sec ? "Send it to the Chair from Preview." : "Submit it from Preview & print."}`;
  else if (sg === 4) now = `<b>${sec ? `Approved by the ${CHAIR}` : esc(STAGE[4].t)}</b>Done. Nothing else to sign.`;
  else if (mineNow) now = `<b>Your turn</b>${sg === 3 ? "The CSC officers don’t use the hub. Record it here once the CSC approves it." : `It’s waiting for your ${sec ? "approval" : sg === 1 ? "signature" : "note"}.`}`;
  else now = `<b>${sec ? "With the Chair" : esc(STAGE[sg].t)}</b>Waiting for ${esc(ROWS[nextIdx]?.[2] || "")}${sg === 3 ? ". The Treasurer records the CSC’s approval." : "."}`;
  const ACT = sec ? { 1: "Approve" } : { 1: "Mark as signed", 2: "Mark as noted", 3: "Record the CSC’s approval" };
  let acts = "";
  if (reviewable(d)) { // a Budget Request is checked on the paper itself, not signed from this panel
    acts = `<button class="key" type="button" id="apReview">${ownerNow(d) ? "See the marked changes" : "Review the document"}</button>`;
  } else if (mineNow) {
    acts = apReturning
      ? `<div class="ap-ret"><label class="lab" for="apNote" style="font-weight:500;font-size:var(--fs-sm)">Why is it going back?</label><textarea class="line-in grow-ta" id="apNote" rows="2" placeholder="e.g. Please split the snacks into two lines"></textarea>
          <button class="key" type="button" id="apRetGo">Return to the ${owner}</button><button class="ghost" type="button" id="apRetNo">Cancel</button></div>`
      : `<button class="key" type="button" id="apFwd">${ACT[sg]}<svg class="i"><use href="#i-check"/></svg></button>
         <button class="ghost" type="button" id="apOpen">Open the document</button>
         <button class="textbtn danger" type="button" id="apRet" style="justify-self:start;margin:0">Return with a note</button>`;
  } else if (!d.past && ownerNow(d)) {
    acts = `<button class="${sg === 0 ? "key" : "ghost"}" type="button" id="apOpen">${sg === 0 ? "Open to finish and submit" : "Open the document"}</button>`;
  } else if (!d.past) {
    acts = `<button class="ghost" type="button" id="apOpen">Open the document</button>`;
  }
  acts += commentsBtn(d);
  const DID = sec ? { 0: "Back to draft", 1: "Submitted", 4: `Approved by the ${CHAIR}` } : { 0: "Back to draft", 1: "Submitted", 2: `Signed by the ${CHAIR}`, 3: "Noted by the Adviser", 4: "Approved by the CSC" };
  const hist = st.log || [];
  const log = hist.some((x) => x.to === 0) ? hist.slice(-8).reverse().map((x) => `<li><b>${esc(x.to === 0 ? (x.note || DID[0]) : DID[x.to])}</b> · ${esc(x.by)} · ${when(x.at)}</li>`).join("") : "";
  $("#apSheet").innerHTML = `<div class="ap-grab" aria-hidden="true"></div>
    <div class="ap-top"><div><h2 id="apT" tabindex="-1">${esc(d.title)}</h2><div class="mt">${esc(d.type)} · Who signs</div></div><button class="icon-btn" type="button" id="apX" aria-label="Close"><svg class="i"><use href="#i-x"/></svg></button></div>
    <p class="ap-now">${now}</p><ol class="path">${rows}</ol>
    ${acts ? `<div class="ap-acts">${acts}</div>` : ""}
    ${log ? `<ol class="ap-log" aria-label="History">${log}</ol>` : ""}`;
}
function moveDoc(d, to, note) {
  const st = d.st();
  st.stage = to; if (to === 0) st.submitted = null;
  TR.logStage(st, to, note);
  saveDoc(d);
  if (isSec(d)) { if (device.dataset.view === "sec") showMinutes(); if (device.dataset.view === "cert") showCerts(); return; }
  if (device.dataset.view === "flow") TR.go(TR.doc().step === "done" && to === 0 ? "review" : TR.doc().step, { force: true, instant: true, noFocus: true });
}
document.addEventListener("click", (e) => {
  if (!apKey) return;
  if (e.target.closest("#apX") || e.target.id === "apScrim") { closePath(); return; }
  const d = doc(apKey);
  if (e.target.closest("#apFwd")) {
    const to = isSec(d) ? 4 : d.st().stage + 1; moveDoc(d, to);
    TR.toast(isSec(d) ? "Approved" : to === 4 ? "Recorded. It’s approved" : to === 3 ? "Noted. It goes to the CSC Treasurer" : "Signed. It goes to the Adviser");
    // the Treasurer records the last approval: open the paper, where the APPROVED stamp lands (the finished moment)
    if (to === 4 && !isSec(d)) { closePath(); if (device.dataset.view !== "flow") { d.open(); if (d.kind === "br") TR.go("done", { force: true, instant: true, noFocus: true }); } return; }
    renderPath(); if (device.dataset.view === "hub") renderHub(); return;
  }
  if (e.target.closest("#apRet")) { apReturning = true; renderPath(); $("#apNote").focus(); return; }
  if (e.target.closest("#apRetNo")) { apReturning = false; renderPath(); return; }
  if (e.target.closest("#apRetGo")) {
    const note = $("#apNote").value.trim(); moveDoc(d, 0, "Returned: " + (note || "No note")); apReturning = false;
    TR.toast(`Returned to the ${ownerName(d)} with your note`); renderPath(); if (device.dataset.view === "hub") renderHub(); return;
  }
  if (e.target.closest("#apReview")) { closePath(); review(d); return; }
  if (e.target.closest("#apOpen")) { closePath(); d.open(); if (d.kind === "br" && S.stage > 0) TR.go("done", { force: true, instant: true, noFocus: true }); }
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && apKey) { e.stopPropagation(); closePath(); } }, true);
// the status badge and status bar inside a workflow open the same panel
document.addEventListener("click", (e) => {
  if (device.dataset.view !== "flow") return;
  if (e.target.closest("#hdBadge,#statusBar,#phoneSigns")) {
    const k = TR.area() === "liq" ? (L.req ? "lr:" + L.req.id : null) : S.ev ? "br:" + S.ev : null;
    if (k) openPath(doc(k));
  }
});
$("#hdBadge")?.setAttribute("tabindex", "0");

// said once in a while, not at every letter: the browser refused to keep a change
let toldFull = 0;
onFull(() => { if (Date.now() - toldFull < 30000) return; toldFull = Date.now(); setTimeout(() => TR.toast("This browser is out of space, so your last change isn’t saved. Download what you need before you close it"), 0); });

/* ---------------- boot ---------------- */
if (!getSession()) setView("signin");
else setView(["flow", "sec", "cert"].includes(ui.view) ? ui.view : "hub");

/* ---------------- messages from the Chair and the Adviser (src/messages.js): what "/" offers, and where a link goes ---------------- */
const shortName = (d) => (d.kind === "mn" ? `Minutes, ${d.title.replace(/^Meeting, /, "")}` : d.kind === "ct" ? `Certificates, ${d.meta.split(" · ")[0]}` : d.type);
function linkTargets() {
  const all = docs(), byKey = new Map(all.map((d) => [d.key, d])), used = new Set();
  const opt = (d) => ({ key: d.key, owner: ownerRole(d), what: shortName(d), status: statusLabel(d) });
  const out = eventList().map((e) => { const ds = eventKeys(e, eventDocs(e)).map((k) => byKey.get(k)).filter(Boolean); ds.forEach((d) => used.add(d.key)); return { ev: e.id, name: e.name, meta: evMeta(e), docs: ds.map(opt) }; });
  const rest = all.filter((d) => !used.has(d.key));
  if (rest.length) out.push({ ev: null, name: "Other documents", docs: rest.map((d) => ({ ...opt(d), what: d.kind === "mn" ? shortName(d) : `${d.title}, ${shortName(d)}` })) });
  return out;
}
// the document itself: on the marking screen when it is this person's turn, otherwise as its paper
function openDoc(d) {
  if (reviewable(d)) return review(d);
  d.open();
  if (d.kind === "br" && S.stage > 0) TR.go("done", { force: true, instant: true, noFocus: true });
}
startMessages({ targets: () => drawing(linkTargets), render: () => { if (device.dataset.view === "hub") renderHub(); }, toast: (t) => TR.toast(t),
  open({ ev, key }) {
    const d = key && doc(key); if (d) return openDoc(d);
    if (ev && eventById(ev)) { goTab("events"); ui.evPage = ev; ui.evOpen = ev; keep(); renderHub(); $("#hubMain h1")?.focus({ preventScroll: true }); if (key) TR.toast(me().role === "adviser" ? "That document hasn’t reached you yet. This is its event" : "That document is no longer in the hub. This is its event"); return; }
    TR.toast("That is no longer in the hub");
  } });

/* a copied link (#doc=<key>) opens that document; until the server exists, only on the phone that has it */
function openFromHash() {
  const m = /^#doc=(.+)$/.exec(location.hash); if (!m) return;
  history.replaceState(null, "", location.pathname + location.search);
  if (!getSession()) return;
  let key = ""; try { key = decodeURIComponent(m[1]); } catch { /* a link that was cut short */ }
  const d = doc(key);
  if (d) d.open();
  else { setView("hub"); TR.toast("That document isn’t on this phone yet. Links will work for everyone once the hub has its server."); }
}
openFromHash();
addEventListener("hashchange", openFromHash);
