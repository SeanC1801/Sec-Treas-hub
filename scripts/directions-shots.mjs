// Screenshots of the v2 direction mockups: every screen at desktop (1280×800) and phone (375×812),
// plus the document after each moment. Usage: node scripts/directions-shots.mjs [baseUrl]
// Drives headless Chromium (Brave, Chrome or Edge) over the DevTools protocol; no dependency.
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = (process.argv[2] || "http://localhost:5173").replace(/\/$/, "");
const OUT = join(ROOT, "prototypes/directions-v2/shots"); mkdirSync(OUT, { recursive: true });
const BIN = process.env.CHROME || ["/Applications/Brave Browser.app/Contents/MacOS/Brave Browser", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"].find(existsSync);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = 9800 + Math.floor(Math.random() * 100), prof = mkdtempSync(join(tmpdir(), "dirshots-"));
const br = spawn(BIN, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
process.on("exit", () => { try { br.kill(); rmSync(prof, { recursive: true, force: true }); } catch {} });
let wsu; for (let i = 0; i < 60 && !wsu; i++) { try { wsu = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === "page")?.webSocketDebuggerUrl; } catch {} await sleep(200); }
const ws = new WebSocket(wsu); await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let id = 0; const pend = new Map(), errs = [];
ws.addEventListener("message", (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { const [ok, no] = pend.get(d.id); pend.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); } if (d.method === "Runtime.exceptionThrown") errs.push(d.params.exceptionDetails.exception?.description); if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") errs.push(d.params.args.map((a) => a.value ?? a.description).join(" ")); });
const send = (method, params = {}) => new Promise((ok, no) => { const i = ++id; const t = setTimeout(() => no(new Error(method + " timed out")), 60000); pend.set(i, [(v) => { clearTimeout(t); ok(v); }, (e) => { clearTimeout(t); no(e); }]); ws.send(JSON.stringify({ id: i, method, params })); });
const js = async (e) => (await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true })).result?.value;
await send("Page.enable"); await send("Runtime.enable");
const DIRS = process.env.DIRS ? process.env.DIRS.split(",") : ["d1-daylight", "d2-bureau", "d3-cyanotype"];
const SIZES = { desk: [1280, 800], phone: [375, 812] };
async function shot(name) { const r = await send("Page.captureScreenshot", { format: "png" }); writeFileSync(join(OUT, name + ".png"), Buffer.from(r.data, "base64")); console.log("saved", name); }
for (const d of DIRS) {
  const tag = d.split("-")[0];
  for (const [size, [w, h]] of Object.entries(SIZES)) {
    await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: size === "phone" });
    for (const screen of ["landing", "events", "inbox", "doc"]) {
      await send("Page.navigate", { url: `${BASE}/prototypes/directions-v2/${d}.html?solo=${screen}&size=${size}` }); await sleep(1400);
      await js("document.fonts.ready.then(()=>true)"); await sleep(screen === "landing" ? 1100 : 200);
      if (screen !== "doc") { await shot(`${tag}-${screen}-${size}`); continue; }
      await shot(`${tag}-doc-${size}`);
      for (const [m, wait] of [["ink", 900], ["send", 1000], ["approve", 900], ["finish", 1800]]) { await js(`window.__dir.run("doc","${m}")`); await sleep(wait); await shot(`${tag}-doc-${m}-${size}`); }
    }
  }
}
console.log(errs.length ? "Console errors:\n" + errs.join("\n") : "Console errors: 0");
process.exit(0);
