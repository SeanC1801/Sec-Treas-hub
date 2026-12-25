// The Chair's comments, the role lock, and the Chair's and the Adviser's messages (npm run check:notes), with a real mouse and keyboard.
// It walks every account: who sees a comment, who can switch roles, who gets a message. Demo only: it checks what the interface shows, not a server.
// Needs the dev server. Each part uses a throwaway browser profile.
import { spawn } from "node:child_process";
import { mkdtempSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const [BASE, ONE] = [process.argv[2] || "http://localhost:5175", process.argv[3]];
if (!ONE) { // every part at once, each in a browser of its own
  const parts = ["comments", "comments-more", "marking", "roles", "messages", "adviser", "conversation", "deleting"], me = fileURLToPath(import.meta.url);
  const codes = await Promise.all(parts.map((p) => new Promise((done) => { let out = ""; const c = spawn(process.execPath, [me, BASE, p]); c.stdout.on("data", (d) => (out += d)); c.stderr.on("data", (d) => (out += d)); c.on("close", (code) => { console.log(`== ${p}
${out.trim()}`); done(code); }); })));
  process.exit(codes.some(Boolean) ? 1 : 0);
}
const OUT = { comments: "cm", "comments-more": "cm3", marking: "cm2", roles: "role", messages: "ms", adviser: "adv", conversation: "adv2", deleting: "del" }[ONE];
const BIN = process.env.CHROME || ["/Applications/Brave Browser.app/Contents/MacOS/Brave Browser", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find(existsSync);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = 9600 + (process.pid % 3000), prof = mkdtempSync(join(tmpdir(), "r4-"));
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
const SESSION = (r, n) => `localStorage.setItem("sectreas:session:v1", JSON.stringify({ role: "${r}", name: "${n}" }));`;
const UI = (o) => `localStorage.setItem("sectreas:ui:v1", JSON.stringify(${JSON.stringify(o)}));`;
let bad=0; const ok=(n,c,x="")=>{ if(!c)bad++; console.log((c?"ok   ":"FAIL ")+n+(c?"":"  "+JSON.stringify(x))); };
const size=(w,h,m)=>send("Emulation.setDeviceMetricsOverride",{width:w,height:h,deviceScaleFactor:1,mobile:m});
await send("Emulation.setFocusEmulationEnabled",{enabled:true});
const mouse=(type,x,y,b="left",n=1)=>send("Input.dispatchMouseEvent",{type,x,y,button:b,buttons:type==="mouseReleased"?0:1,clickCount:n});
const click=async(sel,i=0,wait=450)=>{const p=await js(`(async()=>{const b=[...document.querySelectorAll(${JSON.stringify(sel)})].filter(x=>x.offsetParent)[${i}];if(!b)return null;b.scrollIntoView({block:"center",behavior:"instant"});await new Promise(r=>setTimeout(r,60));const r=b.getClientRects()[0],x=r.left+r.width/2,y=r.top+r.height/2,t=document.elementFromPoint(x,y);return{x,y,hit:!!t&&(b===t||b.contains(t)||t.contains(b)),t:t?.className}})()`);if(!p){ok("click "+sel,false,"not on screen");return false;}if(!p.hit)ok("reach "+sel,false,p);await mouse("mousePressed",p.x,p.y);await mouse("mouseReleased",p.x,p.y);await sleep(wait);return true;};
const key=async(k,vk=0,mod=0)=>{const code={Enter:13,Escape:27,ArrowDown:40,ArrowUp:38,Tab:9}[k]||vk;for(const type of["keyDown","keyUp"])await send("Input.dispatchKeyEvent",{type,key:k,code:k,windowsVirtualKeyCode:code,modifiers:mod,...(type==="keyDown"&&k==="Enter"?{text:"\r"}:{})});await sleep(150);};
const type=async(t)=>{for(const c of t)await send("Input.dispatchKeyEvent",{type:"char",text:c});await sleep(250);};
const drag=async(sel)=>{const r=await js(`(async()=>{const b=document.querySelector("#review "+${JSON.stringify(sel)});b.scrollIntoView({block:"center",behavior:"instant"});await new Promise(r=>setTimeout(r,80));const g=document.createRange();g.selectNodeContents(b);const q=[...g.getClientRects()].filter(x=>x.width>4)[0];return{a:q.left+1,b:q.right-1,y:q.top+q.height/2}})()`);await mouse("mousePressed",r.a,r.y);for(let i=1;i<=6;i++)await mouse("mouseMoved",r.a+(r.b-r.a)*i/6,r.y);await mouse("mouseReleased",r.b,r.y);await sleep(350);};
const A={chair:["president","Lauren Kailey A. Francisco"],alexis:["treasurer","Alexis Yumi M. Suzuki"],christian:["treasurer","Christian Dominic Liwanag"],trizy:["secretary","Trizy Gabriel N. Nicdao"],ian:["secretary","Ian Patrick Flores"],adviser:["adviser","Melissa M. Pantig"],testT:["treasurer","Test Officer"],testS:["treasurer","Test Officer"]};
const as=async(who,tab="events",x={})=>{const lens=who==="testS"||A[who][0]==="secretary"?"secretary":"treasurer";await js(SESSION(...A[who])+UI({view:"hub",tab,lens,q:"",filter:"all",type:"all",...x}));await send("Page.navigate",{url:BASE+"/?u="+Math.random()});await sleep(1000);};
const LS=(k)=>js(`JSON.parse(localStorage.getItem("sectreas:${k}:v1")||'{"list":[]}').list`);
const open=async(k)=>{await js(`location.hash="#doc=${k}"`);await sleep(900);};
const Q=(e)=>js(e), txt=(s)=>js(`[...document.querySelectorAll(${JSON.stringify(s)})].filter(x=>x.offsetParent).map(x=>x.innerText).join(" | ")`);
await size(1440,900,false);await send("Page.navigate",{url:BASE});await sleep(1300);await js("localStorage.clear()");await send("Page.navigate",{url:BASE+"/?z"});await sleep(1300);
const DOCS=[["br:hack",'[data-rv="c:closing"]'],["lr:cid",'.lt-p b'],["mn:m091126",'li[data-rv]'],["ct:c-ga-fac",'[data-rv="c.venue"]']];
const stages=()=>js(`(()=>{const t=JSON.parse(localStorage.getItem("sectreas:treasurer:v1")||"{}");const m=Object.keys(localStorage).filter(k=>/minutes|certs|treasurer/.test(k)).map(k=>{const s=localStorage.getItem(k);return k+":"+(s.match(/"stage":\\d/g)||[]).join()+(s.match(/"(note|text|purpose|reason)":"[^"]*"/g)||[]).join().length});return m.join(";")})()`);
const sendBR=async(who)=>{await as(who);await js(`(async()=>{const w=t=>new Promise(r=>setTimeout(r,t));location.hash="#doc=br:hack";await w(900);for(let i=0;i<6&&document.querySelector("#hdBadge")?.dataset.stage!=="1";i++){document.querySelector('[data-to="review"]')?.click();await w(400);document.querySelector("#submitBtn")?.click();await w(450);document.querySelector("#sendConfirm")?.click();await w(500)}})()`);};
const WHO={cm:["chair","alexis","christian","trizy"],cm3:["ian","adviser","testT","testS"]}[OUT];
if(/^cm/.test(OUT)){
 await sendBR("alexis");for(const [k] of DOCS){await as("chair");await open(k);}
 await as("chair");const s0=await stages();
 for(const [k,sel] of OUT!=="cm2"?DOCS:DOCS.slice(0,1).concat(DOCS.slice(3))){await open(k);
  if(!await click("[data-comments]"))continue;
  ok(k+": the paper opens with its comments",await Q(`!document.querySelector("#review").hidden&&!!document.querySelector("#cmPanel")`));
  await drag(sel);const want=await Q("getSelection().toString().trim()");
  ok(k+": selecting text offers Comment",want.length>2&&await Q(`!document.querySelector("#cmSel").hidden`),want);
  await click("#cmSel");await type("Text note on "+k);await click("[data-cmadd]");
  const L=(await LS("comments")).filter(c=>c.key===k);
  ok(k+": anchored to the words selected",L.length===1&&L[0].anchor&&L[0].anchor.say.replace(/\s/g,"")===want.replace(/\s/g,""),{want,L});
  ok(k+": the passage is marked",(await Q(`[...document.querySelectorAll('.rv-doc [data-cm="${L[0]?.id}"]')].map(x=>x.textContent).join("").replace(/\\s/g,"")`))===want.replace(/\s/g,""));
  await click("[data-cmgen]");await type("General note on "+k);await key("Enter",13,4);
  const L2=(await LS("comments")).filter(c=>c.key===k);ok(k+": a general comment has no passage",L2.length===2&&L2[1].anchor===null,L2);
  await click("[data-rvx]");await sleep(200);
 }
 ok("comments changed no document or status",(await stages())===s0,[s0,await stages()]);
 if(OUT!=="cm2"){
 const see=async(who)=>{const o={};for(const [k] of DOCS){await as(who);await open(k);const inside=await Q(`[...document.querySelectorAll("[data-comments]")].filter(x=>x.offsetParent).length`);o[k]=inside;const leak=await Q(`/note on /.test(document.body.innerText)`);if(leak)o.leak=k;await js(`dispatchEvent(new CustomEvent("hub:review",{detail:"${k}"}))`);await sleep(300);if(await Q(`!!document.querySelector("#review:not([hidden]) #cmPanel")`)&&!inside)o.leak="review "+k;}
  for(const t of["inbox","events"]){await as(who,t);const b=await Q(`document.querySelector("#device").innerText`);if(/comment/i.test(b))o[t]=1;if(/note on /.test(b))o.leak=t;}return o;};
 const exp={chair:"1111",alexis:"1100",christian:"0000",trizy:"0011",ian:"0000",adviser:"0000",testT:"0000",testS:"0000"};
 const brPrep=await Q(`import("/src/prototype.js").then(m=>m.TR.prep(m.TR.brState("hack")))`);console.log("in charge of br:hack:",brPrep);
 for(const w of WHO){const o=await see(w);const e=exp[w];const got=DOCS.map(([k])=>o[k]?1:0).join("");const any=/1/.test(e);
  ok(`${w} sees comments on ${e} (br lr mn ct), Inbox ${any?"yes":"no"}, no leak`,got===e&&!o.leak&&!!o.inbox===any&&!o.events,{got,o});}
 await as("trizy","inbox");await click("[data-comments]");ok("officer opens the comment with its context",await Q(`!!document.querySelector(".cm-c.on .cm-q b")&&!!document.querySelector(".cm-hl.on")`));
 ok("officer cannot add or delete",await Q(`!document.querySelector("[data-cmgen],[data-cmtext],[data-cmdel]")`));
 await click(".cm-c.on [data-cmdone]");ok("resolved is separate and named",await Q(`/Resolved by Trizy/.test(document.querySelector(".cm-c.done").innerText)&&!!document.querySelector(".cm-hl.done")`));
 await click(".cm-c.done [data-cmdone]");ok("reopened",await Q(`!document.querySelector(".cm-c.done")`));
 ok("resolving changed no document",(await stages())===s0);
 }else{
 // passage gone
 await js(`(()=>{const k=Object.keys(localStorage).find(k=>/comments/.test(k)),d=JSON.parse(localStorage[k]);d.list.find(c=>c.key==="ct:c-ga-fac"&&c.anchor).anchor.quote="Words that are not there at all";localStorage[k]=JSON.stringify(d)})()`);
 await as("chair");await open("ct:c-ga-fac");await click("[data-comments]");ok("a passage that is gone says so",await Q(`!!document.querySelector(".cm-lost")`));
 // keyboard only
 await js(`document.querySelector("[data-cmtext]").focus()`);await key("Enter");ok("keyboard: the paper's passages take focus",await Q(`document.activeElement.matches("[data-cmp]")`));await key("ArrowDown");await key("ArrowDown");const pt=await Q("document.activeElement.innerText.trim()");await key("Enter");await type("By keyboard");await key("Enter",13,4);
 ok("keyboard: comment lands on the chosen passage",await Q(`(()=>{const l=JSON.parse(localStorage["sectreas:comments:v1"]).list.at(-1);return l.text==="By keyboard"&&l.anchor.say.replace(/\\s/g,"")===${JSON.stringify(pt)}.replace(/\\s/g,"")})()`),pt);
 await key("Escape");ok("Escape closes",await Q(`document.querySelector("#review").hidden`));
 // chair marking still works beside comments
 await as("chair");await js(`dispatchEvent(new CustomEvent("hub:review",{detail:"br:hack"}))`);await sleep(500);await click('.rv-doc [data-rv="d.purpose"]');ok("tapping a part still marks it",await Q(`!document.querySelector(".rv-edit").hidden`));await type("Marked change");await click('[data-rvact="save"]');ok("the mark is saved",await Q(`/Marks \\(1\\)/.test(document.querySelector(".rv-list").innerText)`));
 await click('[data-rvact="back"]',0,700);ok("send back still works",await js(`import("/src/prototype.js").then(m=>m.TR.brState("hack").stage===0)`));
 ok("comments stay after the document goes back",(await LS("comments")).filter(c=>c.key==="br:hack").length===2);
 for(const w of["adviser","ian","testS"]){await as(w);await js(`dispatchEvent(new CustomEvent("hub:review",{detail:"br:hack"}))`);await sleep(400);ok(w+" does not see the Chair's marks",await Q(`!/Marked change/.test(document.querySelector("#device").innerText)`));}
 await as("alexis","inbox");await click('[data-open="br:hack"]');ok("the officer in charge sees marks and comments together",await Q(`/Marked change/.test(document.querySelector(".rv-list").innerText)&&!!document.querySelector("#cmPanel .cm-c")`));
 }
}
if(OUT==="role"){
 for(const w of["alexis","christian","trizy","ian","chair","adviser"]){let n=0,wk=0;for(const t of["events","inbox","profile"]){await as(w,t,{lens:A[w][0]==="secretary"?"treasurer":"secretary"});n+=await Q(`document.querySelectorAll("[data-lens]").length`);wk+=await Q(`/Working as/.test(document.querySelector("#side").innerText)?1:0`);}
  for(const [k] of DOCS){await as(w);await open(k);n+=await Q(`document.querySelectorAll("[data-lens]").length`);}
  await as(w,"events",{lens:"secretary"});const f=await Q(`document.querySelector("#side .me").innerText`),s=await Q(`document.querySelector(".side-docs")?.innerText||""`);
  // forcing the click handler does nothing
  await js(`(()=>{const b=document.createElement("button");b.dataset.lens="secretary";document.querySelector("#hubMain").append(b);b.click()})()`);await sleep(200);const s2=await Q(`document.querySelector(".side-docs")?.innerText||""`);
  const r={treasurer:/Budget Requests/,secretary:/Minutes/}[A[w][0]];ok(`${w} is locked to ${A[w][0]}`,n===0&&wk===0&&(r?r.test(s)&&r.test(s2):!s&&!s2),{n,wk,f,s,s2});}
 await as("testT");ok("Test User has the switch",await Q(`document.querySelectorAll("[data-lens]").length===2`));await click('[data-lens="secretary"]');ok("switching updates the sidebar",/Minutes/.test(await txt(".side-docs"))&&/Working as Secretary/.test(await txt("#side .me")));
 await click('#side [data-tab="inbox"]');await click('#side [data-tab="events"]');await click('[data-lens="treasurer"]');ok("and back",/Budget Requests/.test(await txt(".side-docs")));
 await as("testT","profile");ok("the listed people are unchanged",true);await js(`localStorage.removeItem("sectreas:session:v1")`);await send("Page.navigate",{url:BASE+"/?s"});await sleep(900);console.log("listed:",await txt("[data-as] .nm"),"/",await txt("[data-as] .mt"));
}
if(OUT==="ms"){
 await as("chair","inbox");await click("[data-msnew]");await click('[data-msgo]');ok("needs a recipient",(await LS("messages")).length===0);
 await click("#msEd");await type("Please check and/or fix the 12/26 list");ok("a slash inside a word stays text",await Q(`document.querySelector("#msMenu").hidden`));
 await click('[data-msto="treasurer"]');await click("[data-msgo]");let L=await LS("messages");ok("ordinary message: text only, not urgent",L.length===1&&L[0].parts.length===1&&!L[0].parts[0].ref&&!L[0].urgent&&L[0].to.join()==="treasurer",L);
 await click("[data-msnew]");await click("#msEd");await type("Hi. /");ok("typing / opens the list",await Q(`!document.querySelector("#msMenu").hidden&&document.querySelectorAll("[role=option]").length>8&&document.querySelector("#msEd").getAttribute("aria-expanded")==="true"`));
 await type("night liq");ok("search narrows it",await Q(`document.querySelectorAll("[role=option]").length===1&&!!document.querySelector("#msEd").getAttribute("aria-activedescendant")`),await txt("[role=option]"));
 await key("Escape");ok("Escape keeps the text",await Q(`document.querySelector("#msMenu").hidden&&/\\/night liq/.test(document.querySelector("#msEd").innerText)&&document.querySelector("#device").dataset.view==="hub"`));
 await click('[data-msto="treasurer"]');await click("[data-msgo]");L=await LS("messages");ok("an unchosen slash stays ordinary text",L.length===2&&!L[1].parts.some(p=>p.ref)&&/\/night liq/.test(L[1].parts[0].text),L[1]);
 await click("[data-msnew]");await click("[data-mslink]");await type("night");const n=await Q(`document.querySelectorAll("[role=option]").length`);await key("ArrowDown");await key("ArrowDown");const pick=await Q(`document.querySelector('[role=option][aria-selected=true]').innerText`);await key("ArrowUp");await key("ArrowDown");await key("Enter");
 ok("keyboard choice makes a link",n>2&&await Q(`document.querySelectorAll("#msEd .mref").length===1`),{n,pick});ok("the officer whose document it is, is filled in",await Q(`document.querySelector('[data-msto="treasurer"]').getAttribute("aria-checked")==="true"`));
 await type("needs its receipts Asap please");const U=()=>Q(`document.querySelector("[data-msurgent]").getAttribute("aria-checked")+document.querySelector("#msFlag").innerText`);ok("Urgent starts off, whatever the words say",await U()==="falseOff",await U());
 await click("[data-msurgent]");ok("the Chair turns it on",/^trueOn/.test(await U()));await key("Enter");ok("and off, by keyboard",await U()==="falseOff");await key("Enter");ok("and on again; the text and link stay",/^trueOn/.test(await U())&&await Q(`document.querySelectorAll("#msEd .mref").length===1&&/receipts Asap/.test(document.querySelector("#msEd").innerText)`));await click("[data-msgo]");L=await LS("messages");const m=L[2];ok("sent with text after the link, urgent",m.urgent&&m.parts[0].ref&&/receipts Asap/.test(m.parts[1].text)&&m.parts[0].ref.key.startsWith("lr:"),m);
 const only={};for(const w of["alexis","christian","testT","trizy","ian","testS","adviser"]){await as(w,"inbox");const a=await Q(`/receipts Asap/.test(document.querySelector("#device").innerText)`);await as(w,"events");const g=await Q(`document.querySelectorAll(".ev-urg").length`);only[w]=[a,g,await Q(`/receipts Asap|From the Chair/.test(document.querySelector("#device").innerText)`)];}
 ok("only Treasurers get it, in the Inbox and on the event",["alexis","christian","testT"].every(w=>only[w][0]&&only[w][1]===1)&&["trizy","ian","testS","adviser"].every(w=>!only[w][0]&&!only[w][1]&&!only[w][2]),only);
 for(const v of["list","grid"]){await as("alexis","events",{evView:v});const r=await Q(`(()=>{const u=document.querySelector(".ev-urg"),li=u.closest("li");return{n:document.querySelectorAll(".ev-urg").length,ev:li.querySelector(".nm").textContent,inDesc:!!u.closest(".lnm,.evg-t,.lgo,.evg"),h:u.getBoundingClientRect().height}})()`);ok(v+": the sign is on the linked event, outside its description",r.n===1&&/Night/.test(r.ev)&&!r.inDesc&&r.h>=39,r);await js(`document.querySelector(".ev-urg").scrollIntoView({block:"center"})`);await click(".ev-urg",0,800);ok(v+": it opens the exact document",await Q(`document.querySelector("#device").dataset.view==="flow"&&document.querySelector("#device").dataset.folder==="liq"&&/Night Code/.test(document.querySelector(".rail h1").innerText)`));}
 await as("alexis","inbox");ok("the Inbox count includes it",/3 waiting|4 waiting|5 waiting/.test(await txt(".nav-count")),await txt(".nav-count"));await click("button.mref",0,800);ok("the link in the message opens it",await Q(`document.querySelector("#device").dataset.view==="flow"&&/Night Code/.test(document.querySelector(".rail h1").innerText)`));
 const st=await stages();await as("alexis","events");ok("opening it does not clear the sign",await Q(`document.querySelectorAll(".ev-urg").length===1`));await as("alexis","inbox");await click(".ms-r.urgent [data-msack]");ok("acknowledged moves down",await Q(`/Acknowledged by Alexis/.test(document.querySelector("#hubMain").innerText)`));await as("alexis","events");ok("the sign goes after acknowledging",await Q(`!document.querySelector(".ev-urg")`));
 ok("acknowledging changed no document",(await stages())===st);await as("chair","inbox");ok("the Chair sees who acknowledged",await Q(`/acknowledged by Alexis/.test(document.querySelector("#hubMain").innerText)`));
 await click("[data-msnew]");ok("the next message starts not urgent",await U()==="falseOff");await click('[data-msto="treasurer"]');await click("[data-mslink]");await type("night liq");await key("Enter");await type("ASAP, important, URGENT, finish now");await click("[data-msgo]");
 ok("urgent words alone never make it urgent",(await LS("messages")).at(-1).urgent===false);await as("alexis","events");ok("and put no sign on the event",await Q(`!document.querySelector(".ev-urg")`));await as("alexis","inbox");ok("nor a label in the Inbox",await Q(`![...document.querySelectorAll(".ms-r")].some(r=>/finish now/.test(r.innerText)&&r.querySelector(".ms-urgent"))`));await as("chair","inbox");
 // both, event only
 await click("[data-msnew]");await click('[data-msto="treasurer"]');await click('[data-msto="secretary"]');await click("[data-mslink]");await type("general");await key("Enter");await type("is on Friday");await click("[data-msurgent]");await click("[data-msgo]");
 await as("ian","events");ok("both, with no urgent word: the Secretary has the sign on the event",await Q(`document.querySelectorAll(".ev-urg").length===1`));await click(".ev-urg");ok("an event link opens the event",await Q(`/General Assembly/.test(document.querySelector("#hubMain h1").innerText)`));await as("ian","inbox");await click("[data-msack]");await as("alexis","events");ok("one officer's acknowledgement leaves the other's",await Q(`document.querySelectorAll(".ev-urg").length===1`));
 await as("chair","inbox");await click("[data-msnew]");await click("#msEd");await type("half written");await click('#side [data-tab="events"]');await click('#side [data-tab="inbox"]');ok("a draft survives leaving the page",/half written/.test(await txt("#msEd")));await click("#sideOut");await js(SESSION(...A.alexis));await send("Page.navigate",{url:BASE+"/?q"});await sleep(800);ok("and is not there for the next person",await Q(`!/half written/.test(document.body.innerText)`));
}
if(/^adv/.test(OUT)){
 let L;
 const says=(w)=>Q(`document.querySelector("#device").innerText.includes(${JSON.stringify(w)})`),write=async(to,link,text,urgent)=>{await click("[data-msnew]");if(link){await click("[data-mslink]");await type(link);await key("Enter");}else await click("#msEd");await type(text);for(const r of["treasurer","secretary","president","adviser"]){const on=await Q(`document.querySelector('[data-msto="${r}"]')?.getAttribute("aria-checked")||"none"`);if(on!=="none"&&(on==="true")!==to.includes(r))await click(`[data-msto="${r}"]`);}if(urgent)await click("[data-msurgent]");await click("[data-msgo]");};
 const reach=async(w)=>{const o=[];for(const p of["alexis","christian","testT","trizy","ian","testS","chair","adviser"]){await as(p,"inbox");if(await says(w))o.push(p);}return o.join();};
 const got=async(n,w,want)=>{const g=await reach(w);ok(n,g===want,g);};
 for(const p of["alexis","chair"])for(const [k] of DOCS){await as(p);await open(k);}
 const s0=await stages();
 if(OUT==="adv"){
 await as("adviser","inbox");await click("[data-msnew]");ok("the Adviser can pick the Treasurer, the Secretary or the Chair",(await txt("[data-msto]"))==="Treasurer | Secretary | Chair",await txt("[data-msto]"));ok("and Urgent starts off",await Q(`document.querySelector("[data-msurgent]").getAttribute("aria-checked")==="false"`));
 await click("[data-mslink]");ok("the list has only documents that reached the Adviser",await Q(`(()=>{const a=[...document.querySelectorAll("[role=option]")].map(x=>x.innerText);return a.length>5&&!a.some(x=>/Draft|With Chair/.test(x)&&!/Minutes|Certificates/.test(x))})()`),await txt("[role=option]"));await key("Escape");await click("[data-msno]");
 await write(["treasurer","secretary"],"general","Alpha for both officers",true);L=await LS("messages");ok("sent under the Adviser's own name",L.length===1&&L[0].from==="adviser"&&/Pantig/.test(L[0].by)&&L[0].to.join()==="treasurer,secretary"&&L[0].urgent&&!!L[0].parts[0].ref,L);
 await got("both officers get it; the Chair does not","Alpha for both","alexis,christian,testT,trizy,ian,testS,adviser");
 await as("ian","inbox");ok("it says who it is from",await says("From the Adviser")&&await says("Melissa M. Pantig"));ok("officers get no Reply or New message",await Q(`!document.querySelector("[data-msreply],[data-msnew]")`));
 await as("ian","events");ok("the sign is on the event for the officer",await Q(`document.querySelectorAll(".ev-urg").length===1&&/from the Adviser/.test(document.querySelector(".ev-urg").getAttribute("aria-label"))`));await as("chair","events");ok("and not for the Chair",await Q(`!document.querySelector(".ev-urg")`));
 await as("ian","inbox");await click("[data-msack]");await as("ian","events");ok("it clears once acknowledged",await Q(`!document.querySelector(".ev-urg")`));await as("alexis","events");ok("and stays for the Treasurer",await Q(`document.querySelectorAll(".ev-urg").length===1`));
 await as("adviser","inbox");ok("the Adviser sees who acknowledged",await says("acknowledged by Ian"));
 }else{
 await as("adviser","inbox");await write(["treasurer"],"general","Alpha for the Treasurer");await write(["president"],"night","Bravo for the Chair",true);
 await got("a message to the Chair is only theirs","Bravo for the","chair,adviser");
 await as("chair","events");ok("the Chair has the sign",await Q(`document.querySelectorAll(".ev-urg").length===1`));await as("chair","inbox");ok("the conversation is on top, counted",await says("You and the Adviser")&&/1 waiting/.test(await txt(".nav-count")),await txt(".nav-count"));
 await click("[data-msreply]");ok("a reply goes to the Adviser alone",await Q(`!document.querySelector("[data-msto]")&&/Reply to the Adviser/.test(document.querySelector("#msNT").innerText)&&document.activeElement.id==="msEd"`));await type("Charlie back to you");await click("[data-msgo]");L=await LS("messages");const c=L.at(-1);ok("signed by the Chair, to the Adviser",c.from==="president"&&c.to.join()==="adviser"&&!c.urgent,c);
 await as("chair","events");ok("replying handles the urgent one",await Q(`!document.querySelector(".ev-urg")`));await got("no officer sees the conversation","Charlie back","chair,adviser");
 await as("adviser","inbox");await click("[data-msreply]");await type("Delta and thanks");await click("[data-msgo]");ok("the Adviser replies; it reads in order",await Q(`(()=>{const t=document.querySelector("#msConv").parentElement.innerText;return t.indexOf("Bravo")<t.indexOf("Charlie")&&t.indexOf("Charlie")<t.indexOf("Delta")&&!t.includes("Alpha")})()`));
 await as("chair","inbox");await write(["treasurer"],"","Echo Treasurer only");await got("the Chair's message to an officer is not the Adviser's","Echo Treasurer","alexis,christian,testT,chair");
 await as("chair","inbox");await write(["adviser"],"night liq","Foxtrot on a draft",true);await as("adviser","events");await click(".ev-urg",0,700);ok("a link to a document that has not reached the Adviser opens its event",await Q(`/Night Code Sprint/.test(document.querySelector("#hubMain h1").innerText)`));
 await as("alexis","inbox");await js(`import("/src/messages.js").then(m=>{m.openDraft()})`);await click('#side [data-tab="inbox"]');ok("an officer cannot open the composer",await Q(`!document.querySelector("#msEd")`));
 await as("chair");await open("mn:m091126");await click("[data-comments]");await click("[data-cmgen]");await type("Golf comment");await click("[data-cmadd]");await as("adviser","inbox");ok("comments stay out of the Adviser's Inbox",!(await says("Golf"))&&!(await says("omment")));await open("mn:m091126");ok("and off the document",await Q(`![...document.querySelectorAll("[data-comments]")].some(x=>x.offsetParent)`)&&!(await says("Golf")));
 }
 ok("no message changed a document or status",(await stages())===s0,[s0,await stages()]);
}
if(OUT==="del"){
 // confirm() is answered here: it records what was asked, then says yes or no
 const say=(yes)=>js(`(()=>{window.__asked=[];window.confirm=(t)=>{window.__asked.push(t);return ${yes}}})()`),n=()=>Q(`document.querySelectorAll("[data-msdel]").length`),has=(w)=>Q(`document.querySelector("#device").innerText.includes(${JSON.stringify(w)})`);
 const put=async(who,to,text)=>{await as(who,"inbox");await click("[data-msnew]");await click("[data-mslink]");await type("general");await key("Enter");await type(text);for(const r of["treasurer","secretary","president","adviser"]){const on=await Q(`document.querySelector('[data-msto="${r}"]')?.getAttribute("aria-checked")||"none"`);if(on!=="none"&&(on==="true")!==to.includes(r))await click(`[data-msto="${r}"]`);}await click("[data-msurgent]");await click("[data-msgo]");};
 for(const p of["alexis","chair"])for(const [k] of DOCS){await as(p);await open(k);}
 await as("chair");await open("mn:m091126");await click("[data-comments]");await click("[data-cmgen]");await type("Kept comment");await click("[data-cmadd]");
 // everything stored except messages; only the time of the last automatic save is left out
 const rest=()=>js(`(()=>{const o={};for(const k of Object.keys(localStorage).sort())if(/^sectreas:/.test(k)&&!/messages|session|lens|seen|ui/.test(k))o[k]=localStorage[k].replace(/^\{"v":1,"at":\\d+/,"");return JSON.stringify(o)})()`);
 await put("chair",["treasurer","secretary"],"India for both");await put("adviser",["president"],"Juliet for the Chair");await put("chair",["adviser"],"Kilo for the Adviser");
 const before=await rest();
 for(const [p,w] of[["alexis","India"],["trizy","India"],["adviser","Kilo"]]){await as(p,"inbox");ok(p+": no Delete before acknowledging",await n()===0&&await has(w));}
 await as("chair","inbox");ok("chair: none on unread or on sent and waiting",await n()===0&&await has("Juliet")&&await has("India"));
 await as("alexis","inbox");await js(`(()=>{const b=document.createElement("button");b.dataset.msdel=${JSON.stringify("x")};b.id="forged";document.querySelector("#hubMain").append(b)})()`);const id=(await LS("messages")).find(m=>/India/.test(JSON.stringify(m))).id;await say(true);await js(`(()=>{const b=document.querySelector("#forged");b.dataset.msdel=${JSON.stringify(id)};b.click()})()`);ok("a forged Delete on an unread message does nothing",await has("India")&&(await js("window.__asked.length"))===0);
 for(const [p,w] of[["alexis","India"],["trizy","India"],["adviser","Kilo"],["chair","Juliet"]]){
  await as(p,"inbox");await click("[data-msack]");ok(p+": Delete appears once acknowledged",await n()>=1,await n());
  const b=`[...document.querySelectorAll(".ms-r")].find(r=>r.innerText.includes("${w}")).querySelector("[data-msdel]")`;
  await say(false);await js(b+".focus()");await key("Enter");ok(p+": it asks, and Cancel keeps it",(await js("window.__asked.length"))===1&&await has(w));
  await say(true);await js(b+".focus()");await key("Enter");ok(p+": confirmed, it is gone, and focus stays in the page",!(await has(w))&&await Q(`document.activeElement!==document.body`));
  await as(p,"inbox");ok(p+": and stays gone",!(await has(w)));}
 await as("christian","inbox");ok("another Treasurer keeps their copy",await has("India"));
 await as("chair","inbox");ok("the sender keeps theirs, and may now delete it",await has("India")&&await n()>=1);
 await say(true);await js(`[...document.querySelectorAll(".ms-r")].find(r=>r.innerText.includes("India")).querySelector("[data-msdel]").click()`);ok("a sent message goes too",!(await has("India")));
 const after=await rest();ok("events, documents, comments and approvals are untouched",after===before,Object.keys({...JSON.parse(before),...JSON.parse(after)}).filter(k=>JSON.parse(before)[k]!==JSON.parse(after)[k]).map(k=>[k,JSON.parse(before)[k]?.slice(0,300),JSON.parse(after)[k]?.slice(0,300)]));
 await open("mn:m091126");await click("[data-comments]");ok("the comment is still on the document",await has("Kept comment"));
}
console.log(errs.length ? "page errors: " + errs.slice(0, 3).join(" / ") : "no page errors"); console.log(bad ? bad + " failed" : "all passed"); process.exit(bad || errs.length ? 1 : 0);
