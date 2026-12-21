// Filmstrips and measurements for the glass mockup (prototypes/directions-v2/glass.html).
// Each morph is started, paused, stepped frame by frame and screenshotted; ffmpeg tiles the frames into one strip.
// Then every morph runs live on a 4× slower CPU and its frame times are measured.
// Usage: node scripts/glass-shots.mjs [baseUrl]   (needs the dev server and ffmpeg; no npm dependency)
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = (process.argv[2] || "http://localhost:5173").replace(/\/$/, "");
const URL_ = `${BASE}/prototypes/directions-v2/glass.html`;
const OUT = join(ROOT, "prototypes/directions-v2/shots"); mkdirSync(OUT, { recursive: true });
const BIN = process.env.CHROME || ["/Applications/Brave Browser.app/Contents/MacOS/Brave Browser", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find(existsSync);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = 9700 + Math.floor(Math.random() * 100), prof = mkdtempSync(join(tmpdir(), "glass-")), frames = mkdtempSync(join(tmpdir(), "glassf-"));
const br = spawn(BIN, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
const kill = setTimeout(() => { console.error("timed out"); process.exit(2); }, 10 * 60000);
process.on("exit", () => { clearTimeout(kill); try { br.kill(); rmSync(prof, { recursive: true, force: true }); rmSync(frames, { recursive: true, force: true }); } catch {} });
let wsu; for (let i = 0; i < 150 && !wsu; i++) { try { wsu = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === "page")?.webSocketDebuggerUrl; } catch {} await sleep(200); }
const ws = new WebSocket(wsu); await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let id = 0; const pend = new Map(), errs = [];
ws.addEventListener("message", (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { const [ok, no] = pend.get(d.id); pend.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); }
  if (d.method === "Runtime.exceptionThrown") errs.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
  if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") errs.push(d.params.args.map((a) => a.value ?? a.description).join(" ")); });
const send = (method, params = {}) => new Promise((ok, no) => { const i = ++id; const t = setTimeout(() => no(new Error(method + " timed out")), 60000); pend.set(i, [(v) => { clearTimeout(t); ok(v); }, (e) => { clearTimeout(t); no(e); }]); ws.send(JSON.stringify({ id: i, method, params })); });
const js = async (e) => { const r = await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; };
await send("Page.enable"); await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 1000, deviceScaleFactor: 2, mobile: false });

async function load(prefs = {}) {
  await send("Page.navigate", { url: URL_ }); await sleep(900); await js("document.fonts.ready.then(()=>new Promise(r=>setTimeout(r,250)))");
  for (const [k, v] of Object.entries(prefs)) await js(`window.__glass.set(${JSON.stringify(k)},${JSON.stringify(v)})`);
  await sleep(150);
}
// the rectangle to film, in page coordinates, after scrolling it into view
async function rect(sel, pad = 14) {
  return js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});e.scrollIntoView({block:"center"});const r=e.getBoundingClientRect();return {x:r.left-${pad}+scrollX,y:r.top-${pad}+scrollY,width:r.width+${pad * 2},height:r.height+${pad * 2},scale:1}})()`);
}
const raf2 = "new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))";
async function film(name, { prefs = {}, pre = [], run, sel, dur, step, cols }) {
  await load(prefs);
  for (const p of pre) { await js(`window.__glass.run(${JSON.stringify(p)})`); await sleep(500); }
  const clip = await rect(sel); await sleep(100);
  const n = await js(`(()=>{window.__glass.run(${JSON.stringify(run)});const an=document.getAnimations();an.forEach(a=>a.pause());window.__an=an;return an.length})()`);
  const ts = []; for (let t = 0; t <= dur + 0.1; t += step) ts.push(Math.round(t)); if (ts.at(-1) !== dur) ts.push(dur);
  rmSync(frames, { recursive: true, force: true }); mkdirSync(frames, { recursive: true });
  for (const [i, t] of ts.entries()) {
    await js(`(()=>{window.__an.forEach(a=>{a.currentTime=${t}});return ${raf2}})()`);
    const shot = await send("Page.captureScreenshot", { format: "png", clip, captureBeyondViewport: false });
    writeFileSync(join(frames, `f${String(i).padStart(2, "0")}.png`), Buffer.from(shot.data, "base64"));
  }
  await js("window.__an.forEach(a=>a.finish())");
  const c = cols || ts.length, rows = Math.ceil(ts.length / c);
  // ffmpeg tiles the frames left to right, top to bottom, one every `step` ms (this ffmpeg has no drawtext, so times are in the caption)
  execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", "1", "-i", join(frames, "f%02d.png"), "-vf", `scale=iw/2:-1,tile=${c}x${rows}:padding=6:margin=6:color=white`, "-frames:v", "1", join(OUT, `glass-${name}.png`)]);
  console.log(`filmstrip glass-${name}.png: ${ts.length} frames (${n} animations), 0–${dur} ms`);
}

// a · desktop dock over paper rows: Send splits into Cancel / Send, and Cancel merges them back
await film("a-send", { run: "a-send", sel: "#sa .dock", dur: 380, step: 38, cols: 6, prefs: { motion: "full" } });
await film("a-cancel", { pre: ["a-send"], run: "a-cancel", sel: "#sa .dock", dur: 380, step: 38, cols: 6, prefs: { motion: "full" } });
// b · the lens
await film("b-lens", { run: "b-lens", sel: "#sb .seg", dur: 240, step: 30, cols: 9, prefs: { motion: "full" } });
// c · phone slip
await film("c-expand", { run: "c-expand", sel: "#sc", dur: 320, step: 40, cols: 9, prefs: { motion: "full" } });
await film("c-collapse", { pre: ["c-expand"], run: "c-collapse", sel: "#sc", dur: 320, step: 40, cols: 9, prefs: { motion: "full" } });
// reduced motion: a 150 ms cross-fade
await film("a-send-reduced", { run: "a-send", sel: "#sa .dock", dur: 150, step: 25, cols: 7, prefs: { motion: "reduced" } });

// still frames: each backdrop, the opaque rung, the phone with the slip open
for (const [name, prefs, sel, pre] of [["a-rows", {}, "#sa"], ["a-paper", { bd: "paper" }, "#sa"], ["a-sky", { bd: "sky" }, "#sa"], ["a-navy", { bd: "navy" }, "#sa"], ["a-solid", { glass: "solid" }, "#sa"],
  ["a-confirm", {}, "#sa", ["a-send"]], ["b", {}, "#sb"], ["c-open", {}, "#sc", ["c-expand"]], ["c-closed", {}, "#sc"]]) {
  await load({ motion: "full", ...prefs }); for (const p of pre || []) { await js(`window.__glass.run(${JSON.stringify(p)})`); await sleep(500); }
  const clip = await rect(sel, 0); await sleep(120); await js("window.__glass.tuneAll()");
  const shot = await send("Page.captureScreenshot", { format: "png", clip }); writeFileSync(join(OUT, `glass-still-${name}.png`), Buffer.from(shot.data, "base64"));
  const read = await js(`document.querySelector(${JSON.stringify(sel === "#sa" ? "#readA" : sel === "#sb" ? "#readB" : "#readC")}).textContent`);
  console.log(`still ${name}: ${read}`);
}

// frame times on a 4× slower CPU, each morph run live
await load({ motion: "full" });
await send("Emulation.setCPUThrottlingRate", { rate: 4 });
const meas = (run, ms) => js(`new Promise(res=>{const d=[];let last=performance.now();const t0=last;window.__glass.run(${JSON.stringify(run)});
  (function f(now){d.push(now-last);last=now;if(now-t0<${ms + 120})requestAnimationFrame(f);else{d.shift();d.sort((a,b)=>a-b);res({frames:d.length,p95:+d[Math.floor(d.length*.95)].toFixed(1),max:+d.at(-1).toFixed(1),over33:d.filter(x=>x>33.4).length})}})(last)})`);
// three runs each, scene in view; the reset between runs is not measured
for (const [run, ms, reset, sel] of [["a-send", 380, "a-reset", "#sa"], ["a-cancel", 380, "a-send", "#sa"], ["b-lens", 240, null, "#sb"], ["c-expand", 320, "c-collapse", "#sc"], ["c-collapse", 320, "c-expand", "#sc"], ["c-send", 380, "a-reset", "#sc"]]) {
  await js(`document.querySelector(${JSON.stringify(sel)}).scrollIntoView({block:"center"})`); await sleep(200);
  const res = [];
  for (let i = 0; i < 3; i++) { if (reset) { await js(`window.__glass.run(${JSON.stringify(reset)})`); await sleep(700); } res.push(await meas(run, ms)); await sleep(300); }
  console.log(`4× CPU ${run}: p95 ${res.map((r) => r.p95).join(" / ")} ms · max ${res.map((r) => r.max).join(" / ")} ms · frames over 33 ms ${res.map((r) => r.over33).join(" / ")}`);
}
await send("Emulation.setCPUThrottlingRate", { rate: 1 });
const audit = await js("JSON.stringify(window.__glass.tuneAll())");
console.log("rules:", audit);
console.log("contrast table:\n" + (await js(`[...document.querySelectorAll('#ctab tr')].map(r=>[...r.children].map(c=>c.textContent).join(' | ')).join('\\n')`)));
console.log(errs.length ? "Console errors:\n" + errs.join("\n") : "Console errors: 0");
process.exit(0);
