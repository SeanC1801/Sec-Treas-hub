// The Treasurer side's inbox: Budget Requests and Liquidation Reports that wait on someone.
import { TR } from "./prototype.js";
import { me } from "./session.js";
// Nothing is stored here: the lists are worked out from each document's status, so they cannot drift.
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const when = (t) => new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(t));

const WHERE = { 1: "With the President", 2: "With the Adviser", 3: "With the CSC Treasurer" };

// what each role has to act on. open: how a tap on the row opens it ("open" the document, or its "path" panel)
const TODO = {
  president: [{ title: "Waiting for your signature", verb: "Verify", open: "path", has: (x) => x.stage === 1 && !x.confirm }],
  adviser: [{ title: "Waiting for your note", verb: "Verify", open: "path", has: (x) => x.stage === 2 && !x.confirm }],
  treasurer: [
    { title: "Waiting for you to confirm changes", verb: "Confirm", open: "open", has: (x) => x.confirm },
    { title: "Returned to you", verb: "Fix", open: "open", has: (x) => x.returned },
    { title: "Record the CSC’s approval", verb: "Record", open: "path", has: (x) => x.stage === 3 },
  ],
};

// docs: the hub's document list. isReturned: the hub's own test for a document that was sent back
export function inbox(docs, role, isReturned) {
  const all = docs.filter((d) => d.kind === "br" || d.kind === "lr").map((d) => {
    const st = d.st();
    return { d, st, stage: st.stage, returned: isReturned(st), confirm: st.review?.kind === "confirm" };
  });
  const todo = (TODO[role] || []).map((g) => ({ ...g, items: all.filter(g.has) }));
  const mine = new Set(todo.flatMap((g) => g.items.map((x) => x.d.key)));
  const progress = all.filter((x) => !mine.has(x.d.key) && (WHERE[x.stage] || x.returned));
  return { todo, progress, count: mine.size };
}

// the latest line of the history that matters for this row: why it came back, or when it was sent
function detail(x) {
  const log = x.st.log || [];
  if (x.confirm) return `${x.st.review.by} signed with changes, ${when(x.st.review.at)}`;
  if (x.returned) {
    const last = log[log.length - 1];
    return `Returned by ${last.by}, ${when(last.at)}: ${last.note.replace(/^Returned:?\s*/, "") || "No note"}`;
  }
  const sent = log.filter((l) => l.to === 1).pop();
  return sent ? `Sent ${when(sent.at)}` : "";
}

function row(x, verb, open) {
  const { d } = x, more = detail(x);
  const status = x.confirm ? "To be confirmed" : x.returned ? "Returned" : WHERE[x.stage];
  if (verb && verb !== "Record" && d.kind === "br") open = "open";// a Budget Request that waits on you opens on the review screen
  return `<li class="hrow"><button class="go" type="button" data-${open}="${d.key}"><span><span class="nm">${verb ? `${verb}: ` : ""}${esc(d.title)}</span><span class="mt">${esc(d.type)} · ${esc(d.meta)}</span>${more ? `<span class="mt">${esc(more)}</span>` : ""}</span></button>
    <button class="stbtn ${x.returned ? "ret" : "s" + x.stage}" type="button" data-path="${d.key}" aria-label="${esc(status)}. See who signs">${esc(status)}</button></li>`;
}

const section = (kind, title, rows, none) => `<section class="sheet inbox"><div class="sheet-h band ${kind}"><h2>${esc(title)}</h2><span>${rows.length === 1 ? "1 document" : `${rows.length} documents`}</span></div>
  ${rows.length ? `<ul class="rows">${rows.join("")}</ul><p class="inbox-end">Nothing follows</p>` :`<div class="inbox-none"><svg class="i" aria-hidden="true"><use href="#${kind === "todo" ? "i-inbox" : "i-doc"}"/></svg><p class="empty">${esc(none)}</p></div>`}</section>`;

export function inboxHTML({ todo, progress }, role) {
  const mine = todo.map((g) => section("todo", g.title, g.items.map((x) => row(x, g.verb, g.open)), "Nothing here right now.")).join("");
  // a signer looks at where a document is; only the Treasurer opens it from this list
  const open = role === "treasurer" ? "open" : "path";
  const rest = section("navy", "In progress", progress.map((x) => row(x, "", open)), "No other documents have been sent.");
  return `<div class="inbox-cols"><div>${mine}</div><div>${rest}</div></div>`;
}

/* ---------------- the review screen: mark the paper, then approve or send back ---------------- */
// st.marks: what a signer is still marking. st.review: what they sent ("returned" or "confirm").
const money = (n) => "₱" + new Intl.NumberFormat("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n) || 0);
const longDate = (d) => (d ? new Intl.DateTimeFormat("en-PH", { month: "long", day: "numeric", year: "numeric" }).format(new Date(d + "T00:00")) : "");
const NAMES = { "d.name": "Activity name", "d.date": "Date", "d.venue": "Venue", "d.participants": "Participants", "d.purpose": "Purpose", "c:request": "Request sentence", "c:closing": "Closing paragraph", "c:signatures": "Signatures" };
const PART = { cat: "category", note: "notes", amt: "amount", seg: "segment", desc: "what happens" };

// where a mark points inside the request: { obj, key } for a value, { list, index } for a whole line
function target(S, path) {
  const [head, key] = path.split(".");
  if (head === "d") return { obj: S.d, key };
  const [kind, ref] = head.split(":");
  const list = kind === "item" ? S.items : kind === "pf" ? S.d.program : null;
  if (!list) return null;
  const index = kind === "item" ? list.findIndex((i) => String(i.id) === ref) : Number(ref);
  const obj = list[index];
  return obj ? { obj, key, list, index, kind } : null;
}
function nameOf(S, path) {
  if (NAMES[path]) return NAMES[path];
  const t = target(S, path);
  if (!t) return "A removed line";
  const line = t.kind === "item" ? `Budget line “${t.obj.cat}”` : `Program segment ${t.index + 1}`;
  return t.key ? `${line}, ${PART[t.key]}` : line;
}
const current = (S, path) => { const t = target(S, path); if (!t) return ""; return t.key ? t.obj[t.key] : t.kind === "item" ? t.obj.cat : t.obj.seg; };
const show = (path, v) => (path === "d.date" ? longDate(v) : path.endsWith(".amt") && v !== "" ? money(v) : String(v ?? ""));
// the value was changed since it was marked (the Treasurer already edited it)
const stale = (S, c) => c.action !== "comment" && (!target(S, c.path) || String(current(S, c.path)) !== String(c.old));

function applyChanges(S, changes) {
  const ready = changes.filter((c) => c.action !== "comment" && !stale(S, c));
  ready.filter((c) => c.action === "replace").forEach((c) => { const t = target(S, c.path); t.obj[t.key] = c.path.endsWith(".amt") ? Number(c.new) : c.new; });
  // whole lines go last, from the end, so the other positions do not move
  ready.filter((c) => c.action === "remove").map((c) => target(S, c.path)).sort((a, b) => b.index - a.index).forEach((t) => t.list.splice(t.index, 1));
}

let screen = null; // { onEdit, mode, picked }
const box = () => document.querySelector("#review");
const S = TR.S;
const marks = () => (screen.mode === "mark" ? (S.marks?.changes || []) : (S.review?.changes || []));

export function openReview(ev, { onEdit }) {
  TR.openBR(ev);
  const u = me(), signer = (u.role === "president" && S.stage === 1) || (u.role === "adviser" && S.stage === 2);
  const mode = signer && S.review?.kind !== "confirm" ? "mark" : u.role === "treasurer" && S.review ? "respond" : "read";
  screen = { onEdit, mode, picked: null };
  let el = box();
  if (!el) {
    el = document.createElement("div"); el.id = "review"; el.className = "rv";
    el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "rvT");
    document.querySelector("#device").appendChild(el);
    el.addEventListener("click", onClick);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { if (screen.picked) pick(null); else close(); }
      if (e.key === "Enter" && e.target.matches("[data-rv]")) pick(e.target.dataset.rv);
    });
  }
  el.innerHTML = `<div class="rv-bar glass"><b id="rvT" tabindex="-1">${esc(S.d.name || "Budget request")}</b><span>Budget request</span><button class="icon-btn" type="button" data-rvx aria-label="Close. Your marks are saved"><svg class="i"><use href="#i-x"/></svg></button></div>
    <div class="rv-scroll"><p class="rv-hint"></p><div class="paper"><div class="paper-in"></div></div><div class="rv-list"></div></div>
    <div class="rv-edit" hidden></div><div class="rv-foot"></div>`;
  el.hidden = false;
  draw();
  el.querySelector("#rvT").focus();
}
function close() { box().hidden = true; screen = null; dispatchEvent(new CustomEvent("hub:home")); }

function draw() {
  const el = box(), list = marks(), who = S.review?.by;
  el.querySelector(".rv-hint").textContent = screen.mode === "mark" ? "Tap any part of the paper to comment on it, change it or remove it."
    : screen.mode === "respond" ? `${who} ${S.review.kind === "confirm" ? "signed with these changes. Confirm them, or edit it yourself." : "sent this back with these marks."}`
      : S.review ? "Waiting for the Treasurer to confirm the changes." : "";
  const paper = el.querySelector(".paper-in");
  paper.innerHTML = TR.brPaper();
  paper.querySelectorAll("[data-rv]").forEach((n) => {
    if (screen.mode !== "mark") return;
    n.tabIndex = 0; n.setAttribute("role", "button"); n.setAttribute("aria-label", `${nameOf(S, n.dataset.rv)}. Comment or change`);
  });
  list.forEach((c, i) => {
    const line = c.action === "remove";
    paper.querySelectorAll(line ? `[data-rv^="${c.path}."]` : `[data-rv="${c.path}"]`).forEach((n) => {
      n.classList.add("rv-marked");
      if (line) n.innerHTML = `<del class="rv-old">${n.innerHTML}</del>`;
      else if (c.action === "replace" && !stale(S, c)) n.innerHTML = `<del class="rv-old">${esc(show(c.path, c.old))}</del> <ins class="rv-new">${esc(show(c.path, c.new))}</ins>`;
      else n.insertAdjacentHTML("beforeend", `<sup class="rv-num">${i + 1}</sup>`);
    });
  });
  el.querySelector(".rv-list").innerHTML = list.length ? `<h2>Marks (${list.length})</h2><ol>${list.map((c) => `<li><b>${esc(nameOf(S, c.path))}</b>
      ${c.action === "replace" ? `<span><span class="rv-tag old">Remove</span> <del class="rv-old">${esc(show(c.path, c.old)) || "(empty)"}</del></span><span><span class="rv-tag new">With</span> <ins class="rv-new">${esc(show(c.path, c.new)) || "(empty)"}</ins></span>`
        : c.action === "remove" ? `<span><span class="rv-tag old">Remove</span> this whole line</span>` : `<span><span class="rv-tag">Comment</span></span>`}
      ${c.note ? `<span class="rv-note">“${esc(c.note)}”</span>` : ""}
      ${screen.mode === "respond" && stale(S, c) ? `<span class="rv-note">You already changed this, so it will be left as it is.</span>` : ""}
      ${screen.mode === "mark" ? `<button class="textbtn danger" type="button" data-rvdel="${c.path}">Delete this mark</button>` : ""}</li>`).join("")}</ol>` : "";
  drawFoot();
}

function drawFoot() {
  const list = marks(), edits = list.some((c) => c.action !== "comment"), u = me();
  const btn = (id, label, cls = "ghost", off = false) => `<button class="${cls}" type="button" data-rvact="${id}"${off ? " disabled" : ""}>${label}</button>`;
  let h = "";
  if (screen.mode === "mark")
    h = btn("back", "Send back", "ghost", !list.length) + (edits ? btn("applyApprove", "Apply my changes and approve", "key") : btn("approve", u.role === "president" ? "Mark as signed" : "Mark as noted", "key"));
  else if (screen.mode === "respond")
    h = btn("edit", "Edit it myself") + (S.review.kind === "confirm" ? btn("confirm", "Confirm the changes", "key") : btn("resend", edits ? "Apply and send to President" : "Send to President again", "key"));
  box().querySelector(".rv-foot").innerHTML = h;
  box().querySelector(".rv-foot").hidden = !h;
}

// the small editor for the part that was tapped
function pick(path) {
  screen.picked = path;
  const ed = box().querySelector(".rv-edit");
  if (!path) { ed.hidden = true; return; }
  const mark = marks().find((c) => c.path === path || (c.action === "remove" && path.startsWith(c.path + ".")));
  if (mark) path = screen.picked = mark.path.includes(".") || NAMES[mark.path] ? mark.path : path;
  const t = target(S, path), editable = !!t && !!t.key, old = editable ? current(S, path) : "";
  const val = mark?.action === "replace" ? mark.new : old;
  const type = path === "d.date" ? "date" : path.endsWith(".amt") ? "number" : "";
  const field = !editable ? "" : ["d.purpose", "item", "pf"].some((p) => path.startsWith(p)) && !path.endsWith(".amt")
    ? `<label for="rvNew">Correct it to</label><textarea class="line-in" id="rvNew" rows="2">${esc(val)}</textarea>`
    : `<label for="rvNew">Correct it to</label><input class="line-in" id="rvNew" type="${type || "text"}"${type === "number" ? ' min="0" step="0.01"' : ""} autocomplete="off" value="${esc(val)}">`;
  ed.innerHTML = `<h2>${esc(nameOf(S, path))}</h2>${editable ? `<p class="rv-now">Now: ${esc(show(path, old)) || "(empty)"}</p>` : ""}${field}
    <label for="rvNote">Comment <span class="opt">(optional)</span></label><textarea class="line-in" id="rvNote" rows="2" placeholder="e.g. Please check this amount">${esc(mark?.note || "")}</textarea>
    <div class="rv-acts">${t?.list ? `<button class="textbtn danger" type="button" data-rvact="removeLine">Remove this line</button>` : ""}<button class="ghost sm" type="button" data-rvact="cancel">Cancel</button><button class="key sm" type="button" data-rvact="save">Save mark</button></div>`;
  ed.hidden = false;
  (ed.querySelector("#rvNew") || ed.querySelector("#rvNote")).focus();
}

function setMark(path, mark) {
  const u = me(), list = marks().filter((c) => c.path !== path && !(mark?.action === "remove" && c.path.startsWith(path + ".")));
  if (mark) list.push({ path, ...mark });
  S.marks = list.length ? { by: u.name, role: u.role, changes: list } : null;
  TR.saved(); pick(null); draw();
}

function sendToPresident() {
  const now = new Date();
  S.submitted = now; S.stage = 1; S.review = null;
  TR.logStage(S, 1); TR.setStamp(now);
}

function onClick(e) {
  if (e.target.closest("[data-rvx]")) return close();
  const del = e.target.closest("[data-rvdel]"); if (del) return setMark(del.dataset.rvdel, null);
  const part = e.target.closest(".paper [data-rv]"); if (part) { if (screen.mode === "mark") pick(part.dataset.rv); return; }
  const act = e.target.closest("[data-rvact]")?.dataset.rvact; if (!act) return;
  const u = me(), path = screen.picked;
  if (act === "cancel") return pick(null);
  if (act === "removeLine") {
    const line = path.split(".")[0];
    return setMark(line, { action: "remove", old: current(S, line), note: box().querySelector("#rvNote").value.trim() });
  }
  if (act === "save") {
    const input = box().querySelector("#rvNew"), note = box().querySelector("#rvNote").value.trim();
    const old = input ? current(S, path) : "", val = input ? input.value.trim() : "";
    const changed = !!input && val !== String(old).trim();
    if (changed && path.endsWith(".amt") && !(Number(val) > 0)) { TR.toast("Type an amount above zero"); return; }
    if (changed && (path === "d.name" || path === "d.date") && !val) { TR.toast("This can’t be left empty"); return; }
    if (!changed && !note) { TR.toast("Change the value or write a comment"); return; }
    return setMark(path, changed ? { action: "replace", old, new: val, note } : { action: "comment", note });
  }
  const changes = marks();
  if (act === "approve") { S.stage += 1; S.marks = null; S.review = null; TR.logStage(S, S.stage); TR.saved(); TR.toast("Approved"); }
  if (act === "back") {
    S.review = { kind: "returned", by: u.name, role: u.role, at: Date.now(), changes }; S.marks = null; S.stage = 0; S.submitted = null;
    TR.logStage(S, 0, `Returned: ${changes.length} ${changes.length === 1 ? "mark" : "marks"} on the document`); TR.saved(); TR.toast("Sent back to the Treasurer");
  }
  if (act === "applyApprove") {
    S.review = { kind: "confirm", by: u.name, role: u.role, at: Date.now(), changes }; S.marks = null;
    TR.saved(); TR.toast("Signed with changes. Waiting for the Treasurer to confirm");
  }
  if (act === "confirm") {
    const r = S.review;
    applyChanges(S, r.changes);
    if (r.role === "president") {
      S.stage = 2; S.review = null;
      S.log.push({ to: 2, at: Date.now(), by: r.by, role: r.role, note: "Signed with changes, confirmed by the Treasurer" });
    } else { // the Adviser changed it, so the President signs again
      S.stage = 1; S.review = null;
      TR.logStage(S, 1, "Adviser’s changes confirmed. The President signs again");
    }
    TR.refreshBR(); TR.toast(r.role === "president" ? "Confirmed. It goes to the Adviser" : "Confirmed. It goes back to the President");
  }
  if (act === "resend") {
    applyChanges(S, changes);
    TR.refreshBR();
    if (!S.items.length || S.items.some((i) => !(Number(i.amt) > 0))) { TR.toast("Add the missing lines or amounts first"); return draw(); }
    sendToPresident(); TR.saved(); TR.toast("Sent to the President");
  }
  if (act === "edit") {
    if (S.review.kind === "confirm") { S.review.kind = "returned"; S.stage = 0; S.submitted = null; TR.logStage(S, 0, "Returned: the Treasurer will edit it"); TR.saved(); }
    const done = screen.onEdit; box().hidden = true; screen = null; done(); return;
  }
  close();
}
