// Three checks on a finished build. Everything here is made up and lives in a throwaway browser profile.
//   text    : HTML typed into every saved text field is shown as text on every screen, for every role. Nothing in it may run.
//   live    : a live build against a stand-in server: more than 1,000 rows all arrive, a link meant for the demo adds no sample data, and a
//             server's error page is not shown. The real rules are tested in the backend repository, not here.
//   history : a made-up archive (300 each of events, requests, reports, meetings and batches, 600 messages): how long each screen takes.
// Usage: node scripts/safe-check.mjs [text|live|history|all] [folder=dist] [how many=300]
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "vite";
import { ROOT, browser, serve, sleep } from "./lib/built.mjs";
if ((process.argv[2] || "all") === "all") { // each part on its own, in a browser that has nothing left over from another part
  const bad = ["text", "live", "history"].filter((part) => spawnSync(process.execPath, [process.argv[1], part, ...process.argv.slice(3)], { stdio: "inherit" }).status !== 0);
  console.log(bad.length ? `FAILED: ${bad.join(", ")}` : "text, live and history: all passed"); process.exit(bad.length ? 1 : 0);
}
const what = process.argv[2], srv = await serve(resolve(ROOT, process.argv[3] || "dist")), b = await browser();
const N = +(process.argv[4] || 300); // how many of each the made-up archive holds
let bad = 0; const ok = (n, c, x = "") => { if (!c) bad++; console.log(`${c ? "ok   " : "FAIL "}${n}${c ? "" : "  " + JSON.stringify(x)}`); };
const WHO = { treasurer: "Alexis Yumi M. Suzuki", secretary: "Ian Patrick Flores", president: "Lauren Kailey A. Francisco", adviser: "Melissa M. Pantig", tester: "Test Officer" };
const as = async (r, tab = "events", hash = "") => { await b.js(`localStorage.setItem("sectreas:session:v1",${JSON.stringify(JSON.stringify({ role: r === "tester" ? "treasurer" : r, name: WHO[r] }))});localStorage.setItem("sectreas:ui:v1",JSON.stringify({...JSON.parse(localStorage["sectreas:ui:v1"]||"{}"),view:"hub",tab:"${tab}",evPage:null,q:""}))`); await b.go(`${srv.url}?x=${Math.random()}${hash}`, 700); };
await b.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 850, deviceScaleFactor: 1, mobile: false });
await b.go(srv.url); await as("secretary"); await b.js(`document.querySelector('#side [data-tool="minutes"]').click()`); await sleep(300); await b.js(`document.querySelector('#side [data-tool="certs"]').click()`); await sleep(300); await as("treasurer");
// what every document looks like once there is a comment and a message about it
await b.js(`(()=>{const now=Date.now(),L=(k,v)=>localStorage.getItem(k)||localStorage.setItem(k,JSON.stringify(v)),d=JSON.parse(localStorage["sectreas:treasurer:v1"]);
  L("sectreas:events:v1",{v:1,list:[{id:"hack",name:"Chapter Hackathon 2026",full:"",date:"2026-11-21",venue:"Lab"},{id:"cid",name:"C",full:"Course",date:"2026-09-01",venue:"Hall"}]});
  localStorage["sectreas:comments:v1"]=JSON.stringify({v:1,list:["br:hack","lr:cid","mn:m091126","ct:c-ga-fac"].map((key,i)=>({id:"c"+i,key,by:"Chair",at:now,text:"Look here",anchor:i%2?null:{from:0,quote:"no such words",pre:"a",post:"b",say:"no such words",before:"a",after:"b"},done:null}))});
  localStorage["sectreas:messages:v1"]=JSON.stringify({v:1,list:["president","adviser"].map((from,i)=>({id:"m"+i,from,by:"Someone",at:now,to:["treasurer","secretary",from==="president"?"adviser":"president"],parts:[{text:"Please see "},{ref:{ev:"hack",key:"br:hack",what:"Budget request",label:"Chapter Hackathon"}}],urgent:true,ack:{}}))});
  d.S.log=[{to:1,at:now,by:"Alexis",role:"treasurer",note:"Sent"}];d.S.stage=1;d.S.step="done";d.S.submitted=now;d.S.preparedBy="Alexis Yumi M. Suzuki";localStorage["sectreas:treasurer:v1"]=JSON.stringify(d)})()`);
await b.send("Page.navigate", { url: "about:blank" });

async function text() {
  await b.send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__ran=0;window.__put=${put.toString()}` });
  await b.go(srv.url + "?seed", 500);
  // hold the app's own saving while the fields are replaced, then load again
  await b.js(`(()=>{const o=Storage.prototype.setItem;window.__put();Storage.prototype.setItem=()=>{};window.__o=o})()`);
  const look = async (where) => { const r = await b.js(`({ran:window.__ran,made:[...document.querySelectorAll('img[src="x"],[data-evil]')].map(e=>e.closest("[id]")?.id+": "+e.parentElement.outerHTML.slice(0,160)),shown:document.body.innerText.includes("<img")})`); seen ||= r.shown; ok(where, !r.ran && !r.made.length, r); };
  let seen = false;
  for (const r of ["treasurer", "secretary", "president", "adviser", "tester"]) {
    for (const t of ["events", "inbox", "tracker", "br", "guides", "profile"]) { await as(r, t); await look(`${r}: ${t}`); }
    await as(r); // every document this person can open, then what is on top of it
    for (const k of ["br:hack", "lr:cid", "mn:m091126", "ct:c-ga-fac"]) {
      await as(r, "events", "#doc=" + k); await look(`${r}: ${k} opened`);
      for (const [n, q] of [["who signs", "#hdBadge,[data-path]"], ["comments", "[data-comments]"], ["next steps", ".rstep,.stepbtn,.tabs button"]]) {
        const many = await b.js(`[...document.querySelectorAll(${JSON.stringify(q)})].filter(x=>x.offsetParent).length`); if (!many) continue;
        for (let i = 0; i < Math.min(many, 5); i++) { await b.js(`[...document.querySelectorAll(${JSON.stringify(q)})].filter(x=>x.offsetParent)[${i}]?.click()`); await sleep(220); }
        await look(`${r}: ${k}, ${n}`);
      }
    }
    await as(r); await b.js(`document.querySelector("[data-evpage],.ev-card button,#evList button")?.click()`); await sleep(250); await look(`${r}: an event's page`);
  }
  ok("the text itself is shown", seen);
}
// replaces every free text of every saved record (not ids, stages, dates or kinds, which the app writes itself)
function put() {
  const E = `Zz"'><img src=x onerror="window.__ran=1" data-evil>`, SKIP = /^(id|key|kind|type|step|g|ev|evId|to|from|role|date|start|end|area|req|cur|budgetDue|lens|view|tab|filter|store_|cat_)$/;
  const walk = (v, k) => (Array.isArray(v) ? v.map((x) => walk(x, k)) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([n, x]) => [n, walk(x, n)])) : typeof v === "string" && !SKIP.test(k) && !/^\d+(\.\d+)?$/.test(v) ? E : v);
  for (const k of Object.keys(localStorage)) if (/^sectreas:(treasurer|events|minutes|certs|comments|messages|org):/.test(k)) { const d = JSON.parse(localStorage[k]), pb = d.S?.preparedBy; const w = walk(d); if (w.S) w.S.preparedBy = pb; localStorage[k] = JSON.stringify(w); }
}

async function history() {
  await b.go(srv.url + "?seed", 500);
  await b.js(`(()=>{const N=${N},g=(k)=>JSON.parse(localStorage["sectreas:"+k+":v1"]),now=Date.now(),day=864e5,iso=(i)=>new Date(now-i*3*day).toISOString().slice(0,10),t=g("treasurer"),e=g("events"),m=g("minutes"),c=g("certs"),x=g("messages");
    const S=t.S,item=(i)=>({id:i,g:"b0",name:"Item "+i,units:2,unit:"",price:50,store:"Sample Mart",inv:"S-"+i,ref:"Receipt #1"});
    for(let i=0;i<N;i++){const id="old"+i,name="Archive Event "+i,at=now-i*3*day,log=[1,2,3,4].map(to=>({to,at:at+to,by:"Officer",role:"treasurer",note:""}));
      e.list.push({id,name,full:"",date:iso(i),venue:"Hall"});t.BRS[id]={...S,ev:id,stage:4,step:"done",submitted:at,updated:at,log,d:{...S.d,name,date:iso(i)}};
      t.LRS[id]={items:[1,2,3,4,5,6].map(item),budget:[],uid:6,stage:4,submitted:null,log,updated:at};
      m.list.push({...m.list[0],id:"mm"+i,date:iso(i),stage:4,updated:at,log,objectives:"Talk about "+name});c.list.push({...c.list[0],id:"cc"+i,event:name,evId:id,date:iso(i),updated:at,log});
      for(const k of [0,1])x.list.push({...x.list[0],id:"x"+i+k,at,urgent:false,ack:{treasurer:{by:"A",at},secretary:{by:"I",at},adviser:{by:"M",at}}});}
    for(const [k,v] of Object.entries({treasurer:t,events:e,minutes:m,certs:c,messages:x}))localStorage["sectreas:"+k+":v1"]=JSON.stringify(v);window.__kb=Math.round(JSON.stringify(localStorage).length/1024);Storage.prototype.setItem=()=>{};})()`);
  const kb = await b.js("window.__kb"), out = {};
  const time = (code) => b.js(`(async()=>{const t=[];for(let i=0;i<3;i++){const a=performance.now();${code};document.body.offsetHeight;t.push(performance.now()-a);await new Promise(r=>setTimeout(r,60))}return Math.round(t.sort((x,y)=>x-y)[1])})()`);
  for (const [r, tabs] of [["treasurer", ["events", "inbox", "tracker", "br"]], ["secretary", ["events", "inbox"]], ["president", ["inbox", "tracker"]]]) for (const t of tabs) {
    await as(r, t); await sleep(500); out[`${r} ${t}`] = [await time(`document.querySelector('#side [data-tab="${t}"]').click()`), await b.js(`document.querySelector("#hubMain").querySelectorAll("*").length`)];
    if (r === "treasurer" && t === "events") out["one letter in search"] = [await time(`{const q=document.querySelector("#libQ");q.value="archive event "+i;q.dispatchEvent(new Event("input",{bubbles:true}))}`)];
  }
  for (const k of ["minutes", "certs"]) { await as("secretary"); out[`secretary ${k} list`] = [await time(`document.querySelector('#side [data-tool="${k}"]').click()`)]; }
  await as("treasurer"); out["treasurer reports list"] = [await time(`document.querySelector('#side [data-tool="lr"]').click()`)];
  ok("a report's row shows its receipts when it opens", await b.js(`(async()=>{const r=document.querySelector('#trkRows .item[data-ev="old0"]');if(!r||r.innerText.includes("Sample Mart"))return false;r.querySelector(".rowbtn").click();await new Promise(k=>setTimeout(k,500));return r.innerText.includes("Sample Mart")&&r.getBoundingClientRect().height>120})()`));
  if (N > 60) { // long lists are drawn in parts: all of it is there once you scroll
    const n = `document.querySelectorAll('.lrows [data-evpage^="old"]').length`; await as("treasurer"); const first = await b.js(n);
    for (let i = 0; i < 40 && (await b.js(n)) < N; i++) { await b.js(`document.querySelector("#hub").scrollTop=1e7`); await sleep(120); }
    const all = await b.js(n); ok(`Events: ${N} rows after scrolling, fewer at first`, first < N && all === N && (await b.js(`new Set([...document.querySelectorAll('.lrows [data-evpage]')].map(e=>e.dataset.evpage)).size===document.querySelectorAll('.lrows [data-evpage]').length`)), [first, all]);
    const last = `old${N - 1}`; await as("treasurer"); await b.js(`(()=>{const q=document.querySelector("#libQ");q.value="Archive Event ${N - 1}";q.dispatchEvent(new Event("input",{bubbles:true}))})()`); ok("search finds the oldest event", await b.js(`!!document.querySelector('[data-evpage="${last}"]')`));
  }
  console.log(`history: ${kb} KB saved in the browser. Screen: [milliseconds to draw, elements]`); console.table(out);
  ok("every screen still draws with a large archive", !b.errors.length, b.errors.slice(0, 3));
}
// waits for the screen itself, up to 15 seconds, so a busy computer is not a failure
const until = async (what) => { for (let i = 0; i < 150 && !(await b.js(`!!(${what})`)); i++) await sleep(100); };
async function live() {
  const port = 20000 + (process.pid % 20000), url = `http://127.0.0.1:${port}`, out = mkdtempSync(join(tmpdir(), "hub-live-")), asked = [], writes = []; let broken = false;
  Object.assign(process.env, { VITE_HUB_MODE: "live", VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: "stand-in", VITE_TEST_PASSWORD: "stand-in" });
  await build({ root: ROOT, mode: "stand-in", logLevel: "silent", build: { outDir: out, emptyOutDir: true } });
  const ROWS = 1234, D = { memberships: [{ org_id: "o", user_id: "u", role: "treasurer", starts_on: "2020-01-01", ends_on: null }], profiles: [{ user_id: "u", full_name: "Stand-in Treasurer" }], organizations: [{ id: "o", name: "Org", settings: {} }],
    events: [{ id: "e1", name: "Server event", event_date: "2026-10-01", venue: "Hall", budget_due: null }], documents: [{ id: "d1", event_id: "e1", title: "Server request", step: 0, flag: null, draft: { d: { name: "Server request" } }, lock_version: 1, owner_id: "u", updated_at: "2026-10-01T00:00:00Z" }],
    document_events: Array.from({ length: ROWS }, (_, i) => ({ document_id: "d1", action: "submit", to_step: 1, actor: "u", note: "n" + i, created_at: "2026-10-01T00:00:00Z" })) };
  const api = (u, q) => {
    if (u.pathname.startsWith("/auth/")) return { json: { access_token: "t", refresh_token: "r", expires_in: 3600, user: { id: "u" } } };
    if (!u.pathname.startsWith("/rest/")) return null;
    if (broken) return { status: 502, type: "text/html", text: "<h1>private detail</h1>" };
    if (q.method !== "GET") { writes.push(q.method + " " + u.pathname); return { json: [] }; }
    const all = D[u.pathname.split("/").pop()] || [], from = +(u.searchParams.get("offset") || 0), n = Math.min(+(u.searchParams.get("limit") || 1000), 1000); asked.push(u.pathname); return { json: all.slice(from, from + n) };
  };
  const s = await serve(out, api, port); await b.go(url + "/?state=filled&reset", 700); await until(`document.querySelector("[data-mail]")`); await b.js(`document.querySelector("[data-mail]").click()`); await until(`document.querySelector("#hubMain h1")`); await sleep(1500);
  const r = await b.js(`({text:document.body.innerText,log:JSON.parse(localStorage["sectreas:treasurer:v1"]||"{}").BRS?.e1?.log?.length,events:JSON.parse(localStorage["sectreas:events:v1"]||"{}").list?.length,all:JSON.stringify(localStorage)})`);
  ok("live: every row of a long history arrives", r.log === ROWS, r.log); ok("live: only the server's event is there", r.events === 1 && /Server event|Server request/.test(r.text), [r.events, r.text.slice(0, 200)]);
  ok("live: a demo link adds no sample data", !/Hackathon|Sample Mart|Night Code/.test(r.all + r.text)); ok("live: nothing was written to the server", !writes.length, writes.slice(0, 5));
  ok("live: no saved key holds the sign-in token", !/access_token|"token"/.test(r.all));
  broken = true; await b.js(`sessionStorage.removeItem("sectreas-live:ready")`); await b.go(url, 100); await until(`/502/.test(document.body.innerText)`); const t = await b.js("document.body.innerText"); ok("live: a server's error page is not shown, only its number", /502/.test(t) && !/private detail|Unexpected token/.test(t), t);
  b.errors.splice(0, b.errors.length, ...b.errors.filter((e) => !/waiting for the server|status of 502/.test(e))); await b.js("localStorage.clear();sessionStorage.clear()"); s.close(); rmSync(out, { recursive: true, force: true });
}
// one door to the browser's storage (src/store.js)
const outside = readdirSync(join(ROOT, "src"), { recursive: true }).filter((f) => f.endsWith(".js") && f !== "store.js" && /\blocalStorage\s*[.[]/.test(readFileSync(join(ROOT, "src", f), "utf8")));
ok("only src/store.js touches the browser's storage", !outside.length, outside);
await ({ text, live, history }[what])();
const errs = b.errors.filter((e) => !/404.*\/x\b|\/x$/.test(e)); ok("no page errors", !errs.length, errs.slice(0, 5));
console.log(bad ? `${bad} failed` : "all passed"); srv.close(); process.exit(bad ? 1 : 0);
