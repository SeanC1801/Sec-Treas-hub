// Messages from the Chair or the Adviser to the officers, and between the two of them, in the Inbox; each can link to an event or one of
// its documents. What the Chair and the Adviser write to each other is one conversation, which either can reply to.
// These are not document comments (src/comments.js): those stay between the Chair and the officer in charge.
// Demo only: nothing is sent anywhere. They are kept in this browser, and shown to the roles they are for.
// A message never changes a document. It is urgent only when its writer turns Urgent on; the words are never read for it. That lasts until someone in the role it was sent to acknowledges it.
import { DEMO } from "./mode.js";
import { me, getSession, workRole } from "./session.js";

const KEY = "sectreas:messages:v1";
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const when = (t) => new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(t));
const load = () => { try { const d = JSON.parse(localStorage.getItem(KEY) || "null"); if (d && d.v === 1 && Array.isArray(d.list)) return d.list; } catch {} return []; };
const LIST = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, list: LIST })); } catch {} };
const TO = { treasurer: "Treasurer", secretary: "Secretary", president: "Chair", adviser: "Adviser" };
const FROM = { president: "AUF-ACM Chair", adviser: "Adviser" };
const toWords = (to) => to.map((r) => TO[r]).join(", ").replace(/, ([^,]*)$/, " and $1");
const from = (m) => m.from || "president"; // the first messages came only from the Chair and did not say so
const OTHER = { president: "adviser", adviser: "president" };

export const canWrite = () => DEMO && !!getSession() && !!FROM[me().role];
// who this person can write to: both officers, and the Chair or the Adviser, whichever they are not
const canGet = () => (canWrite() ? ["treasurer", "secretary", OTHER[me().role]] : []);
const mine = (m) => from(m) === workRole();
// what this person may read: what they sent, and what was sent to the role they work in. Nobody else, nothing.
const who = () => workRole() + ":" + me().name;
export function messagesFor() {
  if (!DEMO || !getSession()) return [];
  return LIST.filter((m) => (mine(m) || m.to.includes(workRole())) && !m.gone?.includes(who())).sort((a, b) => b.at - a.at);
}
const isNew = (m) => !mine(m) && !m.ack[workRole()];
// a message can be deleted once it is handled: one you got, when acknowledged; one you sent, when everyone it went to has acknowledged it.
// It leaves only this person's Inbox. What it links to, and everyone else's copy, stay.
const canDelete = (m) => (mine(m) ? m.to.every((r) => m.ack[r]) : !isNew(m));
const direct = (m) => !!OTHER[workRole()] && (mine(m) ? m.to.includes(OTHER[workRole()]) : from(m) === OTHER[workRole()]);
export const waitingMessages = () => messagesFor().filter(isNew).length;
// what is urgent in Events for this person: the newest unacknowledged urgent message for each linked event or document
export function urgentRefs() {
  const seen = new Map();
  for (const m of messagesFor()) if (m.urgent && isNew(m)) for (const p of m.parts) if (p.ref) { const k = p.ref.key || "ev:" + p.ref.ev; if (!seen.has(k)) seen.set(k, { ...p.ref, from: from(m) }); }
  return [...seen.values()];
}

const refAttrs = (r) => `data-mref data-ev="${esc(r.ev || "")}" data-key="${esc(r.key || "")}"`;
const BANG = `<span class="bang" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M8 3.2v5.6M8 12.4h.01"/></svg></span>`;
// the strip on an event in Events: a button of its own beside the card, so it never sits inside the event's description
export const urgentStrip = (refs, name) => (refs.length ? `<div class="ev-urgs">${refs.map((r) => `<button class="ev-urg" type="button" ${refAttrs(r)} aria-label="Urgent message from the ${TO[r.from]} about ${esc(r.what ? `${r.what}, ${name}` : name)}. Open it">${BANG}<span><b>Urgent</b> · ${esc(r.what || "Event")}</span></button>`).join("")}</div>` : "");

/* ---------------- the lists ---------------- */
const body = (m) => m.parts.map((p) => (p.ref ? `<button class="mref" type="button" ${refAttrs(p.ref)} aria-label="Open ${esc(p.ref.label)}"><svg class="i" aria-hidden="true"><use href="#i-link"/></svg>${esc(p.ref.label)}</button>` : esc(p.text))).join("");
const urgentTag = `<span class="ms-urgent">${BANG}Urgent</span>`;
function row(m) {
  const my = mine(m), fresh = isNew(m), talk = direct(m) && !my;
  const state = my ? m.to.map((r) => `<span>${m.ack[r] ? `${TO[r]}: acknowledged by ${esc(m.ack[r].by)}, ${when(m.ack[r].at)}` : `${TO[r]}: not acknowledged yet`}</span>`).join("")
    : fresh ? "" : `<span>Acknowledged by ${esc(m.ack[workRole()].by)}, ${when(m.ack[workRole()].at)}</span>`;
  const also = my ? "" : m.to.length > 1 ? ` · to the ${toWords(m.to)}` : "";
  const acts = (fresh ? `<button class="ghost sm" type="button" data-msack="${m.id}">Acknowledge</button>` : "") + (talk ? `<button class="ghost sm" type="button" data-msreply="${m.id}">Reply</button>` : "") + (canDelete(m) ? `<button class="ghost sm" type="button" data-msdel="${m.id}" aria-label="Delete this message, ${my ? `to the ${toWords(m.to)}` : `from ${esc(m.by)}`}, ${when(m.at)}">Delete</button>` : "");
  return `<li class="ms-r${m.urgent ? " urgent" : ""}${my ? " my" : ""}"><div class="ms-h"><b>${my ? `${direct(m) ? "You, to" : "To"} the ${toWords(m.to)}` : esc(m.by)}</b><span>${my ? "" : `${FROM[from(m)]}${also} · `}${when(m.at)}</span>${m.urgent ? urgentTag : ""}</div>
    <p class="ms-b">${body(m)}</p>${state ? `<p class="ms-s">${state}</p>` : ""}${acts ? `<div class="ms-acts">${acts}</div>` : ""}</li>`;
}
const list = (ms) => `<ul class="ms-list">${ms.map(row).join("")}</ul>`;
// officers: new messages in a folder of their own at the top, the ones already handled at the end of the page
function officerHTML() {
  const all = messagesFor(), fresh = all.filter(isNew).sort((a, b) => b.urgent - a.urgent || b.at - a.at), old = all.filter((m) => !isNew(m));
  const senders = Object.keys(FROM).filter((r) => fresh.some((m) => from(m) === r)).map((r) => `the ${TO[r]}`).join(" and ");
  return { top: fresh.length ? `<section class="sheet inbox-sheet desk-folder"><h2 class="ftab" id="msT" tabindex="-1">From ${senders}<span>${fresh.length}</span></h2>${list(fresh)}</section>` : "",
    end: old.length ? `<section class="sheet inbox-sheet"><h2 class="lgrp" id="msOld" tabindex="-1">Acknowledged messages<span>${old.length}</span></h2>${list(old)}</section>` : "" };
}
// the Chair and the Adviser: the composer, their conversation with each other (oldest first, at the top while something in it waits), and what they sent the officers
function writerHTML() {
  const all = messagesFor(), talk = all.filter(direct).reverse(), sent = all.filter((m) => !direct(m)), n = talk.filter(isNew).length, other = OTHER[workRole()];
  const conv = talk.length ? `<section class="sheet inbox-sheet${n ? " desk-folder" : ""}"><h2 class="${n ? "ftab" : "lgrp"}" id="msConv" tabindex="-1">You and the ${TO[other]}<span${n ? ` title="${n} new"` : ""}>${n || talk.length}</span></h2>${list(talk)}</section>` : "";
  return { top: composerHTML() + (n ? conv : ""), end: (n ? "" : conv) + (sent.length ? `<section class="sheet inbox-sheet"><h2 class="lgrp" id="msSent" tabindex="-1">Messages you sent<span>${sent.length}</span></h2>${list(sent)}</section>` : "") };
}
export const inboxMessages = () => (canWrite() ? writerHTML() : officerHTML());

/* ---------------- the composer ----------------
   Plain text with links in it. Typing "/" at the start of a word opens the list of events and their documents; only a choice from that
   list makes a link. Anything else, a slash included, stays the text that was typed. */
const blank = () => ({ open: false, to: [], parts: [], urgent: false, reply: null }); // reply: the id of the message being answered
let draft = blank();
export const closeDraft = () => { draft = blank(); menu = null; };
export const openDraft = () => { draft.open = true; };
export const draftOpen = () => draft.open;
const flagText = () => (draft.urgent ? "On. Marked urgent until it is acknowledged." : "Off");
const chip = (r) => `<span class="mref" contenteditable="false" ${refAttrs(r)} data-what="${esc(r.what || "")}" data-label="${esc(r.label)}"><svg class="i" aria-hidden="true"><use href="#i-link"/></svg>${esc(r.label)}</span>`;
function composerHTML() {
  if (!canWrite() || !draft.open) return "";
  return `<section class="sheet inbox-sheet ms-new" aria-labelledby="msNT"><h2 id="msNT">${draft.reply ? `Reply to the ${TO[OTHER[me().role]]}` : "New message"}</h2>
    ${draft.reply ? "" : `<div class="ms-to" role="group" aria-label="Send to"><span>To</span>${canGet().map((k) => `<button class="tagbtn" type="button" role="checkbox" aria-checked="${draft.to.includes(k)}" data-msto="${k}">${TO[k]}</button>`).join("")}</div>`}
    <div class="ms-ed-w"><div class="ms-ed" id="msEd" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Message" aria-describedby="msHelp" aria-autocomplete="list" aria-haspopup="listbox" aria-controls="msMenu" aria-expanded="false" spellcheck="true" data-ph="Write a message">${draft.parts.map((p) => (p.ref ? chip(p.ref) : esc(p.text))).join("")}</div>
      <div class="ms-menu" id="msMenu" role="listbox" aria-label="Events and documents" hidden></div></div>
    <p class="ms-help" id="msHelp">Type / to link an event or a document. This demo keeps messages in this browser.</p>
    <div class="ms-flag"><button class="tagbtn ms-tg" type="button" role="switch" aria-checked="${draft.urgent}" aria-describedby="msFlag" data-msurgent>${BANG}Urgent</button><span id="msFlag" role="status">${flagText()}</span></div><span class="sr" id="msSay" role="status"></span>
    <div class="ms-acts"><button class="ghost sm" type="button" data-mslink><svg class="i" aria-hidden="true"><use href="#i-link"/></svg>Link a document</button><span class="grow"></span><button class="textbtn" type="button" data-msno>Discard</button><button class="key" type="button" data-msgo>Send</button></div></section>`;
}
const $ = (s) => document.querySelector(s);
function read(ed) {
  const out = [], add = (t) => { const l = out[out.length - 1]; if (l && !l.ref) l.text += t; else out.push({ text: t }); };
  const walk = (n) => n.childNodes.forEach((c, i) => {
    if (c.nodeType === 3) add(c.data.replace(/\u00a0/g, " "));
    else if (c.classList?.contains("mref")) out.push({ ref: { ev: c.dataset.ev || null, key: c.dataset.key || null, what: c.dataset.what, label: c.dataset.label } });
    else if (c.nodeName === "BR") { if (c.nextSibling || n !== ed) add("\n"); }
    else { if (i) add("\n"); walk(c); }
  });
  walk(ed); return out;
}
let ctx = null, menu = null; // menu: { node, from, to, options, at }
function sync() {
  const ed = $("#msEd"); if (!ed) return;
  draft.parts = read(ed); if (!ed.textContent.trim() && !ed.querySelector(".mref") && ed.childNodes.length) { const had = document.activeElement === ed; if (!ed.textContent) { ed.innerHTML = ""; if (had) ed.focus(); } }
}
// the "/" just before the caret, and what was typed after it
function slash() {
  const s = getSelection(), ed = $("#msEd"); if (!s.isCollapsed || !s.anchorNode || !ed?.contains(s.anchorNode) || s.anchorNode.nodeType !== 3) return null;
  const m = /(?:^|\s)\/([^\s/][^\n/]{0,48})?$/.exec(s.anchorNode.data.slice(0, s.anchorOffset)); if (!m) return null;
  const q = m[1] || ""; return { node: s.anchorNode, from: s.anchorOffset - q.length - 1, to: s.anchorOffset, q: q.trim().toLowerCase() };
}
let hushed = null; // Escape closes the list for this "/" and leaves the text as it is
function refresh() {
  const s = slash(); if (!s) { hushed = null; return closeMenu(); }
  if (hushed && hushed.node === s.node && hushed.from === s.from) return closeMenu();
  const words = s.q.split(/\s+/).filter(Boolean), hit = (t) => words.every((w) => t.toLowerCase().includes(w));
  const groups = ctx.targets().map((g) => ({ ...g, opts: [...(g.ev ? [{ ev: g.ev, key: null, what: "", label: g.name, line: "The event itself", sub: g.meta }] : []), ...g.docs.map((d) => ({ ev: g.ev, key: d.key, owner: d.owner, what: d.what, label: g.ev ? `${g.name} · ${d.what}` : d.what, line: d.what, sub: d.status }))].filter((o) => hit(`${g.name} ${o.line} ${o.sub}`)) })).filter((g) => g.opts.length);
  const options = groups.flatMap((g) => g.opts), same = menu && menu.q === s.q;
  menu = { ...s, options, at: same ? Math.min(menu.at, options.length - 1) : 0 };
  const box = $("#msMenu"); let i = -1;
  box.innerHTML = options.length ? groups.map((g, k) => `<div role="group" aria-labelledby="msg${k}"><div class="ms-g" id="msg${k}">${esc(g.name)}</div>${g.opts.map((o) => { i++; return `<div class="ms-o" role="option" id="mso${i}" data-mso="${i}" aria-selected="false"><span>${esc(o.line)}</span><small>${esc(o.sub)}</small></div>`; }).join("")}</div>`).join("") : `<p class="ms-none">No event or document matches. It stays as text.</p>`;
  box.hidden = false; $("#msEd").setAttribute("aria-expanded", "true"); $("#msSay").textContent = options.length ? `${options.length} to choose from. Up and Down to move, Enter to choose.` : "No event or document matches"; point();
}
function point() {
  const ed = $("#msEd"); document.querySelectorAll(".ms-o").forEach((o, i) => o.setAttribute("aria-selected", i === menu.at));
  const on = $("#mso" + menu.at), box = $("#msMenu"); if (!on) { ed.removeAttribute("aria-activedescendant"); return; }
  ed.setAttribute("aria-activedescendant", on.id);
  // the first choice shows its event's name above it
  const top = menu.at === 0 ? 0 : on.offsetTop - 32; if (top < box.scrollTop) box.scrollTop = top; else if (on.offsetTop + on.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = on.offsetTop + on.offsetHeight - box.clientHeight;
}
function closeMenu() { menu = null; const b = $("#msMenu"); if (!b || b.hidden) return; b.hidden = true; const ed = $("#msEd"); ed.setAttribute("aria-expanded", "false"); ed.removeAttribute("aria-activedescendant"); $("#msSay").textContent = ""; }
function choose(i) {
  const o = menu?.options[i], ed = $("#msEd"); if (!o) return;
  const { node, from, to } = menu, r = document.createRange(); r.setStart(node, from); r.setEnd(node, to); r.deleteContents();
  const t = document.createElement("template"); t.innerHTML = chip(o); const el = t.content.firstChild, gap = document.createTextNode("\u00a0");
  r.insertNode(gap); r.insertNode(el); if (gap.nextSibling?.nodeType === 3 && /^\s/.test(gap.nextSibling.data)) gap.nextSibling.data = gap.nextSibling.data.slice(1);
  ed.focus(); getSelection().collapse(gap, 1); closeMenu();
  // nobody chosen yet: the officer whose document it is (the Chair can change it)
  if (!draft.reply && !draft.to.length && o.owner) setTo(o.owner, true);
  sync(); $("#msSay").textContent = `Linked ${o.label}`;
}
function setTo(k, on) { draft.to = canGet().filter((r) => (r === k ? on : draft.to.includes(r))); const b = $(`[data-msto="${k}"]`); b?.setAttribute("aria-checked", String(on)); }
// typed for the Chair by the Link button: a "/" at the caret, as its own word
function startLink() {
  const ed = $("#msEd"), s = getSelection(); ed.focus();
  if (!s.anchorNode || !ed.contains(s.anchorNode)) { s.selectAllChildren(ed); s.collapseToEnd(); }
  const r = document.createRange(); r.selectNodeContents(ed); r.setEnd(s.anchorNode, s.anchorOffset);
  document.execCommand("insertText", false, /\S$/.test(r.toString()) ? " /" : "/");
}
function send() {
  if (!canWrite()) return; // written as whoever is signed in, never as someone else
  draft.to = draft.to.filter((r) => canGet().includes(r)); sync(); const parts = draft.parts.map((p) => ({ ...p })), ends = [0, parts.length - 1];
  if (parts.length) { if (!parts[0].ref) parts[0].text = parts[0].text.trimStart(); const l = parts[ends[1]]; if (!l.ref) l.text = l.text.trimEnd(); }
  const full = parts.filter((p) => p.ref || p.text);
  if (!draft.to.length) { ctx.toast("Choose who gets it first"); $("[data-msto]").focus(); return; }
  if (!full.some((p) => p.ref || p.text.trim())) { ctx.toast("Write a message first"); $("#msEd").focus(); return; }
  LIST.push({ id: "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), from: me().role, by: me().name, at: Date.now(), to: draft.to.slice(), parts: full, urgent: draft.urgent, ack: {} });
  const was = draft.reply && messagesFor().find((m) => m.id === draft.reply); if (was && isNew(was)) was.ack[workRole()] = { by: me().name, at: Date.now() }; // answered is handled
  save(); const names = toWords(draft.to), talk = draft.to.includes(OTHER[workRole()]); closeDraft(); ctx.render(); ctx.toast(`In the ${names}’s Inbox`); $(talk ? "#msConv" : "#msSent")?.focus();
}

// c: { targets(), open(ref), render(), toast() }
export function startMessages(c) {
  ctx = c;
  document.addEventListener("input", (e) => { if (e.target.id === "msEd") { sync(); refresh(); } });
  document.addEventListener("selectionchange", () => { if (menu && document.activeElement?.id === "msEd") { const s = slash(); if (!s || s.from !== menu.from || s.node !== menu.node) refresh(); } });
  document.addEventListener("focusout", (e) => { if (e.target.id === "msEd") closeMenu(); });
  document.addEventListener("paste", (e) => { if (!e.target.closest?.("#msEd")) return; e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain")); });
  document.addEventListener("drop", (e) => { if (e.target.closest?.("#msEd")) e.preventDefault(); });
  document.addEventListener("beforeinput", (e) => { if (e.target.id === "msEd" && /^format/.test(e.inputType)) e.preventDefault(); });
  document.addEventListener("pointerdown", (e) => { if (e.target.closest("#msMenu")) e.preventDefault(); });
  document.addEventListener("mousedown", (e) => { if (e.target.closest("#msMenu")) e.preventDefault(); });
  document.addEventListener("keydown", (e) => {
    if (e.target.id !== "msEd" || e.isComposing) return;
    if (menu) {
      const n = menu.options.length, k = e.key;
      if (k === "Escape") { e.preventDefault(); e.stopPropagation(); hushed = { node: menu.node, from: menu.from }; closeMenu(); return; }
      if (n && (k === "ArrowDown" || k === "ArrowUp")) { e.preventDefault(); menu.at = (menu.at + (k === "ArrowDown" ? 1 : n - 1)) % n; point(); return; }
      if (n && (k === "Enter" || k === "Tab") && !e.shiftKey) { e.preventDefault(); choose(menu.at); return; }
    }
    if (e.key === "Enter") { e.preventDefault(); if (e.metaKey || e.ctrlKey) send(); else document.execCommand("insertLineBreak"); }
  }, true);
  document.addEventListener("click", (e) => {
    const q = (s) => e.target.closest(s);
    const o = q("[data-mso]"); if (o) return choose(+o.dataset.mso);
    const r = q("button[data-mref]"); if (r) return ctx.open({ ev: r.dataset.ev || null, key: r.dataset.key || null });
    const t = q("[data-msto]"); if (t) return setTo(t.dataset.msto, !draft.to.includes(t.dataset.msto));
    const g = q("[data-msurgent]"); if (g) { draft.urgent = !draft.urgent; g.setAttribute("aria-checked", String(draft.urgent)); $("#msFlag").textContent = flagText(); return; }
    if (q("[data-mslink]")) return startLink();
    if (q("[data-msgo]")) return send();
    if (q("[data-msnew]")) { openDraft(); ctx.render(); $("[data-msto]")?.focus(); return; }
    if (q("[data-msno]")) { closeDraft(); ctx.render(); $("[data-msnew]")?.focus(); return; }
    const rp = q("[data-msreply]"); if (rp && canWrite()) { const m = messagesFor().find((x) => x.id === rp.dataset.msreply); if (!m || !direct(m) || mine(m)) return; draft = { ...blank(), open: true, reply: m.id, to: [OTHER[workRole()]] }; ctx.render(); $(".ms-new")?.scrollIntoView({ block: "start" }); $("#msEd")?.focus(); return; }
    const dl = q("[data-msdel]"); if (dl) {
      const m = messagesFor().find((x) => x.id === dl.dataset.msdel); if (!m || !canDelete(m)) return;
      if (!confirm("Delete this message?\n\nIt leaves your Inbox and can’t be brought back. Anyone else who has it keeps their copy. Linked events and documents, and their comments and approvals, stay as they are.")) return;
      const at = [...document.querySelectorAll("[data-msdel]")].indexOf(dl);
      (m.gone ||= []).push(who()); save(); ctx.render(); ctx.toast("Message deleted");
      const left = document.querySelectorAll("[data-msdel]"); (left[Math.min(at, left.length - 1)] || $("#msT") || $("#msOld") || $("#msConv") || $("#msSent") || $("[data-msnew]") || $("#hubMain h1"))?.focus(); return;
    }
    const a = q("[data-msack]"); if (a) { const m = messagesFor().find((x) => x.id === a.dataset.msack); if (!m || !isNew(m)) return; m.ack[workRole()] = { by: me().name, at: Date.now() }; save(); ctx.render(); ctx.toast("Acknowledged"); ($("#msT") || $("#msOld") || $("#msConv"))?.focus(); }
  });
}
