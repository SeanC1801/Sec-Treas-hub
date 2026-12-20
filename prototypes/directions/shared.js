// Shared by the three direction mockups: sample data, frames, the motion setting and the sound gate.
// Sample data only (role labels, made-up amounts). Sounds are synthesized here with Web Audio: original, no files.

/* ---------------- sample data (today is Dec 20, 2026 in these mockups) ---------------- */
export const BUSY = {
  waiting: [
    { ev: "Code in the Dark", kind: "Liquidation report", note: "Returned by the AUF-ACM Chair on Dec 18 with 2 notes", st: "ret" },
  ],
  sent: [
    { ev: "General Assembly", kind: "Budget request", note: "With the AUF-ACM Chair since Dec 15", st: "wait", amt: "₱8,450.00" },
    { ev: "College Month Booth", kind: "Liquidation report", note: "With the Adviser since Dec 17", st: "wait", amt: "₱3,120.00" },
  ],
  filed: [
    { ev: "Code in the Dark", kind: "Budget request", note: "Approved Dec 2", st: "done", amt: "₱5,800.00" },
  ],
  events: [
    { no: 18, name: "General Assembly", date: "Jan 16", wd: "Sat", year: "2027", rel: "in 4 weeks", venue: "CCS Lecture Hall", group: "soon", docs: { Budget: "wait", Liquidation: "todo", Minutes: "todo" } },
    { no: 19, name: "TechHorizon", date: "Feb 6", wd: "Sat", year: "2027", rel: "in 7 weeks", venue: "University Theater", group: "soon", docs: { Budget: "prog", Liquidation: "todo" } },
    { no: 16, name: "ACM-AUF Hackathon 2026", date: "Nov 21", wd: "Sat", year: "2026", rel: "4 weeks ago", venue: "Computer Laboratory", group: "past", docs: { Budget: "todo", Liquidation: "todo", Minutes: "prog", Certificates: "done" } },
    { no: 14, name: "Code in the Dark", date: "Sep 28", wd: "Mon", year: "2026", rel: "3 months ago", venue: "EYA-CLI Laboratory", group: "past", docs: { Budget: "done", Liquidation: "ret", Minutes: "done" } },
    { no: 20, name: "College Month Booth", date: "", venue: "", group: "none", docs: { Budget: "done", Liquidation: "wait" } },
  ],
  lines: [
    ["Food", "Packed lunch, 60 × ₱85.00", "5,100.00"],
    ["Food", "Bottled water, 5 cases × ₱180.00", "900.00"],
    ["Supplies", "Name tags and lanyards, 60 × ₱20.00", "1,200.00"],
    ["Supplies", "Tarpaulin, 3 × 6 ft", "450.00"],
    ["Venue", "Sound system rental, half day", "800.00"],
  ],
  total: "₱8,450.00",
};
export const EMPTY = { waiting: [], sent: [], filed: [], events: [], lines: [], total: "₱0.00" };
export const DOCS = ["Budget", "Liquidation", "Minutes", "Certificates"];
export const WORD = { todo: "Not started", prog: "In progress", wait: "Sent", done: "Approved", ret: "Returned" };
export const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* ---------------- settings: motion and sound, persisted ---------------- */
const K = "sectreas:directions:v1";
export const prefs = Object.assign({ motion: "auto", sound: false, volume: 0.3, told: false }, (() => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch { return {}; } })());
const savePrefs = () => { try { localStorage.setItem(K, JSON.stringify(prefs)); } catch {} };
export const reduced = () => prefs.motion === "reduced" || (prefs.motion === "auto" && matchMedia("(prefers-reduced-motion: reduce)").matches);

// Motion tokens. Ease-out for everything the user starts; never ease-in on UI.
export const T = { instant: 100, fast: 180, slow: 320, stamp: 380 };
export const EASE = { out: "cubic-bezier(.22,1,.36,1)", press: "cubic-bezier(.2,.8,.2,1)", linear: "linear" };
// Animate transform/opacity only. With reduced motion, any movement becomes a short fade to the end state.
export function anim(el, frames, { dur = T.fast, ease = EASE.out, delay = 0 } = {}) {
  if (!el) return Promise.resolve();
  if (reduced()) {
    const last = frames[frames.length - 1];
    const a = el.animate([{ opacity: 0 }, { opacity: last.opacity ?? 1 }], { duration: 150, delay: delay ? Math.min(delay, 150) : 0, easing: EASE.out, fill: "both" });
    if (last.transform) el.style.transform = last.transform;
    return a.finished;
  }
  return el.animate(frames, { duration: Math.min(dur, 500), easing: ease, delay, fill: "both" }).finished;
}

/* ---------------- sound: one family, generated, off by default ---------------- */
let ctx = null, bufs = null;
function noise(c, len) { const b = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate), d = b.getChannelData(0); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; } return b; }
function env(c, g, t0, peak, attack, decay) { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay); }
function nz(c, t0, len, type, f, q, peak, attack, decay, f2) {
  const s = c.createBufferSource(); s.buffer = noise(c, len); const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t0); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t0 + len); fl.Q.value = q;
  const g = c.createGain(); env(c, g, t0, peak, attack, decay); s.connect(fl).connect(g).connect(c.destination); s.start(t0);
}
function thump(c, t0, f1, f2, peak, decay) { const o = c.createOscillator(); o.type = "sine"; o.frequency.setValueAtTime(f1, t0); o.frequency.exponentialRampToValueAtTime(f2, t0 + decay); const g = c.createGain(); env(c, g, t0, peak, 0.003, decay); o.connect(g).connect(c.destination); o.start(t0); o.stop(t0 + decay + 0.05); }
function tap(c, t0, f, peak) { const o = c.createOscillator(); o.type = "triangle"; o.frequency.value = f; const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1400; const g = c.createGain(); env(c, g, t0, peak, 0.004, 0.06); o.connect(lp).connect(g).connect(c.destination); o.start(t0); o.stop(t0 + 0.1); }
// each sound: [length in seconds, how to draw it]. All under 0.5 s.
const RECIPES = {
  ink: [0.09, (c) => nz(c, 0, 0.09, "highpass", 2600, 0.7, 0.22, 0.002, 0.045)], // a nib on paper
  send: [0.26, (c) => nz(c, 0, 0.26, "bandpass", 1900, 1.1, 0.32, 0.03, 0.2, 650)], // a sheet sliding into a tray
  stamp: [0.3, (c) => { thump(c, 0, 120, 46, 0.9, 0.16); nz(c, 0, 0.08, "lowpass", 1100, 0.6, 0.5, 0.002, 0.05); nz(c, 0.015, 0.14, "bandpass", 3200, 0.7, 0.06, 0.004, 0.11); }],
  approve: [0.44, (c) => { thump(c, 0, 115, 44, 0.9, 0.17); nz(c, 0, 0.08, "lowpass", 1100, 0.6, 0.5, 0.002, 0.05); nz(c, 0.15, 0.28, "bandpass", 900, 0.8, 0.14, 0.03, 0.24); }], // stamp, then the paper settles
  error: [0.26, (c) => { tap(c, 0, 210, 0.3); tap(c, 0.12, 210, 0.22); }], // two soft knocks, same pitch
};
async function render() {
  const out = {};
  for (const [k, [len, draw]] of Object.entries(RECIPES)) { const c = new OfflineAudioContext(1, Math.ceil(44100 * (len + 0.02)), 44100); draw(c); out[k] = await c.startRendering(); }
  return out;
}
// Plays only if the person turned sound on, the tab is visible, and the call came after a gesture.
export async function play(name) {
  if (!prefs.sound || document.hidden || !RECIPES[name]) return false;
  ctx ||= new AudioContext(); if (ctx.state === "suspended") await ctx.resume();
  bufs ||= await render();
  const s = ctx.createBufferSource(); s.buffer = bufs[name]; const g = ctx.createGain(); g.gain.value = prefs.volume; s.connect(g).connect(ctx.destination); s.start(0); // a fresh source each time: always from zero
  return true;
}

/* ---------------- the controls bar: view, data, motion, sound ---------------- */
export function controls(host, { onChange }) {
  const st = { empty: false };
  host.innerHTML = `<div class="ctl-bar" role="toolbar" aria-label="Mockup settings">
    <div class="seg" role="group" aria-label="Data"><button type="button" data-d="busy" aria-pressed="true">Busy</button><button type="button" data-d="empty" aria-pressed="false">Empty</button></div>
    <div class="seg" role="group" aria-label="Motion"><button type="button" data-m="auto">Motion: system</button><button type="button" data-m="full">Full</button><button type="button" data-m="reduced">Reduced</button></div>
    <div class="snd"><button type="button" id="sndBtn" aria-pressed="${prefs.sound}">Sound: ${prefs.sound ? "on" : "off"}</button>
      <label class="vol" ${prefs.sound ? "" : "hidden"}><span>Volume</span><input id="vol" type="range" min="0" max="1" step="0.05" value="${prefs.volume}"></label></div>
    <div class="gate" id="gate" hidden role="dialog" aria-label="About sound"><p>Sound plays at four moments only: a line inked, a document sent, a document approved, and an error. They are soft paper and stamp sounds made in the browser, each under half a second. Nothing plays until you turn it on, and the hub works the same with it off.</p><div><button type="button" id="gateOn" class="k">Turn sound on</button><button type="button" id="gateOff">Keep it off</button></div></div>
  </div>`;
  const $ = (q) => host.querySelector(q);
  const sync = () => { host.querySelectorAll("[data-m]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.m === prefs.motion))); $("#sndBtn").textContent = `Sound: ${prefs.sound ? "on" : "off"}`; $("#sndBtn").setAttribute("aria-pressed", String(prefs.sound)); $(".vol").hidden = !prefs.sound; };
  sync();
  host.addEventListener("click", (e) => {
    const d = e.target.closest("[data-d]"); if (d) { st.empty = d.dataset.d === "empty"; host.querySelectorAll("[data-d]").forEach((b) => b.setAttribute("aria-pressed", String(b === d))); onChange(st); }
    const m = e.target.closest("[data-m]"); if (m) { prefs.motion = m.dataset.m; savePrefs(); sync(); }
    if (e.target.closest("#sndBtn")) { if (prefs.sound) { prefs.sound = false; savePrefs(); sync(); } else if (!prefs.told) { $("#gate").hidden = false; $("#gateOn").focus(); } else { prefs.sound = true; savePrefs(); sync(); play("ink"); } }
    if (e.target.closest("#gateOn")) { prefs.sound = true; prefs.told = true; savePrefs(); $("#gate").hidden = true; sync(); play("ink"); }
    if (e.target.closest("#gateOff")) { prefs.told = true; savePrefs(); $("#gate").hidden = true; }
  });
  $("#vol").addEventListener("input", (e) => { prefs.volume = +e.target.value; savePrefs(); });
  $("#vol").addEventListener("change", () => play("stamp"));
  return st;
}

/* ---------------- frames: each screen at desktop (1280×800) and phone (375×812), scaled to fit ---------------- */
export function frames(host, list, draw, st) {
  host.innerHTML = list.map(([key, title]) => `<section class="row" id="row-${key}"><h2 class="row-h">${title}</h2><div class="pair">
    <figure class="fr desk"><div class="scr" data-screen="${key}" data-size="desk"></div><figcaption>Desktop, 1280 px</figcaption></figure>
    <figure class="fr phone"><div class="scr" data-screen="${key}" data-size="phone"></div><figcaption>Phone, 375 px</figcaption></figure></div></section>`).join("");
  const paint = () => host.querySelectorAll(".scr").forEach((s) => { s.innerHTML = draw(s.dataset.screen, { phone: s.dataset.size === "phone", empty: st.empty }); });
  paint();
  host.addEventListener("click", (e) => { const f = e.target.closest(".fr"); if (f && !e.target.closest("button,a,input")) f.classList.toggle("big"); });
  return paint;
}

// shared page chrome for the mockups (not part of any direction's design)
export const PAGE_CSS = `
.mock{font:500 15px/1.5 "Montserrat",system-ui,sans-serif;color:#0B2A4A;background:#EEF3F8;margin:0}
.mock .top{padding:28px 40px 8px;max-width:1500px;margin:0 auto}
.mock .top h1{font-size:32px;line-height:1.15;margin:4px 0 6px;letter-spacing:-.02em}
.mock .top p{margin:0;max-width:760px;color:#36506A}
.mock .top a{color:#0F5BB5}
.ctl-bar{position:sticky;top:0;z-index:20;display:flex;flex-wrap:wrap;gap:12px;align-items:center;padding:10px 40px;background:rgba(238,243,248,.92);backdrop-filter:blur(12px);border-bottom:1px solid #D6E6F5}
.ctl-bar button{font:600 13px "Montserrat",sans-serif;min-height:44px;padding:0 14px;border:1px solid #B9D3EC;background:#fff;color:#0B2A4A;border-radius:10px;cursor:pointer}
.ctl-bar button[aria-pressed=true]{background:#0B2A4A;color:#fff;border-color:#0B2A4A}
.ctl-bar .seg{display:flex;gap:4px}
.ctl-bar .snd{display:flex;gap:10px;align-items:center}
.ctl-bar .vol{display:flex;gap:8px;align-items:center;font-size:13px}
.ctl-bar .vol input{width:120px;min-height:44px}
.ctl-bar .gate{position:absolute;top:62px;right:40px;max-width:420px;background:#fff;border:1px solid #B9D3EC;border-radius:14px;padding:16px;box-shadow:10px 18px 36px -12px rgba(16,62,120,.38)}
.ctl-bar .gate p{margin:0 0 12px;font-size:14px}
.ctl-bar .gate div{display:flex;gap:8px}
.ctl-bar .gate .k{background:#0C4A98;color:#fff;border-color:#072F63}
.mock main{max-width:1500px;margin:0 auto;padding:8px 40px 40px}
.row{margin:28px 0}
.row-h{font-size:18px;margin:0 0 10px}
.pair{display:flex;gap:24px;align-items:flex-start;flex-wrap:wrap}
.fr{margin:0;--s:.5}
.fr.desk{--w:1280px;--h:800px}
.fr.phone{--w:375px;--h:812px;--s:.62}
.fr.big{--s:1}
.fr .scr{width:var(--w);height:var(--h);transform:scale(var(--s));transform-origin:0 0;overflow:hidden;position:relative;border-radius:4px;box-shadow:6px 12px 28px -14px rgba(16,62,120,.4)}
.fr{width:calc(var(--w) * var(--s));height:calc(var(--h) * var(--s) + 26px);cursor:zoom-in}
.fr.big{cursor:zoom-out}
.fr figcaption{font-size:12px;color:#36506A;margin-top:6px;transform-origin:0 0}
.fr .scr{position:absolute;container-type:size}
.mock [hidden]{display:none!important}
.fr{position:relative}
.fr figcaption{position:absolute;bottom:0}
.spec{max-width:1100px;margin:40px auto 0;padding:0 40px 80px}
.spec h2{font-size:22px;margin:36px 0 8px}
.spec table{border-collapse:collapse;width:100%;font-size:14px}
.spec th,.spec td{text-align:left;vertical-align:top;padding:8px 10px;border-bottom:1px solid #D6E6F5}
.spec th{font-weight:700}
.spec .sw{display:inline-block;width:14px;height:14px;border-radius:3px;vertical-align:-2px;margin-right:6px;border:1px solid rgba(0,0,0,.15)}
.spec code{font-size:13px}
.replay{font:600 14px "Montserrat",sans-serif;min-height:44px;padding:0 16px;border-radius:10px;border:1px solid #072F63;background:#0C4A98;color:#fff;cursor:pointer;margin:0 0 10px}
`;

/* ---------------- one marks system: 16-unit grid, 1.5 stroke, five shapes, five meanings ---------------- */
// not started = dashed pencil ring · in progress = hatched ring · sent = ink drop · approved = tilted stamp with a tick · returned = ring with a proofreader's return
export const SPRITE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<pattern id="hatch" width="2.6" height="2.6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.1" height="2.6" fill="currentColor"/></pattern>
<symbol id="mk-todo" viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2.3 2.1"/></symbol>
<symbol id="mk-prog" viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.6" fill="url(#hatch)" stroke="currentColor" stroke-width="1.5"/></symbol>
<symbol id="mk-wait" viewBox="0 0 16 16"><path d="M8 1.8C6.6 3.8 3.4 7.6 3.4 10.2a4.6 4.6 0 0 0 9.2 0C12.6 7.6 9.4 3.8 8 1.8Z" fill="currentColor"/></symbol>
<symbol id="mk-done" viewBox="0 0 16 16"><g transform="rotate(-8 8 8)" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="2.2" y="2.2" width="11.6" height="11.6" rx="1.6"/><path d="M5.1 8.3l2.1 2.1 3.9-4.4"/></g></symbol>
<symbol id="mk-ret" viewBox="0 0 16 16"><g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="5.6"/><path d="M10.6 6.4H7.2a1.9 1.9 0 0 0 0 3.8h3M8.6 8.6l1.7 1.6-1.7 1.6"/></g></symbol>
</defs></svg>`;
export const mk = (st, size = 16) => `<svg class="mk mk-${st}" width="${size}" height="${size}" aria-hidden="true"><use href="#mk-${st}"/></svg>`;
