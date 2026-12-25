// The fit check (round 4 · C): everything shown is valuable, so nothing may be cut off, overlap or step off the tokens.
// It measures glyph rectangles (Range.getClientRects), not element boxes, and fails on:
//   a) text overlapping text from a different element     b) text escaping or clipped by its own box (spill), ellipsis or line-clamp
//   c) a control overlapping another control or text      d) text under 12 px (at the default font size)
//   e) an element crossing its parent's edge              f) sideways page scroll
//   g) a control under 44 × 44 px                         h) a font family, size, weight, radius, gap or padding off the tokens
//   i) a word split across two lines
// Runs on the kit page and the C mockups (everyday and worst-case data) at 320, 375, 768, 1280, 1440 and 1920 px, at 200% zoom,
// with a larger browser font size, and with the WCAG text-spacing overrides (line height 1.5, letter spacing 0.12em).
// Usage: node scripts/fit-check.mjs [baseUrl] [--app] [--shots]
//   --app    also measure the app's main screens; reported, not failed (the app predates the kit; it moves onto it when built)
//   --shots  save full-page screenshots at 375, 768, 1280 and 1440 to prototypes/directions-v2/shots/fit-*.jpg
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ARGS = process.argv.slice(2), BASE = (ARGS.find((a) => !a.startsWith("--")) || "http://localhost:5173").replace(/\/$/, "");
const APP = ARGS.includes("--app"), SHOTS = ARGS.includes("--shots"), ONLY = (ARGS.find((a) => a.startsWith("--only=")) || "").slice(7); // --only=app runs just the labels that contain it
const OUT = join(ROOT, ".ui-check"); mkdirSync(OUT, { recursive: true });
const SHOTDIR = join(ROOT, "prototypes/directions-v2/shots"); if (SHOTS) mkdirSync(SHOTDIR, { recursive: true });
const BIN = process.env.CHROME || ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser", "/Applications/Chromium.app/Contents/MacOS/Chromium", "/usr/bin/google-chrome", "/usr/bin/chromium"].find(existsSync);
if (!BIN) { console.error("No Chromium browser found. Set CHROME=/path/to/chrome"); process.exit(2); }
try { const r = await fetch(BASE + "/"); if (!r.ok) throw new Error(r.status); } catch { console.error(`Nothing answers at ${BASE}. Start the app first (npm run dev).`); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = 9500 + Math.floor(Math.random() * 100), prof = mkdtempSync(join(tmpdir(), "fit-"));
const br = spawn(BIN, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
const done = (code) => { try { br.kill(); rmSync(prof, { recursive: true, force: true }); } catch {} process.exit(code); };
process.on("exit", () => { try { br.kill(); } catch {} });
setTimeout(() => { console.error("The fit check took over 15 minutes and was stopped."); done(2); }, 15 * 60000).unref();
let wsu; for (let i = 0; i < 150 && !wsu; i++) { try { wsu = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === "page")?.webSocketDebuggerUrl; } catch {} await sleep(200); }
const ws = new WebSocket(wsu); await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let id = 0; const pend = new Map(), errs = [];
ws.addEventListener("message", (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { const [ok, no] = pend.get(d.id); pend.delete(d.id); d.error ? no(new Error(d.error.message)) : ok(d.result); }
  if (d.method === "Runtime.exceptionThrown") errs.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); });
const send = (method, params = {}) => new Promise((ok, no) => { const i = ++id; const t = setTimeout(() => no(new Error(method + " timed out")), 60000); pend.set(i, [(v) => { clearTimeout(t); ok(v); }, (e) => { clearTimeout(t); no(e); }]); ws.send(JSON.stringify({ id: i, method, params })); });
const js = async (e) => { const r = await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; };
await send("Page.enable"); await send("Runtime.enable");

// the measurement, in the page
const SCAN = String.raw`(() => {
  const hits = [], H = (k, msg) => hits.push(k + ": " + msg), T = 1; // 1 px tolerance for rounding
  // the page area to measure (the whole page, or the app's #hubMain), and the app's 90% drawing scale on computers
  const ROOT = window.__fitRoot ? document.querySelector(window.__fitRoot) : document.body, dev = document.querySelector("#device"), Z = dev && dev.offsetWidth ? dev.getBoundingClientRect().width / dev.offsetWidth : 1;
  const scale = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16; // a larger browser font size scales the type steps
  const SPACE = [0, 4, 8, 12, 16, 24, 32, 48], RADII = [0, 4, 8, 16], FS = [12, 13, 15, 17, 20, 26].map((v) => v * scale), W = ["400", "500", "700"];
  const RANGES = [[36 * scale, 52 * scale], [48 * scale, 99 * scale]];
  const name = (el) => (el.id ? "#" + el.id : el.tagName.toLowerCase() + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : ""));
  const skip = (el) => !!el.closest(".sr,[hidden],script,style,noscript,svg");
  const vis = (el) => { const s = getComputedStyle(el); if (s.display === "none" || s.visibility === "hidden" || +s.opacity === 0) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const meets = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > T && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > T;
  const inside = (r, b) => r.left >= b.left - T && r.right <= b.right + T && r.top >= b.top - T && r.bottom <= b.bottom + T;
  // text runs: every visible text node and the rectangles of its glyph lines
  const runs = [], tw = document.createTreeWalker(ROOT, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.nodeValue.trim() ? 1 : 2) });
  for (let n; (n = tw.nextNode());) { const el = n.parentElement; if (!el || skip(el) || !vis(el)) continue; const r = document.createRange(); r.selectNodeContents(n);
    const rects = [...r.getClientRects()].filter((x) => x.width > .5 && x.height > .5); if (rects.length) runs.push({ el, n, rects, t: n.nodeValue.trim().slice(0, 28) }); }
  // a) text on text
  for (let i = 0; i < runs.length; i++) for (let j = i + 1; j < runs.length; j++) { const A = runs[i], B = runs[j]; if (A.el === B.el || A.el.contains(B.el) || B.el.contains(A.el)) continue;
    if (A.rects.some((ra) => B.rects.some((rb) => meets(ra, rb)))) H("a overlap", "'" + A.t + "' (" + name(A.el) + ") on '" + B.t + "' (" + name(B.el) + ")"); }
  // b) spill and clipping; ellipsis and line-clamp
  for (const R of runs) { const box = R.el.getBoundingClientRect();
    if (R.rects.some((r) => !inside(r, box))) H("b spill", "'" + R.t + "' escapes " + name(R.el));
    for (let p = R.el; p && p !== document.body && p !== ROOT.parentElement; p = p.parentElement) { const s = getComputedStyle(p); if (/(hidden|clip)/.test(s.overflowX + s.overflowY)) { /* a scrolling region's content is reached by scrolling, not cut */ const q = p.getBoundingClientRect(); if (R.rects.some((r) => !inside(r, q))) { H("b clipped", "'" + R.t + "' cut by " + name(p)); break; } } }
    const s = getComputedStyle(R.el); if (s.textOverflow === "ellipsis" && R.el.scrollWidth > R.el.clientWidth + 1) H("b ellipsis", name(R.el)); if (s.webkitLineClamp && s.webkitLineClamp !== "none") H("b line-clamp", name(R.el));
    // d) small text
    if (parseFloat(s.fontSize) < 12 * scale - .05) H("d small text", "'" + R.t + "' " + s.fontSize);
    // i) a word split across lines
    const re = /\S+/g; let m; while ((m = re.exec(R.n.nodeValue))) { const g = document.createRange(); g.setStart(R.n, m.index); g.setEnd(R.n, m.index + m[0].length); const tops = new Set([...g.getClientRects()].filter((x) => x.width > .5).map((x) => Math.round(x.top))); if (tops.size > 1) H("i split word", "'" + m[0] + "' in " + name(R.el)); } }
  // b) a form field whose value does not fit is cut too
  for (const f of ROOT.querySelectorAll("input:not([type=hidden]):not([type=range]):not([type=checkbox]):not([type=radio]),textarea")) { if (skip(f) || !vis(f) || !f.value) continue;
    if (f.scrollWidth > f.clientWidth + 1 || f.scrollHeight > f.clientHeight + 1) H("b clipped value", name(f) + " '" + f.value.slice(0, 28) + "'"); }
  // c) and g) controls
  const ctl = [...ROOT.querySelectorAll("a[href],button,input:not([type=hidden]),select,textarea,[role=button],[role=radio],[role=tab],[role=switch]")].filter((el) => !skip(el) && vis(el));
  for (let i = 0; i < ctl.length; i++) { const a = ctl[i].getBoundingClientRect();
    if (a.width / Z < 44 - .5 || a.height / Z < 44 - .5) H("g small control", name(ctl[i]) + " " + Math.round(a.width / Z) + "×" + Math.round(a.height / Z));
    for (let j = i + 1; j < ctl.length; j++) { if (ctl[i].contains(ctl[j]) || ctl[j].contains(ctl[i])) continue; if (meets(a, ctl[j].getBoundingClientRect())) H("c control on control", name(ctl[i]) + " / " + name(ctl[j])); }
    for (const R of runs) { if (ctl[i].contains(R.el) || R.el.contains(ctl[i])) continue; if (R.rects.some((r) => meets(r, a))) H("c control on text", name(ctl[i]) + " / '" + R.t + "'"); } }
  // e) crossing the parent's edge (layout boxes: a rotation does not count; a scroll container's content does not count)
  for (const el of ROOT.querySelectorAll("*")) { if (skip(el) || !vis(el)) continue; const p = el.parentElement; if (!p || p === document.body || p === document.documentElement) continue;
    const ps = getComputedStyle(p); if (/(auto|scroll)/.test(ps.overflowX + ps.overflowY)) continue;
    if ((el.rowSpan || 1) > 1 || (el.colSpan || 1) > 1) continue; /* a merged table cell spans more than its own row */ if (getComputedStyle(el).position === "fixed") continue;
    const t = el.style.transform; el.style.setProperty("transform", "none", "important"); const r = el.getBoundingClientRect(); el.style.transform = t;
    const tp = p.style.transform; p.style.setProperty("transform", "none", "important"); const q = p.getBoundingClientRect(); p.style.transform = tp;
    if (!inside(r, q)) H("e crosses parent", name(el) + " out of " + name(p) + " by " + Math.round(Math.max(q.left - r.left, r.right - q.right, q.top - r.top, r.bottom - q.bottom)) + " px"); }
  // j) a region that scrolls sideways, in the area or around it (the Chapter sheet must not, at any width or zoom; Sean, Dec 21)
  for (const el of [ROOT, ...ROOT.querySelectorAll("*")]) { if (skip(el) || !vis(el)) continue; if (/(auto|scroll)/.test(getComputedStyle(el).overflowX) && el.scrollWidth > el.clientWidth + 1) H("j sideways region", name(el) + " " + el.scrollWidth + " > " + el.clientWidth); }
  for (let p = ROOT.parentElement; p && p !== document.documentElement; p = p.parentElement) { if (/(auto|scroll)/.test(getComputedStyle(p).overflowX) && p.scrollWidth > p.clientWidth + 1) H("j sideways region", "around the area: " + name(p) + " " + p.scrollWidth + " > " + p.clientWidth); }
  // f) sideways page scroll
  if (document.documentElement.scrollWidth > innerWidth + 1) H("f sideways scroll", document.documentElement.scrollWidth + " > " + innerWidth);
  // h) tokens: family, size and weight wherever there is text; radius, gap and padding on every element
  const px = (v) => parseFloat(v);
  for (const R of runs) { const s = getComputedStyle(R.el), fam = s.fontFamily.split(",")[0].replace(/["']/g, "").trim(), f = px(s.fontSize);
    if (fam !== "Inter") H("h family", name(R.el) + " " + fam);
    if (!W.includes(s.fontWeight)) H("h weight", name(R.el) + " " + s.fontWeight);
    if (!FS.some((v) => Math.abs(v - f) < .06) && !RANGES.some(([a, b]) => f >= a - .1 && f <= b + .1)) H("h size", name(R.el) + " " + s.fontSize); }
  for (const el of [ROOT, ...ROOT.querySelectorAll("*")]) { if (skip(el) || !vis(el)) continue; const s = getComputedStyle(el), r = el.getBoundingClientRect();
    for (const k of ["borderTopLeftRadius", "borderTopRightRadius", "borderBottomRightRadius", "borderBottomLeftRadius"]) { const v = s[k]; if (/%$/.test(v)) continue; const n = px(v); if (!(RADII.includes(Math.round(n)) || n >= 998 || n >= Math.min(r.width, r.height) / 2 - .5)) H("h radius", name(el) + " " + v); }
    for (const k of ["rowGap", "columnGap"]) { const v = s[k]; if (v === "normal") continue; if (!SPACE.includes(Math.round(px(v)))) H("h gap", name(el) + " " + k + " " + v); }
    for (const k of ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft"]) { const v = px(s[k]); if (!SPACE.includes(Math.round(v)) || Math.abs(v - Math.round(v)) > .05) H("h padding", name(el) + " " + k + " " + s[k]); } }
  return [...new Set(hits)];
})()`;

const SPACING = `(()=>{const s=document.createElement("style");s.id="wcag-spacing";s.textContent="*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}";document.head.append(s);})()`;
const PAGES = [["kit", "/prototypes/directions-v2/kit.html"], ["c-screens", "/prototypes/directions-v2/c-screens.html"], ["c-screens-deadlines", "/prototypes/directions-v2/c-screens.html#due"], ["c-stress", "/prototypes/directions-v2/c-screens.html?stress=1"], ["c-stress-deadlines", "/prototypes/directions-v2/c-screens.html?stress=1#due"]];
const MODES = [[320, 700, 1, true, ""], [375, 812, 1, true, ""], [768, 1024, 1, false, ""], [1280, 800, 1, false, ""], [1440, 900, 1, false, ""], [1920, 1080, 1, false, ""],
  [640, 400, 2, false, "1280 at 200% zoom"], [720, 450, 2, false, "1440 at 200% zoom"], [375, 812, 1, true, "large font"], [1280, 800, 1, false, "large font"], [375, 812, 1, true, "text spacing"], [1280, 800, 1, false, "text spacing"]];
async function run(path, [w, h, dsf, mobile, mode]) {
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: dsf, mobile });
  await send("Emulation.setTouchEmulationEnabled", { enabled: mobile });
  await send("Page.setFontSizes", { fontSizes: { standard: mode === "large font" ? 24 : 16, fixed: 13 } });
  await send("Page.navigate", { url: "about:blank" }); await send("Page.navigate", { url: BASE + path }); await sleep(900);
  await js("document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))");
  if (mode === "text spacing") { await js(SPACING); await sleep(150); }
  return js(SCAN);
}
const report = {}; let total = 0;
for (const [pname, path] of PAGES) for (const m of MODES) {
  const label = `${pname} @ ${m[0]}${m[4] ? " (" + m[4] + ")" : ""}`; if (ONLY && !label.includes(ONLY)) continue;
  const hits = await run(path, m); report[label] = hits; total += hits.length;
  console.log(`${hits.length ? "FAIL" : "ok  "} ${label}: ${hits.length} hits${hits.length ? "\n       " + hits.slice(0, 6).join("\n       ") + (hits.length > 6 ? `\n       … and ${hits.length - 6} more` : "") : ""}`);
}
if (SHOTS) for (const [pname, path] of [PAGES[0], PAGES[1], PAGES[3]]) for (const w of [375, 768, 1280, 1440]) {
  await send("Page.setFontSizes", { fontSizes: { standard: 16, fixed: 13 } });
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 700 }); await send("Page.navigate", { url: BASE + path }); await sleep(1000);
  const Hh = await js("document.documentElement.scrollHeight");
  const s = await send("Page.captureScreenshot", { format: "jpeg", quality: 80, captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: Math.min(Hh, 16000), scale: 1 } });
  writeFileSync(join(SHOTDIR, `fit-${pname}-${w}.jpg`), Buffer.from(s.data, "base64")); console.log("saved", `fit-${pname}-${w}.jpg`);
}
// the app's three kit screens (Budget Tracker, Settings, Templates and guides) are failed like the mockups, with worst-case data;
// the screens not yet on the kit are measured and reported only (--app)
const SESS = `localStorage.setItem("sectreas:session:v1",JSON.stringify({role:"treasurer",name:"Test Officer"}));`;
const APPSTRESS = `(async () => {
  const L = "Design Workshop Seminar and Certification Night 2027", ev = await import("/src/events.js"), { TR } = await import("/src/prototype.js");
  ev.eventList().forEach((e, i) => { if (i % 2) ev.updateEvent(e.id, { name: i === 1 ? L : e.name + " at Peña Hall" }); });
  for (const r of Object.values(TR.LRS || {})) if (r.items && r.items[0]) { r.items[0].price = 1234567.89; break; }
  return true; })()`;
const PROFSTRESS = `(async () => {
  const set = (el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  document.querySelectorAll("[data-sign]").forEach((el, i) => set(el, i % 2 ? "Alec Ezekiel M. Dela Peña-Villanueva y Santos" : el.value + " Peña"));
  for (let k = 0; k < 12; k++) { document.querySelector("#offAdd").click(); await new Promise((r) => setTimeout(r, 30)); }
  document.querySelectorAll("[data-off]").forEach((row, i) => { const f = row.querySelectorAll("[data-of]"); if (!f[0].value) { set(f[0], "Officer " + (i + 1) + " Peña-Villanueva"); set(f[1], "Vice Chair for External Affairs and Partnerships"); set(f[2], "BSCS 3A"); } });
  return true; })()`;
async function runApp(tab, extra, [w, h, dsf, mobile, mode], stress) {
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: dsf, mobile });
  await send("Emulation.setTouchEmulationEnabled", { enabled: mobile });
  await send("Page.setFontSizes", { fontSizes: { standard: mode === "large font" ? 24 : 16, fixed: 13 } });
  await send("Page.navigate", { url: BASE + "/" }); await sleep(400);
  await js(`localStorage.clear();${SESS}localStorage.setItem("sectreas:ui:v1",JSON.stringify(${JSON.stringify({ view: "hub", tab, ...extra })}))`); await send("Page.reload"); await sleep(1300);
  if (stress) { await js(APPSTRESS); if (tab === "profile") await js(PROFSTRESS); await js(`document.querySelector('button[data-tab="${tab}"]')?.click()`); await sleep(400); }
  await js("document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))");
  if (mode === "text spacing") { await js(SPACING); await sleep(150); }
  return js(`window.__fitRoot = "#hubMain"; ${SCAN}`);
}
for (const [tab, extra] of [["tracker", { tkView: "glance" }], ["tracker", { tkView: "sheet" }], ["profile", {}], ["guides", {}], ["guides", { guideTab: "due" }]]) for (const stress of [false, true]) for (const m of MODES) {
  if (!stress && m[4]) continue; // the everyday data at each width; the worst-case data in every mode
  const label = `app ${tab}${extra.tkView === "sheet" ? " (chapter sheet)" : extra.guideTab ? " (deadlines)" : ""}${stress ? " worst case" : ""} @ ${m[0]}${m[4] ? " (" + m[4] + ")" : ""}`; if (ONLY && !label.includes(ONLY)) continue;
  const hits = await runApp(tab, extra, m, stress); report[label] = hits; total += hits.length;
  if (SHOTS && !m[4] && [375, 768, 1280, 1440].includes(m[0])) { // the page as measured, full length
    const Hh = await js("Math.max(document.documentElement.scrollHeight, document.querySelector('#hub')?.scrollHeight || 0)");
    await send("Emulation.setDeviceMetricsOverride", { width: m[0], height: Math.min(Hh + 40, 9000), deviceScaleFactor: 1, mobile: m[3] }); await sleep(300);
    const sh = await send("Page.captureScreenshot", { format: "jpeg", quality: 80 });
    writeFileSync(join(SHOTDIR, `fit-app-${tab}${extra.tkView === "sheet" ? "-sheet" : extra.guideTab ? "-deadlines" : ""}${stress ? "-stress" : ""}-${m[0]}.jpg`), Buffer.from(sh.data, "base64"));
  }
  console.log(`${hits.length ? "FAIL" : "ok  "} ${label}: ${hits.length} hits${hits.length ? "\n       " + hits.slice(0, 6).join("\n       ") + (hits.length > 6 ? `\n       … and ${hits.length - 6} more` : "") : ""}`);
}
let appTotal = 0;
if (APP) { // reported only: the screens not yet on the kit
  for (const tab of ["events", "inbox"]) for (const w of [375, 1280]) {
    await send("Page.setFontSizes", { fontSizes: { standard: 16, fixed: 13 } });
    await send("Emulation.setDeviceMetricsOverride", { width: w, height: 800, deviceScaleFactor: 1, mobile: w < 700 });
    await send("Page.navigate", { url: BASE + "/" }); await sleep(500); await js(`localStorage.clear();${SESS}localStorage.setItem("sectreas:ui:v1",JSON.stringify({view:"hub",tab:"${tab}"}))`); await send("Page.reload"); await sleep(1300);
    const hits = await js(`window.__fitRoot = "#hubMain"; ${SCAN}`); appTotal += hits.length; report[`app ${tab} @ ${w} (reported, not failed)`] = hits;
    const kinds = {}; hits.forEach((x) => { const k = x.split(":")[0]; kinds[k] = (kinds[k] || 0) + 1; });
    console.log(`info app ${tab} @ ${w}: ${hits.length} hits ${JSON.stringify(kinds)}`);
  }
}
writeFileSync(join(OUT, "fit-report.json"), JSON.stringify(report, null, 2));
console.log(`\n${total ? total + " hits on the kit, the mockups and the app's kit screens: the check fails." : "Zero hits on the kit, the mockups and the app's kit screens."}${APP ? ` The app (reported only): ${appTotal} hits.` : ""} Console errors: ${errs.length}. Report: .ui-check/fit-report.json`);
done(total || errs.length ? 1 : 0);
