// Live mode. pull() writes what the server holds into the same browser keys the app reads; push() watches those keys
// and sends every change back. The server is the source of truth for who may do what and for each paper's stage.
// Connected: events, budget requests and their approvals. Everything else stays in this browser (see the live band).
import * as api from "./api.js";

const K = {
  app: "sectreas:treasurer:v1", events: "sectreas:events:v1", org: "sectreas:org:v1", ui: "sectreas:ui:v1",
  who: "sectreas:session:v1", mode: "sectreas:mode",
};
const BLANK_D = () => ({ name: "", date: "", venue: "", participants: "", fund: "Org funds", fundOther: "", allot: "", purpose: "", program: [], cohost: { on: false, partner: "", total: "" } });
const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const stable = (v) => JSON.stringify(v, (_, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort()) : x));
const contentOf = (s) => ({ items: s.items || [], uid: s.uid || 0, d: s.d || BLANK_D(), preparedBy: s.preparedBy || null });
const linesOf = (s) => (s.items || []).filter((i) => Number(i.amt) > 0).map((i) => ({ category: i.cat || "Other", notes: i.note || "", amount_centavos: Math.round(Number(i.amt) * 100) }));
const worthSaving = (s) => (s.items || []).length > 0 || !!(s.d?.purpose || "").trim();
const today = () => new Date().toISOString().slice(0, 10);
const academicYear = (date) => { const d = date ? new Date(date + "T00:00") : new Date(), y = d.getFullYear() - (d.getMonth() < 7 ? 1 : 0); return `${y}-${y + 1}`; };

/* what the server holds, as of the last pull or push */
const known = { org: null, me: null, role: null, docs: new Map(), events: new Map() };

export async function pull() {
  const s = api.session();
  const [members, profiles, orgs] = await Promise.all([
    api.select("memberships", "select=org_id,user_id,role,starts_on,ends_on&active=eq.true"),
    api.select("profiles", "select=user_id,full_name"),
    api.select("organizations", "select=id,name,settings"),
  ]);
  const live = members.filter((m) => m.starts_on <= today() && (!m.ends_on || m.ends_on >= today()));
  const mine = live.find((m) => m.user_id === s.user && ["treasurer", "president", "adviser"].includes(m.role));
  if (!mine) throw new Error("This account holds no Treasurer, Chair or Adviser office.");
  const org = orgs.find((o) => o.id === mine.org_id);
  const nameOf = (id) => profiles.find((p) => p.user_id === id)?.full_name || "Unknown";
  const roleOf = (id) => live.find((m) => m.user_id === id && m.org_id === org.id)?.role || "";
  const holders = (role) => live.filter((m) => m.org_id === org.id && m.role === role).map((m) => nameOf(m.user_id));

  const [events, docs, history] = await Promise.all([
    api.select("events", `select=id,name,event_date,venue,budget_due&org_id=eq.${org.id}&archived_at=is.null&order=created_at`),
    api.select("documents", `select=id,event_id,title,step,flag,draft,lock_version,current_version_id,owner_id,updated_at&org_id=eq.${org.id}&kind=eq.budget_request&archived_at=is.null`),
    api.select("document_events", `select=document_id,action,to_step,actor,note,created_at&org_id=eq.${org.id}&order=id`),
  ]);

  Object.assign(known, { org: org.id, me: s.user, role: mine.role });
  known.events.clear(); known.docs.clear();
  const list = events.map((e) => ({ id: e.id, name: e.name, full: "", date: e.event_date || "", venue: e.venue || "", budgetDue: e.budget_due || "" }));
  list.forEach((e) => known.events.set(e.id, stable(e)));

  const BRS = {};
  for (const d of docs) {
    if (!d.event_id) continue;
    const log = history.filter((h) => h.document_id === d.id && h.action !== "create").map((h) => ({
      to: h.to_step, at: Date.parse(h.created_at), by: nameOf(h.actor), role: roleOf(h.actor),
      note: h.action === "return" ? `Returned: ${h.note || "See the marks"}` : h.action === "unsend" ? "Unsent" : h.note || "",
    }));
    const c = d.draft || {}, sent = log.filter((x) => x.to === 1).pop();
    const state = {
      ev: d.event_id, items: c.items || [], uid: c.uid || 0, d: { ...BLANK_D(), ...(c.d || {}) }, preparedBy: c.preparedBy || null,
      step: d.step > 0 ? "done" : "details", stage: d.step, submitted: d.step > 0 && sent ? sent.at : null,
      log, updated: Date.parse(d.updated_at), marks: null, review: null,
    };
    BRS[d.event_id] = state;
    known.docs.set(d.event_id, { id: d.id, step: d.step, lock: d.lock_version, version: d.current_version_id, owner: d.owner_id, content: stable(contentOf(state)) });
  }

  // keep what is not connected yet (liquidation reports and their receipts) if this browser already holds live data
  const had = read(K.mode) === "live" ? read(K.app) : null;
  write(K.mode, "live");
  write(K.events, { v: 1, list });
  write(K.app, {
    v: 1, at: Date.now(), area: "req",
    S: { ev: null, items: [], uid: 0, step: "details", stage: 0, submitted: null, d: BLANK_D(), log: [] },
    BRS, PROV: had?.PROV || [], L: had?.L || { step: "tracker", req: null }, LRS: had?.LRS || {},
  });
  write(K.who, { role: mine.role, name: nameOf(s.user) });
  const csc = org.settings || {};
  write(K.org, {
    v: 1, to: { name: csc.csc_president || "CSC President", role: "President", org: "CCS-CSC" },
    through: { name: csc.csc_treasurer || "CSC Treasurer", role: "Treasurer", org: "CCS-CSC" },
    president: holders("president")[0] || "", treasurer: holders("treasurer")[0] || "", adviser: holders("adviser")[0] || "",
    treasurers: holders("treasurer"), secretaries: holders("secretary"),
    officers: live.filter((m) => m.org_id === org.id).map((m) => [nameOf(m.user_id), m.role === "president" ? "Chair" : m.role[0].toUpperCase() + m.role.slice(1), ""]),
  });
  const ui = read(K.ui) || {};
  write(K.ui, { ...ui, view: "hub", evPage: null, lens: "treasurer" });
}

/* ---- push ---- */
const localDocs = (data) => {
  const out = new Map(Object.entries(data?.BRS || {}));
  if (data?.S?.ev && !String(data.S.ev).startsWith("past:")) out.set(data.S.ev, data.S);
  return out;
};

async function pushEvents() {
  const list = read(K.events)?.list || [], seen = new Set();
  for (const e of list) {
    seen.add(e.id);
    const now = stable({ id: e.id, name: e.name, full: "", date: e.date || "", venue: e.venue || "", budgetDue: e.budgetDue || "" });
    if (known.events.get(e.id) === now) continue;
    const row = { name: e.name, event_date: e.date || null, venue: e.venue || null, budget_due: e.budgetDue || null };
    if (known.events.has(e.id)) await api.update("events", `id=eq.${e.id}`, row);
    else await api.insert("events", { id: e.id, org_id: known.org, academic_year: academicYear(e.date), ...row });
    known.events.set(e.id, now);
  }
  for (const id of [...known.events.keys()]) if (!seen.has(id)) {
    await api.update("events", `id=eq.${id}`, { archived_at: new Date().toISOString() });
    known.events.delete(id);
  }
}

async function pushContent(k, s) {
  const content = contentOf(s), text = stable(content);
  if (k.content === text) return;
  k.lock = await api.rpc("save_draft", { p_doc: k.id, p_expected: k.lock, p_title: s.d.name || "", p_draft: content });
  k.lock = await api.rpc("save_lines", { p_doc: k.id, p_expected: k.lock, p_lines: linesOf(s) });
  k.content = text;
}

async function pushDoc(ev, s) {
  let k = known.docs.get(ev);
  if (!k) {
    if (known.role !== "treasurer" || !known.events.has(ev) || !worthSaving(s)) return;
    const row = await api.insert("documents", { org_id: known.org, kind: "budget_request", event_id: ev, owner_id: known.me, title: s.d.name || "", draft: {} });
    k = { id: row.id, step: 0, lock: row.lock_version, version: null, owner: known.me, content: "" };
    known.docs.set(ev, k);
  }
  if (s.review?.kind === "confirm") throw new Error("Approving with changes is not connected to the server yet. Return it with marks instead.");
  const mine = k.owner === known.me && known.role === "treasurer";
  if (mine && k.step === 0) await pushContent(k, s);
  const to = Number(s.stage) || 0;
  if (to === k.step) return;
  const note = (s.log || []).at(-1)?.note || "";
  if (k.step === 0 && to >= 1) await api.rpc("act", { p_doc: k.id, p_action: "submit" });
  else if (to === 0 && mine && k.step === 1 && !/^Returned/.test(note)) await api.rpc("act", { p_doc: k.id, p_action: "unsend" });
  else if (to === 0) await api.rpc("act", { p_doc: k.id, p_action: "return", p_note: note.replace(/^Returned:\s*/, "") || "No note", p_marks: s.review?.changes || null, p_seen_version: k.version });
  else if (to === k.step + 1) await api.rpc("act", { p_doc: k.id, p_action: "approve", p_seen_version: k.version });
  else throw new Error("That step is not allowed.");
  const [fresh] = await api.select("documents", `select=step,lock_version,current_version_id&id=eq.${k.id}`);
  if (fresh) Object.assign(k, { step: fresh.step, lock: fresh.lock_version, version: fresh.current_version_id });
}

let running = null, failed = false, again = false;
/* sends every change since the last call; one at a time */
export function push(onState) {
  if (failed) return Promise.resolve(false);
  if (running) { again = true; return running; }
  running = (async () => {
    try {
      do {
        again = false;
        await pushEvents();
        for (const [ev, s] of localDocs(read(K.app))) await pushDoc(ev, s);
      } while (again);
      onState?.(null);
      return true;
    } catch (e) {
      failed = true; // stop here: the screen no longer matches the server until it is reloaded
      onState?.(e.message);
      return false;
    } finally { running = null; }
  })();
  return running;
}
