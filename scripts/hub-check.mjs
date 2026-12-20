// Checks for every screen of the hub (Stage 1: Events, Inbox, the Budget Request and its finished moment;
// Stage 2: sign in, the event page, Budget Tracker, Profile, Templates and guides, the Liquidation Report,
// the review screen, Minutes, Meeting mode and Certificates).
//   node scripts/hub-check.mjs [baseUrl] [outDir] [--stage 1|2]   (default http://localhost:5173, ./.ui-check, every screen)
// Runs Chrome, Brave or Chromium in headless mode over the DevTools protocol with a throwaway profile:
// the app starts from its own sample data, nothing on your browser changes, and nothing is installed.
// Exits 1 if any check fails. Screenshots and report.json go to outDir.
//
// What it checks
//   screens  at 375, 1280 and 1440 px: sideways overflow, buttons off screen, buttons still covered after
//            scrolling to them, targets under 44 px, text under 4.5:1 contrast, text cut off with "…"
//   alerts   the sample data has a never-sent budget request and a late liquidation report; neither
//            "never sent", "was due" nor "Needs you" may appear
//   motion   with reduced motion, no transform moves; every animation ≤ 500 ms and only transform/opacity;
//            no layout shift during the key moments; frame times of the stamp on a 4× slower CPU
//   sound    off by default; the setting and volume persist; nothing plays before a gesture, when off, or
//            when the tab is hidden; every sound names its visual twin; the license file is there
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync, existsSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ARGS = process.argv.slice(2), STAGE = ARGS.includes("--stage") ? +ARGS[ARGS.indexOf("--stage") + 1] : 0;
const POS = ARGS.filter((a, i) => !a.startsWith("--") && ARGS[i - 1] !== "--stage");
const BASE = POS[0] || "http://localhost:5173";
const OUT = POS[1] || join(ROOT, ".ui-check");
const BROWSERS = ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser", "/Applications/Chromium.app/Contents/MacOS/Chromium", "/usr/bin/google-chrome", "/usr/bin/chromium"];
const BIN = process.env.CHROME || BROWSERS.find(existsSync);
if (!BIN) { console.error("No Chromium browser found. Set CHROME=/path/to/chrome"); process.exit(2); }
mkdirSync(OUT, { recursive: true });
try { const r = await fetch(BASE + "/"); if (!r.ok) throw new Error(r.status); } catch { console.error(`Nothing answers at ${BASE}. Start the app first (npm run dev), or pass its address.`); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fails = [], report = { screens: {}, alerts: {}, motion: {}, sound: {} };
const fail = (area, msg) => { fails.push(`${area}: ${msg}`); };

/* ---------------- browser ---------------- */
const PORT = 9300 + Math.floor(Math.random() * 500);
const prof = mkdtempSync(join(tmpdir(), "stage1-"));
const br = spawn(BIN, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, "--no-first-run", "--no-default-browser-check", "--hide-scrollbars", "--autoplay-policy=no-user-gesture-required", "about:blank"], { stdio: "ignore" });
// close the headless browser however the check ends (a failure used to leave it running)
const closeBrowser = () => { try { br.kill(); } catch {} try { rmSync(prof, { recursive: true, force: true }); } catch {} };
process.on("exit", closeBrowser);
process.on("uncaughtException", (e) => { console.error("The check stopped: " + e.message); process.exit(2); });
process.on("unhandledRejection", (e) => { console.error("The check stopped: " + (e?.message || e)); process.exit(2); });
process.on("SIGINT", () => process.exit(130)); process.on("SIGTERM", () => process.exit(143));
// and the whole run gives up after 30 minutes
setTimeout(() => { console.error("The check took over 30 minutes and was stopped."); process.exit(2); }, 30 * 60000).unref();
async function wsUrl() { for (let i = 0; i < 60; i++) { try { const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p = l.find((t) => t.type === "page"); if (p) return p.webSocketDebuggerUrl; } catch {} await sleep(200); } throw new Error("the browser did not start"); }
const ws = new WebSocket(await wsUrl());
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let id = 0; const pend = new Map(), consoleErrors = [];
ws.addEventListener("message", (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pend.has(d.id)) { const [ok, no] = pend.get(d.id); pend.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); }
  if (d.method === "Runtime.exceptionThrown") consoleErrors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
  if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") consoleErrors.push(d.params.args.map((a) => a.value ?? a.description).join(" "));
});
// every browser call gives up after 60 s, so a stuck page fails the check instead of hanging it
const send = (method, params = {}) => new Promise((ok, no) => { const i = ++id; const t = setTimeout(() => { pend.delete(i); no(new Error(`the browser did not answer ${method} within 60 s`)); }, 60000); pend.set(i, [(v) => { clearTimeout(t); ok(v); }, (e) => { clearTimeout(t); no(e); }]); ws.send(JSON.stringify({ id: i, method, params })); });
const js = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true, userGesture: false }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
await send("Page.enable"); await send("Runtime.enable");
// count every sound that actually starts (and every AudioContext), before the app's own code runs
await send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__snd={starts:0,ctx:0};(()=>{const C=window.AudioContext;if(!C)return;window.AudioContext=class extends C{constructor(...a){super(...a);window.__snd.ctx++;}};const s=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){if(!(this.context instanceof OfflineAudioContext))window.__snd.starts++;return s.apply(this,a);};})();` });

/* ---------------- app state helpers ---------------- */
const SESSION = (role, name) => `localStorage.setItem("sectreas:session:v1", JSON.stringify({ role: "${role}", name: "${name}" }));`;
const UI = (o) => `localStorage.setItem("sectreas:ui:v1", JSON.stringify(Object.assign(JSON.parse(localStorage.getItem("sectreas:ui:v1")||"{}"), ${JSON.stringify(o)})));`;
// the sample Budget Request, approved by the CSC today (the finished moment is its first look after that)
const APPROVE = `(()=>{const k="sectreas:treasurer:v1",d=JSON.parse(localStorage.getItem(k));const now=Date.now();d.S.stage=4;d.S.step="done";d.S.submitted=new Date(now-5*864e5).toISOString();d.S.log=[{to:1,at:now-5*864e5,by:"Test Officer",role:"treasurer",note:""},{to:2,at:now-4*864e5,by:"Test Chair",role:"president",note:""},{to:3,at:now-2*864e5,by:"Test Adviser",role:"adviser",note:""},{to:4,at:now-6e4,by:"Test Officer",role:"treasurer",note:""}];localStorage.setItem(k,JSON.stringify(d));localStorage.removeItem("sectreas:seen:v1");})();`;
// the app saves as the page unloads; hold its own writes back so the reload starts from what the check wrote
const HOLD = `(()=>{const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(/^sectreas:(treasurer|ui):/.test(k))return;return o.call(this,k,v);};})();`;
// every screen and moment starts from the app's own sample data (the sound setting is kept for the sound checks)
const FRESH = `Object.keys(localStorage).filter((k) => k !== "sectreas:feel:v1").forEach((k) => localStorage.removeItem(k));`;
async function open(setup, after) {
  await send("Page.navigate", { url: BASE + "/" }); await sleep(300);
  await js(FRESH + HOLD); await send("Page.reload"); await sleep(900);
  await js(setup + HOLD.replace("treasurer|ui", "ui")); await send("Page.reload"); await sleep(1300);
  if (after) { await js(after); await sleep(900); }
  await js("document.fonts.ready.then(() => true)");
}
const wait = (ms) => `await new Promise((r) => setTimeout(r, ${ms}));`;
const SENT = `(async () => { location.hash = "#doc=br:hack"; ${wait(900)}
  for (let i = 0; i < 6 && document.querySelector("#hdBadge")?.dataset.stage !== "1"; i++) { document.querySelector('[data-to="review"]')?.click(); ${wait(400)} document.querySelector("#submitBtn")?.click(); ${wait(500)} }
  if (document.querySelector("#hdBadge")?.dataset.stage !== "1") throw new Error("the sample budget request could not be sent");
  document.querySelector("#homeBtn")?.click(); ${wait(500)} })()`;
const SCREENS = [
  { name: "events", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events", evPage: null }) },
  { name: "inbox", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "inbox", evPage: null }) },
  { name: "inbox-chair", setup: SESSION("president", "Test Chair") + UI({ view: "hub", tab: "inbox", evPage: null }) },
  { name: "document", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events" }), after: `location.hash = "#doc=br:hack"` },
  { name: "document-budget", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events" }), after: `location.hash = "#doc=br:hack"`, act: `document.querySelector('[data-to="items"]')?.click()` },
  // busy: the Treasurer sends the sample budget request, then each inbox is looked at
  { name: "inbox-busy", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events" }), after: SENT, then: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "inbox", evPage: null }) },
  { name: "inbox-chair-busy", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events" }), after: SENT, then: SESSION("president", "Test Chair") + UI({ view: "hub", tab: "inbox", evPage: null }) },
  // waiting on you: the Chair returns it with a note; the Treasurer's Events page shows it under "Waiting on you"
  { name: "events-returned", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events" }), after: SENT,
    then2: `(()=>{const k="sectreas:treasurer:v1",d=JSON.parse(localStorage.getItem(k));d.S.stage=0;d.S.submitted=null;d.S.step="review";(d.S.log||(d.S.log=[])).push({to:0,at:Date.now(),by:"Test Chair",role:"president",note:"Returned: Please add the quotation for the lunches."});localStorage.setItem(k,JSON.stringify(d));})()`,
    then3: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events", evPage: null }), expect: "Waiting on you" },
].map((s) => ({ ...s, stage: 1 })).concat([
  { name: "signin", setup: `localStorage.removeItem("sectreas:session:v1");` },
  { name: "event-page", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events", evPage: "cid" }) },
  { name: "tracker", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "tracker", tkView: "glance", evPage: null }) },
  { name: "tracker-sheet", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "tracker", tkView: "sheet", evPage: null }) },
  { name: "profile", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "profile", evPage: null }) },
  { name: "guides", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "guides", evPage: null }) },
  { name: "liquidation", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events" }), after: `location.hash = "#doc=lr:cid"` },
  { name: "liquidation-receipts", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events" }), after: `location.hash = "#doc=lr:cid"`, act: `document.querySelector('[data-to="items"]')?.click()` },
  { name: "review-chair", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events" }), after: SENT, then: SESSION("president", "Test Chair") + UI({ view: "hub", tab: "inbox", evPage: null }), act: `document.querySelector('.ibrow [data-open]')?.click()` },
  { name: "events-secretary", setup: SESSION("secretary", "Test Secretary") + UI({ view: "hub", tab: "events", evPage: null }) },
  { name: "inbox-secretary", setup: SESSION("secretary", "Test Secretary") + UI({ view: "hub", tab: "inbox", evPage: null }) },
  { name: "minutes-list", setup: SESSION("secretary", "Test Secretary") + UI({ view: "sec", tab: "events", evPage: null }) },
  { name: "minutes", setup: SESSION("secretary", "Test Secretary") + UI({ view: "hub", tab: "events", evPage: null }), after: `location.hash = "#doc=mn:m091126"` },
  { name: "meeting-mode", setup: SESSION("secretary", "Test Secretary") + UI({ view: "sec", tab: "events", evPage: null }), act: `(async () => { document.querySelector("#mNew")?.click(); ${wait(500)} document.querySelector('[data-to="notes"]')?.click(); ${wait(400)} document.querySelector("#mLive")?.click(); ${wait(300)} if (!document.querySelector(".meet:not([hidden])")) throw new Error("Meeting mode did not open"); })()` },
  { name: "certs-list", setup: SESSION("secretary", "Test Secretary") + UI({ view: "cert", tab: "events", evPage: null }) },
  { name: "certs", setup: SESSION("secretary", "Test Secretary") + UI({ view: "hub", tab: "events", evPage: null }), after: `location.hash = "#doc=ct:c-ga-fac"` },
].map((s) => ({ ...s, stage: 2 })));
const WIDTHS = [[375, 812, true], [1280, 800, false], [1440, 900, false]];

/* ---------------- 1. screens ---------------- */
const SCAN = String.raw`(async () => {
  const out = { overflowX: false, offscreen: [], truncated: [], covered: [], small: [], contrast: [] };
  const W = innerWidth, H = innerHeight;
  out.overflowX = document.documentElement.scrollWidth > W + 1;
  // visible: rendered, not transparent, and not clipped shut by an ancestor (a closed editor, a collapsed section)
  const vis = (el) => {
    const s = getComputedStyle(el); if (s.visibility === "hidden" || s.display === "none" || +s.opacity === 0) return false;
    const r = el.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) return false;
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const ps = getComputedStyle(p); if (+ps.opacity === 0) return false;
      if (/(hidden|clip)/.test(ps.overflowX + ps.overflowY)) { const q = p.getBoundingClientRect(); if (Math.min(r.right, q.right) - Math.max(r.left, q.left) < 1 || Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) < 1) return false; }
    }
    return true;
  };
  // an open full-screen dialog (the review screen, Meeting mode) is the screen: what is behind it is not
  const modal = [...document.querySelectorAll('[role=dialog][aria-modal=true]')].find((d) => !d.hidden && getComputedStyle(d).display !== "none" && d.getBoundingClientRect().width > W * 0.8);
  const scope = modal || document;
  const label = (el) => (el.id ? "#" + el.id : el.tagName.toLowerCase() + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "")) + " '" + (el.innerText || el.value || el.getAttribute("aria-label") || "").trim().slice(0, 40).replace(/\s+/g, " ") + "'";
  const inScroller = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll)/.test(s.overflowX) && p.scrollWidth > p.clientWidth) return true; } return false; };
  const covered = (el) => { const r = el.getBoundingClientRect(); if (r.top < 0 || r.bottom > H || r.left < 0 || r.right > W) return null; const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t && t !== el && !el.contains(t) && !t.contains(el) ? t : null; };
  const hits = [...scope.querySelectorAll("a[href],button,input:not([type=hidden]),select,textarea,[role=button],[role=tab],[role=radio],[role=switch],[tabindex]:not([tabindex='-1'])")].filter(vis);
  for (const el of hits) {
    const r = el.getBoundingClientRect();
    if (r.right > W + 1 && !inScroller(el)) out.offscreen.push(label(el));
    if (covered(el)) {
      // can the person reach it? scroll it to the middle of its scroller and look again
      el.scrollIntoView({ block: "center", inline: "nearest" }); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const t = covered(el); if (t) out.covered.push(label(el) + " under " + label(t));
    }
    const inline = (el.tagName === "A" && getComputedStyle(el).display === "inline") || !!el.closest(".rv-doc [data-rv]");
    // a checkbox or radio inside its label is tapped through the whole label
    const lab = /^(checkbox|radio)$/.test(el.type || "") && el.closest("label"), lr = lab && lab.getBoundingClientRect();
    if (lab && lr.width >= 44 && lr.height >= 44) continue;
    if (!inline && (r.width < 44 || r.height < 44)) out.small.push(label(el) + " " + Math.round(r.width) + "x" + Math.round(r.height));
  }
  scope.querySelectorAll("*").forEach((el) => { const s = getComputedStyle(el); if (s.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1 && vis(el)) out.truncated.push(label(el)); });
  scrollTo(0, 0); document.querySelectorAll("#hub,#app,.main").forEach((m) => (m.scrollTop = 0));
  // contrast: text colour on the composited background colours up the tree; images count as the light sky
  const rgba = (c) => { const m = c.match(/[\d.]+/g); return m ? [+m[0], +m[1], +m[2], m[3] == null ? 1 : +m[3]] : [0, 0, 0, 0]; };
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const over = (top, base) => { const a = top[3]; return [top[0] * a + base[0] * (1 - a), top[1] * a + base[1] * (1 - a), top[2] * a + base[2] * (1 - a), 1]; };
  const SKY = [203, 226, 247, 1];
  const bgOf = (el) => { const st = []; for (let p = el; p; p = p.parentElement) { const c = rgba(getComputedStyle(p).backgroundColor); if (c[3] > 0) st.push(c); if (c[3] >= 1) break; } let b = SKY; for (const c of st.reverse()) b = over(c, b); return b; };
  const seen = new Set(), tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.nodeValue.trim() ? 1 : 2) });
  for (let n; (n = tw.nextNode());) {
    const el = n.parentElement; if (!el || seen.has(el) || !vis(el)) continue; seen.add(el);
    if (el.closest("[aria-hidden=true],svg,.sr,.paper,.pg,.mpg,.mpaper,#printArea")) continue; // printed pages keep the chapter's own format; they are documents, not interface
    if (modal && !modal.contains(el)) continue;
    const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > H) continue;
    const s = getComputedStyle(el), bg = bgOf(el), c = over(rgba(s.color), bg), L1 = lum(c), L2 = lum(bg), ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    if (ratio < 4.5) out.contrast.push(label(el) + " " + ratio.toFixed(2) + ":1");
  }
  for (const k of ["offscreen", "truncated", "covered", "small", "contrast"]) out[k] = [...new Set(out[k])];
  return out;
})()`;
for (const [w, h, mobile] of WIDTHS) {
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile });
  await send("Emulation.setTouchEmulationEnabled", { enabled: mobile });
  const FIN = { name: "finished", stage: 1, setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events" }), after: `location.hash = "#doc=br:hack"`, approve: true };
  for (const sc of [...SCREENS, FIN].filter((x) => !STAGE || x.stage === STAGE)) {
    if (sc.approve) { await open(sc.setup, sc.after); await js(APPROVE + UI({ view: "flow" }) + HOLD); await send("Page.reload"); await sleep(1700); }
    else await open(sc.setup, sc.after);
    if (sc.then) { await js(sc.then + HOLD.replace("treasurer|ui", "ui")); await send("Page.reload"); await sleep(1300); }
    if (sc.act) { await js(sc.act); await sleep(900); }
    if (sc.then2) { await js(sc.then2 + ";" + HOLD); await sleep(300); await js(sc.then3); await send("Page.reload"); await sleep(1300); }
    if (sc.expect) { const t = await js("document.body.innerText"); const ok = t.includes(sc.expect) && !/never sent|was due/i.test(t); report.alerts[`${sc.name}@${w}`] = { expect: sc.expect, ok }; if (!ok) fail("alerts", `${sc.name}@${w}: "${sc.expect}" not shown`); console.log(`${ok ? "ok  " : "FAIL"} ${sc.name}@${w}: "${sc.expect}" shown`); }
    const shot = await send("Page.captureScreenshot", { format: "png" });
    const file = `${sc.name}-${w}.png`; writeFileSync(join(OUT, file), Buffer.from(shot.data, "base64"));
    const r = await js(SCAN);
    const n = (r.overflowX ? 1 : 0) + r.offscreen.length + r.covered.length + r.small.length + r.contrast.length + r.truncated.length;
    report.screens[`${sc.name}@${w}`] = { file, defects: n, ...r };
    if (n) fail("screens", `${sc.name}@${w}: ${n} defects (see report.json)`);
    console.log(`${n ? "FAIL" : "ok  "} screen ${sc.name}@${w}  overflow=${r.overflowX} offscreen=${r.offscreen.length} covered=${r.covered.length} small=${r.small.length} contrast=${r.contrast.length} truncated=${r.truncated.length}`);
    if (sc.name === "events") {
      const text = await js("document.body.innerText");
      const bad = ["never sent", "was due", "Needs you"].filter((t) => text.toLowerCase().includes(t.toLowerCase()));
      const seeded = ["ACM-AUF Hackathon 2026", "Code in the Dark"].every((t) => text.includes(t));
      report.alerts[`events@${w}`] = { seeded, found: bad };
      if (!seeded) fail("alerts", `the sample events with the never-sent and late documents are missing at ${w}`);
      if (bad.length) fail("alerts", `found ${bad.join(", ")} at ${w}`);
      console.log(`${bad.length || !seeded ? "FAIL" : "ok  "} alerts@${w}: sample never-sent and late events shown, alert text ${bad.length ? "found: " + bad.join(", ") : "absent"}`);
    }
  }
}
await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await send("Emulation.setTouchEmulationEnabled", { enabled: false });

/* ---------------- 2. motion ---------------- */
// record every animation and CSS transition that runs, plus layout shifts and frame times
const REC = `window.__mo={anims:[],cls:0,frames:[]};new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__mo.cls+=e.value}).observe({type:"layout-shift",buffered:false});
  (function poll(){for(const a of document.getAnimations()){if(a.__seen)continue;a.__seen=1;const t=a.effect.getTiming();const props=a.transitionProperty?[a.transitionProperty]:[...new Set(a.effect.getKeyframes().flatMap(f=>Object.keys(f).filter(x=>!["offset","easing","composite","computedOffset"].includes(x))))];window.__mo.anims.push({props,dur:+t.duration||0,who:(a.effect.target&&(a.effect.target.id||a.effect.target.className||a.effect.target.tagName))+""});}requestAnimationFrame(poll);})();
  let last=performance.now();(function f(n){window.__mo.frames.push(n-last);last=n;requestAnimationFrame(f);})(last);`;
const ALLOWED = new Set(["transform", "opacity", "visibility"]); // visibility only ever flips at the end of a fade
async function moment(name, setup, trigger, waitMs = 1100, proof = "true") { // records from page load; the stamp is replayed on a settled page
  const { identifier } = await send("Page.addScriptToEvaluateOnNewDocument", { source: `addEventListener("DOMContentLoaded",()=>{${REC}})` });
  await open(setup.s, setup.a);
  if (setup.approve) { await js(APPROVE + UI({ view: "flow" }) + HOLD); await send("Page.reload"); await sleep(1400); await js(`(()=>{${REC}})()`); trigger = `dispatchEvent(new CustomEvent("doc:approved-shown",{detail:{key:"check:moment",at:Date.now()}}))`; }
  if (trigger) await js(trigger);
  await sleep(waitMs);
  const m = await js(`Object.assign(window.__mo, { happened: !!(${proof}) })`);
  await send("Page.removeScriptToEvaluateOnNewDocument", { identifier });
  return m;
}
const BR = { s: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events" }), a: `location.hash = "#doc=br:hack"` };
const INK = `(()=>{const q=document.querySelector("#qa");if(!q)return;document.querySelector('[data-to="items"]')?.click();q.value="60 packed lunch at 85";q.dispatchEvent(new Event("input",{bubbles:true}));document.querySelector("#entry").requestSubmit();window.__inked=!!document.querySelector(".item.inked");})()`;
const SEND = `document.querySelector('[data-to="review"]')?.click();setTimeout(()=>document.querySelector("#submitBtn")?.click(),300)`;
const runs = {};
// "reduced" is the device's setting; "profile-reduced" is the hub's own setting in Profile, with the device set to full motion
for (const [motion, media] of [["full", "no-preference"], ["reduced", "reduce"], ["profile-reduced", "no-preference"]]) {
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: media }] });
  await send("Page.navigate", { url: BASE + "/" }); await sleep(300);
  await js(`localStorage.setItem("sectreas:feel:v1", JSON.stringify({ motion: "${motion === "profile-reduced" ? "reduced" : "system"}", sound: false, volume: 0.3 }))`);
  runs[motion] = {
    events: await moment("events", { s: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events", evPage: null }) }, `document.querySelector('[data-tab="inbox"]')?.click()`),
    ink: await moment("ink", BR, INK, 1100, "window.__inked"),
    send: await moment("send", BR, SEND, 1500, `document.querySelector("#hdBadge").dataset.stage === "1"`),
    stamp: await moment("stamp", { ...BR, approve: true }, null, 1300, `document.querySelector("#paperBox").classList.contains("stamped")`),
    "stamp-minutes": await moment("stamp-minutes", { s: SESSION("secretary", "Test Secretary") + UI({ view: "hub", tab: "events", evPage: null }) }, `location.hash = "#doc=mn:m091126"`, 1300, `("mn:m091126" in JSON.parse(localStorage.getItem("sectreas:seen:v1") || "{}")) && !!document.querySelector("#sec .lock-stamp")`),
  };
}
for (const [motion, set] of Object.entries(runs)) for (const [k, m] of Object.entries(set)) {
  const long = m.anims.filter((a) => a.dur > 500), wrong = m.anims.filter((a) => a.props.some((p) => !ALLOWED.has(p)));
  const moved = motion !== "full" ? m.anims.filter((a) => a.props.includes("transform") && a.dur > 0) : [];
  report.motion[`${motion}:${k}`] = { animations: m.anims.length, maxMs: Math.max(0, ...m.anims.map((a) => a.dur)), cls: +m.cls.toFixed(4), over500: long, notTransformOpacity: wrong, transformUnderReduced: moved };
  const bad = long.length + wrong.length + moved.length + (m.cls > 0.01 ? 1 : 0) + (m.happened ? 0 : 1);
  report.motion[`${motion}:${k}`].happened = m.happened;
  if (bad) fail("motion", `${motion}:${k}`);
  console.log(`${bad ? "FAIL" : "ok  "} motion ${motion}:${k}  ${m.happened ? "" : "DID NOT HAPPEN, "}${m.anims.length} animations, longest ${report.motion[`${motion}:${k}`].maxMs} ms, layout shift ${m.cls.toFixed(4)}${wrong.length ? ", not transform/opacity: " + wrong.map((a) => a.props.join("+") + "@" + a.who).join("; ") : ""}${moved.length ? ", moved under reduced motion: " + moved.map((a) => a.who).join("; ") : ""}`);
}
await js(`localStorage.removeItem("sectreas:feel:v1")`);
// the stamp on a 4× slower CPU: frame times while it lands
await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
await send("Emulation.setCPUThrottlingRate", { rate: 4 });
const slow = await moment("stamp-slow", { ...BR, approve: true }, null, 1500);
await send("Emulation.setCPUThrottlingRate", { rate: 1 });
const fr = slow.frames.slice(3).sort((a, b) => a - b), p95 = fr[Math.floor(fr.length * 0.95)] || 0, worst = fr[fr.length - 1] || 0;
report.motion.throttled = { frames: fr.length, p95Ms: +p95.toFixed(1), worstMs: +worst.toFixed(1) };
if (p95 > 34) fail("motion", `stamp on a 4× slower CPU: 95th-percentile frame ${p95.toFixed(1)} ms`);
console.log(`${p95 > 34 ? "FAIL" : "ok  "} motion stamp on 4× slower CPU: ${fr.length} frames, 95th percentile ${p95.toFixed(1)} ms, worst ${worst.toFixed(1)} ms`);

/* ---------------- 3. sound ---------------- */
const snd = () => js("({starts: window.__snd.starts, ctx: window.__snd.ctx, feel: window.__feel && window.__feel.feel})");
await send("Page.navigate", { url: BASE + "/" }); await sleep(800);
await js("localStorage.clear()"); await send("Page.reload"); await sleep(1000);
let s0 = await snd();
report.sound.defaultOff = s0.feel && s0.feel.sound === false;
if (!report.sound.defaultOff) fail("sound", "sound is not off by default");
// turn it on in Profile and set the volume, then reload: both must persist
await open(SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "profile", evPage: null }));
await js(`document.querySelector("#fSound").click()`); await sleep(200);
await js(`(()=>{const v=document.querySelector("#fVol");v.value="0.55";v.dispatchEvent(new Event("input",{bubbles:true}));})()`);
await send("Page.reload"); await sleep(1000);
const s1 = await snd();
report.sound.persists = !!(s1.feel && s1.feel.sound === true && Math.abs(s1.feel.volume - 0.55) < 1e-6);
report.sound.toggleShown = await js(`!!document.querySelector("#fSound") && document.querySelector("#fSound").textContent.trim()==="On"`);
if (!report.sound.persists || !report.sound.toggleShown) fail("sound", "the sound setting or volume did not persist");
// sound on, no gesture yet: the finished moment must stay silent
await open(BR.s, BR.a); await js(APPROVE + UI({ view: "flow" }) + HOLD); await send("Page.reload"); await sleep(1500);
const noGesture = (await snd()).starts;
// a gesture, then the same moment again: it plays
const tap = async () => { for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: 5, y: 5, button: "left", clickCount: 1 }); };
await tap(); await js(`dispatchEvent(new CustomEvent("doc:approved-shown",{detail:{key:"check:1",at:1}}))`); await sleep(900);
const afterGesture = (await snd()).starts;
// the tab hidden: silent
await js(`Object.defineProperty(document,"hidden",{configurable:true,get:()=>true});dispatchEvent(new CustomEvent("doc:approved-shown",{detail:{key:"check:2",at:2}}))`); await sleep(900);
const whenHidden = (await snd()).starts - afterGesture;
await js(`delete document.hidden`);
// sound off again: silent
await js(`localStorage.setItem("sectreas:feel:v1", JSON.stringify(Object.assign(JSON.parse(localStorage.getItem("sectreas:feel:v1")), {sound:false})))`);
await send("Page.reload"); await sleep(1200); await tap();
const before = (await snd()).starts;
await js(`dispatchEvent(new CustomEvent("doc:approved-shown",{detail:{key:"check:3",at:3}}))`); await sleep(900);
const whenOff = (await snd()).starts - before;
Object.assign(report.sound, { beforeGesture: noGesture, afterGesture, whenHidden, whenOff });
if (noGesture) fail("sound", "a sound played before any gesture");
if (!afterGesture) fail("sound", "the approve sound did not play after a gesture with sound on");
if (whenHidden) fail("sound", "a sound played while the tab was hidden");
if (whenOff) fail("sound", "a sound played with sound off");
// every sound names its visual twin, and the license file is there
const feelSrc = readFileSync(join(ROOT, "src/feel.js"), "utf8");
const names = [...feelSrc.matchAll(/^\s{2}(\w+): \[[\d.]+,/gm)].map((m) => m[1]);
const noTwin = names.filter((n) => !new RegExp(`^\\s{2}${n}: \\[.*twin:`, "m").test(feelSrc));
const lens = [...feelSrc.matchAll(/^\s{2}\w+: \[([\d.]+),/gm)].map((m) => +m[1]);
report.sound.sounds = names; report.sound.longestSec = Math.max(...lens); report.sound.missingTwin = noTwin;
report.sound.license = existsSync(join(ROOT, "docs/design/SOUNDS.md"));
if (noTwin.length) fail("sound", `no visual twin named for ${noTwin.join(", ")}`);
if (Math.max(...lens) > 0.5) fail("sound", "a sound is longer than half a second");
if (!report.sound.license) fail("sound", "docs/design/SOUNDS.md is missing");
const okS = !fails.some((f) => f.startsWith("sound"));
console.log(`${okS ? "ok  " : "FAIL"} sound  off by default=${report.sound.defaultOff}, persists=${report.sound.persists}, plays before gesture=${noGesture}, after gesture=${afterGesture}, hidden=${whenHidden}, off=${whenOff}, ${names.length} sounds ≤ ${report.sound.longestSec}s, twins named=${!noTwin.length}, license=${report.sound.license}`);

/* ---------------- done ---------------- */
report.consoleErrors = [...new Set(consoleErrors)];
if (report.consoleErrors.length) fail("console", report.consoleErrors.length + " errors");
report.fails = fails;
writeFileSync(join(OUT, "report.json"), JSON.stringify(report, null, 2));
console.log(`\n${fails.length ? fails.length + " failed: " + fails.join(" | ") : "All checks passed."}\nConsole errors: ${report.consoleErrors.length}. Screenshots and report.json: ${OUT}`);
ws.close(); br.kill(); try { rmSync(prof, { recursive: true, force: true }); } catch {}
process.exit(fails.length ? 1 : 0);
