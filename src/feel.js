// How the hub moves and sounds. Both are settings in Profile, kept on this device.
// Motion: "system" follows the device's reduced-motion setting; "reduced" turns movement into a short fade.
// Sound: off until the person turns it on. Four moments only (a line inked, a document sent, a document
// approved, an error), each with a visual twin. The sounds are generated here with Web Audio: original,
// no files, nothing taken from other apps (license: docs/design/SOUNDS.md).

const KEY = "sectreas:feel:v1";
export const feel = Object.assign({ motion: "system", sound: false, volume: 0.3 }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })());
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(feel)); } catch {} };

/* ---------------- motion ---------------- */
// tokens (also in stage1.css): instant 100, fast 180, slow 320, stamp 380 ms; ease-out only
export const T = { instant: 100, fast: 180, slow: 320, stamp: 380 };
export const EASE = "cubic-bezier(.22,1,.36,1)";
const mq = matchMedia("(prefers-reduced-motion: reduce)");
export const reduced = () => feel.motion === "reduced" || (feel.motion === "system" && mq.matches);
const applyMotion = () => document.documentElement.classList.toggle("rm", reduced());
applyMotion();
mq.addEventListener?.("change", applyMotion);
export function setMotion(m) { feel.motion = m; save(); applyMotion(); }

// Animate with transform and opacity only. With reduced motion, any movement becomes a 150 ms fade.
// The end state is the element's own CSS: fill "backwards" holds the first frame during a delay and then lets go.
export function anim(el, frames, { dur = T.fast, delay = 0, easing = EASE } = {}) {
  if (!el || !el.animate) return Promise.resolve();
  const end = frames[frames.length - 1];
  const a = reduced()
    ? el.animate([{ opacity: 0 }, { opacity: end.opacity ?? 1 }], { duration: 150, delay: Math.min(delay, 150), easing: EASE, fill: "backwards" })
    : el.animate(frames, { duration: Math.min(dur, 500), delay, easing, fill: "backwards" });
  return a.finished.catch(() => {});
}

/* ---------------- sound ---------------- */
let ctx = null, bufs = null, gestured = false;
// nothing may play before the person has touched the page
addEventListener("pointerdown", () => { gestured = true; if (feel.sound && !bufs) { try { ctx ||= new AudioContext(); render().then((b) => (bufs = b)); } catch {} } }, { capture: true, once: true });
addEventListener("keydown", () => (gestured = true), { capture: true, once: true });

function noise(c, len) { const b = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate), d = b.getChannelData(0); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; } return b; }
function env(g, t0, peak, attack, decay) { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay); }
function nz(c, t0, len, type, f, q, peak, attack, decay, f2) {
  const s = c.createBufferSource(); s.buffer = noise(c, len);
  const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t0); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t0 + len); fl.Q.value = q;
  const g = c.createGain(); env(g, t0, peak, attack, decay); s.connect(fl).connect(g).connect(c.destination); s.start(t0);
}
function thump(c, t0, f1, f2, peak, decay) { const o = c.createOscillator(); o.frequency.setValueAtTime(f1, t0); o.frequency.exponentialRampToValueAtTime(f2, t0 + decay); const g = c.createGain(); env(g, t0, peak, 0.003, decay); o.connect(g).connect(c.destination); o.start(t0); o.stop(t0 + decay + 0.05); }
function knock(c, t0, f, peak) { const o = c.createOscillator(); o.type = "triangle"; o.frequency.value = f; const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1400; const g = c.createGain(); env(g, t0, peak, 0.004, 0.06); o.connect(lp).connect(g).connect(c.destination); o.start(t0); o.stop(t0 + 0.1); }
// one family: paper, nib and rubber stamp. [length in seconds, how it is drawn]; every one is under half a second
export const SOUNDS = {
  ink: [0.09, (c) => nz(c, 0, 0.09, "highpass", 2600, 0.7, 0.22, 0.002, 0.045)], // a nib on paper · twin: the line settles from pencil to ink
  send: [0.26, (c) => nz(c, 0, 0.26, "bandpass", 1900, 1.1, 0.32, 0.03, 0.2, 650)], // a sheet sliding into a tray · twin: the paper lifts and the status reads "Sent"
  approve: [0.3, (c) => { nz(c, 0, 0.07, "lowpass", 900, 0.7, 0.55, 0.002, 0.05); thump(c, 0.004, 90, 70, 0.95, 0.26); }], // a rubber stamp: a filtered noise burst and a low tone falling from 90 to 70 Hz · twin: the stamp strikes and the sheet dips
  open: [0.4, (c) => nz(c, 0, 0.4, "bandpass", 500, 0.6, 0.16, 0.16, 0.22, 1500)], // a breath of air across paper · twin: the sound choice turns to "Sound is on"
  error: [0.26, (c) => { knock(c, 0, 210, 0.3); knock(c, 0.12, 210, 0.22); }], // two soft knocks, same pitch · twin: the banner saying what is missing
};
async function render() {
  const out = {};
  for (const [k, [len, draw]] of Object.entries(SOUNDS)) { const c = new OfflineAudioContext(1, Math.ceil(44100 * (len + 0.02)), 44100); draw(c); out[k] = await c.startRendering(); }
  return out;
}
export const played = []; // a record of what played, for the checks (scripts/hub-check.mjs)
// Plays only if sound is on, the tab is visible, and the person has already touched the page.
export async function sfx(name) {
  if (!feel.sound || document.hidden || !gestured || !SOUNDS[name]) return false;
  try {
    ctx ||= new AudioContext(); if (ctx.state === "suspended") await ctx.resume();
    bufs ||= await render();
    const s = ctx.createBufferSource(); s.buffer = bufs[name]; // a fresh source each time: it always starts from zero
    const g = ctx.createGain(); g.gain.value = feel.volume; s.connect(g).connect(ctx.destination); s.start(0);
    played.push(name); return true;
  } catch { return false; }
}
export function setSound(on) { feel.sound = !!on; save(); if (on) { gestured = true; bufs ? null : (ctx ||= new AudioContext(), render().then((b) => (bufs = b))); } }
export function setVolume(v) { feel.volume = Math.max(0, Math.min(1, +v || 0)); save(); }
if (typeof window !== "undefined") window.__feel = { feel, played, reduced };
