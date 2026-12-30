// Checks for every screen of the hub (Stage 1: Events, Inbox, the Budget Request and its finished moment;
// Stage 2: sign in, the event page, Budget Tracker, Settings, Templates and guides, the Liquidation Report,
// the review screen, Minutes, Meeting mode and Certificates).
//   node scripts/hub-check.mjs [baseUrl] [outDir] [--stage 1|2]   (default http://localhost:5173, ./.ui-check, every screen)
// Runs Chrome, Brave or Chromium in headless mode over the DevTools protocol with a throwaway profile:
// the app starts from its own sample data, nothing on your browser changes, and nothing is installed.
// Exits 1 if any check fails. Screenshots and report.json go to outDir.
//
// What it checks
//   screens  at 375, 1280 and 1440 px (computers draw the app at 90%): sideways overflow, buttons off screen, buttons still covered after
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
import * as zlibMod from "node:zlib";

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
  for (let i = 0; i < 6 && document.querySelector("#hdBadge")?.dataset.stage !== "1"; i++) { document.querySelector('[data-to="review"]')?.click(); ${wait(400)} document.querySelector("#submitBtn")?.click(); ${wait(450)} document.querySelector("#sendConfirm")?.click(); ${wait(500)} }
  if (document.querySelector("#hdBadge")?.dataset.stage !== "1") throw new Error("the sample budget request could not be sent");
  document.querySelector("#homeBtn")?.click(); ${wait(500)} })()`;
// a busy desk: besides the sent budget request, three liquidation reports are out at different desks
const BUSY = `(()=>{const k="sectreas:treasurer:v1",d=JSON.parse(localStorage.getItem(k)),now=Date.now(),day=864e5;
  const out=(id,stage,ago)=>{const r=d.LRS[id];if(!r)return;r.stage=stage;r.submitted=new Date(now-ago*day).toISOString();r.log=[{to:1,at:now-ago*day,by:"Test Officer",role:"treasurer"}];
    if(stage>=2)r.log.push({to:2,at:now-(ago-1)*day,by:"Test Chair",role:"president"});if(stage>=3)r.log.push({to:3,at:now-(ago-2)*day,by:"Test Adviser",role:"adviser"});};
  out("cid",2,4);out("ga",3,6);out("booth",1,1);localStorage.setItem(k,JSON.stringify(d));})();`;
const SCREENS = [
  { name: "events", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events", evPage: null }) },
  { name: "events-grid", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events", evPage: null, evView: "grid" }) },
  { name: "inbox", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "inbox", evPage: null }) },
  { name: "inbox-chair", setup: SESSION("president", "Test Chair") + UI({ view: "hub", tab: "inbox", evPage: null }) },
  { name: "document", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events" }), after: `location.hash = "#doc=br:hack"` },
  { name: "document-budget", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events" }), after: `location.hash = "#doc=br:hack"`, act: `document.querySelector('[data-to="items"]')?.click()` },
  // busy: the Treasurer sends the sample budget request, then each inbox is looked at
  { name: "inbox-busy", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events" }), after: SENT, then: BUSY + SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "inbox", evPage: null }) + HOLD },
  { name: "inbox-chair-busy", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events" }), after: SENT, then: SESSION("president", "Test Chair") + UI({ view: "hub", tab: "inbox", evPage: null }) },
  // waiting on you: the Chair returns it with a note; the Treasurer's Events page shows it under "Waiting on you"
  { name: "events-returned", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events" }), after: SENT,
    then2: `(()=>{const k="sectreas:treasurer:v1",d=JSON.parse(localStorage.getItem(k));d.S.stage=0;d.S.submitted=null;d.S.step="review";(d.S.log||(d.S.log=[])).push({to:0,at:Date.now(),by:"Test Chair",role:"president",note:"Returned: Please add the quotation for the lunches."});localStorage.setItem(k,JSON.stringify(d));})()`,
    then3: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events", evPage: null }), expect: "Waiting on you" },
].map((s) => ({ ...s, stage: 1 })).concat([
  { name: "signin", setup: `localStorage.removeItem("sectreas:session:v1");` },
  { name: "signin-waiting", setup: `localStorage.removeItem("sectreas:session:v1");`, act: `document.querySelector("#wtShow")?.click()`, expect: "Waiting for confirmation" },
  { name: "email-preview", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events" }), after: SENT, then: SESSION("president", "Test Chair") + UI({ view: "hub", tab: "inbox" }), act: `document.querySelector("[data-mail]")?.click()`, expect: "Waiting for your signature" },
  // the sidebar's logo: opened as a drawer on phones, and collapsed to its rail on computers (Sean, Dec 21: logo on dark)
  { name: "sidebar-open", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events", evPage: null, sideMin: false }), act: `document.querySelector("#menuBtn")?.click()` },
  { name: "sidebar-collapsed", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events", evPage: null, sideMin: true }) },
  { name: "event-page", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events", evPage: "cid" }) },
  { name: "tracker", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "tracker", tkView: "glance", evPage: null }) },
  { name: "tracker-sheet", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "tracker", tkView: "sheet", evPage: null }) },
  { name: "requests", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "br", evPage: null }) },
  { name: "liquidation-list", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events", evPage: null }), act: `document.querySelector('#side [data-tool="lr"]')?.click()` },
  { name: "phone-documents", setup: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events", evPage: null }), act: `[...document.querySelectorAll("#tbDocs")].find((b) => b.offsetParent)?.click()` },
  { name: "certs-list-treasurer-as-secretary", setup: SESSION("treasurer", "Test Officer") + UI({ view: "cert", tab: "events", lens: "secretary", evPage: null }) },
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
// one type system: every piece of interface text is Inter, weight 400/500/700, at a step of the scale
// (printed pages keep the chapter's formats: Arial for budget papers, Libre Baskerville for certificates)
// the logos (Sean, Dec 21): only logo-on-dark.svg / logo-on-light.svg; nothing on or behind them (background, border, shadow,
// outline, filter, backdrop, blend, mask, opacity), on the image or its wrapper or anything around it that would recolour it
const LOGO_FILES = { dark: "/assets/logo-on-dark.svg", light: "/assets/logo-on-light.svg" };
const LOGOCHK = String.raw`(() => {
  const FILES = ${JSON.stringify(LOGO_FILES)};
  const imgs = [...document.querySelectorAll("img")].filter((i) => { const src = i.getAttribute("src") || ""; return i.dataset.logo || (!/^(data|blob):/.test(src) && /auf-(acm|ccs)|logo/i.test(src)); });
  const bad = [], files = new Set(), dark = [];
  const clear = (s) => /rgba\(.*,\s*0\)|transparent/.test(s.backgroundColor) && s.backgroundImage === "none";
  for (const i of imgs) {
    const src = (i.getAttribute("src") || "").split("#")[0]; files.add(src);
    if (!Object.values(FILES).includes(src)) bad.push("another file: " + src);
    if (i.dataset.logo && FILES[i.dataset.logo] !== src) bad.push(i.dataset.logo + " logo drawn from " + src);
    for (const el of [i, i.closest(".logos")].filter(Boolean)) { const s = getComputedStyle(el), who = el === i ? "the logo" : "its wrapper";
      if (!clear(s)) bad.push("a background on " + who + ": " + s.backgroundColor + " " + s.backgroundImage.slice(0, 40));
      if (["Top", "Right", "Bottom", "Left"].some((k) => parseFloat(s["border" + k + "Width"]) > 0 && s["border" + k + "Style"] !== "none")) bad.push("a border on " + who);
      if (s.boxShadow !== "none") bad.push("a box-shadow on " + who + ": " + s.boxShadow);
      if (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0 && document.activeElement !== el) bad.push("an outline on " + who);
      if (s.backdropFilter && s.backdropFilter !== "none") bad.push("a backdrop-filter on " + who);
      if (+s.opacity < 1) bad.push("opacity " + s.opacity + " on " + who); }
    for (let e = i; e && e !== document.documentElement; e = e.parentElement) { const s = getComputedStyle(e);
      if (s.filter !== "none") { bad.push((e === i ? "a filter on the logo: " : "a filter around the logo (" + (e.id || e.className) + "): ") + s.filter); break; }
      if (s.mixBlendMode !== "normal") { bad.push("blend " + s.mixBlendMode + " on " + (e.id || e.className)); break; }
      if (s.maskImage && s.maskImage !== "none" || s.webkitMaskImage && s.webkitMaskImage !== "none") { bad.push("a mask on " + (e.id || e.className)); break; } }
    const r = i.getBoundingClientRect();
    // measured only when it is on screen and on top (a closed phone drawer is off screen; a review sheet's scrim covers the sidebar)
    const top = r.width > 2 && r.height > 2 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === i;
    if (i.dataset.logo === "dark" && top) dark.push({ x: r.left, y: r.top, width: r.width, height: r.height });
  }
  return { n: imgs.length, files: [...files], bad: [...new Set(bad)], dark };
})()`;
// what is actually behind a dark-surface logo: the screen under it with the logos hidden, every pixel against the file's colours
const DARK_FILLS = [...readFileSync(join(ROOT, "public" + LOGO_FILES.dark), "utf8").matchAll(/fill="(#[0-9a-fA-F]{6})"/g)].map((m) => m[1]).filter((c, k, a) => a.indexOf(c) === k);
function pngPixels(buf) { // a small PNG reader for Chromium's screenshots: 8-bit RGB or RGBA, not interlaced
  const { inflateSync } = zlibMod; let p = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (p < buf.length) { const len = buf.readUInt32BE(p), type = buf.toString("ascii", p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len);
    if (type === "IHDR") { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; } else if (type === "IDAT") idat.push(d); else if (type === "IEND") break; p += 12 + len; }
  const bpp = ct === 6 ? 4 : 3, raw = inflateSync(Buffer.concat(idat)), stride = w * bpp, out = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) { const f = raw[y * (stride + 1)], src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) { const a = x >= bpp ? out[y * stride + x - bpp] : 0, b = y ? out[(y - 1) * stride + x] : 0, c = x >= bpp && y ? out[(y - 1) * stride + x - bpp] : 0;
      const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c), pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      out[y * stride + x] = (src[x] + [0, a, b, (a + b) >> 1, pr][f]) & 255; } }
  return { w, h, bpp, px: out };
}
const lumOf = (r, g, b) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
async function darkContrast(rects) {
  if (!rects.length) return null;
  await js(`document.querySelectorAll('img[data-logo]').forEach((i) => i.style.setProperty("visibility", "hidden", "important"))`); await sleep(60);
  let worst = Infinity, at = "";
  for (const r of rects) {
    const shot = await send("Page.captureScreenshot", { format: "png", clip: { ...r, scale: 1 } }), { w, h, bpp, px } = pngPixels(Buffer.from(shot.data, "base64"));
    for (const c of DARK_FILLS) { const L = lumOf(parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16));
      for (let k = 0; k < w * h; k++) { const o = k * bpp, B = lumOf(px[o], px[o + 1], px[o + 2]), cr = (Math.max(L, B) + 0.05) / (Math.min(L, B) + 0.05);
        if (cr < worst) { worst = cr; at = `${c} on rgb(${px[o]}, ${px[o + 1]}, ${px[o + 2]})`; } } }
  }
  await js(`document.querySelectorAll('img[data-logo]').forEach((i) => i.style.removeProperty("visibility"))`);
  return { worst: Math.round(worst * 100) / 100, at };
}
const TYPE = String.raw`(() => {
  const root = getComputedStyle(document.documentElement), rem = parseFloat(root.fontSize), px = (v) => (/rem\s*$/.test(v) ? parseFloat(v) * rem : parseFloat(v)); // the kit's sizes are in rem
  const fixed = ["--fs-xs", "--fs-sm", "--fs-body", "--fs-md", "--fs-lg", "--fs-xl"].map((k) => px(root.getPropertyValue(k)));
  const okSize = (v) => fixed.some((f) => Math.abs(f - v) < 0.06) || (v >= 35.9 && v <= 52.1) || (v >= 47.9 && v <= 99.1);
  const bad = { family: [], weight: [], size: [] }, seen = new Set();
  const DOC = ".paper,.pg,.mpg,.mpaper,#printArea,.c-in,.cert-page,[aria-hidden=true]";
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.nodeValue.trim() ? 1 : 2) });
  for (let n; (n = tw.nextNode());) {
    const el = n.parentElement; if (!el || seen.has(el) || el.closest(DOC) || el.closest("script,style,noscript,title,.sr")) continue; seen.add(el); // screen-reader-only text is never seen
    const s = getComputedStyle(el); if (s.display === "none" || s.visibility === "hidden") continue;
    const r = el.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) continue;
    const name = el.tagName.toLowerCase() + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/)[0] : "") + " '" + n.nodeValue.trim().slice(0, 24) + "'";
    const fam = s.fontFamily.split(",")[0].trim().replace(/["']/g, "");
    if (!/^(Inter|Inter Fallback)$/.test(fam) && !(el.closest("svg") && /^S$/.test(fam))) bad.family.push(name + " " + fam);
    if (!["400", "500", "700"].includes(s.fontWeight)) bad.weight.push(name + " " + s.fontWeight);
    if (!okSize(px(s.fontSize))) bad.size.push(name + " " + s.fontSize);
  }
  // text drawn inside interface SVGs must name Inter too
  document.querySelectorAll("svg text").forEach((t) => { if (t.closest(DOC)) return; const f = (t.getAttribute("font-family") || getComputedStyle(t).fontFamily).split(",")[0].replace(/["']/g, "").trim(); if (!/^(Inter|S)$/.test(f)) bad.family.push("svg text " + f); });
  for (const k in bad) bad[k] = [...new Set(bad[k])];
  return bad;
})()`;
// glass belongs to three controls only: (a) the document dock, (b) the Events switches, (c) the phone slip
const GLASS = String.raw`(() => {
  const ok = '#dock.glass, .seg.glass[aria-label="View"], .seg.glass[aria-label="Work as"], .slip.glass';
  const all = [...document.querySelectorAll(".glass")], vis = all.filter((g) => { const r = g.getBoundingClientRect(), s = getComputedStyle(g); return r.width && r.height && r.bottom > 0 && r.top < innerHeight && s.visibility !== "hidden" && +s.opacity > 0 && !g.closest("[hidden]"); });
  const name = (g) => g.tagName.toLowerCase() + (g.id ? "#" + g.id : "") + "." + [...g.classList].join(".");
  // tune() measures each surface's worst label against what is behind it; refraction plays no part in that number
  return { onScreen: vis.length, stray: all.filter((g) => !g.matches(ok)).map(name), nested: all.filter((g) => g.parentElement?.closest(".glass")).map(name),
    illegible: vis.filter((g) => g.dataset.worst && +g.dataset.worst < 4.5).map((g) => name(g) + " " + g.dataset.worst) };
})()`;
// a word whose letters sit on more than one line was split mid-word
const BROKEN = `(()=>{const bad=[];document.querySelectorAll(".lnm .nm,.evg-t .nm,.ibt .nm").forEach((el)=>{for(const t of el.childNodes){if(t.nodeType!==3)continue;const re=/\\S+/g;let m;while((m=re.exec(t.data))){const r=document.createRange();r.setStart(t,m.index);r.setEnd(t,m.index+m[0].length);const tops=new Set([...r.getClientRects()].filter((x)=>x.width>0).map((x)=>Math.round(x.top)));if(tops.size>1)bad.push(m[0]);}}});return [...new Set(bad)];})()`;
const WIDTHS = [[375, 812, true], [1280, 800, false], [1440, 900, false]];

/* ---------------- 1. screens ---------------- */
const SCAN = String.raw`(async () => {
  const out = { overflowX: false, offscreen: [], truncated: [], covered: [], small: [], contrast: [] };
  const W = innerWidth, H = innerHeight;
  out.overflowX = document.documentElement.scrollWidth > W + 1;
  // on a computer the app's stage is drawn at 99% (like browser zoom); targets are measured in the app's own px, as the
  // 44 px rule counts CSS px, and the screen size is noted in the report
  const dev = document.querySelector("#device"), Z = dev ? (dev.getBoundingClientRect().width / dev.offsetWidth || 1) : 1; out.scale = Math.round(Z * 100) / 100;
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
  const modal = document.querySelector("dialog[open]") || [...document.querySelectorAll('[role=dialog][aria-modal=true]')].find((d) => !d.hidden && getComputedStyle(d).display !== "none" && d.getBoundingClientRect().width > W * 0.8);
  const scope = modal || document;
  const label = (el) => (el.id ? "#" + el.id : el.tagName.toLowerCase() + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "")) + " '" + (el.innerText || el.value || el.getAttribute("aria-label") || "").trim().slice(0, 40).replace(/\s+/g, " ") + "'";
  const inScroller = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll)/.test(s.overflowX) && p.scrollWidth > p.clientWidth) return true; } return false; };
  const drawerOpen = !!document.querySelector(".side-scrim:not([hidden])") && innerWidth < 960;
  const covered = (el) => { const r = el.getBoundingClientRect(); if (r.top < 0 || r.bottom > H || r.left < 0 || r.right > W) return null; const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (t && drawerOpen && t.closest("#side,.side-scrim") && !el.closest("#side")) return null; /* the open phone drawer is meant to cover the page */ return t && t !== el && !el.contains(t) && !t.contains(el) ? t : null; };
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
    if (lab && lr.width / Z >= 43.5 && lr.height / Z >= 43.5) continue;
    if (!inline && (r.width / Z < 43.5 || r.height / Z < 43.5)) out.small.push(label(el) + " " + Math.round(r.width) + "x" + Math.round(r.height));
  }
  scope.querySelectorAll("*").forEach((el) => { const s = getComputedStyle(el); if (s.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1 && vis(el)) out.truncated.push(label(el)); });
  scrollTo(0, 0); document.querySelectorAll("#hub,#app,.main").forEach((m) => (m.scrollTop = 0));
  // contrast: text colour on the composited background colours up the tree; images count as the light sky
  const rgba = (c) => { const m = c.match(/[\d.]+/g); return m ? [+m[0], +m[1], +m[2], m[3] == null ? 1 : +m[3]] : [0, 0, 0, 0]; };
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const over = (top, base) => { const a = top[3]; return [top[0] * a + base[0] * (1 - a), top[1] * a + base[1] * (1 - a), top[2] * a + base[2] * (1 - a), 1]; };
  const SKY = [203, 226, 247, 1];
  const bgOf = (el) => { const st = []; for (let p = el; p; p = p.parentElement) { const lens = p.matches('.k-seg [aria-checked="true"]') && p.parentElement.querySelector(".k-lens"); /* the chosen option stands on the lens beside it */ const c = rgba(getComputedStyle(lens || p).backgroundColor); if (c[3] > 0) st.push(c); if (c[3] >= 1) break; } let b = SKY; for (const c of st.reverse()) b = over(c, b); return b; };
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
    console.log(`${n ? "FAIL" : "ok  "} screen ${sc.name}@${w}  overflow=${r.overflowX} offscreen=${r.offscreen.length} covered=${r.covered.length} small=${r.small.length} contrast=${r.contrast.length} truncated=${r.truncated.length}${r.scale !== 1 ? ` drawn at ${r.scale * 100}%` : ""}`);
    const gl = await js(GLASS), gn = gl.stray.length + gl.nested.length + (gl.onScreen > 3 ? 1 : 0) + gl.illegible.length;
    report.screens[`${sc.name}@${w}`].glass = gl;
    if (gn) fail("glass", `${sc.name}@${w}: ${JSON.stringify(gl)}`);
    if (gl.onScreen || gn) console.log(`${gn ? "FAIL" : "ok  "} glass ${sc.name}@${w}: ${gl.onScreen} on screen (max 3), outside (a)(b)(c) ${gl.stray.length}, nested ${gl.nested.length}, labels under 4.5:1 ${gl.illegible.length}`);
    // the logos: one file each, never recoloured (no filter, blend or mask on the logo or anything around it), on a white plate (Sean, Dec 21)
    const lg = await js(LOGOCHK), ct = await darkContrast(lg.dark), low = ct && ct.worst < 4.5;
    report.screens[`${sc.name}@${w}`].logo = { ...lg, contrast: ct };
    if (lg.bad.length || low) fail("logo", `${sc.name}@${w}: ${JSON.stringify({ bad: lg.bad, contrast: ct })}`);
    if (lg.n) console.log(`${lg.bad.length || low ? "FAIL" : "ok  "} logo ${sc.name}@${w}: ${lg.n} from ${lg.files.map((f) => f.split("/").pop()).join(", ")}${lg.bad.length ? ", " + lg.bad.slice(0, 3).join("; ") : ", nothing on or behind them"}${ct ? `; on the sidebar, worst ${ct.worst}:1 (${ct.at})` : ""}`);
    const ty = await js(TYPE), tn = ty.family.length + ty.weight.length + ty.size.length;
    report.screens[`${sc.name}@${w}`].type = ty;
    if (tn) fail("type", `${sc.name}@${w}: ${tn} off the type system (see report.json)`);
    console.log(`${tn ? "FAIL" : "ok  "} type ${sc.name}@${w}: family ${ty.family.length}, weight ${ty.weight.length}, size ${ty.size.length}${tn ? " e.g. " + [...ty.family, ...ty.weight, ...ty.size].slice(0, 3).join("; ") : ""}`);
    // event names wrap between words only: "Hackathon" must never split across lines
    if (/^events/.test(sc.name)) {
      const broken = await js(BROKEN);
      report.screens[`${sc.name}@${w}`].brokenWords = broken;
      if (broken.length) fail("screens", `${sc.name}@${w}: words split across lines: ${broken.join(", ")}`);
      console.log(`${broken.length ? "FAIL" : "ok  "} words ${sc.name}@${w}: ${broken.length ? "split: " + broken.join(", ") : "no name splits mid-word"}`);
    }
    if (sc.name === "events") {
      const text = await js("document.body.innerText");
      const bad = ["never sent", "was due", "Needs you"].filter((t) => text.toLowerCase().includes(t.toLowerCase()));
      const seeded = ["Chapter Hackathon 2026", "Night Code Sprint"].every((t) => text.includes(t));
      report.alerts[`events@${w}`] = { seeded, found: bad };
      if (!seeded) fail("alerts", `the sample events with the never-sent and late documents are missing at ${w}`);
      if (bad.length) fail("alerts", `found ${bad.join(", ")} at ${w}`);
      console.log(`${bad.length || !seeded ? "FAIL" : "ok  "} alerts@${w}: sample never-sent and late events shown, alert text ${bad.length ? "found: " + bad.join(", ") : "absent"}`);
    }
  }
}
await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await send("Emulation.setTouchEmulationEnabled", { enabled: false });

{ // the source: no interface font but Inter (Arial for budget papers and Libre Baskerville for certificates are the printed formats)
  const { readdirSync } = await import("node:fs");
  const files = [join(ROOT, "index.html"), ...readdirSync(join(ROOT, "src")).filter((f) => /\.(css|js)$/.test(f)).map((f) => join(ROOT, "src", f))];
  const other = files.flatMap((f) => [...readFileSync(f, "utf8").matchAll(/Montserrat|IBM Plex|Bricolage|Familjen|Unbounded|Newsreader|Geist/g)].map(() => f.split("/").pop()));
  report.typeSource = [...new Set(other)];
  if (other.length) fail("type", "another font family is named in " + report.typeSource.join(", "));
  console.log(`${other.length ? "FAIL" : "ok  "} type source: ${other.length ? "other families named in " + report.typeSource.join(", ") : "Inter only in the interface code"}`);
}

{ // no cyan in the interface (Sean, round 4): the letterhead's own bars on the printed paper are the chapter's format (styles.css --doc-*)
  const { readdirSync } = await import("node:fs");
  const css = readdirSync(join(ROOT, "src")).filter((f) => f.endsWith(".css")).flatMap((f) => readFileSync(join(ROOT, "src", f), "utf8").split("\n").map((l, i) => [f, i + 1, l]));
  const cyan = css.filter(([, , l]) => /#(00B4D8|5CE1E6|0CC0DF|1F7A75)\b|--b-cyan/i.test(l) && !/--doc-|var\(--doc-cyan\)/.test(l)).map(([f, i]) => `${f}:${i}`);
  report.cyan = cyan;
  if (cyan.length) fail("colour", "cyan in the interface: " + cyan.join(", "));
  console.log(`${cyan.length ? "FAIL" : "ok  "} colour: ${cyan.length ? "cyan at " + cyan.join(", ") : "no cyan in the interface"}`);
}

/* ---------------- 1b. features that must never disappear ---------------- */
// Events keeps both views: a List / Grid switch that works and is remembered across a reload (no HOLD here: the app saves its own choice)
if (!STAGE || STAGE === 1) {
  await send("Page.navigate", { url: BASE + "/" }); await sleep(300);
  await js(FRESH + SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events", evPage: null })); await send("Page.reload"); await sleep(1200);
  const sw = await js(`(()=>{const g=document.querySelector('#evView [data-evview="grid"]'),l=document.querySelector('#evView [data-evview="list"]');return {grid:!!g,list:!!l}})()`);
  await js(`document.querySelector('#evView [data-evview="grid"]')?.click()`); await sleep(400);
  const gridShown = await js(`!!document.querySelector(".evg-list .evg")`);
  await send("Page.reload"); await sleep(1200);
  const remembered = await js(`!!document.querySelector(".evg-list .evg") && document.querySelector('#evView [data-evview="grid"]')?.getAttribute("aria-checked")==="true"`);
  await js(`document.querySelector('#evView [data-evview="list"]')?.click()`); await sleep(400);
  const listBack = await js(`!!document.querySelector(".lrows .lgo")`);
  report.features = { viewSwitch: sw, gridShown, remembered, listBack };
  const ok = sw.grid && sw.list && gridShown && remembered && listBack;
  if (!ok) fail("features", `the Events view switch is missing or broken: ${JSON.stringify(report.features)}`);
  console.log(`${ok ? "ok  " : "FAIL"} features Events view switch: List and Grid present=${sw.list && sw.grid}, grid shows cards=${gridShown}, remembered after reload=${remembered}, list comes back=${listBack}`);
}

/* ---------------- 1c. glass: the three controls work ---------------- */
if (!STAGE || STAGE === 1) {
  const BRc = { s: SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events" }), a: `location.hash = "#doc=br:hack"` };
  // (a) Send asks first: the pill splits into Cancel / Send; Cancel merges it back; nothing is sent
  await open(BRc.s, BRc.a); await js(`document.querySelector('[data-to="review"]')?.click()`); await sleep(700);
  await js(`document.querySelector("#submitBtn")?.click()`); await sleep(600);
  const asked = await js(`({ pair: !document.querySelector(".g-pair").inert, focus: document.activeElement?.id, stage: document.querySelector("#hdBadge")?.dataset.stage })`);
  await js(`document.querySelector("#sendCancel")?.click()`); await sleep(600);
  const back = await js(`({ one: !document.querySelector(".g-one").inert, focus: document.activeElement?.id, stage: document.querySelector("#hdBadge")?.dataset.stage })`);
  // refraction off: every label must still pass (legibility never depends on Chromium's refraction)
  const noRefr = await js(`(async () => { document.documentElement.classList.remove("g-refract"); await new Promise((r) => setTimeout(r, 120)); const d = document.querySelector("#dock"); return { tint: d.dataset.tint, worst: +d.dataset.worst }; })()`);
  const okA = asked.pair && asked.focus === "sendCancel" && asked.stage === "0" && back.one && back.focus === "submitBtn" && back.stage === "0" && noRefr.worst >= 4.5;
  report.glass = { confirm: { asked, back, noRefraction: noRefr } };
  if (!okA) fail("glass", `the Send confirm step: ${JSON.stringify(report.glass.confirm)}`);
  console.log(`${okA ? "ok  " : "FAIL"} glass (a) Send asks first: Cancel / Send shown=${asked.pair}, focus=${asked.focus}, Cancel restores=${back.one}, nothing sent=${back.stage === "0"}, labels without refraction ≥ ${noRefr.worst}:1`);
  // (c) phones: the slip folds and unfolds; frame times on a 4× slower CPU, three runs each (the first run warms up)
  await send("Emulation.setDeviceMetricsOverride", { width: 375, height: 812, deviceScaleFactor: 1, mobile: true });
  await open(BRc.s, BRc.a); await sleep(400);
  const slipOn = await js(`!!document.querySelector("#gSlip.on .slip.glass")`);
  await send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const MEAS = (open) => `new Promise((res) => { const g = document.querySelector("#gSlip .g-grab"); const d = []; let last = performance.now(); const t0 = last;
    g.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientY: 500, pointerId: 1 })); g.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientY: 500, pointerId: 1 }));
    (function f(n) { d.push(n - last); last = n; if (n - t0 < 440) requestAnimationFrame(f); else { d.shift(); res({ expanded: g.getAttribute("aria-expanded"), frames: d.length, slow: d.filter((x) => x > 20).length, worst: +Math.max(...d).toFixed(1) }); } })(last); })`;
  const runs = [];
  for (let i = 0; i < 3; i++) { runs.push(["unfold", await js(MEAS(true))]); await sleep(300); runs.push(["fold", await js(MEAS(false))]); await sleep(300); }
  await send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  const after = runs.slice(2), okC = slipOn && runs.every(([k, r], i) => r.expanded === String(k === "unfold")) && after.every(([, r]) => r.slow <= 1);
  report.glass.slip = { slipOn, runs };
  if (!okC) fail("glass", `the phone slip: ${JSON.stringify(report.glass.slip)}`);
  console.log(`${okC ? "ok  " : "FAIL"} glass (c) phone slip on=${slipOn}; 4× CPU slow frames per morph (first run, then the rest): ${runs.map(([k, r]) => k + " " + r.slow).join(", ")}; worst ${Math.max(...runs.map(([, r]) => r.worst))} ms`);
}
/* ---------------- 1d. 3D: opening a document on a 4× slower CPU (three runs; the first warms up) ---------------- */
if (!STAGE || STAGE === 1) {
  await open(SESSION("treasurer", "Test Officer") + UI({ view: "hub", tab: "events", evPage: null }));
  await send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const OPEN = `new Promise((res) => { const d = []; let last = performance.now(); const t0 = last; location.hash = "#doc=br:hack";
    (function f(n) { d.push(n - last); last = n; if (n - t0 < 600) requestAnimationFrame(f); else { d.shift(); res({ view: document.querySelector("#device").dataset.view, cover: true, frames: d.length, slow: d.filter((x) => x > 20).length, worst: +Math.max(...d).toFixed(1) }); } })(last); })`;
  const CLOSE = `(async () => { document.querySelector("[data-close-flow]")?.click(); await new Promise((r) => setTimeout(r, 500)); location.hash = ""; await new Promise((r) => setTimeout(r, 300)); return document.querySelector("#device").dataset.view; })()`;
  const opens = []; for (let i = 0; i < 3; i++) { opens.push(await js(OPEN)); await sleep(300); await js(CLOSE); await sleep(300); }
  await send("Emulation.setCPUThrottlingRate", { rate: 1 });
  const ok3 = opens.every((o) => o.view === "flow") && opens.slice(1).every((o) => o.slow <= 1);
  report.depth = { open: opens };
  if (!ok3) fail("3d", `opening a document on a 4× slower CPU: ${JSON.stringify(opens)}`);
  console.log(`${ok3 ? "ok  " : "FAIL"} 3D open a document, 4× CPU: slow frames ${opens.map((o) => o.slow).join(" / ")} (first run warms up), worst ${Math.max(...opens.map((o) => o.worst))} ms`);
}
{ // the source: .glass is written only for (a), (b) and (c)
  const { readdirSync } = await import("node:fs");
  const files = [join(ROOT, "index.html"), ...readdirSync(join(ROOT, "src")).filter((f) => f.endsWith(".js")).map((f) => join(ROOT, "src", f))];
  const hits = files.flatMap((f) => readFileSync(f, "utf8").split("\n").flatMap((l, i) => [...l.matchAll(/class="([^"]*)"/g)].filter((m) => /(^|\s)glass(\s|$)/.test(m[1])).map((m) => [f.split("/").pop() + ":" + (i + 1), m[1], l])));
  const bad = hits.filter(([, c, l]) => !(/\bseg\b/.test(c) || /\bslip\b/.test(c) || (/\bdock\b/.test(c) && /id="dock"/.test(l)))).map(([w, c]) => `${w} "${c}"`);
  report.glassSource = { uses: hits.map(([w]) => w), bad };
  if (bad.length) fail("glass", "glass outside (a)(b)(c): " + bad.join(", "));
  console.log(`${bad.length ? "FAIL" : "ok  "} glass source: ${hits.length} uses, all in (a) the dock, (b) the switches, (c) the slip${bad.length ? "; outside: " + bad.join(", ") : ""}`);
}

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
const SEND = `document.querySelector('[data-to="review"]')?.click();setTimeout(()=>document.querySelector("#submitBtn")?.click(),300);setTimeout(()=>document.querySelector("#sendConfirm")?.click(),800)`;
const runs = {};
// "reduced" is the device's setting; "profile-reduced" is the hub's own choice in Settings, with the device set to full motion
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
  // the limit was 0.01 at 90%; at 99% the same movement covers 1.1 x 1.1 as much of the screen
  const bad = long.length + wrong.length + moved.length + (m.cls > 0.0121 ? 1 : 0) + (m.happened ? 0 : 1);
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
// turn it on in Settings and set the volume, then reload: both must persist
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
