// Live mode against the LOCAL Supabase stack: a budget request from draft to the CSC's approval, then one returned.
// It adds test events and requests to the local database and leaves them there.
// Needs: `supabase start` and `node scripts/seed-local.mjs` in the backend repository, then `npm run live` here.
// Usage: node scripts/live-check.mjs [url]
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

await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
const URL_ = process.argv[2] || "http://localhost:5176";
let bad = 0;
const ok = (label, pass, extra = "") => { if (!pass) bad++; console.log(`${pass ? "ok  " : "FAIL"} ${label}${pass || !extra ? "" : " :: " + extra}`); };
async function until(expr, ms = 15000) { for (let t = 0; t < ms; t += 250) { try { if (await js(expr)) return true; } catch {} await sleep(250); } return false; }
const APP = `!!document.querySelector(".live-say")`;
async function signIn(who) {
  await send("Page.navigate", { url: URL_ }); await sleep(800);
  await js(`sessionStorage.clear()`); await send("Page.reload"); await sleep(1500);
  await until(`!!document.querySelector("[data-mail]")`);
  await js(`[...document.querySelectorAll("[data-mail]")].find(b => b.textContent.includes("${who}")).click()`);
  if (!(await until(APP, 25000))) throw new Error(`could not sign in as ${who}: ` + (await js(`document.body.innerText`)));
  await sleep(1500);
}
const click = (re, root = "document") => js(`(() => { const b = [...${root}.querySelectorAll("button")].find(b => b.offsetParent && !b.disabled && ${re}.test(b.textContent.trim())); if (!b) return false; b.click(); return true; })()`);
const serverSays = () => js(`(async () => { const api = await import("/src/live/api.js");
  return (await api.select("documents", "select=title,step,flag,budget_lines(amount_centavos)&title=eq." + encodeURIComponent(window.__name)))[0]; })()`);
const state = async (name) => { await js(`window.__name = ${JSON.stringify(name)}`); return serverSays(); };
const saved = async () => { await sleep(2500); return js(`!document.querySelector(".live-bar").classList.contains("bad") || document.querySelector(".live-say").textContent`); };

async function newRequest(name) {
  await signIn("Treasurer");
  await js(`document.querySelector('[data-tab="events"]').click()`); await sleep(500);
  await click(/New event/); await sleep(500);
  await js(`(() => { const set = (s, v) => { const el = document.querySelector(s); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };
    set("#evNewN", ${JSON.stringify(name)}); set("#evNewD", "2027-01-20"); set("#evNewV", "Test Hall");
    document.querySelector("#evNewN").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); })()`);
  await sleep(1500);
  if (!(await click(/^Budget Request/, `document.querySelector("#hub")`))) throw new Error("no Budget Request button: " + (await js(`document.querySelector("#hub").innerText.slice(0, 400)`)));
  await sleep(800);
  await js(`(() => { for (const t of ["Snacks for participants 500", "Printing of certificates 250"]) { const q = document.querySelector("#qa"); q.value = t; q.dispatchEvent(new Event("input", { bubbles: true })); document.querySelector("#entry").requestSubmit(); } })()`);
  const s = await saved(); ok(`${name}: the draft saves without an error`, s === true, s);
  let d = await state(name);
  ok(`${name}: the server holds a draft with two lines, 750.00`, d?.step === 0 && d.budget_lines.length === 2 && d.budget_lines.reduce((a, l) => a + l.amount_centavos, 0) === 75000, JSON.stringify(d));
  await click(/Preview & print/); await sleep(600);
  await js(`document.querySelector("#submitBtn").click()`); await sleep(500);
  await js(`document.querySelector("#sendConfirm")?.offsetParent && document.querySelector("#sendConfirm").click()`);
  const sent = await saved(); ok(`${name}: sending saves without an error`, sent === true, sent);
  d = await state(name); ok(`${name}: the server shows it with the Chair`, d?.step === 1, JSON.stringify(d));
}
// opens the approval panel for the request from the hub's own inbox
async function openPanel(name) {
  await js(`document.querySelector('[data-tab="inbox"]').click()`); await sleep(700);
  return js(`(() => { const row = [...document.querySelectorAll("#hub li, #hub article")].find(x => x.textContent.includes(${JSON.stringify(name)})); const b = row?.querySelector("button"); if (!b) return false; b.click(); return true; })()`);
}

const stamp = Date.now().toString(36).slice(-4), A = `Check Event A ${stamp}`, B = `Check Event B ${stamp}`;
await newRequest(A);
for (const [who, step] of [["Chair", 2], ["Adviser", 3], ["Treasurer", 4]]) {
  await signIn(who);
  ok(`${who}: the request is in the inbox`, await openPanel(A));
  await sleep(1200);
  const act = await js(`(() => { const r = document.querySelector("#apReview"), f = document.querySelector("#apFwd");
    if (document.querySelector('[data-rvact="approve"]')?.offsetParent) return "review";
    if (r?.offsetParent) { r.click(); return "review"; } if (f?.offsetParent) { f.click(); return "panel"; } return ""; })()`);
  if (act === "review") { await sleep(800); ok(`${who}: the review screen approves`, await js(`(() => { const b = document.querySelector('[data-rvact="approve"]'); b?.click(); return !!b; })()`)); }
  else ok(`${who}: the panel offers the next step`, act === "panel");
  const s = await saved(); ok(`${who}: the action saves without an error`, s === true, s);
  const d = await state(A); ok(`${who}: the server moves it to step ${step}`, d?.step === step, JSON.stringify(d) + " | " + (await js(`document.body.innerText.slice(0, 500)`)));
}
await newRequest(B);
await signIn("Chair");
await openPanel(B); await sleep(1200);
await js(`document.querySelector("#apReview")?.offsetParent && document.querySelector("#apReview").click()`); await sleep(800);
await js(`document.querySelector(".rv-doc [data-rv]").click()`); await sleep(500);
await js(`document.querySelector("#rvNote").value = "Please split the snacks"; document.querySelector('[data-rvact="save"]').click()`); await sleep(500);
await js(`document.querySelector('[data-rvact="back"]').click()`);
await saved();
let d = await state(B); ok(`Chair: a returned request is a draft marked returned`, d?.step === 0 && d.flag === "returned", JSON.stringify(d) + " | " + (await js(`document.body.innerText.slice(0, 600)`)));
await signIn("Treasurer");
ok("Treasurer: sees the returned request after signing in again", await js(`document.querySelector("#hub").textContent.includes(${JSON.stringify(B)}) && /returned/i.test(document.querySelector("#hub").textContent)`));
ok("no page errors besides the expected waiting notices", errs.every((e) => e.includes("waiting for the server")), errs.filter((e) => !e.includes("waiting for the server")).join(" || ").slice(0, 600));
console.log(bad ? `${bad} live checks failed.` : "All live checks passed.");
process.exit(bad ? 1 : 0);
