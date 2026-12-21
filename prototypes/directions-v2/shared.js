// Shared by the three v2 direction mockups: sample data, frames, motion, sound and the sound gate.
// Sample data only (role labels and made-up amounts). Every sound is generated here with Web Audio: original, no files.
// Each direction draws its own screens and moments; this file only holds the engine they share.

/* ---------------- sample data (today is Dec 20, 2026 in these mockups) ---------------- */
export const DATA = {
  waiting: [
    { ev: "Code in the Dark", kind: "Liquidation report", note: "Returned by the AUF-ACM Chair on Dec 18, with 2 notes", st: "ret", amt: "₱3,980.00" },
  ],
  sent: [
    { ev: "General Assembly", kind: "Budget request", note: "With the AUF-ACM Chair since Dec 15", st: "wait", amt: "₱8,450.00" },
    { ev: "College Month Booth", kind: "Liquidation report", note: "With the Adviser since Dec 17", st: "wait", amt: "₱3,120.00" },
  ],
  filed: [
    { ev: "Code in the Dark", kind: "Budget request", note: "Approved Dec 2", st: "done", amt: "₱5,800.00" },
    { ev: "ACM-AUF Hackathon 2026", kind: "Certificates", note: "Approved Nov 24", st: "done", amt: "" },
  ],
  events: [
    { name: "General Assembly", date: "Jan 16", wd: "Sat", year: "2027", rel: "in 4 weeks", venue: "CCS Lecture Hall", group: "Coming up", docs: { Budget: "wait", Liquidation: "todo", Minutes: "todo" } },
    { name: "TechHorizon", date: "Feb 6", wd: "Sat", year: "2027", rel: "in 7 weeks", venue: "University Theater", group: "Coming up", docs: { Budget: "prog", Liquidation: "todo" } },
    { name: "ACM-AUF Hackathon 2026", date: "Nov 21", wd: "Sat", year: "2026", rel: "4 weeks ago", venue: "Computer Laboratory", group: "Past", docs: { Budget: "done", Liquidation: "prog", Minutes: "prog", Certificates: "done" } },
    { name: "Code in the Dark", date: "Sep 28", wd: "Mon", year: "2026", rel: "3 months ago", venue: "EYA-CLI Laboratory", group: "Past", docs: { Budget: "done", Liquidation: "ret", Minutes: "done" } },
    { name: "College Month Booth", date: "", wd: "", year: "", rel: "", venue: "", group: "Not scheduled yet", docs: { Budget: "done", Liquidation: "wait" } },
  ],
  doc: {
    kind: "Budget request", ev: "General Assembly", date: "Saturday, January 16, 2027", venue: "CCS Lecture Hall", no: "BR-2027-018",
    lines: [
      ["Food", "Packed lunch", "60 × ₱85.00", "5,100.00"],
      ["Food", "Bottled water", "5 cases × ₱180.00", "900.00"],
      ["Supplies", "Name tags and lanyards", "60 × ₱20.00", "1,200.00"],
      ["Supplies", "Tarpaulin, 3 × 6 ft", "1 × ₱450.00", "450.00"],
      ["Venue", "Sound system rental, half day", "1 × ₱800.00", "800.00"],
    ],
    total: "₱8,450.00",
    chain: ["Treasurer", "AUF-ACM Chair", "Adviser", "CSC"],
  },
};
export const DOCS = ["Budget", "Liquidation", "Minutes", "Certificates"];
export const WORD = { todo: "Not started", prog: "In progress", wait: "Sent", done: "Approved", ret: "Returned" };
export const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* ---------------- settings: motion and sound, persisted ---------------- */
const K = "sectreas:directions:v2";
export const prefs = Object.assign({ motion: "auto", sound: false, volume: 0.3, chose: false }, (() => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch { return {}; } })());
export const savePrefs = () => { try { localStorage.setItem(K, JSON.stringify(prefs)); } catch {} };
export const reduced = () => prefs.motion === "reduced" || (prefs.motion === "auto" && matchMedia("(prefers-reduced-motion: reduce)").matches);

// Motion tokens. Ease-out for anything the person starts; never ease-in on UI; linear only for constant ambient drift.
export const T = { instant: 100, fast: 180, slow: 320, stamp: 380, light: 480 };
export const EASE = { out: "cubic-bezier(.22,1,.36,1)", settle: "cubic-bezier(.34,1.3,.64,1)", linear: "linear" };
// Transform and opacity only. Reduced motion: every movement becomes a 150 ms fade to the end state.
export function anim(el, frames, { dur = T.fast, ease = EASE.out, delay = 0 } = {}) {
  if (!el) return Promise.resolve();
  const last = frames[frames.length - 1];
  if (reduced()) {
    // a movement with no fade in it (a press, a lift, a give) simply doesn't play: nothing blinks
    if (!frames.some((f) => "opacity" in f)) return Promise.resolve();
    const a = el.animate([{ opacity: frames[0].opacity ?? 0 }, { opacity: last.opacity ?? 1 }], { duration: 150, delay: Math.min(delay, 150), easing: EASE.out, fill: "both" });
    if (last.transform && last.transform !== "none") el.style.transform = last.transform;
    return a.finished;
  }
  // nothing the person starts takes longer than 500 ms; the slow feeling in the finished moment comes from the ambient loop
  return el.animate(frames, { duration: Math.min(dur, 500), easing: ease, delay, fill: "both" }).finished;
}

// The one allowed loop: slow ambient light, only on the landing and inside the finished moment.
// It pauses while the tab is hidden and never starts under reduced motion.
// A "Pause motion" key (WCAG 2.2.2) stops it; turning motion down (system or the setting) cancels it.
const loops = new Set();
let paused = false;
export function ambient(el, frames, dur) {
  if (!el || reduced()) return () => {};
  const a = el.animate(frames, { duration: dur, iterations: Infinity, direction: "alternate", easing: "linear" });
  loops.add(a); if (document.hidden || paused) a.pause();
  return () => { a.cancel(); loops.delete(a); };
}
const sync = () => loops.forEach((a) => (document.hidden || paused ? a.pause() : a.play()));
document.addEventListener("visibilitychange", sync);
export const pauseKey = () => `<button type="button" class="pause-key" data-pause aria-pressed="${paused}">${paused ? "Play motion" : "Pause motion"}</button>`;
export function togglePause() { paused = !paused; sync(); document.querySelectorAll("[data-pause]").forEach((b) => { b.textContent = paused ? "Play motion" : "Pause motion"; b.setAttribute("aria-pressed", paused); }); }
const stopAll = () => { if (reduced()) { loops.forEach((a) => a.cancel()); loops.clear(); } };
matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", stopAll);
document.addEventListener("prefs", stopAll);

/* ---------------- pencil -> ink: a line inks itself from left to right ----------------
   Markup: <span class="ln"><span class="pen">text</span><span class="ink" aria-hidden="true"><span>text</span></span></span>
   The ink layer is a window that slides in from the left while its content slides the other way, so the
   ink appears to be written across the pencil without moving. Only transform animates (no clip-path). */
export const line = (text, cls = "") => `<span class="ln ${cls}"><span class="pen">${text}</span><span class="ink" aria-hidden="true"><span>${text}</span></span></span>`;
export const LINE_CSS = `.ln{position:relative;display:inline-block;max-width:100%}
.ln .ink{position:absolute;inset:0;overflow:hidden;transform:translateX(-101%);white-space:nowrap}
.ln .ink>span{display:block;transform:translateX(101%)}
.ln.inked .ink,.ln.inked .ink>span{transform:none}
.ln.inked .pen{opacity:0}
.ln:not(.inking):not(.inked) .ink{visibility:hidden}
.ln.inked .pen{visibility:hidden}
.pause-key{position:absolute;z-index:6;min-height:44px;padding:0 14px;border-radius:10px;border:1.5px solid #fff;background:#0A2342;color:#fff;font:600 13px system-ui,sans-serif;cursor:pointer}
.vh{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}`;
export async function inkLine(ln, delay = 0) {
  if (!ln || ln.classList.contains("inked")) return;
  const w = ln.querySelector(".ink"), i = w.firstElementChild, pen = ln.querySelector(".pen");
  ln.classList.add("inking");
  if (reduced()) { w.style.transform = "none"; i.style.transform = "none"; await anim(w, [{ opacity: 0 }, { opacity: 1 }], { delay }); w.style.transform = i.style.transform = ""; }
  else {
    const o = { duration: T.slow, delay, easing: EASE.out, fill: "both" };
    w.animate([{ transform: "translateX(-101%)" }, { transform: "translateX(0)" }], o);
    await i.animate([{ transform: "translateX(101%)" }, { transform: "translateX(0)" }], o).finished;
  }
  ln.classList.add("inked"); ln.classList.remove("inking"); w.getAnimations().forEach((a) => a.cancel()); i.getAnimations().forEach((a) => a.cancel()); pen.style.opacity = "";
}
export function resetLines(root) { root.querySelectorAll(".ln.inked").forEach((l) => l.classList.remove("inked")); }

/* ---------------- sound: one family, generated, off by default ---------------- */
let ctx = null, bufs = null;
function noise(c, len) { const b = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate), d = b.getChannelData(0); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; } return b; }
function env(g, t0, peak, attack, decay) { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay); }
function nz(c, t0, len, type, f, q, peak, attack, decay, f2) {
  const s = c.createBufferSource(); s.buffer = noise(c, len); const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t0); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t0 + len); fl.Q.value = q;
  const g = c.createGain(); env(g, t0, peak, attack, decay); s.connect(fl).connect(g).connect(c.destination); s.start(t0);
}
function thump(c, t0, f1, f2, peak, decay) { const o = c.createOscillator(); o.type = "sine"; o.frequency.setValueAtTime(f1, t0); o.frequency.exponentialRampToValueAtTime(f2, t0 + decay); const g = c.createGain(); env(g, t0, peak, 0.003, decay); o.connect(g).connect(c.destination); o.start(t0); o.stop(t0 + decay + 0.05); }
function tap(c, t0, f, peak) { const o = c.createOscillator(); o.type = "triangle"; o.frequency.value = f; const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1400; const g = c.createGain(); env(g, t0, peak, 0.004, 0.06); o.connect(lp).connect(g).connect(c.destination); o.start(t0); o.stop(t0 + 0.1); }
function glass(c, t0, f, peak, decay) { [1, 2.76].forEach((m, i) => { const o = c.createOscillator(); o.type = "sine"; o.frequency.value = f * m; const g = c.createGain(); env(g, t0, peak / (i ? 4 : 1), 0.006, decay / (i ? 2 : 1)); o.connect(g).connect(c.destination); o.start(t0); o.stop(t0 + decay + 0.05); }); }
// Six sounds, one family: paper, nib, stamp, air. Each is [length in seconds, recipe]; all under 0.5 s.
export const SOUNDS = {
  open: [0.46, (c) => { nz(c, 0, 0.46, "bandpass", 500, 0.6, 0.18, 0.18, 0.26, 1600); nz(c, 0.05, 0.3, "highpass", 5200, 0.5, 0.03, 0.12, 0.16); }], // twin: the landing's panels open; a breath of air across paper
  ink: [0.09, (c) => nz(c, 0, 0.09, "highpass", 2600, 0.7, 0.22, 0.002, 0.045)], // twin: a line inks left to right; a nib on paper
  send: [0.26, (c) => nz(c, 0, 0.26, "bandpass", 1900, 1.1, 0.32, 0.03, 0.2, 650)], // twin: the paper lifts into the tray; a sheet sliding
  approve: [0.44, (c) => { thump(c, 0, 115, 44, 0.9, 0.17); nz(c, 0, 0.08, "lowpass", 1100, 0.6, 0.5, 0.002, 0.05); nz(c, 0.15, 0.28, "bandpass", 900, 0.8, 0.14, 0.03, 0.24); }], // twin: the stamp lands and the paper gives
  finish: [0.48, (c) => { thump(c, 0, 96, 50, 0.55, 0.14); glass(c, 0.12, 1318, 0.08, 0.34); }], // twin: the finished light opens; a soft press, then one clear note
  error: [0.26, (c) => { tap(c, 0, 210, 0.3); tap(c, 0.12, 210, 0.22); }], // twin: the blocked key shakes once and says why; two soft knocks
};
async function renderSounds() {
  const out = {};
  for (const [k, [len, draw]] of Object.entries(SOUNDS)) { const c = new OfflineAudioContext(1, Math.ceil(44100 * (len + 0.02)), 44100); draw(c); out[k] = await c.startRendering(); }
  return out;
}
// Plays only if the person chose sound, the tab is visible, and it follows a gesture (every caller is a click handler).
export async function play(name) {
  if (!prefs.sound || document.hidden || !SOUNDS[name]) return false;
  ctx ||= new AudioContext(); if (ctx.state === "suspended") await ctx.resume();
  bufs ||= await renderSounds();
  const s = ctx.createBufferSource(); s.buffer = bufs[name]; const g = ctx.createGain(); g.gain.value = prefs.volume; s.connect(g).connect(ctx.destination); s.start(0); // a fresh source each time: always from zero
  return true;
}
export function chooseSound(on) { prefs.sound = on; prefs.chose = true; savePrefs(); document.dispatchEvent(new CustomEvent("prefs")); }

/* ---------------- the mockup's settings bar (not part of any direction's design) ---------------- */
export function controls(host) {
  host.innerHTML = `<div class="ctl-bar" role="toolbar" aria-label="Mockup settings">
    <a href="./index.html">All three directions</a>
    <div class="seg" role="group" aria-label="Motion"><button type="button" data-m="auto">Motion: system</button><button type="button" data-m="full">Full</button><button type="button" data-m="reduced">Reduced</button></div>
    <div class="snd"><button type="button" id="sndBtn">Sound</button><label class="vol"><span>Volume</span><input id="vol" type="range" min="0" max="1" step="0.05"></label></div>
  </div>`;
  const $ = (q) => host.querySelector(q);
  const sync = () => { host.querySelectorAll("[data-m]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.m === prefs.motion))); $("#sndBtn").textContent = `Sound: ${prefs.sound ? "on" : "off"}`; $("#sndBtn").setAttribute("aria-pressed", String(prefs.sound)); $(".vol").hidden = !prefs.sound; $("#vol").value = prefs.volume; };
  sync(); document.addEventListener("prefs", sync);
  host.addEventListener("click", (e) => {
    const m = e.target.closest("[data-m]"); if (m) { prefs.motion = m.dataset.m; savePrefs(); sync(); document.dispatchEvent(new CustomEvent("prefs")); }
    if (e.target.closest("#sndBtn")) { chooseSound(!prefs.sound); if (prefs.sound) play("ink"); }
  });
  $("#vol").addEventListener("input", (e) => { prefs.volume = +e.target.value; savePrefs(); });
  $("#vol").addEventListener("change", () => play("approve"));
}

/* ---------------- frames: each screen at desktop (1280×800) and phone (375×812), scaled to fit ---------------- */
export function frames(host, list, draw) {
  host.innerHTML = list.map(([key, title, note]) => `<section class="row" id="row-${key}"><div class="row-h"><h2>${title}</h2>${note ? `<p>${note}</p>` : ""}<div class="acts" data-acts="${key}"></div></div><div class="pair">
    <figure class="fr desk"><div class="scr" data-screen="${key}" data-size="desk"></div><figcaption>Desktop, 1280 px</figcaption></figure>
    <figure class="fr phone"><div class="scr" data-screen="${key}" data-size="phone"></div><figcaption>Phone, 375 px</figcaption></figure></div></section>`).join("");
  const paint = (only) => host.querySelectorAll(only ? `.scr[data-screen="${only}"]` : ".scr").forEach((s) => { s.innerHTML = draw(s.dataset.screen, { phone: s.dataset.size === "phone" }); s.dispatchEvent(new CustomEvent("painted", { bubbles: true })); });
  paint();
  return paint;
}

// shared page chrome for the mockups (not part of any direction's design)
export const PAGE_CSS = `
.mock{font:400 15px/1.5 system-ui,sans-serif;color:#141414;background:#F2F1EE;margin:0}
.mock .top{padding:28px 40px 8px;max-width:1560px;margin:0 auto}
.mock .top h1{font-size:30px;line-height:1.15;margin:4px 0 6px;letter-spacing:-.01em}
.mock .top p{margin:0 0 6px;max-width:820px;color:#454545}
.ctl-bar{position:sticky;top:0;z-index:50;display:flex;flex-wrap:wrap;gap:12px;align-items:center;padding:8px 40px;background:rgba(242,241,238,.94);border-bottom:1px solid #DDD9D2}
.ctl-bar a{color:#1d1d1d;font-weight:600;margin-right:8px}
.ctl-bar button,.acts button{font:600 13px system-ui,sans-serif;min-height:44px;padding:0 14px;border:1px solid #CFCAC1;background:#fff;color:#1d1d1d;border-radius:8px;cursor:pointer}
.ctl-bar button[aria-pressed=true]{background:#1d1d1d;color:#fff;border-color:#1d1d1d}
.ctl-bar .seg,.ctl-bar .snd,.acts{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.ctl-bar .vol{display:flex;gap:8px;align-items:center;font-size:13px}
.ctl-bar .vol input{width:120px;min-height:44px}
.mock main{max-width:1560px;margin:0 auto;padding:8px 40px 40px}
.row{margin:34px 0}
.row-h{display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin:0 0 10px}
.row-h h2{font-size:18px;margin:0}
.row-h p{margin:0;color:#555;font-size:14px;max-width:560px}
.pair{display:flex;gap:24px;align-items:flex-start;flex-wrap:wrap}
.fr{margin:0;position:relative;--s:.62}
.fr.desk{--w:1280px;--h:800px}
.fr.phone{--w:375px;--h:812px;--s:.62}
.fr .scr{position:absolute;width:var(--w);height:var(--h);transform:scale(var(--s));transform-origin:0 0;overflow:hidden;border-radius:6px;box-shadow:0 18px 40px -22px rgba(0,0,0,.45);container-type:size}
.fr{width:calc(var(--w) * var(--s));height:calc(var(--h) * var(--s) + 26px)}
.fr figcaption{position:absolute;bottom:0;font-size:12px;color:#555}
.mock [hidden]{display:none!important}
.spec{max-width:1180px;margin:40px auto 0;padding:0 40px 80px}
.spec h2{font-size:22px;margin:40px 0 8px}
.spec h3{font-size:16px;margin:22px 0 6px}
.spec table{border-collapse:collapse;width:100%;font-size:14px}
.spec th,.spec td{text-align:left;vertical-align:top;padding:8px 10px;border-bottom:1px solid #DDD9D2}
.spec .sw{display:inline-block;width:14px;height:14px;border-radius:3px;vertical-align:-2px;margin-right:6px;border:1px solid rgba(0,0,0,.15)}
@media (max-width:900px){.fr.desk{--s:.27}.mock main,.ctl-bar,.mock .top{padding-left:16px;padding-right:16px}}
`;

// contrast ratio for the spec tables (WCAG relative luminance)
export function contrast(a, b) {
  const L = (h) => { const n = parseInt(h.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return ((x + 0.05) / (y + 0.05)).toFixed(1);
}

/* ---------------- mount a direction: settings bar, frames, and the buttons that run each moment ----------------
   dir = { css, rows: [[key, title, note]], draw(key, {phone}), acts: { key: [[label, momentName]] }, moments: { name(scr) } }
   A moment runs on the desktop and phone frames of its row at the same time. */
export function mount(dir) {
  document.head.insertAdjacentHTML("beforeend", `<style>${PAGE_CSS}${LINE_CSS}${dir.css}</style>`);
  // ?solo=<screen>&size=desk|phone shows one frame at full size with no mockup chrome (for the screenshot script)
  const q = new URLSearchParams(location.search), solo = q.get("solo");
  if (solo) { document.body.classList.add("solo"); document.head.insertAdjacentHTML("beforeend", `<style>.solo #ctl,.solo .top,.solo .spec,.solo .row-h,.solo figcaption,.solo .fr:not(.${q.get("size") === "phone" ? "phone" : "desk"}){display:none!important}.solo main{padding:0!important;margin:0!important;max-width:none!important}.solo .row{margin:0!important}.solo .fr{--s:1!important}.solo .fr .scr{border-radius:0;box-shadow:none}.solo{background:#fff}</style>`); }
  else controls(document.querySelector("#ctl"));
  const main = document.querySelector("#frames");
  const paint = frames(main, solo ? dir.rows.filter((r) => r[0] === solo) : dir.rows, dir.draw);
  const run = async (key, name) => {
    const scrs = [...main.querySelectorAll(`.scr[data-screen="${key}"]`)];
    await Promise.all(scrs.map((s) => dir.moments[name]?.(s)));
  };
  for (const [key, list] of Object.entries(dir.acts || {})) {
    const host = main.querySelector(`[data-acts="${key}"]`); if (!host) continue;
    host.innerHTML = list.map(([label, name]) => `<button type="button" data-run="${name}">${label}</button>`).join("");
    host.addEventListener("click", (e) => { const b = e.target.closest("[data-run]"); if (b) run(key, b.dataset.run); });
  }
  // the landing's own sound gate: the choice is the gesture, so the intro sound may follow it
  main.addEventListener("click", (e) => {
    if (e.target.closest("[data-pause]")) return togglePause();
    const g = e.target.closest("[data-gate]"); if (!g) return;
    chooseSound(g.dataset.gate === "on");
    const scr = g.closest(".scr"); dir.moments.enter?.(scr);
  });
  window.__dir = { run, paint };
  requestAnimationFrame(() => run("landing", "intro"));
  return { run, paint };
}
