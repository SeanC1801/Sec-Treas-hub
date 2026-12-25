// Final-polish screenshots (logo, Chapter sheet, documents from Budget Tracker) for docs/history/ledger/<PREFIX>-*.jpg.
// Usage: PREFIX=before node scripts/polish-shots.mjs [baseUrl]   (PREFIX names the files; default polish)   (the dev server must be running; headless Brave or Chrome; no dependency)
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
  writeFileSync(join(OUT, name.replace(/^p-/, (process.env.PREFIX || "polish") + "-") + ".jpg"), Buffer.from(r.data, "base64")); console.log("saved", name);
}
const rectOf = (sel, pad = 12) => js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;const r=e.getBoundingClientRect();return {x:Math.max(0,r.left-${pad}),y:Math.max(0,r.top-${pad}),width:r.width+${pad * 2},height:r.height+${pad * 2}}})()`);
const T = SESSION("treasurer", "Test Officer");
// the whole of the hub's scrolling column, so a screenshot shows every row of the sheet
async function tall(w, h, m) { const H = await js(`(()=>{const s=document.querySelector("#hub");return s?Math.ceil(s.scrollHeight+s.getBoundingClientRect().top+40):0})()`); if (H > h) { await size(w, Math.min(H, 7000), m); await sleep(500); } }
for (const [w, h, m] of [[375, 812, true], [1280, 800, false], [1440, 900, false]]) {
  await size(w, h, m);
  await open(T + UI({ view: "hub", tab: "tracker", evPage: null, tkView: "glance" })); await shot(`p-tracker-drawer-${w}`);
  await open(T + UI({ view: "hub", tab: "tracker", evPage: null, tkView: "sheet" })); await tall(w, h, m); await shot(`p-tracker-sheet-${w}`); await size(w, h, m);
  // a folder with receipts, then the sheet's first Open
  await open(T + UI({ view: "hub", tab: "tracker", evPage: null, tkView: "glance" }), `(document.querySelector(".dr-lr")||document.querySelector(".dr-go"))?.click()`); await sleep(800); await shot(`p-tracker-open-folder-${w}`);
  await open(T + UI({ view: "hub", tab: "tracker", evPage: null, tkView: "sheet" }), `[...document.querySelectorAll("#hub button")].find((b)=>/^Open/.test(b.textContent.trim()))?.click()`); await sleep(800); await shot(`p-tracker-open-sheet-${w}`);
  // the logo: the sidebar (on phones, the menu opened), the sign-in, and the document's top bar
  await open(T + UI({ view: "hub", tab: "events", evPage: null }), m ? `document.querySelector("#menuBtn")?.click()` : ""); await sleep(500); let r = await rectOf(".side-brand", 16); if (r) await shot(`p-logo-sidebar-${w}`, r);
  await open(`localStorage.removeItem("sectreas:session:v1");`); r = await rectOf(".si-mark .logos, .logos", 24); if (r) await shot(`p-logo-signin-${w}`, r);
  await open(T + UI({ view: "hub", tab: "events" }), `location.hash = "#doc=br:hack"`); await js(`document.querySelector('[data-to="review"]')?.click()`); await sleep(900); await shot(`p-logo-document-${w}`);
}
if (errs.length) { console.log("page errors:", errs); process.exit(1); }
console.log("done");
process.exit(0);
