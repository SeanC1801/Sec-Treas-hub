// How fast a finished build opens: first visit, empty cache, on a slow phone connection (1.6 Mbps, 150 ms, processor 4 times slower).
// Usage: node scripts/load-check.mjs [folder=dist] [runs=5]. It measures and prints; it does not pass or fail.
import { resolve } from "node:path";
import { ROOT, browser, serve, sleep } from "./lib/built.mjs";
const dir = resolve(ROOT, process.argv[2] || "dist"), runs = +(process.argv[3] || 5);
const srv = await serve(dir), b = await browser(), rows = [];
await b.send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__m={};new PerformanceObserver(l=>{for(const e of l.getEntries())__m.lcp=e.startTime}).observe({type:"largest-contentful-paint",buffered:true});new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)__m.cls=(__m.cls||0)+e.value}).observe({type:"layout-shift",buffered:true});new MutationObserver((_, o)=>{if(document.querySelector("#signin")?.childElementCount){__m.ready=performance.now();o.disconnect()}}).observe(document,{childList:true,subtree:true})` });
let bytes = 0, outside = new Set();
b.on.set("Network.loadingFinished", (p) => (bytes += p.encodedDataLength)); b.on.set("Network.requestWillBeSent", (p) => { const h = new URL(p.request.url); if (/^http/.test(h.protocol) && h.hostname !== "127.0.0.1") outside.add(h.hostname); });
await b.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
for (let i = 0; i < runs; i++) {
  await b.send("Network.clearBrowserCache"); await b.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 }); await b.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  bytes = 0; await b.go(srv.url, 6500);
  const m = await b.js(`({fcp:performance.getEntriesByName("first-contentful-paint")[0]?.startTime,...__m})`); rows.push({ ...m, kb: bytes / 1024 }); await b.js("localStorage.clear()");
}
const mid = (k) => rows.map((r) => r[k] || 0).sort((x, y) => x - y)[Math.floor(rows.length / 2)];
console.log(JSON.stringify({ runs, firstPaintMs: Math.round(mid("fcp")), largestPaintMs: Math.round(mid("lcp")), signInReadyMs: Math.round(mid("ready")), layoutShift: +mid("cls").toFixed(4), downloadedKB: Math.round(mid("kb")), otherHosts: [...outside], errors: b.errors.slice(0, 5) }));
srv.close(); process.exit(0);
