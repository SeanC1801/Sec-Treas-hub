// Meeting mode: take the minutes live. A running transcript (spoken, in Tagalog, English or both, or typed), each line marked as a note, a decision or an action item, and who said it. "Build the minutes draft"
// turns it into the Notes and Action items of the minutes. Everything stays on this device; the Secretary checks the
// draft, and nothing is official until the AUF-ACM Chair approves it (the AI version waits for the backend).
import { TR } from "./prototype.js";
import { openMic } from "./listen.js";
import { segs } from "./kit.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const KINDS = [["note", "Note"], ["decision", "Decision"], ["action", "Action item"]];
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

const CONSENT = "Listen only when everyone in the meeting agrees.";
/* "Tagalog and English" is heard and written on this device (src/listen.js, src/ai-worker.js), live or from a recording.
   "English" is as before: the browser's own speech service when live, the small English model for a recording. */
const LANG_KEY = "sectreas:meetlang:v1", GOT_KEY = "sectreas:speechmodel:v1";
const keepKey = (k, v) => { try { localStorage.setItem(k, v); } catch {} }, readKey = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
let tongue = readKey(LANG_KEY) === "english" ? "english" : "mixed";
const micOK = !!(navigator.mediaDevices?.getUserMedia && window.AudioWorkletNode);
const canListen = () => (tongue === "mixed" ? micOK : !!SR);
const phone = () => matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 600; // too little memory for the large model
let mic = null, opening = 0, partId = 0;
const parts = new Map(); // what was said and is still being written: which minutes it belongs to, so closing the screen loses nothing

let M = null, opts = null, rec = null, listening = false, interim = "", started = 0, tick = null, whoFor = null;
// on-device AI (src/ai-worker.js): one worker, started the first time it is needed
let worker = null, ai = { busy: null, loaded: 0, total: 0, since: 0 }, wantSpeakers = true;
const AI_WORDS = { live: ["", "Writing what was said"], speech: ["Downloading the speech model", "Turning the recording into text on this device"], speakers: ["Downloading the speaker model", "Telling the voices apart"] };
const mb = (n) => `${Math.round(n / 1048576)} MB`;
const SILENCE = /^[\s.,!?…-]*(you|thank you|thanks|thanks for watching|bye|okay|\[[^\]]*\]|\([^)]*\))?[\s.,!?…-]*$/i;
function aiWorker() {
  if (worker) return worker;
  worker = new Worker(new URL("./ai-worker.js", import.meta.url), { type: "module" });
  worker.onmessage = ({ data }) => {
    if (data.type === "progress") { ai.loaded = data.loaded; ai.total = data.total; ai.busy = data.task; ai.phase = 0; return aiStatus(); }
    if (data.type === "stage") { if (data.size) { ai.size = data.size; keepKey(GOT_KEY, data.size); } ai.busy = data.task; ai.phase = 1; ai.part = ""; ai.since = Date.now(); return aiStatus(); }
    if (data.type === "ready") { keepKey(GOT_KEY, data.size); ai.size = data.size; ai.busy = null; if (M) redraw(); return; }
    if (data.type === "part") { ai.part = data.all > 1 ? `, part ${Math.min(data.done + 1, data.all)} of ${data.all}` : ""; return aiStatus(); }
    if (data.type === "heard") return heard(data);
    if (data.type === "error" && (data.task === "live" || data.task === "ready")) { ai.busy = null; parts.delete(data.id); if (M) redraw(); TR.toast(data.task === "live" ? "A few words couldn’t be turned into text on this device" : "The speech model couldn’t be downloaded. Check the connection, then listen again"); if (data.task === "ready") stopListening(), M && redraw(); console.warn("Meeting mode AI:", data.message); return; }
    if (data.type === "transcript") { ai.busy = null; if (M) addTranscript(data.chunks, data.turns); return; }
    if (data.type === "error") { ai.busy = null; if (M) draw(); TR.toast("The recording couldn’t be transcribed on this device"); console.warn("Meeting mode AI:", data.message); }
  };
  return worker;
}
// the line under the buttons while a model downloads or works: real numbers, no spinner
function aiStatus() {
  const el = box()?.querySelector("#mtAI"); if (!el) return;
  if (!ai.busy) { el.hidden = !mic; el.textContent = mic ? "The words appear a few seconds after each pause." : ""; return; }
  const [dl, work] = AI_WORDS[ai.busy] || ["", ""], pct = ai.total ? Math.min(100, (ai.loaded / ai.total) * 100) : 0;
  el.hidden = false;
  el.innerHTML = ai.phase ? `<span>${work}${ai.part || ""}…</span>${ai.size === "small" && tongue === "mixed" ? "<small>This device uses the smaller speech model, so check the words with care.</small>" : ""}` : `<span>${!ai.total || (tongue === "mixed" && ai.busy === "speech" && readKey(GOT_KEY)) ? "Opening the speech model" : dl}${ai.total ? ` · ${mb(ai.loaded)} of ${mb(ai.total)}` : ""}</span><span class="mt-ai-bar" role="img" aria-label="${Math.round(pct)}% downloaded"><span style="width:${pct.toFixed(1)}%"></span></span><small>Once only. After this it works offline.${mic ? " Keep talking: what is said now is written when it’s ready." : ""}</small>`;
}
// a recording, as 16 kHz mono samples (what Whisper and pyannote expect)
async function decode(file) {
  const ctx = new AudioContext({ sampleRate: 16000 });
  try {
    const b = await ctx.decodeAudioData(await file.arrayBuffer());
    if (b.numberOfChannels === 1) return b.getChannelData(0);
    const a = b.getChannelData(0), c = b.getChannelData(1), m = new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) m[i] = (a[i] + c[i]) / 2;
    return m;
  } finally { ctx.close(); }
}
// Whisper's lines, each given the voice heard most during it ("Speaker 1, 2, 3" in the order they first speak)
function addTranscript(chunks, turns) {
  const order = [];
  const base = (label) => (/NO/i.test(label) ? null : label.split("+")[0]);
  const at = M.transcript.length ? (M.transcript.at(-1).t || 0) + 1000 : 0;
  chunks.forEach((c) => {
    const [s0, s1raw] = c.timestamp || [0, 0], s1 = s1raw ?? s0 + 5, text = String(c.text || "").trim();
    if (!text || SILENCE.test(text)) return; // Whisper's well-known inventions over silence
    let spk = 1;
    if (turns && turns.length) {
      const over = {};
      turns.forEach((t) => { const b = base(t.label); if (!b) return; const o = Math.min(s1, t.end) - Math.max(s0, t.start); if (o > 0) over[b] = (over[b] || 0) + o; });
      const best = Object.entries(over).sort((a, b) => b[1] - a[1])[0];
      if (best) { if (!order.includes(best[0])) order.push(best[0]); spk = order.indexOf(best[0]) + 1; }
    }
    // Whisper cuts every 30 seconds, sometimes mid-sentence: the same voice carrying on joins the line before
    const prev = M.transcript.at(-1);
    if (prev && prev.src === "audio" && prev.batch === at && prev.spk === spk && !/[.?!]["”']?$/.test(prev.text)) { prev.text = `${prev.text} ${text}`; return; }
    M.transcript.push({ t: at + s0 * 1000, text, kind: "note", who: null, spk, src: "audio", batch: at });
  });
  opts.save(); draw();
  TR.toast(`Transcribed ${chunks.length} ${chunks.length === 1 ? "line" : "lines"}${turns ? `, ${Math.max(order.length, 1)} ${order.length === 1 ? "voice" : "voices"}` : ""}. Check names and words before building the draft`);
}
// what was just said, now written. It goes to the minutes it was said in, even if the screen was closed meanwhile
function heard({ id, at, chunks }) {
  const p = parts.get(id); parts.delete(id); if (!parts.size) ai.busy = null; if (!p) return;
  const to = (p.m.transcript ||= []), was = to.length;
  for (const c of chunks) {
    const text = String(c.text || "").trim(); if (!text || SILENCE.test(text)) continue;
    // the model breaks a sentence at every breath: the pieces of one sentence make one line
    const line = to.length > was ? to.at(-1) : null;
    if (line && !/[.?!]["”']?$/.test(line.text) && line.text.length < 200) line.text = `${line.text} ${text}`;
    else to.push({ t: p.from + at + (c.timestamp?.[0] || 0) * 1000, text, kind: "note", who: null, spk: 1 });
  }
  if (to.length > was) p.save();
  if (M !== p.m) return;
  const editing = document.activeElement?.closest?.(".mt-line");
  redraw(); if (to.length > was && !editing) box().querySelector(".mt-lines").lastElementChild?.scrollIntoView({ block: "nearest" });
}
// drawn again while someone may be typing: their words, and their place in them, stay
function redraw() {
  const el = box(), f = el.contains(document.activeElement) ? document.activeElement : null, note = el.querySelector("#mtIn")?.value || "";
  const find = !f ? "" : f.id ? "#" + f.id : ["mttext", "mtkind", "mtwho", "mtdel", "mtadd", "mtlang"].filter((k) => k in f.dataset).map((k) => `[data-${k}="${f.dataset[k]}"]`)[0], at = f && "selectionStart" in f && f.type !== "checkbox" ? [f.selectionStart, f.selectionEnd] : null;
  const top = el.querySelector(".mt-body")?.scrollTop || 0;
  draw(); el.querySelector(".mt-body").scrollTop = top;
  const inp = el.querySelector("#mtIn"); if (note) inp.value = note;
  const back = find && el.querySelector(find); if (back) { back.focus({ preventScroll: true }); if (at?.[0] != null) back.setSelectionRange(...at); }
}
const box = () => document.querySelector("#meet");
const lines = () => (M.transcript ||= []);
const clock = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

/* ---------------- reading a line: who it names, and by when ---------------- */
// the roster's names, and a first name when only one person on the roster has it ("Juan" → JUAN DELA CRUZ)
function namesIn(text, roster) {
  const t = " " + text.toLowerCase() + " ", found = [];
  const first = {}; roster.forEach((n) => { const f = n.split(/\s+/)[0].toLowerCase(); first[f] = (first[f] || 0) + 1; });
  for (const n of roster) {
    const f = n.split(/\s+/)[0].toLowerCase(), full = t.indexOf(" " + n.toLowerCase()), m = f.length > 2 && first[f] === 1 ? t.search(new RegExp(`[^a-z]${f}[^a-z]`)) : -1;
    const at = full >= 0 ? full : m; if (at >= 0) found.push([at, n]);
  }
  return found.sort((a, b) => a[0] - b[0]).map((x) => x[1]); // in the order they were said
}
const MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const fmt = (d) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(d);
// "by Sep 14", "on September 14", "Friday", "tomorrow", "next week", "before the event" → a deadline the minutes can print
function deadlineIn(text, today = new Date()) {
  const t = text.toLowerCase();
  let m = t.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})\b/);
  if (m) { const d = new Date(today.getFullYear(), MON.indexOf(m[1]), +m[2]); if (d < new Date(today.getFullYear(), today.getMonth(), today.getDate() - 60)) d.setFullYear(d.getFullYear() + 1); return fmt(d); }
  if (/\btomorrow\b/.test(t)) { const d = new Date(today); d.setDate(d.getDate() + 1); return fmt(d); }
  const w = DAYS.findIndex((x) => new RegExp(`\\b${x}\\b`).test(t));
  if (w >= 0) { const d = new Date(today); d.setDate(d.getDate() + ((w - d.getDay() + 7) % 7 || 7)); return fmt(d); }
  if (/\bnext week\b/.test(t)) { const d = new Date(today); d.setDate(d.getDate() + 7); return "Week of " + fmt(d); }
  if (/\bbefore the event\b/.test(t)) return "Before event";
  if (/\bafter the event\b/.test(t)) return "After event";
  return "";
}
// an action item as the minutes print it: the task, its officers (named in the line, or who said it), and its deadline
function toAction(l, roster) {
  const task = l.text.replace(/^\s*(action( item)?|todo|to do)\s*[:\-–]\s*/i, "").replace(/\s+/g, " ").trim();
  const who = namesIn(task, roster);
  if (!who.length && l.who && roster.includes(l.who)) who.push(l.who);
  return { task: task.charAt(0).toUpperCase() + task.slice(1), who, due: deadlineIn(task) };
}

/* ---------------- the screen ---------------- */
export function openMeeting(minutes, o) {
  M = minutes; opts = o; started = Date.now() - (lines().length ? (lines()[lines().length - 1].t || 0) : 0);
  let el = box();
  if (!el) {
    el = document.createElement("div"); el.id = "meet"; el.className = "rv meet";
    el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "mtT");
    document.querySelector("#device").appendChild(el);
    el.addEventListener("click", onClick);
    el.addEventListener("keydown", onKey);
    el.addEventListener("input", onInput);
    el.addEventListener("change", onFile);
  }
  el.hidden = false;
  draw();
  el.querySelector("#mtIn").focus();
  clearInterval(tick); tick = setInterval(() => { const c = box()?.querySelector("#mtClock"); if (c && listening) c.textContent = clock(Date.now() - started); }, 1000);
}
function close() { stopListening(); clearInterval(tick); box().hidden = true; opts.save(); opts.onClose && opts.onClose(); M = null; }

function draw() {
  const el = box(), L = lines(), roster = opts.roster(), fresh = L.filter((l) => !l.used);
  const acts = fresh.filter((l) => l.kind === "action").map((l) => toAction(l, roster));
  const decs = fresh.filter((l) => l.kind === "decision");
  el.innerHTML = `<div class="rv-bar surf"><b id="mtT" tabindex="-1">Meeting mode</b><span>${esc(opts.title())}</span><button class="icon-btn" type="button" data-mtx aria-label="Close. The transcript is saved"><svg class="i"><use href="#i-x"/></svg></button></div>
    <div class="mt-body">
      <section class="mt-live">
        <div class="mt-lang"><span id="mtLangL">Language spoken</span><div class="k-seg" role="radiogroup" aria-labelledby="mtLangL">${[["mixed", "Tagalog and English"], ["english", "English"]].map(([k, l]) => `<button type="button" role="radio" data-mtlang="${k}" aria-checked="${tongue === k}"${listening || (ai.busy && ai.busy !== "live") ? " disabled" : ""}>${l}</button>`).join("")}</div></div>
        <div class="mt-mic">${canListen() ? `<button class="${listening ? "key" : "ghost"} mt-rec" type="button" id="mtRec" aria-pressed="${listening}"><span class="dot" aria-hidden="true"></span>${listening ? "Listening · Pause" : M.listened ? "Continue listening" : "Start listening"}</button>` : `<p class="mt-no">This browser can’t turn speech into text. Type the notes below${micOK ? ", or choose Tagalog and English, which this browser can listen to" : "; Chrome and Edge can listen"}.</p>`}
          <span class="mt-clock" id="mtClock" aria-label="Time listening">${clock(L.length ? L[L.length - 1].t || 0 : 0)}</span></div>
        ${!canListen() ? "" : tongue === "mixed" ? `<p class="mt-priv">Speech is turned into text on this device, and nothing said is sent anywhere. ${readKey(GOT_KEY) ? "" : `The first time, it downloads a speech model (${phone() ? "about 240 MB" : "up to 540 MB"}, so use Wi-Fi). `}${CONSENT}</p>` : `<p class="mt-priv">Speech is turned into text by the browser’s speech service. ${CONSENT}</p>`}
        <div class="mt-add"><label class="sr" for="mtIn">Type a note</label><input class="line-in" id="mtIn" autocomplete="off" placeholder="Type a note, then Enter">
          <div class="mt-addk">${KINDS.map(([k, l]) => `<button class="ghost sm" type="button" data-mtadd="${k}">${l}</button>`).join("")}</div></div>
        <div class="mt-rec-file"><button class="ghost sm" type="button" id="mtFile"${ai.busy && ai.busy !== "live" ? " disabled" : ""}><svg class="i" aria-hidden="true"><use href="#i-wave"/></svg>Transcribe a recording</button>
          <label class="mt-check"><input type="checkbox" id="mtSpk"${wantSpeakers ? " checked" : ""}> Label speakers</label><input type="file" id="mtFileIn" accept="audio/*,video/mp4,video/webm" hidden></div>
        <p class="mt-ai" id="mtAI" role="status" aria-live="polite" hidden></p>
        ${interim ? `<p class="mt-interim" aria-live="polite">${esc(interim)}…</p>` : ""}
        <ol class="mt-lines" aria-label="Transcript">${L.map((l, i) => line(l, i)).join("") || `<li class="mt-empty">The transcript appears here. Mark a line as a decision or an action item with one tap.</li>`}</ol>
      </section>
      <aside class="mt-side" aria-label="What goes into the minutes">
        <h2>Decisions${decs.length ? ` <span>${decs.length}</span>` : ""}</h2>${decs.length ? `<ul>${decs.map((d) => `<li>${esc(d.text)}</li>`).join("")}</ul>` : `<p>Tap “Decision” on a line to list it here.</p>`}
        <h2>Action items${acts.length ? ` <span>${acts.length}</span>` : ""}</h2>${acts.length ? `<ul>${acts.map((a) => `<li><b>${esc(a.task)}</b><span>${a.who.length ? esc(a.who.join(", ")) : "No one named yet"} · ${a.due ? esc(a.due) : "no deadline heard"}</span></li>`).join("")}</ul>` : `<p>Tap “Action item” on a line. Names and dates in it become the officer and the deadline.</p>`}
        <p class="mt-note">The draft is yours to check. Nothing is official until the AUF-ACM Chair approves the minutes.</p>
      </aside>
    </div>
    <div class="rv-foot"><span class="mt-count">${fresh.length ? `${fresh.length} new ${fresh.length === 1 ? "line" : "lines"}` : L.length ? "Everything is in the draft" : ""}</span><button class="key" type="button" id="mtBuild">Build the minutes draft</button></div>`;
  segs(el); aiStatus();
}
function line(l, i) {
  const who = l.who ? esc(l.who) : `Speaker ${l.spk || 1}`;
  return `<li class="mt-line k-${l.kind}${l.used ? " used" : ""}" data-i="${i}"><span class="mt-t">${clock(l.t || 0)}</span>
    <button class="mt-who${l.who ? " set" : ""}" type="button" data-mtwho="${i}" aria-haspopup="menu" aria-expanded="${whoFor === i}">${who}</button>
    <textarea class="mt-text" rows="1" data-mttext="${i}" aria-label="Line ${i + 1}">${esc(l.text)}</textarea>
    <span class="mt-kinds" role="radiogroup" aria-label="This line is a">${KINDS.map(([k, lb]) => `<button type="button" role="radio" aria-checked="${l.kind === k}" data-mtkind="${i}:${k}">${lb}</button>`).join("")}</span>
    <button class="icon-btn sm" type="button" data-mtdel="${i}" aria-label="Remove this line"><svg class="i"><use href="#i-x"/></svg></button>
    ${whoFor === i ? `<span class="mt-whomenu" role="menu">${opts.people().map((n) => `<button type="button" role="menuitem" data-mtsetwho="${i}" data-n="${esc(n)}">${esc(n)}</button>`).join("")}<button type="button" role="menuitem" data-mtsetwho="${i}" data-n="">Someone else</button></span>` : ""}</li>`;
}
function add(text, kind = "note") {
  text = String(text || "").trim(); if (!text) return;
  lines().push({ t: Date.now() - started, text, kind, who: null, spk: 1 });
  opts.save(); draw();
  const list = box().querySelector(".mt-lines"); list.lastElementChild?.scrollIntoView({ block: "nearest" });
}

/* ---------------- listening (the browser's speech-to-text, where it exists) ---------------- */
async function startMic() {
  const mine = ++opening, m = M, save = opts.save;
  if (!lines().length) started = Date.now();
  const from = Date.now() - started;
  let got;
  try {
    got = await openMic({ busy: () => parts.size > 0, onPart(audio, at) {
      const id = ++partId; parts.set(id, { m, save, from });
      aiWorker().postMessage({ type: "live", id, at, audio, phone: phone() }, [audio.buffer]);
    } });
  } catch (e) {
    if (mine === opening && M) TR.toast(e?.name === "NotAllowedError" ? "Allow the microphone to listen, or type the notes" : "No microphone was found. Type the notes, or transcribe a recording");
    return;
  }
  if (mine !== opening || M !== m) { got.stop(); return; } // closed, or started again, while the browser was asking
  mic = got; listening = true; M.listened = true; ai.busy = ai.busy || "speech"; ai.phase = 1; if (!ai.size) { ai.phase = 0; ai.loaded = ai.total = 0; }
  aiWorker().postMessage({ type: "ready", phone: phone() }); // fetched now, so the first words don't wait for it
  redraw();
}
function startListening() {
  if (tongue === "mixed") return void startMic();
  if (!SR) return;
  rec = new SR(); rec.lang = "en-PH"; rec.continuous = true; rec.interimResults = true;
  rec.onresult = (e) => {
    interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) { const r = e.results[i]; if (r.isFinal) add(r[0].transcript); else interim += r[0].transcript; }
    const p = box()?.querySelector(".mt-interim"); if (p) p.textContent = interim ? interim + "…" : ""; else if (interim) draw();
  };
  rec.onerror = (e) => { if (e.error === "not-allowed") { TR.toast("Allow the microphone to listen, or type the notes"); listening = false; draw(); } };
  rec.onend = () => { if (listening) { try { rec.start(); } catch {} } }; // the browser stops after a silence: keep going until paused
  listening = true; M.listened = true; if (!lines().length) started = Date.now();
  try { rec.start(); } catch {}
  draw();
}
function stopListening() { opening++; if (mic) { mic.stop(); mic = null; } listening = false; interim = ""; try { rec && rec.stop(); } catch {} rec = null; }

/* ---------------- turning the transcript into the minutes ---------------- */
function build() {
  if (mic) { stopListening(); redraw(); }
  if (parts.size) { TR.toast("The last words are still being written. Build the draft again in a moment"); return; }
  const L = lines(), fresh = L.filter((l) => !l.used), roster = opts.roster();
  // never a dead button: with no new lines, it says why
  if (!fresh.length) { TR.toast(L.length ? "Everything is already in the draft. Add a line to build again" : "Add a line first: type it, listen, or transcribe a recording"); return; }
  const notes = fresh.filter((l) => l.kind === "note").map((l) => l.text.trim());
  const decs = fresh.filter((l) => l.kind === "decision").map((l) => l.text.trim());
  const acts = fresh.filter((l) => l.kind === "action").map((l) => toAction(l, roster));
  const topic = (title) => { let t = M.topics.find((x) => x.title === title); if (!t) { const blank = M.topics.find((x) => !x.title.trim() && !x.text.trim()); t = blank || { title: "", text: "" }; if (!blank) M.topics.push(t); t.title = title; } return t; };
  const append = (t, arr) => { if (arr.length) t.text = [t.text.trim(), ...arr].filter(Boolean).join("\n"); };
  append(topic("Meeting notes"), notes);
  append(topic("Decisions"), decs);
  if (acts.length) { let g = M.groups.find((x) => x.title === "Action items from the meeting"); if (!g) { const blank = M.groups.find((x) => !x.title.trim() && !x.rows.length); g = blank || { title: "", rows: [] }; if (!blank) M.groups.push(g); g.title = "Action items from the meeting"; } g.rows.push(...acts); }
  fresh.forEach((l) => (l.used = true));
  stopListening(); clearInterval(tick); box().hidden = true; opts.save();
  TR.toast(`Added ${[notes.length && `${notes.length} ${notes.length === 1 ? "note" : "notes"}`, decs.length && `${decs.length} ${decs.length === 1 ? "decision" : "decisions"}`, acts.length && `${acts.length} action ${acts.length === 1 ? "item" : "items"}`].filter(Boolean).join(", ")} to the draft. Check them before sending`);
  opts.onBuilt && opts.onBuilt(); M = null;
}

/* ---------------- events ---------------- */
function onClick(e) {
  const c = (q) => e.target.closest(q), L = lines();
  if (c("[data-mtx]")) return close();
  const lg = c("[data-mtlang]"); if (lg) { tongue = lg.dataset.mtlang; keepKey(LANG_KEY, tongue); redraw(); return; }
  if (c("#mtRec")) { listening ? (stopListening(), redraw()) : startListening(); return; }
  const a = c("[data-mtadd]"); if (a) { const inp = box().querySelector("#mtIn"); add(inp.value, a.dataset.mtadd); box().querySelector("#mtIn").focus(); return; }
  const k = c("[data-mtkind]"); if (k) { const [i, kind] = k.dataset.mtkind.split(":"); L[+i].kind = kind; L[+i].used = false; opts.save(); draw(); box().querySelector(`[data-mtkind="${i}:${kind}"]`)?.focus(); return; }
  const d = c("[data-mtdel]"); if (d) { const i = +d.dataset.mtdel, was = L.splice(i, 1)[0]; opts.save(); draw(); TR.toast("Line removed", () => { L.splice(i, 0, was); opts.save(); draw(); }); return; }
  const w = c("[data-mtwho]"); if (w) { whoFor = whoFor === +w.dataset.mtwho ? null : +w.dataset.mtwho; draw(); box().querySelector(".mt-whomenu button")?.focus(); return; }
  const s = c("[data-mtsetwho]"); if (s) {
    const i = +s.dataset.mtsetwho, n = s.dataset.n || null, l = L[i];
    if (l.src === "audio" && !l.who) L.forEach((x) => { if (x.src === "audio" && x.spk === l.spk && !x.who) x.who = n; }); else l.who = n;
    whoFor = null; opts.save(); draw(); box().querySelector(`[data-mtwho="${i}"]`)?.focus(); return;
  }
  if (c("#mtFile")) { box().querySelector("#mtFileIn").click(); return; }
  if (c("#mtBuild")) return build();
}
function onKey(e) {
  if (e.key === "Escape") { if (whoFor !== null) { whoFor = null; draw(); } else close(); return; }
  if (e.key === "Enter" && e.target.id === "mtIn") { e.preventDefault(); add(e.target.value, "note"); box().querySelector("#mtIn").focus(); }
}
async function onFile(e) {
  if (e.target.id === "mtSpk") { wantSpeakers = e.target.checked; return; }
  if (e.target.id !== "mtFileIn" || !e.target.files[0]) return;
  const f = e.target.files[0]; e.target.value = "";
  let audio; try { audio = await decode(f); } catch { TR.toast("That file isn’t a recording this browser can read"); return; }
  ai.busy = "speech"; ai.phase = 0; ai.loaded = ai.total = 0; draw();
  aiWorker().postMessage({ type: "transcribe", audio, speakers: wantSpeakers, lang: tongue, phone: phone() }, [audio.buffer]);
}
function onInput(e) {
  const t = e.target.closest("[data-mttext]"); if (!t) return;
  const l = lines()[+t.dataset.mttext]; l.text = t.value; l.used = false; opts.save();
  t.style.height = "auto"; t.style.height = t.scrollHeight + "px";
}
