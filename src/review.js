// The inbox and the review screen, for both sides of the hub.
// Treasurer: Budget Requests and Liquidation Reports (Chair → Adviser → CSC).
// Secretary: Minutes and Certificates (the AUF-ACM Chair approves them).
import { TR } from "./prototype.js";
import { me } from "./session.js";
import { commentsFor, openCount, maySee, mayComment, addComment, resolveComment, removeComment, restoreComment, anchorOf, paint } from "./comments.js";
// Nothing is stored here: the lists are worked out from each document's status, so they cannot drift.
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const when = (t) => new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(t));

export const CHAIR = "AUF-ACM Chair";
const WHERE = { 1: "With the Chair", 2: "With the Adviser", 3: "With the CSC Treasurer" };

// which documents each role's inbox holds: each side sees its own, the Chair sees both, the Adviser only the Treasurer's
const KINDS = { treasurer: ["br", "lr"], secretary: ["mn", "ct"], president: ["br", "lr", "mn", "ct"], adviser: ["br", "lr"] };
// what each role has to act on. open: how a tap on the row opens it ("open" the document, or its "path" panel)
const TODO = {
  president: [{ title: "Waiting for your approval", verb: "Verify", open: "path", has: (x) => x.stage === 1 && !x.confirm }],
  adviser: [{ title: "Waiting for your note", verb: "Verify", open: "path", has: (x) => x.stage === 2 && !x.confirm }],
  treasurer: [
    { title: "Waiting for you to confirm changes", verb: "Confirm", open: "open", has: (x) => x.confirm },
    { title: "Returned to you", verb: "Fix", open: "open", has: (x) => x.returned },
    { title: "Record the CSC’s approval", verb: "Record", open: "path", has: (x) => x.stage === 3 },
  ],
  secretary: [
    { title: "Waiting for you to confirm changes", verb: "Confirm", open: "open", has: (x) => x.confirm },
    { title: "Returned to you", verb: "Fix", open: "open", has: (x) => x.returned },
  ],
};
// the documents that open on the review screen (a Liquidation Report is still checked from the "Who signs" panel)
const ON_PAPER = ["br", "mn", "ct"];

// docs: the hub's document list. isReturned: the hub's own test for a document that was sent back
export function inbox(docs, role, isReturned) {
  const kinds = KINDS[role] || [];
  const all = docs.filter((d) => kinds.includes(d.kind) && !d.past).map((d) => {
    const st = d.st();
    return { d, st, stage: st.stage, returned: isReturned(st), confirm: st.review?.kind === "confirm" };
  });
  const todo = (TODO[role] || []).map((g) => ({ ...g, items: all.filter(g.has) }));
  const mine = new Set(todo.flatMap((g) => g.items.map((x) => x.d.key)));
  const progress = all.filter((x) => !mine.has(x.d.key) && (WHERE[x.stage] || x.returned));
  // approved this calendar month: the end of the trail stays in view for a while
  const now = new Date(), month = (t) => { const d = new Date(t); return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth(); };
  const done = all.filter((x) => x.stage === 4 && (x.st.log || []).some((l) => l.to === 4 && month(l.at)));
  return { todo, progress, done, count: mine.size };
}

// the latest line of the history that matters for this row: why it came back, or when it was sent
function detail(x) {
  const log = x.st.log || [];
  if (x.confirm) return `${x.st.review.by} ${x.d.kind === "br" ? "signed" : "approved"} with changes, ${when(x.st.review.at)}`;
  if (x.returned) {
    const last = log[log.length - 1];
    return `Returned by ${last.by}, ${when(last.at)}: ${last.note.replace(/^Returned:?\s*/, "") || "No note"}`;
  }
  const sent = log.filter((l) => l.to === 1).pop();
  return sent ? `Sent ${when(sent.at)}` : "";
}

// one line per document: what it is, its latest news, and its status (a mark and a word; tap it for who signs)
// each document carries its folder past sign-in: the type is a folder tab in its type's tint (one system with the sign-in folders)
const FOLDER = { br: "budget", bp: "budget", lr: "liq", mn: "min", ct: "cert" };
const MKK = (x) => (x.confirm || x.returned ? "ret" : x.stage === 4 ? "done" : x.stage >= 1 ? "wait" : "prog");
function row(x, verb, open) {
  const { d } = x, more = detail(x), notes = openCount(d);
  const status = x.confirm ? "Changes to confirm" : x.returned ? "Returned" : x.stage === 4 ? "Approved" : WHERE[x.stage] || "Draft";
  if (verb && verb !== "Record" && ON_PAPER.includes(d.kind)) open = "open"; // a document that waits on you opens on the review screen
  // The Bureau: the routing string in the list: one dot per desk, steel up to the desk that has it now
  const desks = d.kind === "br" || d.kind === "lr" ? ["Draft", "Chair", "Adviser", "CSC Treasurer", "CSC"] : null;
  const route = desks ? `<span class="iroute" aria-hidden="true">${desks.map((n, i) => `<i class="${i < x.stage || x.stage === 4 ? "past" : i === x.stage && !x.returned ? "now" : ""}" title="${n}"></i>`).join("")}</span>` : "";
  return `<li class="ibrow"><button class="go" type="button" data-${open}="${d.key}">${route}<span class="ibt"><span class="iftab" style="--f:var(--f-${FOLDER[d.kind] || "budget"})">${esc(d.type)}</span><span class="nm">${esc(d.title)}</span><span class="mt">${esc(d.meta)}</span>${more ? `<span class="mt">${esc(more)}</span>` : ""}${notes ? `<span class="mt cm-n">${notes} open ${notes === 1 ? "comment" : "comments"}</span>` : ""}</span>${verb ? `<span class="ib-vb">${esc(verb)}</span>` : ""}</button>
    <button class="ibst k-${MKK(x)}" type="button" data-path="${d.key}" aria-label="${esc(status)}. See who signs"><span class="mk ${MKK(x)}" aria-hidden="true"></span>${esc(status)}</button></li>`;
}
// one document of a list outside the inbox (the Budget Requests page): the same row, a draft or an old approval included
export function listRow(d, isReturned, verb = "") {
  const st = d.st(); return row({ d, st, stage: st.stage, returned: isReturned(st), confirm: st.review?.kind === "confirm" }, verb, "open");
}
const grp = (title, items, f) => `<h2 class="lgrp">${esc(title)}<span>${items.length}</span></h2><ul class="ibrows">${items.map(f).join("")}</ul>`;
const NONE = {
  treasurer: "When you send a budget request or liquidation report, it is listed here with who has it now.",
  secretary: "When you send minutes or certificates, they are listed here with who has them now.",
  president: "Documents appear here when the Treasurer or the Secretary sends them to you.",
  adviser: "Budget requests and liquidation reports appear here once the AUF-ACM Chair has signed them.",
};
// one paper sheet: what waits on you (only if anything does), then what is out, then what was approved this month
export function inboxHTML({ todo, progress, done }, role, more = false) { // more: a message or a comment waits above
  const signer = role === "president" || role === "adviser";
  const open = signer ? "path" : "open"; // a signer looks at where a document is; only its owner opens it from this list
  const mine = todo.filter((g) => g.items.length);
  // The Bureau: what waits on you is a folder of its own (a tab, a steel edge); the rest sits on one soft block
  const n = mine.reduce((a, g) => a + g.items.length, 0);
  const desk = mine.length ? `<section class="sheet inbox-sheet desk-folder"><h2 class="ftab">Waiting on you<span>${n}</span></h2>${mine.length === 1 ? `<ul class="ibrows">${mine[0].items.map((x) => row(x, mine[0].verb, mine[0].open)).join("")}</ul>` : mine.map((g) => grp(g.title, g.items, (x) => row(x, g.verb, g.open))).join("")}</section>` : "";
  let html = mine.length ? "" : `<p class="lnone"><b>${more ? "No document waits on you" : "Nothing waits on you"}${progress.length || done.length ? "." : ", and nothing is out."}</b>${progress.length || done.length ? "Everything below is with someone else, or finished." : NONE[role]}</p>`;
  if (progress.length) html += grp(signer ? "With others" : "Sent, with others", progress, (x) => row(x, "", open));
  if (done.length) html += grp("Approved this month", done, (x) => row(x, "", open));
  return `${desk}${html ? `<section class="sheet inbox-sheet">${html}</section>` : ""}`;
}

/* ---------------- the review screen: mark the paper, then approve or send back ----------------
   One screen for every document. Each kind gives an adapter:
     kind, type, title(), st (the record: stage, log, marks, review, submitted), paper() (HTML with data-rv parts),
     names (labels for parts that can only take a comment), field(path) → { get, set, type, name, required } or null,
     line(path) → { index, get, remove, name } or null (a whole line that can be removed), show(path, value),
     isOwner(), owner ("Treasurer" or "Secretary"), approveLabel(role), approveTo(stage), confirmTo(review),
     canSend() → a message when it can't be sent yet, send(), save(), refresh(), onEdit(), onClose()
   A part's path is "<line>.<key>" when it belongs to a line that can be removed (like "item:3.amt" in "item:3"). */
const money = (n) => "₱" + new Intl.NumberFormat("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n) || 0);
export const longDate = (d) => (d ? new Intl.DateTimeFormat("en-PH", { month: "long", day: "numeric", year: "numeric" }).format(new Date(d + "T00:00")) : "");
export const time12 = (t) => { if (!t) return ""; const [h, m] = t.split(":").map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
const lineOf = (path) => (path.includes(".") ? path.slice(0, path.lastIndexOf(".")) : null);

let A = null, screen = null; // the open adapter, and { mode, picked }
const box = () => document.querySelector("#review");
// what was marked is for the signer who marked it and the officer who fixes it; anyone else just reads the paper
const marks = () => (screen.mode === "read" && !maySee(A.doc) ? [] : screen.mode === "mark" ? (A.st.marks?.changes || []) : (A.st.review?.changes || []));
const show = (path, v) => (A.show ? A.show(path, v) : String(v ?? ""));
function nameOf(path) {
  if (A.names[path]) return A.names[path];
  const f = A.field(path); if (f) return f.name;
  const l = A.line(path); if (l) return l.name;
  return "A removed line";
}
const current = (path) => { const f = A.field(path); if (f) return f.get(); const l = A.line(path); return l ? l.get() : ""; };
// the value changed since it was marked (the owner already edited it)
const stale = (c) => {
  if (c.action === "comment") return false;
  const there = c.action === "remove" ? A.line(c.path) : A.field(c.path);
  return !there || String(current(c.path)) !== String(c.old);
};
function applyChanges(changes) {
  const ready = changes.filter((c) => c.action !== "comment" && !stale(c));
  ready.filter((c) => c.action === "replace").forEach((c) => A.field(c.path).set(c.new));
  // whole lines go last, from the end, so the other positions do not move
  ready.filter((c) => c.action === "remove").map((c) => A.line(c.path)).sort((a, b) => b.index - a.index).forEach((l) => l.remove());
}

// the adapter's doc is the hub's own entry for the document: comments (src/comments.js) belong to it.
// o.read: only the paper and its comments, from inside a document. o.comments: start at the comments
export function openReview(adapter, o = {}) {
  A = adapter;
  const u = me(), st = A.st, signer = (u.role === "president" && st.stage === 1) || (u.role === "adviser" && st.stage === 2);
  const mode = o.read ? "read" : signer && st.review?.kind !== "confirm" ? "mark" : A.isOwner() && st.review ? "respond" : "read";
  screen = { mode, picked: null, read: !!o.read, view: o.view || "", cm: { panel: !!o.comments, on: null, note: null, choosing: false } };
  let el = box();
  if (!el) {
    el = document.createElement("div"); el.id = "review"; el.className = "rv";
    el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "rvT");
    document.querySelector("#device").appendChild(el);
    el.addEventListener("click", onClick);
    el.addEventListener("keydown", (e) => {
      if (cmKey(e)) return;
      if (e.key === "Escape") { if (screen.picked) pick(null); else close(); }
      if (e.key === "Enter" && e.target.matches("[data-rv]")) pick(e.target.dataset.rv);
    });
    document.addEventListener("selectionchange", () => { clearTimeout(selT); selT = setTimeout(offerComment, 120); });
    el.addEventListener("pointerdown", (e) => { if (e.target.closest("#cmSel,[data-cmtext]")) e.preventDefault(); }); // keep the words selected
    el.addEventListener("mousedown", (e) => { if (e.target.closest("#cmSel,[data-cmtext]")) e.preventDefault(); });
  }
  el.dataset.kind = A.kind;
  el.innerHTML = `<div class="rv-bar surf"><b id="rvT" tabindex="-1">${esc(A.title())}</b><span>${esc(A.type)}</span>${maySee(A.doc) ? `<button class="ghost sm cm-tg" type="button" data-cmpanel aria-controls="cmPanel" aria-expanded="false"></button>` : ""}<button class="icon-btn" type="button" data-rvx aria-label="${screen.view ? "Close" : `Close. Your ${screen.read ? "comments" : "marks"} are saved`}"><svg class="i"><use href="#i-x"/></svg></button></div>
    <div class="rv-body"><div class="rv-scroll"><p class="rv-hint"></p><div class="rv-doc"></div><div class="rv-list"></div><button class="key sm" type="button" id="cmSel" hidden><svg class="i" aria-hidden="true"><use href="#i-comment"/></svg>Comment</button></div>
      ${maySee(A.doc) ? `<aside class="cm" id="cmPanel" aria-labelledby="cmT"></aside>` : ""}</div>
    <div class="rv-edit" hidden></div><div class="rv-foot"></div>`;
  el.hidden = false; behind(true);
  draw();
  if (o.comments) { const first = commentsFor(A.doc).find((c) => !c.done); if (first) openComment(first.id); else el.querySelector("#cmT")?.focus(); }
  else el.querySelector("#rvT").focus();
}
const behind = (on) => document.querySelectorAll("#device > :not(#review)").forEach((el) => (on ? el.setAttribute("inert", "") : el.removeAttribute("inert")));
function close() { box().hidden = true; behind(false); screen = null; const done = A.onClose; A = null; if (done) done(); else dispatchEvent(new CustomEvent("hub:home")); }

function draw() {
  const el = box(), list = marks(), who = A.st.review?.by, st = A.st;
  el.querySelector(".rv-hint").textContent = screen.view ? `View only · ${screen.view}` : screen.mode === "mark" ? "Tap any part of the paper to mark a change for when you send it back. To comment without sending it back, select the text."
    : screen.mode === "respond" ? `${who} ${st.review.kind === "confirm" ? `${A.kind === "br" ? "signed" : "approved"} with these changes. Confirm them, or edit it yourself.` : "sent this back with these marks."}`
      : st.review?.kind === "confirm" ? `Waiting for the ${A.owner} to confirm the changes.` : "";
  const doc = el.querySelector(".rv-doc");
  doc.innerHTML = A.paper();
  doc.querySelectorAll("[data-rv]").forEach((n) => {
    if (screen.mode !== "mark") return;
    n.tabIndex = 0; n.setAttribute("role", "button"); n.setAttribute("aria-label", `${nameOf(n.dataset.rv)}. Comment or change`);
  });
  list.forEach((c, i) => {
    const line = c.action === "remove";
    doc.querySelectorAll(line ? `[data-rv^="${c.path}."]` : `[data-rv="${c.path}"]`).forEach((n) => {
      n.classList.add("rv-marked");
      if (line) n.innerHTML = `<del class="rv-old">${n.innerHTML}</del>`;
      else if (c.action === "replace" && !stale(c)) n.innerHTML = `<del class="rv-old">${esc(show(c.path, c.old))}</del> <ins class="rv-new">${esc(show(c.path, c.new))}</ins>`;
      else n.insertAdjacentHTML("beforeend", `<sup class="rv-num">${i + 1}</sup>`);
    });
  });
  el.querySelector(".rv-list").innerHTML = list.length ? `<h2>Marks (${list.length})</h2><ol>${list.map((c) => `<li><b>${esc(nameOf(c.path))}</b>
      ${c.action === "replace" ? `<span><span class="rv-tag old">Remove</span> <del class="rv-old">${esc(show(c.path, c.old)) || "(empty)"}</del></span><span><span class="rv-tag new">With</span> <ins class="rv-new">${esc(show(c.path, c.new)) || "(empty)"}</ins></span>`
        : c.action === "remove" ? `<span><span class="rv-tag old">Remove</span> this whole line</span>` : `<span><span class="rv-tag">Comment</span></span>`}
      ${c.note ? `<span class="rv-note">“${esc(c.note)}”</span>` : ""}
      ${screen.mode === "respond" && stale(c) ? `<span class="rv-note">You already changed this, so it will be left as it is.</span>` : ""}
      ${screen.mode === "mark" ? `<button class="textbtn danger" type="button" data-rvdel="${esc(c.path)}">Delete this mark</button>` : ""}</li>`).join("")}</ol>` : "";
  drawComments();
  drawFoot();
}

function drawFoot() {
  const list = marks(), edits = list.some((c) => c.action !== "comment"), u = me();
  const btn = (id, label, cls = "ghost", off = false) => `<button class="${cls}" type="button" data-rvact="${id}"${off ? " disabled" : ""}>${label}</button>`;
  let h = "";
  // only being viewed (the Chair, from the Budget Tracker): the document's own Print, Download and Copy (src/prototype.js)
  if (screen.view)
    h = `<button class="ghost" type="button" data-copyimg="all">Copy as image</button><button class="ghost" type="button" data-act="word">Download Word</button><button class="ghost" type="button" data-act="pdf">Download PDF</button><button class="key" type="button" data-act="print">Print</button>`;
  else if (screen.mode === "mark")
    h = btn("back", "Send back") + (edits ? btn("applyApprove", "Apply my changes and approve", "key") : btn("approve", A.approveLabel(u.role), "key"));
  else if (screen.mode === "respond")
    h = btn("edit", "Edit it myself") + (A.st.review.kind === "confirm" ? btn("confirm", "Confirm the changes", "key") : btn("resend", edits ? "Apply and send to the Chair" : "Send to the Chair again", "key"));
  box().querySelector(".rv-foot").innerHTML = h;
  box().querySelector(".rv-foot").hidden = !h;
}

// the small editor for the part that was tapped
function pick(path) {
  screen.picked = path;
  const ed = box().querySelector(".rv-edit");
  if (!path) { ed.hidden = true; return; }
  const mark = marks().find((c) => c.path === path || (c.action === "remove" && path.startsWith(c.path + ".")));
  if (mark) path = screen.picked = mark.path.includes(".") || A.names[mark.path] ? mark.path : path;
  const f = A.field(path), old = f ? f.get() : "";
  const val = mark?.action === "replace" ? mark.new : old;
  const input = !f ? "" : f.type === "long"
    ? `<label for="rvNew">Correct it to</label><textarea class="line-in" id="rvNew" rows="2">${esc(val)}</textarea>`
    : `<label for="rvNew">Correct it to</label><input class="line-in" id="rvNew" type="${{ date: "date", time: "time", number: "number" }[f.type] || "text"}"${f.type === "number" ? ' min="0" step="0.01"' : ""} autocomplete="off" value="${esc(val)}">`;
  const removable = lineOf(path) && A.line(lineOf(path));
  ed.innerHTML = `<h2>${esc(nameOf(path))}</h2>${f ? `<p class="rv-now">Now: ${esc(show(path, old)) || "(empty)"}</p>` : ""}${input}
    <label for="rvNote">Comment <span class="opt">(optional)</span></label><textarea class="line-in" id="rvNote" rows="2" placeholder="e.g. Please check this">${esc(mark?.note || "")}</textarea>
    <div class="rv-acts">${removable ? `<button class="textbtn danger" type="button" data-rvact="removeLine">Remove this line</button>` : ""}<button class="ghost sm" type="button" data-rvact="cancel">Cancel</button><button class="key sm" type="button" data-rvact="save">Save mark</button></div>`;
  ed.hidden = false;
  (ed.querySelector("#rvNew") || ed.querySelector("#rvNote")).focus();
}

function setMark(path, mark) {
  const u = me(), list = marks().filter((c) => c.path !== path && !(mark?.action === "remove" && c.path.startsWith(path + ".")));
  if (mark) list.push({ path, ...mark });
  A.st.marks = list.length ? { by: u.name, role: u.role, changes: list } : null;
  A.save(); pick(null); draw();
}

function onClick(e) {
  if (e.target.closest("[data-rvx]")) return close();
  if (cmClick(e)) return;
  const del = e.target.closest("[data-rvdel]"); if (del) return setMark(del.dataset.rvdel, null);
  const part = e.target.closest(".rv-doc [data-rv]"); if (part) { if (screen.mode === "mark" && getSelection().isCollapsed) pick(part.dataset.rv); return; }
  const act = e.target.closest("[data-rvact]")?.dataset.rvact; if (!act) return;
  const u = me(), path = screen.picked, st = A.st;
  if (act === "cancel") return pick(null);
  if (act === "removeLine") {
    const line = lineOf(path);
    return setMark(line, { action: "remove", old: current(line), note: box().querySelector("#rvNote").value.trim() });
  }
  if (act === "save") {
    const input = box().querySelector("#rvNew"), note = box().querySelector("#rvNote").value.trim(), f = A.field(path);
    const old = input ? current(path) : "", val = input ? input.value.trim() : "";
    const changed = !!input && val !== String(old).trim();
    if (changed && f.type === "number" && !(Number(val) > 0)) { TR.toast("Type an amount above zero"); return; }
    if (changed && f.required && !val) { TR.toast("This can’t be left empty"); return; }
    if (!changed && !note) { TR.toast("Change the value or write a comment"); return; }
    return setMark(path, changed ? { action: "replace", old, new: val, note } : { action: "comment", note });
  }
  const changes = marks();
  if (act === "approve") { const to = A.approveTo(st.stage); st.stage = to; st.marks = null; st.review = null; TR.logStage(st, to); A.save(); A.refresh(); TR.toast("Approved"); }
  if (act === "back") {
    // never a dead button: with nothing marked yet, it says what to do first
    if (!changes.length) { TR.toast("Tap the part of the paper that needs changing first, then send it back"); return; }
    st.review = { kind: "returned", by: u.name, role: u.role, at: Date.now(), changes }; st.marks = null; st.stage = 0; st.submitted = null;
    TR.logStage(st, 0, `Returned: ${changes.length} ${changes.length === 1 ? "mark" : "marks"} on the document`); A.save(); A.refresh(); TR.toast(`Sent back to the ${A.owner}`);
  }
  if (act === "applyApprove") {
    st.review = { kind: "confirm", by: u.name, role: u.role, at: Date.now(), changes }; st.marks = null;
    A.save(); A.refresh(); TR.toast(`${A.kind === "br" ? "Signed" : "Approved"} with changes. Waiting for the ${A.owner} to confirm`);
  }
  if (act === "confirm") {
    const r = st.review, next = A.confirmTo(r);
    applyChanges(r.changes);
    st.stage = next.to; st.review = null;
    if (next.asSigner) st.log.push({ to: next.to, at: Date.now(), by: r.by, role: r.role, note: next.note });
    else TR.logStage(st, next.to, next.note);
    A.save(); A.refresh(); TR.toast(next.toast);
  }
  if (act === "resend") {
    applyChanges(changes);
    A.save(); A.refresh();
    const why = A.canSend(); if (why) { TR.toast(why); return draw(); }
    A.send(); A.save(); A.refresh(); TR.toast("Sent to the Chair");
  }
  if (act === "edit") {
    if (st.review.kind === "confirm") { st.review.kind = "returned"; st.stage = 0; st.submitted = null; TR.logStage(st, 0, `Returned: the ${A.owner} will edit it`); A.save(); }
    const done = A.onEdit; box().hidden = true; behind(false); screen = null; A = null; done(); return;
  }
  close();
}

/* ---------------- comments beside the paper (src/comments.js): the Chair and the officer in charge only ----------------
   On a computer they are a column next to the paper; on a phone, a panel the bar's button opens. */
let selT = 0, pending = null; // the words selected on the paper right now
const cmDoc = () => box().querySelector(".rv-doc");
const PASSAGE = "p,li,td,th,h1,h2,h3,.c-title,.c-to,.c-name,.c-sig,.sg,.msig,.lt-to,.lt-thru,.lt-date,.pf-meta>span";
function drawComments() {
  const panel = box().querySelector("#cmPanel"); if (!panel) return;
  const cm = screen.cm, list = commentsFor(A.doc), doc = cmDoc(), lost = new Set();
  doc.querySelectorAll(".cm-hl").forEach((m) => { const p = m.parentNode; m.replaceWith(...m.childNodes); p.normalize(); });
  for (const c of list) if (c.anchor && !paint(doc, c.id, c.anchor, `${c.done ? "done" : ""}${cm.on === c.id ? " on" : ""}`.trim())) lost.add(c.id);
  if (cm.note?.anchor) paint(doc, "new", cm.note.anchor, "on");
  const open = list.filter((c) => !c.done), done = list.filter((c) => c.done), chair = mayComment(), n = open.length;
  const other = chair ? `${A.doc.prep}, the ${A.owner} in charge of it,` : `the ${CHAIR}`;
  const card = (c) => {
    const on = cm.on === c.id, a = c.anchor;
    const at = !a ? `<span class="cm-gen">On the whole document</span>` : on ? `<span class="cm-q">${a.before ? `…${esc(a.before)}` : ""}<b>${esc(a.say)}</b>${a.after ? `${esc(a.after)}…` : ""}</span>` : `<span class="cm-q"><b>${esc(a.say.length > 90 ? a.say.slice(0, 90) + "…" : a.say)}</b></span>`;
    return `<li class="cm-c${c.done ? " done" : ""}${on ? " on" : ""}" data-cmc="${c.id}"><button class="cm-go" type="button" data-cmgo="${c.id}" aria-expanded="${on}"><span class="cm-st">${c.done ? `<svg class="i" aria-hidden="true"><use href="#i-check"/></svg>Resolved` : "Open"}</span>${at}<span class="cm-tx">${esc(c.text)}</span><span class="cm-by">${esc(c.by)}, ${when(c.at)}${c.done ? `<br>Resolved by ${esc(c.done.by)}, ${when(c.done.at)}` : ""}</span></button>
      ${lost.has(c.id) ? `<p class="cm-lost">The text has changed since, so this passage is no longer marked on the paper.</p>` : ""}
      <div class="cm-acts"><button class="ghost sm" type="button" data-cmdone="${c.id}">${c.done ? "Reopen" : "Resolve"}</button>${chair ? `<button class="textbtn" type="button" data-cmdel="${c.id}">Delete</button>` : ""}</div></li>`;
  };
  const note = cm.note ? `<div class="cm-new field"><label for="cmText">${cm.note.anchor ? "Comment on" : "Comment on the whole document"}</label>${cm.note.anchor ? `<p class="cm-q"><b>${esc(cm.note.anchor.say.length > 160 ? cm.note.anchor.say.slice(0, 160) + "…" : cm.note.anchor.say)}</b></p>` : ""}<textarea class="line-in" id="cmText" rows="3">${esc(cm.note.text || "")}</textarea><div class="cm-acts"><button class="textbtn" type="button" data-cmno>Cancel</button><button class="key sm" type="button" data-cmadd>Add comment</button></div></div>`
    : cm.choosing ? `<div class="cm-new"><p>Choose a passage on the paper: tap it, or move with the arrow keys and press Enter.</p><div class="cm-acts"><button class="textbtn" type="button" data-cmno>Cancel</button></div></div>`
      : chair ? `<div class="cm-add"><button class="ghost sm" type="button" data-cmtext>Comment on text</button><button class="ghost sm" type="button" data-cmgen>General comment</button></div>` : "";
  panel.innerHTML = `<div class="cm-h"><h2 id="cmT" tabindex="-1">Comments</h2><span>${n} open</span></div>
    <p class="cm-who">Only you and ${esc(other)} can see these. They don’t change the document or its status.</p>${note}
    ${open.length ? `<ul class="cm-l">${open.map(card).join("")}</ul>` : `<p class="cm-none">${done.length ? "Every comment is resolved." : chair ? "No comments yet. Select text on the paper to comment on it." : "No comments."}</p>`}
    ${done.length ? `<h3>Resolved<span>${done.length}</span></h3><ul class="cm-l">${done.map(card).join("")}</ul>` : ""}`;
  panel.classList.toggle("show", cm.panel);
  const tg = box().querySelector("[data-cmpanel]"); tg.textContent = n ? `Comments (${n})` : "Comments"; tg.setAttribute("aria-expanded", String(cm.panel));
}
// a comment opens with the words around it, and the paper moves to them
function openComment(id, focus = true) {
  const cm = screen.cm; cm.on = id; cm.panel = true; cm.note = null; drawComments();
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  cmDoc().querySelector(`[data-cm="${id}"]`)?.scrollIntoView({ block: "center", inline: "nearest", behavior: calm });
  const b = box().querySelector(`[data-cmgo="${id}"]`); if (focus) b?.focus({ preventScroll: true }); b?.scrollIntoView({ block: "nearest" });
}
function compose(anchor) {
  const cm = screen.cm; stopChoosing(); pick(null); cm.panel = true; cm.on = null; cm.note = { anchor, text: "" }; pending = null; box().querySelector("#cmSel").hidden = true;
  getSelection().removeAllRanges(); drawComments(); box().querySelector("#cmText").focus();
}
// words selected on the paper: a Comment button appears right under them
function offerComment() {
  const el = box(), b = el?.querySelector("#cmSel"); if (!b || !A || !screen || !mayComment() || screen.view || screen.cm.choosing) return;
  const s = getSelection(), r = s.rangeCount && !s.isCollapsed ? s.getRangeAt(0) : null, doc = cmDoc();
  const inside = r && doc.contains(r.commonAncestorContainer) ? r : null;
  pending = inside && anchorOf(doc, inside); b.hidden = !pending; if (!pending) return;
  const host = el.querySelector(".rv-scroll"), z = host.currentCSSZoom || 1, h = host.getBoundingClientRect(), q = [...inside.getClientRects()].pop() || inside.getBoundingClientRect();
  const left = (q.right - h.left) / z + host.scrollLeft - b.offsetWidth / 2, top = (q.bottom - h.top) / z + host.scrollTop + 8;
  b.style.left = Math.max(host.scrollLeft + 8, Math.min(left, host.scrollLeft + host.clientWidth - b.offsetWidth - 8)) + "px";
  b.style.top = Math.max(host.scrollTop + 8, Math.min(top, host.scrollTop + host.clientHeight - b.offsetHeight - 8)) + "px";
}
// without a mouse: the passages of the paper become a list to move through
function startChoosing() {
  pick(null); screen.cm.choosing = true; screen.cm.panel = matchMedia("(min-width: 900px)").matches; drawComments();
  const doc = cmDoc(); doc.classList.add("choosing");
  const all = [...doc.querySelectorAll(PASSAGE)].filter((n) => n.innerText?.trim() && !n.querySelector(PASSAGE) && !n.closest(".demo-mark,.bstamp"));
  all.forEach((n) => { n.dataset.cmp = ""; n.tabIndex = -1; n.setAttribute("role", "button"); });
  const top = box().querySelector(".rv-scroll").getBoundingClientRect().top; (all.find((n) => n.getBoundingClientRect().bottom > top + 40) || all[0])?.focus();
}
function stopChoosing() { if (!screen.cm.choosing) return; screen.cm.choosing = false; cmDoc().classList.remove("choosing"); draw(); }
function choosePassage(n) { const r = document.createRange(); r.selectNodeContents(n); const a = anchorOf(cmDoc(), r); if (a) compose(a); }
// true when the key was for the comments
function cmKey(e) {
  const cm = screen?.cm; if (!cm) return false;
  if (cm.choosing) {
    const all = [...cmDoc().querySelectorAll("[data-cmp]")], i = all.indexOf(e.target.closest?.("[data-cmp]"));
    if (e.key === "Escape") { stopChoosing(); cm.panel = true; drawComments(); box().querySelector("[data-cmtext]")?.focus(); return true; }
    if (i >= 0 && /^Arrow/.test(e.key)) { e.preventDefault(); all[Math.max(0, Math.min(all.length - 1, i + (/Down|Right/.test(e.key) ? 1 : -1)))].focus(); return true; }
    if (i >= 0 && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); choosePassage(all[i]); return true; }
    return i >= 0 && e.key !== "Tab";
  }
  if (e.key === "Escape" && cm.note) { cancelNote(); return true; }
  if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && e.target.id === "cmText") { e.preventDefault(); saveNote(); return true; }
  return false;
}
function cancelNote() { const t = screen.cm.note && !screen.cm.note.anchor; screen.cm.note = null; stopChoosing(); drawComments(); box().querySelector(t ? "[data-cmgen]" : "[data-cmtext]")?.focus(); }
function saveNote() {
  const t = box().querySelector("#cmText"), text = t.value.trim(); if (!text) { TR.toast("Write the comment first"); t.focus(); return; }
  const c = addComment(A.doc, text, screen.cm.note.anchor); screen.cm.note = null; if (!c) return drawComments();
  openComment(c.id); TR.toast(`Comment added. ${A.doc.prep} can see it`);
}
// true when the tap was for the comments
function cmClick(e) {
  const q = (s) => e.target.closest(s), cm = screen.cm;
  if (q("#cmSel")) { if (pending) compose(pending); return true; }
  if (cm.choosing) { const n = q("[data-cmp]"); if (n) { choosePassage(n); return true; } }
  const hl = q(".rv-doc .cm-hl"); if (hl && getSelection().isCollapsed) { if (hl.dataset.cm !== "new") openComment(hl.dataset.cm); return true; }
  if (q("[data-cmpanel]")) { cm.panel = !cm.panel; drawComments(); return true; }
  if (q("[data-cmtext]")) { if (pending) compose(pending); else startChoosing(); return true; }
  if (q("[data-cmgen]")) { compose(null); return true; }
  if (q("[data-cmno]")) { cancelNote(); return true; }
  if (q("[data-cmadd]")) { saveNote(); return true; }
  const go = q("[data-cmgo]"); if (go) { if (cm.on === go.dataset.cmgo) { cm.on = null; drawComments(); box().querySelector(`[data-cmgo="${go.dataset.cmgo}"]`).focus(); } else openComment(go.dataset.cmgo); return true; }
  const dn = q("[data-cmdone]"); if (dn) { const id = dn.dataset.cmdone, was = commentsFor(A.doc).find((c) => c.id === id); if (was) { resolveComment(A.doc, id, !was.done); if (cm.note) cm.note.text = box().querySelector("#cmText").value; drawComments(); box().querySelector(`[data-cmgo="${id}"]`)?.focus(); TR.toast(was.done ? "Comment resolved" : "Comment reopened"); } return true; }
  const rm = q("[data-cmdel]"); if (rm) { const d = A.doc, was = removeComment(d, rm.dataset.cmdel); if (was) { cm.on = null; drawComments(); box().querySelector("#cmT").focus(); TR.toast("Comment deleted", () => { restoreComment(was); if (A?.doc.key === d.key) drawComments(); }); } return true; }
  return !!q("#cmPanel");
}

/* ---------------- the Secretary's documents: the AUF-ACM Chair approves them (no Adviser, no CSC) ---------------- */
// stage 0 Draft · 1 With the Chair · 4 Approved (the same numbers as a Budget Request, so "approved" is 4 everywhere)
export const SEC_CHAIN = {
  owner: "Secretary",
  approveLabel: () => "Approve",
  approveTo: () => 4,
  confirmTo: () => ({ to: 4, asSigner: true, note: "Approved with changes, confirmed by the Secretary", toast: "Confirmed. It’s approved" }),
};
export function sendSec(st) { st.submitted = Date.now(); st.stage = 1; st.review = null; st.marks = null; TR.logStage(st, 1); }
const lastNote = (st) => (st.log && st.log.length ? st.log[st.log.length - 1].note || "" : "");
export const secReturned = (st) => st.stage === 0 && /^Returned/.test(lastNote(st));
export const secConfirm = (st) => st.review?.kind === "confirm";
export const secLabel = (st) => (secReturned(st) ? "Returned" : secConfirm(st) ? "To be confirmed" : st.stage === 4 ? "Approved" : st.stage >= 1 ? "With the Chair" : "Draft");
export const secCls = (st) => (secReturned(st) ? "ret" : "s" + st.stage);
// the review step's bar: Print works at every stage; the other button follows the status
export function secDock(st, p, paper) {
  const print = (cls) => `<button class="${cls}" type="button" id="${p}Print"><svg class="i"><use href="#i-print"/></svg>Print</button>`;
  const tot = `<div class="tot"><div class="l">${secLabel(st)}</div><div class="s">${paper}</div></div>`;
  // with the Chair, or approved: the note above the page says so and holds Unsend / Back to draft; the dock just prints
  const paperOnly = `<div class="tot"><div class="l">Paper</div><div class="s">${paper}</div></div>`;
  if (st.review?.kind === "confirm") return tot + print("ghost") + `<button class="key" type="button" data-${p}review>See the changes</button>`;
  if (st.stage === 1 || st.stage === 4) return paperOnly + print("key");
  return tot + print("ghost") + `<button class="key" type="button" id="${p}Send">Send to the Chair<svg class="i"><use href="#i-arrow"/></svg></button>`;
}
// a record saved before approvals existed gets the fields the chain needs
export function secUpgrade(st, approved) {
  if (st.stage == null) { st.stage = approved ? 4 : 0; st.submitted = null; }
  if (!Array.isArray(st.log)) st.log = [];
  if (st.review === undefined) st.review = null;
  if (st.marks === undefined) st.marks = null;
  return st;
}
// the note at the top of a Secretary document: where it is, and the one thing to do about it
const approvedAt = (st) => ((st.log || []).filter((l) => l.to === 4).pop() || {}).at || 0;
const stampDay = (t) => (t ? new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", year: "numeric" }).format(new Date(t)).toUpperCase().replace(",", "") : "");
export function secNote(st, kindName, ids) {
  const last = st.log[st.log.length - 1];
  let text = "", btn = "";
  if (secConfirm(st)) { text = `<b>${esc(st.review.by)} approved it with changes.</b> Confirm the changes to finish, or edit it yourself.`; btn = `<button class="key sm" type="button" ${ids.review}>See the changes</button>`; }
  else if (st.stage === 1) { text = `<b>With the ${CHAIR}.</b> It can’t be edited while the Chair reviews it. Unsend it to make changes.`; btn = `<button class="ghost sm" type="button" ${ids.unsend}>Unsend</button>`; }
  else if (st.stage === 4) { text = `<span class="sr">Approved by the Chair. </span>${kindName} can’t be edited, so what was shared stays the same. To change ${kindName === "These minutes" ? "them" : "it"}, go back to draft; the Chair approves ${kindName === "These minutes" ? "them" : "it"} again.`; btn = `<button class="ghost sm" type="button" ${ids.unlock}>Back to draft</button>`; }
  else if (secReturned(st)) {
    const n = st.review?.kind === "returned" ? st.review.changes.length : 0;
    text = `<b>Returned by ${esc(last.by)}.</b> ${n ? `${n} ${n === 1 ? "mark" : "marks"} on the document.` : esc(last.note.replace(/^Returned:?\s*/, "") || "No note.")} Fix it, then send it again.`;
    if (n) btn = `<button class="key sm" type="button" ${ids.review}>See the marks</button>`;
  }
  if (!text) return "";
  // approved: a small rubber stamp (the same object as on the Treasurer's paper); otherwise the status mark
  const ok = st.stage === 4 && !secConfirm(st), at = ok ? approvedAt(st) : 0;
  const lead = ok ? `<span class="lock-stamp" aria-hidden="true" data-rot="-6deg">APPROVED<small>${esc(stampDay(at))}</small></span>`
    : `<span class="mk ${secConfirm(st) || secReturned(st) ? "ret" : "wait"}" aria-hidden="true"></span>`;
  return `<div class="m-lock${secReturned(st) ? " ret" : ""}${ok ? " ok" : ""}" role="note"${ok ? ` data-at="${at}"` : ""}>${lead}<p>${text}</p>${btn}</div>`;
}

/* ---------------- the Treasurer's Budget Request ---------------- */
const BR_NAMES = { "c:request": "Request sentence", "c:closing": "Closing paragraph", "c:signatures": "Signatures" };
const D_FIELDS = { name: ["Activity name", "text", true], date: ["Date", "date", true], venue: ["Venue", "text"], participants: ["Participants", "text"], purpose: ["Purpose", "long"] };
const PART = { cat: "category", note: "notes", amt: "amount", seg: "segment", desc: "what happens" };
// a line of the request: a budget line ("item:<id>") or a program segment ("pf:<index>")
function brLineAt(S, ref) {
  const [kind, id] = ref.split(":");
  const list = kind === "item" ? S.items : kind === "pf" ? S.d.program : null;
  if (!list) return null;
  const index = kind === "item" ? list.findIndex((i) => String(i.id) === id) : Number(id);
  return list[index] ? { kind, list, index, obj: list[index] } : null;
}
// past: an approved request from before the hub (its id), which has no draft of its own
export function brReview(ev, { onEdit, isOwner, onClose, past }) {
  if (past) TR.openPastBR(past); else TR.openBR(ev);
  const S = TR.S;
  return {
    kind: "br", type: "Budget request", st: S, names: BR_NAMES, owner: "Treasurer", isOwner, onEdit, onClose,
    title: () => S.d.name || "Budget request",
    paper: () => `<div class="paper"><div class="paper-in">${TR.brPaper()}</div></div>`,
    field(path) {
      const [head, key] = path.split(".");
      if (head === "d" && D_FIELDS[key]) { const [name, type, required] = D_FIELDS[key]; return { name, type, required, get: () => S.d[key] ?? "", set: (v) => { S.d[key] = v; } }; }
      const l = key && brLineAt(S, head); if (!l || !(key in l.obj)) return null;
      const name = `${l.kind === "item" ? `Budget line “${l.obj.cat}”` : `Program segment ${l.index + 1}`}, ${PART[key]}`;
      return { name, type: key === "amt" ? "number" : "long", get: () => l.obj[key], set: (v) => { l.obj[key] = key === "amt" ? Number(v) : v; } };
    },
    line(path) {
      const l = brLineAt(S, path); if (!l) return null;
      return { index: l.index, name: l.kind === "item" ? `Budget line “${l.obj.cat}”` : `Program segment ${l.index + 1}`, get: () => (l.kind === "item" ? l.obj.cat : l.obj.seg), remove: () => l.list.splice(l.index, 1) };
    },
    show: (path, v) => (path === "d.date" ? longDate(v) : path.endsWith(".amt") && v !== "" ? money(v) : String(v ?? "")),
    approveLabel: (role) => (role === "president" ? "Mark as signed" : "Mark as noted"),
    approveTo: (stage) => stage + 1,
    confirmTo: (r) => (r.role === "president"
      ? { to: 2, asSigner: true, note: "Signed with changes, confirmed by the Treasurer", toast: "Confirmed. It goes to the Adviser" }
      : { to: 1, asSigner: false, note: "Adviser’s changes confirmed. The Chair signs again", toast: "Confirmed. It goes back to the Chair" }), // the Adviser changed it, so the Chair signs again
    canSend: () => (!S.items.length || S.items.some((i) => !(Number(i.amt) > 0)) ? "Add the missing lines or amounts first" : ""),
    send: () => { const now = new Date(); S.submitted = now; S.stage = 1; S.review = null; TR.logStage(S, 1); TR.setStamp(now); },
    save: () => TR.saved(),
    refresh: () => TR.refreshBR(),
  };
}

/* ---------------- the Treasurer's Liquidation Report: read here with its comments; it is signed from the "Who signs" panel ---------------- */
export function lrReview(id, { isOwner, onClose }) {
  if (TR.L.req?.id !== id) TR.pickReq(id);
  return { kind: "lr", type: "Liquidation report", st: TR.L, names: {}, owner: "Treasurer", isOwner, onClose, title: () => TR.L.d.name || "Liquidation report",
    paper: () => `<div class="paper"><div class="paper-in">${TR.lrPaper()}</div></div>`, field: () => null, line: () => null };
}
