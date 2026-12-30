// What the email for each thing in an Inbox will look like (Dec 31, 2026). A preview only: this file sends nothing and holds no address.
// The backend will send the real ones, one per new thing in a person's Inbox, right away.
// An email can be forwarded, so it never carries receipts, attachments or the words of a comment: it says there is one, and where.
import { esc, dtf } from "./text.js";
import { logoHTML } from "./logo.js";

const when = (t) => dtf("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(t));
const cut = (t, n = 140) => { const s = t.replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n).replace(/\s+\S*$/, "") + "…" : s; };
const last = (x) => (x.st.log || [])[x.st.log?.length - 1] || {};
const chair = "AUF-ACM Chair", TITLE = { treasurer: "Treasurer", secretary: "Secretary", president: chair, adviser: "Adviser" };
const signed = (name, role) => (name ? `${name}${TITLE[role] && !/^Test /.test(name) ? `, ${TITLE[role]}` : ""}` : TITLE[role] || "SecTreas Hub");

// box: the Inbox as src/review.js sorts it. ms: messages not acknowledged yet. notes: documents with a comment still open
export function mails({ role, box, ms, notes }) {
  const out = [], put = (m) => out.push({ urgent: false, ...m });
  const signer = role === "president" || role === "adviser";
  for (const g of box.todo) for (const x of g.items) {
    const { d } = x, l = last(x), what = `${d.type}: ${d.title}`, by = signed(l.by, l.role);
    if (x.confirm) put({ id: "c" + d.key, key: d.key, at: x.st.review.at, from: signed(x.st.review.by, x.st.review.role), about: what, subject: `Please confirm changes: ${d.title}`, say: `Your ${d.type.toLowerCase()} came back with changes. Check them and confirm so it can move on.` });
    else if (x.returned) put({ id: "r" + d.key, key: d.key, at: l.at, from: by, about: what, subject: `Returned to you: ${d.title}`, say: `Your ${d.type.toLowerCase()} was returned. The reason is in the hub.` });
    else if (signer) put({ id: "s" + d.key, key: d.key, at: l.at, from: by, about: what, subject: `Waiting for your ${role === "adviser" ? "note" : isKind(d) ? "approval" : "signature"}: ${d.title}`, say: `${d.type === "Certificates" ? "Certificates are" : d.type === "Minutes" ? "Minutes are" : `A ${d.type.toLowerCase()} is`} waiting for you to check.` });
    else put({ id: "n" + d.key, key: d.key, at: l.at, from: by, about: what, subject: `Ready for the CSC: ${d.title}`, say: `Your ${d.type.toLowerCase()} is signed and noted. Record the CSC’s approval when you have it.` });
  }
  if (!signer) for (const x of box.done) { const l = last(x); put({ id: "a" + x.d.key, key: x.d.key, at: l.at, from: signed(l.by, l.role), about: `${x.d.type}: ${x.d.title}`, subject: `Approved: ${x.d.title}`, say: `Your ${x.d.type.toLowerCase()} ${/s$/.test(x.d.type) ? "are" : "is"} approved.` }); }
  for (const m of ms) {
    const ref = m.parts.find((p) => p.ref)?.ref, who = TITLE[m.from || "president"];
    put({ id: "m" + m.id, key: ref?.key || null, ev: ref?.ev || null, msg: true, at: m.at, urgent: !!m.urgent, from: signed(m.by, m.from || "president"), about: ref ? ref.label : "A message to you", subject: `New message from the ${who}${ref ? `: ${ref.label}` : ""}`, say: cut(m.parts.map((p) => (p.ref ? p.ref.label : p.text)).join("")) });
  }
  for (const n of notes) put({ id: "k" + n.d.key, key: n.d.key, note: true, at: n.at, from: signed(n.by, "president"), about: `${n.d.type}: ${n.d.title}`, subject: `New comment on your ${n.d.type.toLowerCase()}: ${n.d.title}`, say: "The Chair left a comment. Open the document to read it." });
  return out.sort((a, b) => (b.at || 0) - (a.at || 0));
}
const isKind = (d) => d.kind === "mn" || d.kind === "ct"; // the Chair approves the Secretary's documents, and signs the Treasurer's

const subject = (m) => (m.urgent ? "[Urgent] " : "") + m.subject;
const TO = { treasurer: "Treasurer", secretary: "Secretary", president: chair, adviser: "Adviser" };
function letter(m, { name, role, waiting }) {
  return `<article class="ml" aria-label="Email">
    <header class="ml-h"><h3>${esc(subject(m))}</h3><dl><dt>From</dt><dd>SecTreas Hub</dd><dt>To</dt><dd>${esc(name)}, at their AUF email</dd>${m.at ? `<dt>Sent</dt><dd>${when(m.at)}</dd>` : ""}</dl></header>
    <div class="ml-b"><div class="ml-logo">${logoHTML("light")}</div>
      ${m.urgent ? `<p class="ml-urg">Marked urgent in the hub</p>` : ""}
      <p class="ml-say">${m.msg ? `“${esc(m.say)}”` : esc(m.say)}</p>
      <dl class="ml-d"><dt>From</dt><dd>${esc(m.from)}</dd><dt>About</dt><dd>${esc(m.about)}</dd><dt>Your Inbox</dt><dd>${waiting ? `${waiting} ${waiting === 1 ? "item" : "items"} waiting` : "Nothing waiting"}</dd></dl>
      <button class="key" type="button" data-mlgo="${esc(m.id)}">Open in SecTreas Hub</button>
      <p class="ml-f">You got this because you are the ${TO[role]}. Please don’t reply to this email.</p></div></article>`;
}

let dlg = null, ctx = null, all = [], at = 0;
function draw() {
  const m = all[at];
  dlg.innerHTML = `<div class="ml-top"><div><h2 id="mlT" tabindex="-1">Email preview</h2><p>Nothing is sent in this demo. This is what the ${TO[ctx.role]} will get by email.</p></div><button class="icon-btn" type="button" data-mlx aria-label="Close the email preview"><svg class="i"><use href="#i-x"/></svg></button></div>
    ${m ? `<div class="ml-cols"><ul class="ml-list" aria-label="Emails">${all.map((x, i) => `<li><button type="button" data-ml="${i}"${i === at ? ' aria-current="true"' : ""}><b>${esc(subject(x))}</b><span>${esc(x.from)}${x.at ? ` · ${when(x.at)}` : ""}</span></button></li>`).join("")}</ul>${letter(m, ctx)}</div>`
      : `<p class="ml-none"><b>No emails for the ${TO[ctx.role]} yet.</b>Send a document or a message to this person, then come back here.</p>`}`;
}
// c: { role, name, waiting, box, ms, notes, open(mail) }
export function openMail(c) {
  ctx = c; all = mails(c); at = 0;
  if (!dlg) {
    dlg = document.createElement("dialog"); dlg.className = "ml-dlg"; dlg.setAttribute("aria-labelledby", "mlT"); document.querySelector("#device").append(dlg);
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg || e.target.closest("[data-mlx]")) return dlg.close();
      const p = e.target.closest("[data-ml]"); if (p) { at = +p.dataset.ml; draw(); dlg.querySelector(`[data-ml="${at}"]`).focus(); return; }
      if (e.target.closest("[data-mlgo]")) { const m = all[at]; dlg.close(); ctx.open(m); }
    });
  }
  draw(); dlg.showModal(); dlg.scrollTop = 0; dlg.querySelector("#mlT").focus();
}
