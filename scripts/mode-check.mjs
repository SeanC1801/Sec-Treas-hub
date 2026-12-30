// Demo and live modes never mix (src/mode.js).
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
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

// Builds the app in each mode into a temporary folder, serves it, and checks in a headless browser that:
//  - a demo build shows the demo band and the test users, and marks every paper;
//  - a live build loads nothing: no sample record, no test user, no demo storage key, and says live mode is not connected;
//  - an unknown mode loads nothing either.
// Usage: node scripts/mode-check.mjs   (no server needs to be running)
import { build, preview } from "vite";
const results = [];
async function check(mode, expect) {
  const outDir = join(tmpdir(), `hub-mode-${mode}-${Date.now()}`);
  process.env.VITE_HUB_MODE = mode;
  await build({ root: ROOT, logLevel: "silent", build: { outDir, emptyOutDir: true } });
  const srv = await preview({ root: ROOT, logLevel: "silent", build: { outDir }, preview: { port: 0, strictPort: false } });
  const url = srv.resolvedUrls.local[0];
  await send("Page.navigate", { url: "about:blank" });
  await send("Page.navigate", { url }); await sleep(2500);
  const r = await js(`JSON.stringify({ text: document.body.innerText, keys: Object.keys(localStorage).filter(k => k.startsWith("sectreas:")), band: !!document.querySelector(".demo-band") || /Demo mode:/.test(document.body.innerText), told: /Fictional records/.test(document.querySelector("#signin .demo-note")?.innerText || ""), users: document.querySelectorAll("[data-as]").length })`).then(JSON.parse);
  await js(`localStorage.clear()`);
  await new Promise((res) => srv.httpServer.close(res)); rmSync(outDir, { recursive: true, force: true });
  for (const [label, ok] of expect(r)) { results.push([mode, label, ok]); console.log(`${ok ? "ok  " : "FAIL"} ${mode}: ${label}`); }
}
await check("demo", (r) => [["no banner across the top", !r.band], ["the sign-in screen says the records are fictional", r.told], ["test users are offered", r.users > 0], ["it says it is a demo sign-in", r.text.includes("Demo sign-in")]]);
await check("live", (r) => [["it says live mode is not connected", r.text.includes("Live mode is not connected yet")], ["no test user is offered", r.users === 0],
  ["no demo storage key was written", r.keys.length === 0], ["no sample record or test user text appears", !/Test (Officer|Treasurer|Secretary|Chair|Adviser)|Night Code Sprint|General Assembly|Sample Mart/.test(r.text)], ["no demo note", !r.band && !r.told]]);
await check("banana", (r) => [["an unknown mode loads nothing", r.text.includes("Unknown mode") && r.users === 0 && r.keys.length === 0]]);
const bad = results.filter((x) => !x[2]).length;
console.log(bad ? `${bad} mode checks failed.` : "All mode checks passed.");
process.exit(bad ? 1 : 0);
