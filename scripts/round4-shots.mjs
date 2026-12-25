// Round 4 screenshots for the ledgers (docs/history/ledger/r4-*.jpg) and the glass evidence.
// Usage: PREFIX=r5 node scripts/round4-shots.mjs [baseUrl]   (PREFIX names the files; default r4)   (the dev server must be running; headless Brave or Chrome; no dependency)
// Every shot starts from the app's own sample data in a throwaway profile; nothing on your browser changes.
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = (process.argv[2] || "http://localhost:5173").replace(/\/$/, "");
const OUT = join(ROOT, "docs/history/ledger"); mkdirSync(OUT, { recursive: true });
const BIN = process.env.CHROME || ["/Applications/Brave Browser.app/Contents/MacOS/Brave Browser", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find(existsSync);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = 9600 + Math.floor(Math.random() * 100), prof = mkdtempSync(join(tmpdir(), "r4-"));
const br = spawn(BIN, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
const kill = setTimeout(() => { console.error("timed out"); process.exit(2); }, 15 * 60000);
process.on("exit", () => { clearTimeout(kill); try { br.kill(); rmSync(prof, { recursive: true, force: true }); } catch {} });
let wsu; for (let i = 0; i < 150 && !wsu; i++) { try { wsu = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === "page")?.webSocketDebuggerUrl; } catch {} await sleep(200); }
const ws = new WebSocket(wsu); await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let id = 0; const pend = new Map(), errs = [];
ws.addEventListener("message", (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { const [ok, no] = pend.get(d.id); pend.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); }
  if (d.method === "Runtime.exceptionThrown") errs.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); });
const send = (method, params = {}) => new Promise((ok, no) => { const i = ++id; const t = setTimeout(() => no(new Error(method + " timed out")), 60000); pend.set(i, [(v) => { clearTimeout(t); ok(v); }, (e) => { clearTimeout(t); no(e); }]); ws.send(JSON.stringify({ id: i, method, params })); });
const js = async (e) => { const r = await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; };
await send("Page.enable"); await send("Runtime.enable");

const SESSION = (role, name) => `localStorage.setItem("sectreas:session:v1", JSON.stringify({ role: "${role}", name: "${name}" }));`;
const UI = (o) => `localStorage.setItem("sectreas:ui:v1", JSON.stringify(Object.assign(JSON.parse(localStorage.getItem("sectreas:ui:v1")||"{}"), ${JSON.stringify(o)})));`;
const HOLD = `(()=>{const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(/^sectreas:(treasurer|ui):/.test(k))return;return o.call(this,k,v);};})();`;
const FRESH = `Object.keys(localStorage).forEach((k) => localStorage.removeItem(k));`;
const APPROVE = `(()=>{const k="sectreas:treasurer:v1",d=JSON.parse(localStorage.getItem(k));const now=Date.now();d.S.stage=4;d.S.step="done";d.S.submitted=new Date(now-5*864e5).toISOString();d.S.log=[{to:1,at:now-5*864e5,by:"Test Officer",role:"treasurer"},{to:2,at:now-4*864e5,by:"Test Chair",role:"president"},{to:3,at:now-3*864e5,by:"Test Adviser",role:"adviser"},{to:4,at:now-60000,by:"Test Officer",role:"treasurer",note:"CSC approved"}];localStorage.setItem(k,JSON.stringify(d));})();`;
const SENT = `(async () => { location.hash = "#doc=br:hack"; await new Promise((r) => setTimeout(r, 900));
  for (let i = 0; i < 6 && document.querySelector("#hdBadge")?.dataset.stage !== "1"; i++) { document.querySelector('[data-to="review"]')?.click(); await new Promise((r) => setTimeout(r, 400)); document.querySelector("#submitBtn")?.click(); await new Promise((r) => setTimeout(r, 450)); document.querySelector("#sendConfirm")?.click(); await new Promise((r) => setTimeout(r, 500)); }
  document.querySelector("#homeBtn")?.click(); await new Promise((r) => setTimeout(r, 500)); })()`;
const BUSY = `(()=>{const k="sectreas:treasurer:v1",d=JSON.parse(localStorage.getItem(k)),now=Date.now(),day=864e5;const out=(id,stage,ago)=>{const r=d.LRS[id];if(!r)return;r.stage=stage;r.submitted=new Date(now-ago*day).toISOString();r.log=[{to:1,at:now-ago*day,by:"Test Officer",role:"treasurer"}];if(stage>=2)r.log.push({to:2,at:now-(ago-1)*day,by:"Test Chair",role:"president"});if(stage>=3)r.log.push({to:3,at:now-(ago-2)*day,by:"Test Adviser",role:"adviser"});};out("cid",2,4);out("ga",3,6);out("booth",1,1);localStorage.setItem(k,JSON.stringify(d));})();`;
async function size(w, h, mobile = false) { await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile }); await send("Emulation.setTouchEmulationEnabled", { enabled: mobile }); }
async function open(setup, after) {
  await send("Page.navigate", { url: BASE + "/" }); await sleep(400);
  await js(FRESH + HOLD); await send("Page.reload"); await sleep(900);
  await js(setup + HOLD.replace("treasurer|ui", "ui")); await send("Page.reload"); await sleep(1300);
  if (after) { await js(after); await sleep(1000); }
  await js("document.fonts.ready.then(()=>true)");
}
async function shot(name, clip) {
  const r = await send("Page.captureScreenshot", { format: "jpeg", quality: 82, ...(clip ? { clip: { ...clip, scale: 1 } } : {}) });
  writeFileSync(join(OUT, name.replace(/^r4-/, (process.env.PREFIX || "r4") + "-") + ".jpg"), Buffer.from(r.data, "base64")); console.log("saved", name);
}
const rectOf = (sel, pad = 12) => js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;const r=e.getBoundingClientRect();return {x:Math.max(0,r.left-${pad}),y:Math.max(0,r.top-${pad}),width:r.width+${pad * 2},height:r.height+${pad * 2}}})()`);
const T = SESSION("treasurer", "Test Officer");

for (const [w, h, m, tag] of [[1280, 800, false, "1280"], [375, 812, true, "375"]]) {
  await size(w, h, m);
  await open(`localStorage.removeItem("sectreas:session:v1");`); await shot(`r4-signin-${tag}`);
  await open(T + UI({ view: "hub", tab: "events", evPage: null, evView: "list" })); await shot(`r4-events-list-${tag}`);
  await open(T + UI({ view: "hub", tab: "events", evPage: null, evView: "grid" })); await shot(`r4-events-grid-${tag}`);
  await open(T + UI({ view: "hub", tab: "events" }), SENT); await js(BUSY + T + UI({ view: "hub", tab: "inbox", evPage: null }) + HOLD); await send("Page.reload"); await sleep(1400); await shot(`r4-inbox-busy-${tag}`);
  await open(T + UI({ view: "hub", tab: "tracker", evPage: null, tkView: "glance" })); await shot(`r4-tracker-${tag}`);
  await open(T + UI({ view: "hub", tab: "profile", evPage: null })); await shot(`r4-profile-${tag}`);
  await open(T + UI({ view: "hub", tab: "guides", evPage: null })); await shot(`r4-guides-${tag}`);
  await open(T + UI({ view: "hub", tab: "events" }), `location.hash = "#doc=br:hack"`); await js(`document.querySelector('[data-to="review"]')?.click()`); await sleep(900); await shot(`r4-document-${tag}`);
  await js(`document.querySelector("#submitBtn")?.click()`); await sleep(700); await shot(`r4-send-confirm-${tag}`);
  if (m) { await js(`(()=>{const g=document.querySelector("#gSlip .g-grab");g.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true,clientY:500,pointerId:1}));g.dispatchEvent(new PointerEvent("pointerup",{bubbles:true,clientY:500,pointerId:1}));})()`); await sleep(700); await shot(`r4-slip-open-${tag}`); }
  // the finish: day first (the stamp lands on the bright sky), then evening with the lamp on the paper
  await open(T + UI({ view: "hub", tab: "events" }), `location.hash = "#doc=br:hack"`);
  await js(APPROVE + UI({ view: "flow" }) + HOLD); await send("Page.reload"); await sleep(2000); await shot(`r4-finished-evening-${tag}`);
  // the day state: the same approved paper on the bright sky (as on every later visit), once the 400 ms fade back is over
  await js(`document.querySelector("#device").classList.remove("evening")`); await sleep(800); await shot(`r4-finished-day-${tag}`);
}
// glass with refraction forced off (rung 1: blur only), the morphs still working, and the dock over navy at 0.87
await size(1280, 800);
const noRefr = `document.documentElement.classList.remove("g-refract");`;
await open(T + UI({ view: "hub", tab: "events", evPage: null, evView: "grid" }), noRefr); let r = await rectOf("#hubMain .ev-sws"); await shot("r4-glass-switches-no-refraction", r);
await js(`document.querySelector('[data-evview="list"]').click()`); await sleep(400); await js(noRefr); r = await rectOf("#hubMain .ev-sws"); await shot("r4-glass-switches-after-click-no-refraction", r);
await open(T + UI({ view: "hub", tab: "events" }), `location.hash = "#doc=br:hack"`); await js(`document.querySelector('[data-to="review"]')?.click()`); await sleep(900); await js(noRefr); await sleep(200);
r = await rectOf("#dock"); await shot("r4-glass-dock-no-refraction", r);
await js(`document.querySelector("#submitBtn")?.click()`); await sleep(700); await shot("r4-glass-dock-confirm-no-refraction", r);
console.log("dock (no refraction):", await js(`JSON.stringify({tint:document.querySelector("#dock").dataset.tint,worst:document.querySelector("#dock").dataset.worst,refract:document.documentElement.classList.contains("g-refract")})`));
await open(T + UI({ view: "hub", tab: "events" }), `location.hash = "#doc=br:hack"`);
await js(APPROVE + UI({ view: "flow" }) + HOLD); await send("Page.reload"); await sleep(2200);
// over navy: the evening sky behind the dock; the dock kept clear of the paper so navy is what is behind it
await js(`(()=>{const a=document.querySelector("#app");a.scrollTop=a.scrollHeight;})()`); await sleep(400);
await js(`(async()=>{const m=await import("/src/glass.js");m.tuneAll();await new Promise(r=>setTimeout(r,200));})()`);
r = await rectOf("#dockWrap", 40); await shot("r4-glass-dock-over-navy", r);
console.log("dock over navy:", await js(`JSON.stringify({tint:document.querySelector("#dock").dataset.tint,worst:document.querySelector("#dock").dataset.worst,evening:document.querySelector("#device").classList.contains("evening")})`));
// phone slip, blur only
await size(375, 812, true);
await open(T + UI({ view: "hub", tab: "events" }), `location.hash = "#doc=br:hack"`); await js(noRefr); await sleep(200);
r = await rectOf("#gSlip", 12); await shot("r4-glass-slip-no-refraction", r);
// the mockups and swatches
await size(1280, 900);
for (const [f, n] of [["swatches", "r4-swatches"], ["c-screens", "r4-c-screens"]]) { await send("Page.navigate", { url: `${BASE}/prototypes/directions-v2/${f}.html` }); await sleep(1200); const H = await js("document.documentElement.scrollHeight"); await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: Math.min(H, 4000), deviceScaleFactor: 1, mobile: false }); await sleep(300); await shot(n); await size(1280, 900); }
console.log(errs.length ? "Console errors:\n" + errs.join("\n") : "Console errors: 0");
process.exit(0);
