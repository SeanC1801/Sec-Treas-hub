import { me, getSession, workRole } from "./session.js";
import { DEMO, DEMO_MARK } from "./mode.js";
import { PHOTOS, loadPhotos, addPhoto, dropPhoto, keepPhoto } from "./photos.js";
import { sfx, anim, T, reduced as feelReduced } from "./feel.js";
import { stampHTML } from "./stamp.js";
import { slotHTML as sendSlotHTML, askSend, cancelSend, prepDock, updateSlip } from "./glass.js";

/* ================= data ================= */
/* v6: a budget request is a list of category lines (category · notes · amount), as the CSC template prints it */
const CATS=["Food/Refreshments","Prizes/Incentives","Certifications","Printing","Supplies/Materials","Transportation","Venue","Other"];
const FUNDS=["Org funds","Student council subsidy","Sponsorship","Fundraising","Other"];
const SAMPLE=[
  {cat:"Food/Refreshments",note:"Packed snacks and bottled water for 60 participants",amt:4560},
  {cat:"Printing",note:"Tarpaulin, certificates and event IDs",amt:3270},
  {cat:"Prizes/Incentives",note:"Tokens for the top three teams",amt:2400},
  {cat:"Supplies/Materials",note:"Extension cords for the laboratory",amt:1140}
];
const SAMPLE_PROGRAM=[
  {seg:"Registration",desc:"Participants check in and settle at their stations."},
  {seg:"Opening and Mechanics",desc:"Organizers explain the theme, the rules, the time limit and the judging criteria."},
  {seg:"Hacking Round",desc:"Teams build a working prototype within the time limit."},
  {seg:"Demos and Judging",desc:"Each team presents to the panel of judges."},
  {seg:"Awarding",desc:"Winners receive their tokens; certificates go to all participants."},
  {seg:"Picture Taking",desc:"Group documentation photo."}
];
const SAMPLE_PURPOSE="The activity is a one-day coding competition where student teams build working prototypes around a given theme. The event aims to strengthen the problem-solving, teamwork and software development skills of CCS students.";
const blankD=()=>({name:"",date:"",venue:"",participants:"",fund:"Org funds",fundOther:"",allot:"",purpose:"",program:[],cohost:{on:false,partner:"",total:""}});
const S={items:[],uid:0,open:null,step:"details",stage:0,offline:false,submitted:null,shown:0,mode:"filled",d:blankD()};

/* who the documents come from and go to (from the CSC templates; Settings holds these) */
const ORG={short:"ACM",name:"AUF-ACM Student Chapter",
  to:{name:"Wendel B. Lacson",role:"President",org:"CCS-CSC"},
  through:{name:"Alec Ezekiel M. Dela Peña",role:"Treasurer",org:"CCS-CSC"},
  president:"Lauren Kailey A. Francisco",treasurer:"Alexis Yumi M. Suzuki",adviser:"Melissa M. Pantig",
  /* who can prepare documents; each document prints whoever prepared it */
  treasurers:["Alexis Yumi M. Suzuki","Christian Dominic Liwanag"],secretaries:["Trizy Gabriel N. Nicdao","Ian Patrick Flores"],
  nick:{"Christian Dominic Liwanag":"Nico","Lauren Kailey A. Francisco":"Lauren","Alexis Yumi M. Suzuki":"Alexis","Trizy Gabriel N. Nicdao":"Trizy","Ian Patrick Flores":"Ian"},
  officers:[["Ms. Melissa Pantig","ACM Adviser","BSCS Program Chair"],["Lauren Kailey A. Francisco","Chair","BSCS 3A"],["Alistaire Marc E. Espinosa","Vice Chair","BSCS 3A"],
    ["Trizy Gabriel N. Nicdao","Secretary","BSCS 3A"],["Alexis Yumi M. Suzuki","Treasurer","BSCS 3A"],["Paul Andrei S. Calma","P.R.O","BSCS 4A"]]};

/* ---- areas ---- */
let AREA="req";
const fundLabel=d=>d.fund==="Other"?((d.fundOther||"").trim()||"Other"):d.fund;
const L={items:[],budget:[],uid:0,open:null,step:"tracker",trk:null,stage:0,req:null,submitted:null,shown:0,mode:"filled",
  d:{name:"",date:"",venue:"",fund:"Org funds",allot:""}};
const D=()=>AREA==="liq"?L:S;
/* approved budget requests: lines are [category, notes, allotted amount] */
const REQS=[
  {id:"cid",name:"Night Code Sprint (Twist-Form Hackathon)",short:"Night Code Sprint",date:"2026-09-28",venue:"EYA-CLI Laboratory",fund:"Student council subsidy",approved:"Sep 18",ok:true,
   items:[["Food/Refreshments/Materials","Refreshments and materials",800],["Cash Prizes","1st, 2nd and 3rd place",800]]},
  {id:"ga",name:"General Assembly",date:"",venue:"",fund:"",ok:true,items:[["All expenses","",1120]]},
  {id:"booth",name:"College Month Booth",date:"",venue:"",fund:"",ok:true,items:[["All expenses","",1600]]},
  {id:"lmcert",name:"Design Workshop Certification",date:"",venue:"",fund:"",ok:true,items:[["All expenses","",4280]]},
  {id:"lmsem",name:"Design Workshop Seminar",date:"",venue:"",fund:"",ok:true,items:[["All expenses","",3200]]},
  {id:"enroll",name:"Course Enrollment",date:"",venue:"",fund:"",ok:false,why:"No approved budget for this event in the tracker yet.",items:[]},
  {id:"tech",name:"Tech Talk Series",date:"",venue:"",fund:"",ok:false,why:"No approved budget for this event in the tracker yet.",items:[]}
];
if(!DEMO)REQS.length=0; /* live mode starts empty */
/* first semester: SAMPLE receipts (made-up stores, items and invoice numbers). Every amount is fictional (Dec 22: scaled so no figure
   matches the chapter's own sheet); the real purchases are not in the app. */
const TRACK_RC={"cid": [[0, "Assorted chips", "Sample Mart", "SAMPLE-0001", "Receipt #1", 20.0, 12.0], [0, "Bottled water", "Sample Mart", "SAMPLE-0001", "Receipt #1", 24.0, 10.0], [0, "Cookies (pack)", "Sample Mart", "SAMPLE-0001", "Receipt #1", 4.0, 31.2], [0, "Certificate paper", "Sample Office Supply", "SAMPLE-0002", "Receipt #2", 4.0, 40.0], [0, "Envelopes", "Sample Office Supply", "SAMPLE-0002", "Receipt #2", 3.0, 4.0], [1, "1st Place", "", "", "", 1.0, 400.0], [1, "2nd Place", "", "", "", 1.0, 240.0], [1, "3rd Place", "", "", "", 1.0, 160.0]], "ga": [[0, "Assorted snacks", "Sample Mart", "SAMPLE-0101", "Receipt #1", 30.0, 16.0], [0, "Juice drinks", "Sample Mart", "SAMPLE-0101", "Receipt #1", 24.0, 14.4], [0, "Bread rolls", "Sample Mart", "SAMPLE-0101", "Receipt #1", 8.0, 22.4]], "booth": [[0, "Textile paint", "Sample Bookstore", "SAMPLE-0201", "Receipt #1", 4.0, 72.0], [0, "Double-sided tape", "Sample Bookstore", "SAMPLE-0201", "Receipt #1", 6.0, 20.0], [0, "Specialty paper", "Sample Bookstore", "SAMPLE-0201", "Receipt #1", 4.0, 60.8], [0, "Sticker paper", "Sample Bookstore", "SAMPLE-0201", "Receipt #1", 4.0, 28.8], [0, "Styrofoam board", "Sample Office Supply", "SAMPLE-0202", "Receipt #2", 4.0, 120.0], [0, "Cardboard", "Sample Office Supply", "SAMPLE-0202", "Receipt #2", 4.0, 16.8], [0, "Acrylic paint", "Sample Office Supply", "SAMPLE-0202", "Receipt #2", 2.0, 159.2]], "lmcert": [[0, "Assorted chips", "Sample Mart", "SAMPLE-0301", "Receipt #1", 60.0, 12.4], [0, "Biscuits (pack)", "Sample Mart", "SAMPLE-0301", "Receipt #1", 20.0, 48.0], [0, "Wafer bars", "Sample Mart", "SAMPLE-0301", "Receipt #1", 10.0, 45.48], [0, "Candies (pack)", "Sample Mart", "SAMPLE-0301", "Receipt #1", 4.0, 66.32], [0, "Button pins", "Sample Print Shop", "SAMPLE-0302", "Receipt #2", 100.0, 8.0], [0, "Craft board", "Sample Office Supply", "SAMPLE-0303", "Receipt #3", 2.0, 40.0], [0, "Craft sticks", "Sample Office Supply", "SAMPLE-0303", "Receipt #3", 1.0, 16.0], [0, "Acrylic paint", "Sample Office Supply", "SAMPLE-0303", "Receipt #3", 1.0, 36.0], [0, "Cookies (pack)", "Sample Mart", "SAMPLE-0304", "Receipt #4", 5.0, 80.0], [0, "Juice drinks", "Sample Mart", "SAMPLE-0304", "Receipt #4", 16.0, 14.4], [0, "Candies (pack)", "Sample Mart", "SAMPLE-0304", "Receipt #4", 11.0, 23.08]], "lmsem": [[0, "Pastry box (dozen)", "Sample Bakeshop", "SAMPLE-0401", "Receipt #1", 5.0, 256.0], [0, "Bread assortment", "Sample Bakeshop", "SAMPLE-0402", "Receipt #2", 1.0, 420.0], [0, "Vellum board", "Sample Office Supply", "SAMPLE-0403", "Receipt #3", 30.0, 26.32], [0, "Craft board", "Sample Office Supply", "SAMPLE-0404", "Receipt #4", 4.0, 48.0], [0, "Cartolina", "Sample Office Supply", "SAMPLE-0404", "Receipt #4", 14.0, 8.0], [0, "Meal set", "Sample Fast Food", "SAMPLE-0405", "Receipt #5", 4.0, 106.4]], "enroll": [], "tech": []};
const TRACK_ALLOT={"cid": 1600.0, "ga": 1120.0, "booth": 1600.0, "lmcert": 4280.0, "lmsem": 3200.0, "enroll": null, "tech": null};

/* ================= helpers ================= */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const nf=new Intl.NumberFormat("en-PH",{minimumFractionDigits:2,maximumFractionDigits:2});
const peso=n=>"₱"+nf.format(Number(n)||0);
const amt=i=>Number(i.amt)||0;
const priced=i=>Number(i.amt)>0;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const total=()=>S.items.reduce((a,b)=>a+amt(b),0);
const reduced=()=>feelReduced();
const wide=()=>$("#device").clientWidth>=960;
const touch=()=>matchMedia("(pointer: coarse)").matches;
const dLong=d=>d?new Intl.DateTimeFormat("en-PH",{weekday:"short",month:"short",day:"numeric",year:"numeric"}).format(new Date(d+"T00:00")):"—";
const dDoc=d=>d?new Intl.DateTimeFormat("en-PH",{month:"long",day:"numeric",year:"numeric"}).format(new Date(d+"T00:00")):"—";
const ONES=["","One","Two","Three","Four","Five","Six","Seven","Eight","Nine","Ten","Eleven","Twelve","Thirteen","Fourteen","Fifteen","Sixteen","Seventeen","Eighteen","Nineteen"],TENS=["","","Twenty","Thirty","Forty","Fifty","Sixty","Seventy","Eighty","Ninety"];
function w3(n){let s="";if(n>=100){s+=ONES[Math.floor(n/100)]+" Hundred";n%=100;if(n)s+=" ";}if(n>=20){s+=TENS[Math.floor(n/10)];if(n%10)s+="-"+ONES[n%10];}else if(n)s+=ONES[n];return s;}
function words(v){const c=Math.round(v*100);let n=Math.floor(c/100);const ct=c%100;if(!n&&!ct)return"Zero Pesos Only";const p=[];[[1e9,"Billion"],[1e6,"Million"],[1e3,"Thousand"],[1,""]].forEach(([d,l])=>{const q=Math.floor(n/d);if(q){p.push(w3(q)+(l?" "+l:""));n%=d;}});return(p.join(" ")||"Zero")+" Pesos"+(ct?" and "+String(ct).padStart(2,"0")+"/100":"")+" Only";}

/* ================= quick add: English + Taglish [Bea] =================
   "60 packs snacks at 65" · "60 snacks tig-65" · "3 kahon tubig 660" · "2 x tape @45" · "3 cases of water for 660" */
const UNIT_MAP={pc:"pc",pcs:"pcs",piece:"pc",pieces:"pcs",piraso:"pcs",pack:"pack",packs:"packs",pakete:"packs",box:"box",boxes:"boxes",kahon:"boxes",case:"case",cases:"cases",set:"set",sets:"sets",bottle:"bottle",bottles:"bottles",bote:"bottles",roll:"roll",rolls:"rolls",rolyo:"rolls",ream:"ream",reams:"reams",lot:"lot",kg:"kg",kilo:"kg",sheet:"sheet",sheets:"sheets",pax:"pax"};
const GUESS=[
  ["Printing",/print|tarp|certificate|poster|sticker|lanyard|\bids?\b|flyer|banner|brochure|program|xerox|photocop/i],
  ["Food & Drinks",/snack|food|lunch|dinner|breakfast|water|tubig|drink|juice|coffee|kape|meal|bread|tinapay|rice|kanin|merienda|meryenda|pagkain|ulam/i],
  ["Prizes & Tokens",/prize|premyo|token|trophy|medal|gift|regalo|plaque|souvenir/i],
  ["Transportation",/fare|pamasahe|gas|gasolina|fuel|transport|van|jeep|grab|tricycle|bus|toll/i],
  ["Supplies",/tape|marker|paper|papel|cord|battery|ballpen|\bpen\b|folder|glue|pandikit|scissors|gunting|supplies|extension|cartolina/i]
];
const guess=n=>{for(const[c,re]of GUESS)if(re.test(n))return c;return"Other";};
function parse(text){
  let t=" "+text.replace(/\s+/g," ").trim()+" ";if(!t.trim())return null;
  const num=s=>Number(String(s).replace(/,/g,""));let qty=null,unit=null,cost=null,tot=null,m,how="";
  if((m=t.match(/\s(?:tig-?|tig\s)\s*(?:₱|php|p)?\s*([\d,]+(?:\.\d+)?)\s/i))){cost=num(m[1]);how="each";t=t.replace(m[0]," ");}
  else if((m=t.match(/\s(?:at|@)\s*(?:₱|php|p)?\s*([\d,]+(?:\.\d+)?)(?:\s*each)?\s/i))){cost=num(m[1]);how="each";t=t.replace(m[0]," ");}
  else if((m=t.match(/\s(?:for|lahat)\s*(?:₱|php|p)?\s*([\d,]+(?:\.\d+)?)\s/i))){tot=num(m[1]);t=t.replace(m[0]," ");}
  else if((m=t.match(/\s(?:₱|php)\s*([\d,]+(?:\.\d+)?)\s/i))){cost=num(m[1]);how="each";t=t.replace(m[0]," ");}
  if((m=t.match(/^\s*([\d,]+)\s*(?:x\s|×\s)?/i))){qty=num(m[1]);t=t.slice(m[0].length);}
  if((m=t.match(/^\s*([a-z]+)\b/i))&&UNIT_MAP[m[1].toLowerCase()]){unit=UNIT_MAP[m[1].toLowerCase()];t=t.slice(m[0].length);}
  if(cost==null&&tot==null&&(m=t.match(/\s([\d,]+(?:\.\d+)?)\s*$/))){tot=num(m[1]);t=t.slice(0,m.index)+" ";}
  let name=t.trim().replace(/^(of|na|ng)\s+/i,"");
  if(tot!=null){if(!qty)qty=1;cost=Math.round(tot/qty*100)/100;how="total";}
  if(!qty)qty=1;if(!unit)unit=qty>1?"pcs":"pc";
  if(!name)return{qty,unit,cost:cost??"",name:"",cat:"Other",incomplete:true,how,tot};
  name=name.charAt(0).toUpperCase()+name.slice(1);
  return{qty,unit,cost:cost??"",name,cat:guess(name),how,tot};
}

/* ================= save state ================= */
let saveT;
function setSave(kind){$$("[data-save]").forEach(s=>{s.classList.remove("saving","offline");const t=s.querySelector(".t"),sr=s.querySelector("[data-save-sr]");
  const txt=kind==="saving"?"Saving…":kind==="offline"?"Saved on this device":"Saved";if(kind!=="saved")s.classList.add(kind);t.textContent=txt;if(sr)sr.textContent=txt;});}
function saved(){stampPreparer();syncApproved();if(BOOTED){const d=D();if(d&&(AREA==="req"||L.req))d.updated=Date.now();}persist();if(S.offline){setSave("offline");return;}setSave("saving");clearTimeout(saveT);saveT=setTimeout(()=>setSave("saved"),650);}

/* ================= budget lines: quick add [Bea] =================
   "Food 450 light refreshments for guests" · "Prizes 500 para sa minigames" · "450 snacks for the guests" · "Cash prizes ₱1,000" */
const CAT_ALIAS=[
  ["Food/Refreshments",/^(food|foods|refreshments?|food\s*\/\s*refreshments|food and refreshments|pagkain|meryenda|merienda|snacks?)$/i,/snack|food|lunch|dinner|breakfast|water|tubig|drink|juice|coffee|kape|meal|bread|merienda|meryenda|pagkain|refreshment/i],
  ["Prizes/Incentives",/^(prizes?|incentives?|prizes?\s*\/\s*incentives?|premyo|tokens?)$/i,/prize|premyo|token|trophy|medal|gift|regalo|incentive|plaque|souvenir|minigame|icebreaker/i],
  ["Certifications",/^(certs?|certificates?|certifications?)$/i,/certificat/i],
  ["Printing",/^(print|printing|xerox)$/i,/print|tarp|poster|sticker|lanyard|\bids?\b|flyer|banner|program|xerox|photocop/i],
  ["Supplies/Materials",/^(supplies|supply|materials?|supplies\s*\/\s*materials)$/i,/tape|marker|paper|papel|cord|battery|ballpen|\bpen\b|folder|glue|scissors|supplies|extension|cartolina|vellum|envelop/i],
  ["Transportation",/^(transpo|transport|transportation|fare|pamasahe)$/i,/fare|pamasahe|gas|fuel|transport|van|jeep|grab|tricycle|bus|toll/i],
  ["Venue",/^(venue|place|rental)$/i,/venue|rent|hall|room/i],
  ["Other",/^(other|others|misc|miscellaneous)$/i,null]];
const titleCase=s=>s.replace(/\s+/g," ").trim().replace(/(^|[\s\/-])([a-z])/g,(m,a,b)=>a+b.toUpperCase());
const capFirst=s=>s?s.charAt(0).toUpperCase()+s.slice(1):s;
function knownCat(t){t=t.trim();const hit=CAT_ALIAS.find(([,ex])=>ex.test(t));if(hit)return hit[0];
  const used=S.items.map(i=>i.cat).find(c=>c.toLowerCase()===t.toLowerCase());return used||null;}
const guessCat=t=>{const hit=CAT_ALIAS.find(([,,re])=>re&&re.test(t));return hit?hit[0]:"Other";};
function parseLine(text){
  const t=text.replace(/\s+/g," ").trim();if(!t)return null;
  const m=t.match(/(?:₱|php\s*|\bp\s*)?(\d[\d,]*(?:\.\d+)?)/i);
  let before=t,after="",amount="";
  if(m){amount=Number(m[1].replace(/,/g,""));before=t.slice(0,m.index).trim();after=t.slice(m.index+m[0].length).trim();}
  before=before.replace(/[:\-–—]+$/,"").trim();after=after.replace(/^(for|para sa|para|sa|-|–|:)\s+/i,"").trim();
  let cat=null,note="";
  if(before&&(cat=knownCat(before)))note=after;
  else if(before&&after&&before.split(" ").length<=3&&guessCat(before)==="Other"){cat=titleCase(before);note=after;}  /* a new category typed before the amount */
  else{const all=[before,after].filter(Boolean).join(" ");cat=guessCat(all);note=all;}
  return{cat,note:capFirst(note),amt:amount===""?"":amount};}

/* ================= rendering: the budget breakdown ledger ================= */
function catOpts(cur){const set=[...new Set([...CATS,...S.items.map(i=>i.cat),cur].filter(Boolean))];return set.map(c=>`<option${c===cur?" selected":""}>${esc(c)}</option>`).join("");}
function syncCatList(){$("#catList").innerHTML=[...new Set([...CATS,...S.items.map(i=>i.cat)])].map(c=>`<option value="${esc(c)}">`).join("");}
function rowHTML(it,inked){
  const open=S.open===it.id,pen=!priced(it),i=it.id;
  return `<div class="item${pen?" pencil":""}${inked?" inked":""}" data-id="${i}" data-open="${open}">
    <button class="rowbtn" type="button" aria-expanded="${open}" aria-controls="ed${i}">
      <span class="c-cat"><span class="nm">${esc(it.cat)}</span><span class="mt">${it.note?esc(it.note):'<span class="dim">no notes</span>'}${pen?' · <span class="need">needs an amount</span>':""}</span></span>
      <span class="c-note">${it.note?esc(it.note):'<span class="dim">no notes</span>'}</span>
      <span class="c-amt" data-am>${pen?'<span class="need">needs an amount</span>':nf.format(amt(it))}</span>
    </button>
    <div class="editor" id="ed${i}"><div><div class="ed">
      <div class="two">
        <div class="field"><label for="k${i}">Budget category</label><input class="line-in" id="k${i}" data-f="cat" list="catList" autocomplete="off" value="${esc(it.cat)}"></div>
        <div class="field"><label for="c${i}">Amount</label><div class="money"><span class="peso" aria-hidden="true">₱</span><input class="line-in num-only" id="c${i}" data-f="amt" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${pen?"":nf.format(it.amt)}"></div></div>
      </div>
      <div class="field"><label for="n${i}">Notes</label><textarea class="line-in" rows="1" id="n${i}" data-f="note" placeholder="e.g. Light refreshments for attendees and guests">${esc(it.note)}</textarea></div>
      <details class="calc"><summary>Work it out from quantity × price</summary>
        <div class="calc-row"><label class="sr" for="wq${i}">Quantity</label><input class="line-in num-only" id="wq${i}" data-w="q" inputmode="decimal" placeholder="Qty"><span aria-hidden="true">×</span>
          <div class="money"><span class="peso" aria-hidden="true">₱</span><label class="sr" for="wc${i}">Price each</label><input class="line-in num-only" id="wc${i}" data-w="c" inputmode="decimal" placeholder="Price each"></div>
          <span class="calc-eq" data-w="out">= ₱0.00</span><button class="ghost sm" type="button" data-w="use">Use it</button></div></details>
      <div class="acts"><button class="textbtn danger" type="button" data-remove><svg class="i"><use href="#i-trash"/></svg>Remove</button><button class="ghost sm" type="button" data-done>Done</button></div>
    </div></div></div></div>`;
}
function renderLedger(inkedId){
  $("#emptyL").hidden=S.items.length>0;$("#brTotal").hidden=!S.items.length;
  $("#groups").innerHTML=S.items.map(it=>rowHTML(it,it.id===inkedId)).join("");
  $("#brTotV").textContent=nf.format(total())+(S.d.cohost.on?` ${ORG.short} share`:"");
  $$("#groups textarea").forEach(fit);syncCatList();
}
function fit(t){t.style.height="auto";t.style.height=t.scrollHeight+2+"px";}
function renderReads(){
  const p=parseLine($("#qa").value),r=$("#reads"),g=$('#entry [data-g="amt"]');
  if(!p){r.hidden=true;g.textContent="";return;}
  r.hidden=false;g.textContent=p.amt!==""?nf.format(p.amt):"";
  const amount=p.amt!==""?`<b>${peso(p.amt)}</b>`:`<span class="warn">no amount yet, you can add it later</span>`;
  r.innerHTML=`Reads as <label class="sr" for="qaCat">Budget category</label><select class="cat-select" id="qaCat">${catOpts(p.cat)}</select> · ${p.note?`<b>${esc(p.note)}</b>`:'<span class="warn">no notes</span>'} · ${amount}
   <span class="grow"></span><button class="ghost sm" type="submit" form="entry">Add</button>`;
}

/* ================= dock ================= */
function remainLine(){const a=Number(S.d.allot)||0,T=total(),n=S.items.length,co=S.d.cohost.on,ev=Number(S.d.cohost.total)||0;
  const cnt=`${n} ${n===1?"line":"lines"}`,pre=co?(ev?`of ${peso(ev)} event total`:"your share"):cnt;
  if(!a)return{t:pre,c:""};const left=a-T;if(!wide())return left>=0?{t:`${peso(left)} left of budget`,c:"left"}:{t:`${peso(-left)} over budget`,c:"over"};
  return left>=0?{t:`${pre} · ${peso(left)} left of ${peso(a)}`,c:"left"}:{t:`${pre} · ${peso(-left)} over the ${peso(a)} allotted`,c:"over"};}
function renderDock(){
  const d=$("#dock"),liq=AREA==="liq",Dd=D(),st=Dd.step,stg=Dd.stage;$("#dock").classList.toggle("lens-on",LENS&&!document.body.classList.contains("solid"));
  const printBtn=`<button class="ghost" type="button" data-act="print" aria-label="Print"><svg class="i"><use href="#i-print"/></svg><span class="desk-only">Print</span></button>`;
  /* a sent or approved paper keeps the same three as the preview: Copy as image, Download, Print (Dec 21) */
  const copyB=`<button class="ghost" type="button" id="copyBtn" aria-haspopup="menu" aria-expanded="false" aria-label="Copy as image"><svg class="i"><use href="#i-image"/></svg><span class="desk-only">Copy as image</span></button>`;
  const moreB=`<button class="ghost" type="button" id="moreBtn" aria-haspopup="menu" aria-expanded="false"><svg class="i"><use href="#i-down"/></svg><span class="desk-only">Download</span><span class="phone-only">More</span></button>`;
  const back=`<button class="key" type="button" id="homeBtn">Back to ${BACK.label||"Events"}</button>`;
  if(st==="tracker"){const{T,A,over}=semTotals(),df=A-T;
    d.innerHTML=`<div class="tot"><div class="l">Semester ${df<0?"deficit":"excess"}</div><div class="v">${peso(Math.abs(df))}</div><div class="s ${over?"over":"left"}">${over?`${over} ${over===1?"event":"events"} over budget`:"No event over budget"}</div></div><button class="key" type="button" data-to="details">Liquidate an event<svg class="i"><use href="#i-arrow"/></svg></button>`;}
  else if(st==="details"||st==="program"){
    const nx=liq||st==="program"?"items":"program";
    const hint=liq?(L.req?"Add the receipts":"Choose an approved request"):st==="details"?"Program flow (optional)":"Budget lines";
    d.innerHTML=`<div class="tot"><div class="l">Next</div><div class="s" style="font-size:var(--fs-sm)">${hint}</div></div><button class="key" type="button" data-to="${nx}">Continue<svg class="i"><use href="#i-arrow"/></svg></button>`;}
  else if(st==="items"){
    if(liq){const r=remainL();
      d.innerHTML=`<div class="tot" aria-live="polite"><div class="l">Actual expense</div><div class="v" id="totV">${peso(L.shown)}</div><div class="s ${r.c}">${r.t}</div></div><button class="key" type="button" data-to="proof">Continue<svg class="i"><use href="#i-arrow"/></svg></button>`;
      countTo(lActual());}
    else{const r=remainLine();
      d.innerHTML=`<div class="tot" aria-live="polite"><div class="l">${S.d.cohost.on?ORG.short+" share":"Total"}</div><div class="v" id="totV">${peso(S.shown)}</div><div class="s ${r.c}">${r.t}</div></div><button class="key" type="button" data-to="review">Preview<svg class="i"><use href="#i-arrow"/></svg></button>`;
      countTo(total());}}
  else if(st==="proof"){const P=proofState();
    d.innerHTML=`<div class="tot"><div class="l">${P.need?"Proof":"Next"}</div><div class="s ${P.need?"over":""}" style="font-size:var(--fs-sm)">${P.need?`${P.need} ${P.need===1?"ID photo":"ID photos"} missing`:"Preview & print"}</div></div><button class="key" type="button" data-to="review">Preview<svg class="i"><use href="#i-arrow"/></svg></button>`;}
  else if(st==="review"){
    d.innerHTML=`<button class="ghost" type="button" id="copyBtn" aria-haspopup="menu" aria-expanded="false" aria-label="Copy as image"><svg class="i"><use href="#i-image"/></svg><span class="desk-only">Copy as image</span></button>
      <button class="ghost" type="button" id="moreBtn" aria-haspopup="menu" aria-expanded="false"><svg class="i"><use href="#i-down"/></svg><span class="desk-only">Download</span><span class="phone-only">More</span></button>
      ${printBtn}<span style="flex:1"></span>${sendSlotHTML(wide()?"Send to the AUF-ACM Chair":"Send")}`;}
  else if(stg===1){
    d.innerHTML=`<div class="msg"><b>Sent to the Chair</b><span class="desk-only">For signing. The status above updates as it moves.</span></div>${copyB}${moreB}<button class="ghost" type="button" id="unsend">Undo send</button>${back}`;}
  else if(stg<4){
    d.innerHTML=`<div class="msg"><b>${STAGE[stg].t}</b><span class="desk-only">${STAGE[stg].s}</span></div>${copyB}${moreB}${printBtn}${back}`;}
  else{
    d.innerHTML=`<div class="msg"><b>${AREA==="liq"?"Liquidation accepted":S.past?"Approved before the hub":"You can start buying"}</b><span class="desk-only">${S.past&&AREA!=="liq"?"Lines and amounts from the tracker.":"Print it or download it for your records."}</span></div>${copyB}${moreB}${printBtn}${back}`;}
  prepDock(d);
}
function remainL(){const A=lAllot(),T=lActual(),n=lPending();
  if(!L.req)return{t:"No request picked",c:""};
  if(n)return{t:`${n} ${n===1?"receipt needs":"receipts need"} a price`,c:"over"};
  const df=A-T,w=df>=0?"excess":"deficit",v=peso(Math.abs(df));
  return {t:`${v} ${w}`,c:df>=0?"left":"over"};} /* the rail shows the allotted amount; the dock doesn't repeat it */
/* the total is set at once: counting it up changed the text inside a live region, so screen readers heard numbers mid-count (Dec 20) */
function countTo(v){const el=$("#totV");if(!el)return;D().shown=v;el.textContent=peso(v);}

/* ================= the documents: CSC template (letter + tables, Long 8.5 × 13 in) ================= */
const ORD=n=>{const s=["th","st","nd","rd"],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0]);};
const dOrdinal=d=>{if(!d)return"—";const x=new Date(d+"T00:00");return `${ORD(x.getDate())} of ${new Intl.DateTimeFormat("en-PH",{month:"long"}).format(x)} ${x.getFullYear()}`;};
const dToday=dt=>new Intl.DateTimeFormat("en-PH",{month:"long",day:"numeric",year:"numeric"}).format(dt||new Date());
/* "TWO THOUSAND PESOS", "ONE THOUSAND NINE HUNDRED SEVENTY ONE PESOS", "… PESOS AND 50/100" (template style, no hyphens) */
function wordsCaps(v){const c=Math.round((Number(v)||0)*100);let n=Math.floor(c/100);const ct=c%100;const p=[];
  [[1e9,"Billion"],[1e6,"Million"],[1e3,"Thousand"],[1,""]].forEach(([dv,l])=>{const q=Math.floor(n/dv);if(q){p.push(w3(q)+(l?" "+l:""));n%=dv;}});
  return ((p.join(" ")||"Zero")+" Pesos"+(ct?" and "+String(ct).padStart(2,"0")+"/100":"")).replace(/-/g," ").toUpperCase();}
const pm=n=>"₱"+nf.format(Number(n)||0);
const listJoin=a=>a.length<2?a.join(""):a.slice(0,-1).join(", ")+(a.length>2?",":"")+" and "+a[a.length-1];
const catPhrase=c=>c.toLowerCase().replace(/\s*\/\s*/g," and ");

/* letterhead + officer footer, drawn in code; logo slots take the real images later */
function lhHTML(){return `<div class="lh" aria-hidden="false">
  <span class="lh-bar"></span><span class="lh-corner"></span><span class="lh-par"></span>
  <div class="lh-row"><span class="lh-logo">Logo</span><span class="lh-logo wide">Logo</span>
    <div class="lh-t"><b>AUF - ACM</b><b>Student Chapter</b><span>Angeles University Foundation • College of Computer Studies</span></div></div></div>`;}
function ftHTML(){return `<div class="ft"><div class="ft-names">${ORG.officers.map(([n,r,c])=>`<div><b>${esc(n)}</b><span>${esc(r)}</span><span>${esc(c)}</span></div>`).join("")}</div>
  <span class="ft-a"></span><span class="ft-b"></span><span class="ft-c"></span><span class="ft-bar"></span></div>`;}
/* the APPROVED stamp sits on the first page of an approved paper only, dated the day the CSC approved it,
   so it shows on screen, in print and in the PDF alike (src/stamp.js). A sent paper has no stamp. */
function withStamp(html,d,id){if(!d||d.stage!==4)return html;const at=((d.log||[]).filter(l=>l.to===4).pop()||{}).at;if(!at)return html;
  return html.replace(/<section class="pg[^"]*">/,m=>m+stampHTML(id,"CSC",new Date(at)));}
const page=(body,cls="")=>`<section class="pg${cls?" "+cls:""}">${DEMO_MARK}<div class="pg-body">${body}</div></section>`;
const addressee=title=>`<div class="lt-date">${dToday(D().submitted||undefined)}<br><b>${title}</b></div>
  <div class="lt-to"><b>${esc(ORG.to.name)}</b><br><i>${esc(ORG.to.role)}</i><br>${esc(ORG.to.org)}</div>
  <div class="lt-thru"><span>Through:</span><div><b>${esc(ORG.through.name)}</b><br><i>${esc(ORG.through.role)}</i><br>${esc(ORG.through.org)}</div></div>
  <p class="lt-dear">Dear ${esc(ORG.to.org)},</p>`;
const sig=(name,role)=>`<div class="sg"><b>${esc(name)}</b><span>${esc(role)}, ${esc(ORG.name)}</span></div>`;

/* ---------- Budget Request: page 1 letter, page 2 program flow + budget breakdown ---------- */
function paperHTML(){const d=S.d,T=total(),co=d.cohost.on,ask=co&&Number(d.cohost.total)>0?Number(d.cohost.total):T;
  const act=d.name?`<b data-rv="d.name"><i>${esc(d.name)}</i></b>`:`<span class="p-need">activity name</span>`;
  const cats=[...new Set(S.items.map(i=>i.cat))].map(catPhrase);
  const covers=cats.length?(co?` The requested ${esc(ORG.name.replace(" Student Chapter",""))} share will cover its portion of the expenses for ${esc(listJoin(cats))}.`:` The requested budget will cover the expenses for ${esc(listJoin(cats))}.`):"";
  const purpose=d.purpose.trim()?`<span data-rv="d.purpose">${esc(d.purpose.trim())}</span>`:`<span class="p-need">Write what the activity is and what it aims to do.</span>`;
  const p1=page(`${addressee("Budget Request")}
    <p class="lt-p" data-rv="c:request">On behalf of the ${esc(ORG.name)}, we respectfully request a budget of <b>${wordsCaps(ask)} (${pm(ask)})</b> for the ${act}${co&&d.cohost.partner.trim()?`, co-hosted with ${esc(d.cohost.partner.trim())},`:""} scheduled on the <b data-rv="d.date">${d.date?dOrdinal(d.date):'<span class="p-need">date</span>'}</b>.</p>
    <p class="lt-p">${purpose}${covers}</p>
    <p class="lt-p" data-rv="c:closing">In view of the objectives of the activity, we respectfully request the support and approval of the ${esc(ORG.to.org)} for the proposed budget.</p>
    <p class="lt-thanks">Thank you very much!</p>
    <p class="lt-sub">Respectfully submitted,</p>
    <div class="sgs two" data-rv="c:signatures">${sig(ORG.president,"President")}${sig(prep(S),"Treasurer")}</div>
    <p class="lt-sub">Noted by:</p>
    <div class="sgs">${sig(ORG.adviser,"Faculty Adviser")}</div>`);
  const P=d.program.filter(p=>p.seg.trim()||p.desc.trim());
  const flow=P.length?`<h3 class="pt">Program Flow</h3>
    <div class="pf-meta"><span><b>Participants:</b> <span data-rv="d.participants">${esc(d.participants||"—")}</span></span><span><b>Date:</b> <span data-rv="d.date">${d.date?dDoc(d.date):"—"}</span></span><span><b>Venue:</b> <span data-rv="d.venue">${esc(d.venue||"—")}</span></span></div>
    <table class="pt-table pf-t"><thead><tr><th>#</th><th>Segment</th><th></th></tr></thead><tbody>${P.map((p,i)=>`<tr><td class="n">${i+1}</td><td data-rv="pf:${d.program.indexOf(p)}.seg"><b>${esc(p.seg)}</b></td><td data-rv="pf:${d.program.indexOf(p)}.desc">${esc(p.desc)}</td></tr>`).join("")}</tbody></table>`:"";
  const rows=S.items.length?S.items.map(i=>`<tr><td data-rv="item:${i.id}.cat"><b>${esc(i.cat)}</b></td><td data-rv="item:${i.id}.note">${esc(i.note)}</td><td class="c" data-rv="item:${i.id}.amt"><b>${priced(i)?pm(i.amt):'<span class="p-need">needs amount</span>'}</b></td></tr>`).join("")
    :`<tr><td colspan="3" class="p-empty">Budget lines you add appear here</td></tr>`;
  const p2=page(`${flow}<h3 class="pt">Budget Breakdown</h3>
    <p class="lt-p flush">The following table presents the itemized breakdown of the requested budget:</p>
    <table class="pt-table bd-t"><thead><tr><th>Budget Category</th><th>Notes</th><th>Amount</th></tr></thead><tbody>${rows}
      <tr class="pt-tot"><td colspan="2">TOTAL</td><td class="c">${pm(T)}${co?` ${ORG.short} share`:""}</td></tr></tbody></table>`);
  return withStamp(p1+p2,S,"br:"+S.ev);}

/* ================= flows: Budget Requests has two steps, Liquidation keeps three ================= */
const FLOW={
  req:{steps:[["details","Details"],["program","Program flow"],["items","Budget"],["review","Preview & print"]],show:{details:["details"],program:["program"],items:["items"],review:["review"],done:["review"]}},
  liq:{steps:[["details","Request"],["items","Receipts"],["proof","Proof"],["review","Preview & print"]],show:{tracker:["ltracker"],details:["ldetails"],items:["litems"],proof:["lproof"],review:["review"],done:["review"]}}};
const SHORT={"Program flow":"Program","Preview & print":"Preview"};
const STAGE=[
  {b:"Draft",t:"Draft",s:"Not sent yet. Only you can see it."},
  {b:"With Chair",t:"With the Chair",s:""},
  {b:"With Adviser",t:"With the Adviser",s:"Signed by the Chair. Waiting for the Adviser to note it."},
  {b:"With CSC",t:"With the CSC Treasurer",s:"Signed and noted. The CSC Treasurer forwards it to the CSC President."},
  {b:"Approved",t:"Approved by the CSC",s:""}];
const stampFmt=d=>d?new Intl.DateTimeFormat("en-PH",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}).format(d):"";
function stepOk(k){
  if(k==="review")return !!D().submitted;
  if(AREA==="liq")return k==="details"?!!L.req:k==="proof"?proofOk():L.items.length>0&&L.items.every(lp);
  if(k==="details")return !!(S.d.name&&S.d.date&&S.d.purpose.trim());
  if(k==="program")return S.d.program.some(p=>p.seg.trim());
  return S.items.length>0&&S.items.every(priced);}
/* The Bureau: the routing string on the routing slip, for drafts too: one desk per signer, cyan up to whoever has it now */
function renderRoute(){const el=$("#railRoute");if(!el)return;const Dd=D(),stg=Dd.stage||0,ret=!!(Dd.log||[]).length&&stg===0&&(Dd.log||[]).slice(-1)[0].to===0&&Dd.log.length>1;
  const desks=[["Treasurer",stg===0?(ret?"Returned to you":"Drafting"):"Prepared"],["AUF-ACM Chair","Signs"],["Adviser","Notes"],["CSC Treasurer","Receives"],["CSC","Approves"]];
  el.innerHTML=`<h2>Who has it</h2><ol>${desks.map(([n,v],i)=>{const c=stg===4||i<stg?"past":i===stg?"now":"";return `<li class="${c}"><i aria-hidden="true"></i><b>${n}</b><span>${c==="now"?(i===0?v:"Has it now"):c==="past"?(i===0?"Prepared":"Signed"):"Waiting"}</span></li>`;}).join("")}</ol>`;updateSlip();}
function renderSteps(){const F=FLOW[AREA],stp=D().step,keys=F.steps.map(s=>s[0]),idx=stp==="done"?keys.length:keys.indexOf(stp),locked=stp==="done",br=true;
  $("#railSteps").innerHTML=F.steps.map(([k,lb],i)=>{const optK=k==="program"||(k==="proof"&&!proofNeeded()),ok=stepOk(k),cur=i===idx,st=ok?"done":cur?"cur":(i<idx&&!optK)?"inc":"todo";
    const opt=optK&&!ok;
    const mk=br?(ok?'<span class="ok">Done</span>':cur?'<span class="now">In progress</span>':opt?'<span class="todo">Optional</span>':i<idx?'<span class="inc">Incomplete</span>':'<span class="todo">Not done</span>')
               :(cur?'<span class="cur" aria-hidden="true"></span>':ok?'<span class="ok">Done</span>':(i<idx&&i===0?'<span class="ok" style="color:var(--sun)">Incomplete</span>':""));
    const n=br&&ok?`<svg class="i" aria-hidden="true"><use href="#i-check"/></svg><span class="sr">${i+1}</span>`:(i+1);
    return `<li><button class="rstep" type="button" data-to="${k}" data-st="${st}"${cur?' aria-current="step"':""}${locked?" disabled":""}><span class="n">${n}</span><span class="lb">${!br&&k==="review"?"Review &amp; submit":esc(lb)}</span><span class="mark">${mk}</span></button></li>`;}).join("");
  renderRoute();
  $("#tbSteps").innerHTML=F.steps.map(([k,lb],i)=>`<li><button class="stepbtn" type="button" data-to="${k}" data-done="${stepOk(k)}"${i===idx?' aria-current="step"':""}${locked?" disabled":""}>${esc(SHORT[lb]||lb)}</button></li>`).join("");}
function renderStatus(){const Dd=D(),stg=Dd.stage,bd=$("#hdBadge");bd.hidden=false;
  $("#statusBar").hidden=!(Dd.step==="review"||Dd.step==="done");
  const g=STAGE[stg];bd.textContent=g.b;bd.dataset.stage=stg;
  $("#stNow").textContent=g.t;
  $("#stSub").textContent=stg===1?`Sent ${stampFmt(Dd.submitted)}. Waiting for the Chair’s signature.`:stg===4?(AREA==="liq"?"The CSC accepted this liquidation.":"The CSC approved the budget. You can start buying."):g.s;
  const N=[["Draft","You prepare it"],["Chair","Signs"],["Adviser","Notes"],["CSC Treasurer","Receives"],["CSC","Approves"]];
  $("#stTrack").innerHTML=N.map(([a,b],i)=>{const c=(i<stg||stg===4)?"done":i===stg?"cur":"";
    return `<li class="${c}"${i===stg?' aria-current="step"':""}><span class="tk" aria-hidden="true"></span><span class="tl">${a}</span><span class="td">${b}</span></li>`;}).join("");}
function renderReviewSteps(){if(!$("#rvStep"))return;/* design review bar is not shipped */const B=AREA==="liq"?[["tracker","Tracker"],["details","Request"],["items","Receipts"],["review","Preview"],["done","Submitted"],["approved","Approved"]]
    :[["details","Details"],["program","Program"],["items","Budget"],["review","Preview"],["done","Submitted"],["approved","Approved"]];
  const Dd=D(),cur=Dd.step==="done"&&Dd.stage===4?"approved":Dd.step;
  $("#rvStep").innerHTML="<b>Step</b>"+B.map(([k,l])=>`<button type="button" data-go="${k}" aria-pressed="${k===cur}">${l}</button>`).join("");}

function renderMeta(){const liq=AREA==="liq",Dd=D(),d=Dd.d,stp=Dd.step,F=FLOW[AREA];
  $$('[data-bind="title"]').forEach(e=>e.textContent=d.name||(liq?"Choose a request":"Untitled request"));
  $('[data-bind="date"]').textContent=dLong(d.date);$('[data-bind="venue"]').textContent=d.venue||"—";$('[data-bind="fund"]').textContent=fundLabel(d);
  $('[data-bind="allot"]').textContent=Number(d.allot)?peso(d.allot):"—";
  $("#railKicker").textContent=liq?"Liquidation report":"Budget request";
  const keys=F.steps.map(s=>s[0]),idx=keys.indexOf(stp);
  $("#tbSub").textContent=`${liq?"Liquidation":"Budget request"} · ${STAGE[Dd.stage].b}`;
  renderSteps();renderStatus();renderReviewSteps();
  $("[data-apv]").hidden=true;
  $("#phoneSigns").hidden=true;
  if(liq&&stp==="tracker"){$$('[data-bind="title"]').forEach(e=>e.textContent="First semester");$("#railKicker").textContent="Liquidation · budget tracker";
    $("#tbSub").textContent="Liquidation · A.Y. 2026–27";renderRailTrack();}
}

/* ================= navigation ================= */
function go(step,o={}){queueMicrotask(persist);
  const liq=AREA==="liq",Dd=D(),F=FLOW[AREA];
  if(step==="edit")step="items";
  if(step==="done"&&!Dd.stage)step="review"; /* returned to draft while closed: open it where it can be fixed and sent again */
  if(liq&&!L.req&&(step==="review"||step==="done")){toast("Choose an approved request first");step="details";}
  else if(step==="review"&&!o.force&&!Dd.items.length){toast(liq?"Add at least one receipt first":"Add at least one item first");$(liq?"#lqa":"#qa").focus();return;}
  Dd.step=step;closePop();const secs=F.show[step];
  $$(".step").forEach(s=>{s.hidden=!secs.includes(s.dataset.step);s.classList.remove("enter");});
  const cur=$(`.step[data-step="${secs[0]}"]`);
  if(!o.instant)secs.forEach(k=>{const el=$(`.step[data-step="${k}"]`);void el.offsetWidth;el.classList.add("enter");});
  $("#app").scrollTop=0;
  if(secs[0]==="review"){
    $("#paperBox").classList.toggle("land",false);
    $("#paper").innerHTML=liq?lpaperHTML():paperHTML();
    const need=liq?L.items.filter(i=>!lp(i)):S.items.filter(i=>!priced(i));
    $("#needBanner").hidden=!need.length||step==="done";
    $("#needText").textContent=liq?(need.length===1?"1 receipt needs a price":`${need.length} receipts need a price`):(need.length===1?"1 budget line needs an amount":`${need.length} budget lines need an amount`);
    const ok=step==="done"&&Dd.stage===4,apAt=ok&&((Dd.log||[]).filter(l=>l.to===4).pop()||{}).at;
    if(ok)setStamp(new Date(apAt||Date.now()));
    $("#paperBox").classList.toggle("stamped",ok);
    if(ok&&!(!liq&&S.past))dispatchEvent(new CustomEvent("doc:approved-shown",{detail:{key:(liq?"lr:"+(L.req&&L.req.id):"br:"+S.ev),at:apAt||0}}));
    $("#paperBtn").setAttribute("aria-label",liq?"Open the report full size":"Open the document full size");
    $("#hintZoom").classList.toggle("phone-only",!liq);$("#hintT").textContent=(touch()?"Tap":"Click")+" the paper to read it full size";}
  if(secs.includes("details")){renderFunds();fit($("#fPurpose"));}
  if(secs.includes("program"))$$("#pfList textarea").forEach(fit);
  if(secs.includes("ldetails"))renderReqs();
  if(secs.includes("lproof"))renderProof();
  $("#device").classList.toggle("trk",liq&&step==="tracker");
  dispatchEvent(new CustomEvent("hub:where")); /* the sidebar follows the open document (src/hub.js) */
  if(secs.includes("ltracker"))renderTracker();
  renderMeta();renderDock();
  if(!o.noFocus){const h=cur.querySelector("[tabindex='-1']");h&&h.focus({preventScroll:true});}
}

/* ================= budget lines: add / edit / remove ================= */
function addItem(p){const it={id:++S.uid,cat:p.cat,note:p.note,amt:p.amt};S.items.push(it);saved();renderLedger(it.id);sfx("ink");renderDock();renderMeta();
  const el=$(`.item[data-id="${it.id}"]`);el&&el.scrollIntoView({block:"nearest",behavior:reduced()?"auto":"smooth"});return it;}
$("#entry").addEventListener("submit",e=>{e.preventDefault();const p=parseLine($("#qa").value);if(!p){$("#qa").focus();return;}
  const sel=$("#qaCat");if(sel)p.cat=sel.value;addItem(p);$("#qa").value="";renderReads();$("#qa").focus();
  if(!priced(p))toast("Added in pencil. It still needs an amount");});
$("#qa").addEventListener("input",renderReads);
$("#qa").addEventListener("keydown",e=>{if(e.key==="Escape"){$("#qa").value="";renderReads();}
  if(e.key==="ArrowUp"&&!$("#qa").value&&S.items.length){e.preventDefault();toggle(S.items[S.items.length-1].id);}});

$("#groups").addEventListener("click",e=>{
  const li=e.target.closest(".item");if(!li)return;const id=Number(li.dataset.id),it=S.items.find(i=>i.id===id);
  if(e.target.closest(".rowbtn")){toggle(id);return;}
  if(e.target.closest('[data-w="use"]')){const v=calcVal(li);if(v>0){it.amt=v;li.querySelector('[data-f="amt"]').value=nf.format(v);upd(li,it);toast(`Amount set to ${peso(v)}`);}else toast("Enter a quantity and a price first");return;}
  if(e.target.closest("[data-done]")){toggle(id,false);return;}
  if(e.target.closest("[data-remove]"))remove(id);});
$("#groups").addEventListener("input",e=>{const li=e.target.closest(".item");if(!li)return;const it=S.items.find(i=>i.id==li.dataset.id);
  if(e.target.dataset.w){li.querySelector('[data-w="out"]').textContent="= "+peso(calcVal(li));return;}
  const f=e.target.dataset.f;if(!f)return;let v=e.target.value;
  if(f==="amt"){v=v.replace(/[^\d.]/g,"");it.amt=v===""?"":Number(v);}else it[f]=f==="cat"?v.trim()?v:"Other":v;
  if(e.target.tagName==="TEXTAREA")fit(e.target);upd(li,it);});
$("#groups").addEventListener("change",e=>{const f=e.target.dataset.f;if(f==="amt"&&e.target.value){const v=Number(e.target.value.replace(/[^\d.]/g,""));if(v>0)e.target.value=nf.format(v);}
  if(f==="cat"){const it=S.items.find(i=>i.id==e.target.closest(".item").dataset.id);it.cat=titleCase(e.target.value)||"Other";e.target.value=it.cat;syncCatList();upd(e.target.closest(".item"),it);}});
const calcVal=li=>{const q=Number((li.querySelector('[data-w="q"]').value||"").replace(/[^\d.]/g,""))||0,c=Number((li.querySelector('[data-w="c"]').value||"").replace(/[^\d.]/g,""))||0;return Math.round(q*c*100)/100;};
function upd(li,it){const pen=!priced(it);li.classList.toggle("pencil",pen);
  li.querySelector(".nm").textContent=it.cat||"Other";
  const nt=it.note?esc(it.note):'<span class="dim">no notes</span>';
  li.querySelector(".mt").innerHTML=nt+(pen?' · <span class="need">needs an amount</span>':"");li.querySelector(".c-note").innerHTML=nt;
  li.querySelector("[data-am]").innerHTML=pen?'<span class="need">needs an amount</span>':nf.format(amt(it));
  $("#brTotV").textContent=nf.format(total())+(S.d.cohost.on?` ${ORG.short} share`:"");
  saved();renderDock();renderSteps();}
function toggle(id,force){const was=S.open===id;S.open=(force===false||was)?null:id;
  $$("#groups .item").forEach(li=>{const o=Number(li.dataset.id)===S.open;li.dataset.open=o;li.querySelector(".rowbtn").setAttribute("aria-expanded",o);});
  if(S.open){const li=$(`#groups .item[data-id="${S.open}"]`),it=S.items.find(i=>i.id===S.open);li.querySelectorAll("textarea").forEach(fit);
    setTimeout(()=>{(priced(it)?li.querySelector('[data-f="note"]'):li.querySelector('[data-f="amt"]')).focus({preventScroll:true});li.scrollIntoView({block:"nearest",behavior:reduced()?"auto":"smooth"});},60);}
  else if(was){const b=$(`#groups .item[data-id="${id}"] .rowbtn`);b&&b.focus({preventScroll:true});}}
let lastDel;function remove(id){const i=S.items.findIndex(x=>x.id===id);lastDel={it:S.items[i],i};S.items.splice(i,1);S.open=null;saved();renderLedger();renderDock();renderSteps();
  toast(`Removed “${lastDel.it.cat}”`,()=>{S.items.splice(lastDel.i,0,lastDel.it);saved();renderLedger(lastDel.it.id);renderDock();renderSteps();});}

/* start over: clears the whole request, only after an in-page confirmation */
$("#resetBtn").addEventListener("click",()=>{const n=S.items.length;
  $("#rcD").textContent=n?`The activity details, the letter text and ${n===1?"1 budget line":n+" budget lines"} will be removed.`:"The activity details will be removed.";
  $("#resetConfirm").hidden=false;$("#rcNo").focus();});
$("#rcNo").addEventListener("click",()=>{$("#resetConfirm").hidden=true;$("#resetBtn").focus();});
$("#resetConfirm").addEventListener("keydown",e=>{if(e.key==="Escape"){e.stopPropagation();$("#rcNo").click();}});
$("#rcYes").addEventListener("click",()=>{const snap=JSON.stringify({items:S.items,d:S.d,uid:S.uid});
  S.items=[];S.open=null;S.d=blankD();S.shown=0;
  $("#resetConfirm").hidden=true;$("#qa").value="";renderReads();syncDetails();renderLedger();saved();go("details",{noFocus:true,force:true,instant:true});$("#fName").focus();
  toast("Request cleared",()=>{Object.assign(S,JSON.parse(snap));syncDetails();renderLedger();saved();go("details",{noFocus:true,force:true,instant:true});});});

/* ================= details ================= */
function renderFunds(){$("#fundTags").innerHTML=FUNDS.map(f=>`<button type="button" class="tagbtn" role="radio" aria-checked="${f===S.d.fund}" data-fund="${esc(f)}">${esc(f)}</button>`).join("");
  $("#fundOtherF").hidden=S.d.fund!=="Other";
  const c=S.d.cohost.on;$("#hostTags").innerHTML=[["solo","Only "+ORG.name.replace(" Student Chapter","")],["co","Co-hosted"]].map(([k,l])=>`<button type="button" class="tagbtn" role="radio" aria-checked="${(k==="co")===c}" data-host="${k}">${esc(l)}</button>`).join("");
  $("#cohostF").hidden=!c;}
$("#fundTags").addEventListener("click",e=>{const b=e.target.closest("[data-fund]");if(!b)return;S.d.fund=b.dataset.fund;renderFunds();saved();renderMeta();
  if(S.d.fund==="Other")$("#fOther").focus();else $(`[data-fund="${CSS.escape(S.d.fund)}"]`).focus();});
$("#hostTags").addEventListener("click",e=>{const b=e.target.closest("[data-host]");if(!b)return;S.d.cohost.on=b.dataset.host==="co";renderFunds();renderLedger();saved();renderMeta();renderDock();
  if(S.d.cohost.on)$("#fPartner").focus();else $('[data-host="solo"]').focus();});
[["#fName","name"],["#fDate","date"],["#fVenue","venue"],["#fPart","participants"],["#fOther","fundOther"],["#fPurpose","purpose"]].forEach(([s,k])=>$(s).addEventListener("input",e=>{S.d[k]=e.target.value;if(e.target.tagName==="TEXTAREA")fit(e.target);saved();renderMeta();}));
$("#fPartner").addEventListener("input",e=>{S.d.cohost.partner=e.target.value;saved();renderDock();});
/* money fields: numbers only; letters are refused with a short note */
let allotT;function numErr(el){if(el.id!=="fAllot"){toast("Numbers only");return;}$("#allotErr").hidden=false;el.setAttribute("aria-invalid","true");clearTimeout(allotT);allotT=setTimeout(()=>{$("#allotErr").hidden=true;el.removeAttribute("aria-invalid");},2800);}
document.addEventListener("beforeinput",e=>{if(e.target.classList&&e.target.classList.contains("num-only")&&e.data&&/[^\d.,]/.test(e.data)){e.preventDefault();numErr(e.target);}},true);
function cleanNum(el){const raw=el.value;let v=raw.replace(/[^\d.,]/g,"");const p=v.indexOf(".");if(p>-1)v=v.slice(0,p+1)+v.slice(p+1).replace(/\./g,"");
  if(v!==raw){const pos=Math.max(0,(el.selectionStart||v.length)-(raw.length-v.length));el.value=v;try{el.setSelectionRange(pos,pos);}catch(_){}numErr(el);}return v.replace(/,/g,"");}
$("#fAllot").addEventListener("input",e=>{S.d.allot=cleanNum(e.target);saved();renderMeta();renderDock();});
$("#fEvTotal").addEventListener("input",e=>{S.d.cohost.total=cleanNum(e.target);saved();renderDock();});
["#fAllot","#fEvTotal"].forEach(s=>$(s).addEventListener("change",e=>{const v=Number(String(e.target.value).replace(/[^\d.]/g,""));if(v>0)e.target.value=nf.format(v);}));
function syncDetails(){const d=S.d;$("#fName").value=d.name;$("#fDate").value=d.date;$("#fVenue").value=d.venue;$("#fPart").value=d.participants;$("#fOther").value=d.fundOther||"";
  $("#fAllot").value=Number(d.allot)?nf.format(d.allot):"";$("#fPurpose").value=d.purpose;$("#fPartner").value=d.cohost.partner;$("#fEvTotal").value=Number(d.cohost.total)?nf.format(d.cohost.total):"";
  renderFunds();renderProgram();requestAnimationFrame(()=>fit($("#fPurpose")));}

/* program flow: optional segments, printed on page 2 */
function renderProgram(){const P=S.d.program;
  $("#pfList").innerHTML=P.map((p,i)=>`<li class="pf-row" data-i="${i}"><span class="pf-n" aria-hidden="true">${i+1}</span>
    <div class="field"><label class="sr" for="pfs${i}">Segment ${i+1}</label><input class="line-in" id="pfs${i}" data-pf="seg" autocomplete="off" placeholder="Segment" value="${esc(p.seg)}"></div>
    <div class="field"><label class="sr" for="pfd${i}">What happens in segment ${i+1}</label><textarea class="line-in pf-ta" id="pfd${i}" data-pf="desc" rows="1" placeholder="What happens">${esc(p.desc)}</textarea></div>
    <button class="icon-btn" type="button" data-pfdel aria-label="Remove segment ${i+1}"><svg class="i"><use href="#i-x"/></svg></button></li>`).join("");}
$("#pfAdd").addEventListener("click",()=>{S.d.program.push({seg:"",desc:""});renderProgram();$$("#pfList textarea").forEach(fit);saved();$(`#pfs${S.d.program.length-1}`).focus();});
$("#pfList").addEventListener("input",e=>{const r=e.target.closest(".pf-row");if(!r||!e.target.dataset.pf)return;if(e.target.tagName==="TEXTAREA")fit(e.target);S.d.program[r.dataset.i][e.target.dataset.pf]=e.target.value;saved();});
$("#pfList").addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.dataset.pf==="desc"){e.preventDefault();$("#pfAdd").click();}});
$("#pfList").addEventListener("click",e=>{const b=e.target.closest("[data-pfdel]");if(!b)return;const i=Number(b.closest(".pf-row").dataset.i),was=S.d.program[i];
  S.d.program.splice(i,1);renderProgram();saved();const nx=$(`#pfs${Math.min(i,S.d.program.length-1)}`);(nx||$("#pfAdd")).focus();
  toast("Segment removed",()=>{S.d.program.splice(i,0,was);renderProgram();saved();});});

/* ================= global actions ================= */
document.addEventListener("click",e=>{
  const ar=e.target.closest("[data-area]");if(ar){setArea(ar.dataset.area);return;}
  const gb=e.target.closest("[data-go]");if(gb){reviewGo(gb.dataset.go);return;}
  const to=e.target.closest("[data-to]");if(to&&!to.disabled){go(to.dataset.to,{force:to.classList.contains("stepbtn")||to.classList.contains("rstep")});return;}
  if(e.target.closest("[data-close-flow]")){if(AREA==="liq"&&L.step!=="tracker"&&!BACK.hub){go("tracker");toast("Back to the tracker. Your report is saved.");}else{BACK.hub=false;dispatchEvent(new CustomEvent("hub:close"));}return;}
  if(e.target.closest("#moreBtn")){togglePop(e.target.closest("#moreBtn"));return;}
  if(e.target.closest("#copyBtn")){toggleCopyPop(e.target.closest("#copyBtn"));return;}
  const ci=e.target.closest("[data-copyimg]");if(ci){closePop();if(ci.dataset.copyimg==="all")copyAllPages();else copyPage(0);return;}
  const a=e.target.closest("[data-act]");if(a){closePop();act(a.dataset.act);return;}
  if(e.target.closest("#submitBtn")){askSend($("#dock"));return;}if(e.target.closest("#sendCancel")){cancelSend($("#dock"));return;}if(e.target.closest("#sendConfirm")){submit();return;}
  if(e.target.closest("#unsend")){D().submitted=null;D().stage=0;D().review=D().marks=null;logStage(D(),0,"Unsent");go("review",{force:true});toast("Unsent. It’s back to draft");return;}
  if(e.target.closest("#homeBtn")){dispatchEvent(new CustomEvent("hub:close"));return;}
  if(!e.target.closest("#morePop,#copyPop,#pastPop"))closePop();});
function act(k){
  if(k==="pdf"||k==="word")saveDoc(k);
  if(k==="print")doPrint();}
/* print: only the document pages, Long bond (8.5 × 13 in) */
function doPrint(){const liq=AREA==="liq";
  $("#printArea").innerHTML=`<div class="paper"><div class="paper-in">${liq?lpaperHTML():paperHTML()}</div></div>`;
  $("#pageSize").textContent="@page{size:8.5in 13in;margin:0}";
  let framed=false;try{framed=window.self!==window.top;}catch(_){framed=true;}
  try{window.print();}catch(_){}
  if(framed)toast("This preview can’t open the print dialog. Print works in the deployed app.");}
function submit(){const liq=AREA==="liq";if(liq&&!L.req){go("review");return;}
  if(liq&&!L.items.length){toast("Add at least one receipt first");go("items");return;}
  if(liq&&L.req.provisional){toast("You can send this once its budget request is approved. Your draft is saved");return;}
  const need=liq?L.items.filter(i=>!lp(i)):S.items.filter(i=>!priced(i));
  if(need.length){$("#needBanner").hidden=false;anim($("#needBanner"),[{opacity:0,transform:"translateY(-6px)"},{opacity:1,transform:"none"}],{dur:T.fast});sfx("error");toast(liq?"Add the missing price first":"Add the missing amount first");$("#needFix").focus();return;}
  const now=new Date();D().submitted=now;D().stage=1;D().review=D().marks=null;logStage(D(),1);
  go("done",{noFocus:true});sfx("send");
  anim($("#paperBox"),[{transform:"translateY(0)"},{transform:"translateY(-6px)",offset:.45},{transform:"translateY(0)"}],{dur:T.slow});
  /* The Bureau: the folder is carried one desk along (a short slide to the right), and the routing string reaches the Chair */
  anim($("#main"),[{transform:"translateX(0)"},{transform:"translateX(14px)",offset:.45},{transform:"translateX(0)"}],{dur:T.slow});
  anim($("#statusBar"),[{opacity:0,transform:"translateY(6px)"},{opacity:1,transform:"none"}],{dur:T.fast,delay:120});
  setTimeout(()=>$("#homeBtn")&&$("#homeBtn").focus(),60);}
$("#needFix").addEventListener("click",()=>{
  if(AREA==="liq"){go("edit");const it=L.items.find(i=>!lp(i));if(it)setTimeout(()=>toggleL(it.id),240);return;}
  go("edit");const it=S.items.find(i=>!priced(i));if(it)setTimeout(()=>toggle(it.id),240);});
$("#peekBtn").addEventListener("click",()=>openZoom());
$("#lpeek").addEventListener("click",()=>openZoom());
/* start from a past request: copies an approved budget's lines into this one (senior's "clone previous event"), with Undo */
function pastSources(){const out=REQS.filter(r=>r.ok&&!r.fromBR&&!r.provisional&&r.items&&r.items.length).map(r=>({key:"r:"+r.id,name:r.short||r.name,when:r.approved?"Approved "+r.approved:"Approved",lines:r.items.map(([cat,note,amt])=>({cat,note,amt:Number(amt)}))}));
  for(const ev in BRS){const b=BRS[ev];if(ev===S.ev||!b.items||!b.items.length)continue;out.push({key:"b:"+ev,name:b.d&&b.d.name||"Budget request",when:STAGE[b.stage||0].b,lines:b.items.map(i=>({cat:i.cat,note:i.note,amt:Number(i.amt)||0}))});}
  return out;}
$("#pastBtn").setAttribute("aria-haspopup","menu");$("#pastBtn").setAttribute("aria-expanded","false");
$("#pastBtn").addEventListener("click",e=>{e.stopPropagation();const p=$("#pastPop"),btn=$("#pastBtn");if(p.classList.contains("open")){closePop();return;}closePop();
  const L=pastSources();
  p.innerHTML=L.length?L.map(s=>`<button type="button" role="menuitem" data-past="${esc(s.key)}"><span>${esc(s.name)}<small>${esc(s.when)} · ${s.lines.length} ${s.lines.length===1?"line":"lines"} · ${pm(s.lines.reduce((a,l)=>a+l.amt,0))}</small></span></button>`).join(""):`<p class="pop-empty">No past requests with budget lines yet.</p>`;
  popAt(btn,p,true);p.style.setProperty("--origin","bottom left");p.classList.add("open");btn.setAttribute("aria-expanded","true");setTimeout(()=>p.querySelector("button")?.focus(),20);});
$("#pastPop").addEventListener("click",e=>{const b=e.target.closest("[data-past]");if(!b)return;const s=pastSources().find(x=>x.key===b.dataset.past);closePop();if(!s)return;
  const before=JSON.stringify({items:S.items,uid:S.uid});
  s.lines.forEach(l=>S.items.push({id:++S.uid,cat:l.cat,note:l.note,amt:l.amt}));saved();renderLedger();renderDock();renderMeta();
  toast(`Copied ${s.lines.length} ${s.lines.length===1?"line":"lines"} from ${s.name}. Check the amounts`,()=>{const o=JSON.parse(before);S.items=o.items;S.uid=o.uid;saved();renderLedger();renderDock();renderMeta();});});
$("#paperBtn").addEventListener("click",()=>{if(!wide()||AREA==="liq")openZoom();});
/* preview overlay: Close button, Esc, or a click outside the paper all leave it, and focus goes back */
let zoomFrom=null;
function openZoom(html){const liq=AREA==="liq";zoomFrom=document.activeElement;
  $("#zoomBox").classList.toggle("land",false);$("#paperZoom").innerHTML=typeof html==="string"?html:(liq?lpaperHTML():paperHTML());
  $("#zoomT").textContent=liq?"Liquidation report":"Budget request";$("#zoomPrint").hidden=false;
  $("#zoom").classList.add("open");$("#zoom .scroller").scrollTop=0;$("#zoomClose").focus();}
function closeZoom(silent){const z=$("#zoom");if(!z.classList.contains("open"))return;z.classList.remove("open");if(!silent&&zoomFrom&&zoomFrom.focus)zoomFrom.focus({preventScroll:true});}
$("#zoomClose").addEventListener("click",()=>closeZoom());
$("#zoomPrint").addEventListener("click",()=>doPrint());
$("#zoom").addEventListener("click",e=>{if(!e.target.closest(".paper")&&!e.target.closest(".zoom-bar"))closeZoom();});
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"){if($("#zoom").classList.contains("open"))closeZoom();closePop();}
  const ed="items";
  if(e.key==="/"&&D().step===ed&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){e.preventDefault();$(AREA==="liq"?"#lqa":"#qa").focus();}
  if((e.metaKey||e.ctrlKey)&&e.key==="Enter"&&D().step===ed){e.preventDefault();go("review");}});

/* places a popover above its button, in the device's own px: on a computer the stage is drawn at 90%,
   so screen measurements are divided by that scale (z is 1 on phones) */
function popAt(btn,p,clamp){const dev=$("#device"),d=dev.getBoundingClientRect(),r=btn.getBoundingClientRect(),z=d.width/dev.offsetWidth||1;
  const left=(r.left-d.left)/z;p.style.left=Math.max(8,clamp?Math.min(left,d.width/z-p.offsetWidth-8):left)+"px";p.style.bottom=((d.bottom-r.top)/z+8)+"px";}
/* popover scales from its trigger */
function togglePop(btn){const p=$("#morePop");if(p.classList.contains("open")){closePop();return;}closePop();popAt(btn,p,false);
  p.style.setProperty("--origin","bottom left");p.classList.add("open");btn.setAttribute("aria-expanded","true");setTimeout(()=>p.querySelector("button").focus(),20);}
/* T2: the "Copy as image" choices open above their button, kept inside the screen on narrow phones */
function toggleCopyPop(btn){const p=$("#copyPop");if(p.classList.contains("open")){closePop();return;}closePop();popAt(btn,p,true);
  p.style.setProperty("--origin","bottom left");p.classList.add("open");btn.setAttribute("aria-expanded","true");setTimeout(()=>p.querySelector("button").focus(),20);}
function closePop(){[["#morePop","#moreBtn"],["#copyPop","#copyBtn"],["#pastPop","#pastBtn"]].forEach(([ps,bs])=>{const p=$(ps);if(!p||!p.classList.contains("open"))return;p.classList.remove("open");const b=$(bs);b&&b.setAttribute("aria-expanded","false");});}
addEventListener("hub:close",()=>closePop());

/* ================= T2: copy the preview as a picture, ready to paste in a chat =================
   No library and nothing saved or uploaded: each page is drawn from the same HTML and styles as the preview
   (SVG foreignObject → canvas → PNG) and put on the clipboard. Long bond, 8.5 × 13 in at 96 px per inch. */
const PIC_W=816,PIC_H=1248,PIC_GAP=24;
let picCSS=null;
function pagesCSS(){if(picCSS)return picCSS;let t="";
  for(const sh of document.styleSheets){try{for(const r of sh.cssRules)t+=r.cssText+"\n";}catch(_){/* the web font sheet can't be read; documents print in Arial */}}
  return picCSS=t.replace(/]]>/g,"");}
/* lays the document out off screen once, to measure each page and copy its HTML */
async function pagePics(){const host=document.createElement("div");host.setAttribute("aria-hidden","true");
  host.style.cssText=`position:fixed;left:-20000px;top:0;width:${PIC_W}px;pointer-events:none`;
  host.innerHTML=`<div class="paper" style="width:${PIC_W}px"><div class="paper-in">${AREA==="liq"?lpaperHTML():paperHTML()}</div></div>`;
  document.body.appendChild(host);
  try{if(document.fonts&&document.fonts.ready)await document.fonts.ready;
    await Promise.all([...host.querySelectorAll("img")].map(i=>i.decode?i.decode().catch(()=>{}):null));
    return [...host.querySelectorAll(".pg")].map(pg=>{const h=Math.max(PIC_H,Math.ceil(pg.getBoundingClientRect().height));
      pg.style.height=h+"px";pg.style.minHeight="0";return{h,html:new XMLSerializer().serializeToString(pg)};});}
  finally{host.remove();}}
/* one or more pages, stacked with a grey gap, as a PNG (or a JPEG for the PDF download) */
async function picBlob(pages,type="image/png",quality){const H=pages.reduce((a,p)=>a+p.h,0)+PIC_GAP*(pages.length-1),S=Math.min(2,Math.sqrt(16e6/(PIC_W*H))); /* sharp, but small enough for phones */
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${PIC_W}" height="${H}"><foreignObject x="0" y="0" width="100%" height="100%">`
    +`<div xmlns="http://www.w3.org/1999/xhtml" style="width:${PIC_W}px;height:${H}px;background:#E6ECF2;margin:0"><style><![CDATA[${pagesCSS()}
.pg{box-shadow:none !important;border-radius:0 !important}]]></style>`
    +`<div class="paper" style="width:${PIC_W}px"><div class="paper-in" style="gap:${PIC_GAP}px">${pages.map(p=>p.html).join("")}</div></div></div></foreignObject></svg>`;
  const img=new Image();
  await new Promise((res,rej)=>{img.onload=res;img.onerror=()=>rej(new Error("The page couldn’t be drawn"));img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);});
  const c=document.createElement("canvas");c.width=Math.round(PIC_W*S);c.height=Math.round(H*S);
  const x=c.getContext("2d");x.fillStyle="#E6ECF2";x.fillRect(0,0,c.width,c.height);x.scale(S,S);x.drawImage(img,0,0);
  return new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error("No picture")),type,quality));}
/* the clipboard write starts right inside the tap, so browsers (Safari too) allow it; the picture follows */
function putPic(blob){
  if(!(navigator.clipboard&&navigator.clipboard.write&&window.ClipboardItem)){blob.catch(()=>{});toast("This browser can’t copy pictures. Use Print instead");return Promise.resolve(false);}
  toast("Making the picture…");
  try{return navigator.clipboard.write([new ClipboardItem({"image/png":blob})]).then(()=>true,()=>{toast("The picture couldn’t be copied here. Use Print instead");return false;});}
  catch(_){blob.catch(()=>{});toast("The picture couldn’t be copied here. Use Print instead");return Promise.resolve(false);}}
let picCount=0;
function copyAllPages(){putPic(pagePics().then(all=>{picCount=all.length;return picBlob(all);})).then(ok=>{if(!ok)return;
  toast(picCount>1?`All ${picCount} pages copied as one picture. Paste it in the chat`:"Copied. Paste it in the chat");});}
function copyPage(i){putPic(pagePics().then(all=>{picCount=all.length;return picBlob([all[Math.min(i,all.length-1)]]);})).then(ok=>{if(!ok)return;const n=picCount;
  if(i+1<n)toast(`Page ${i+1} of ${n} copied. Paste it in the chat`,()=>copyPage(i+1),"Copy next page");
  else toast(n>1?`Page ${n} of ${n} copied. That’s every page`:"Copied. Paste it in the chat");});}

/* ================= T3: Download PDF and Download Word, made from the same pages as the preview =================
   No library and nothing uploaded. Chrome and Edge on a computer open a "Save as" window; other browsers save to Downloads. */
const docName=ext=>`${AREA==="liq"?"Liquidation Report":"Budget Request"} - ${String(D().d.name||"Untitled event").replace(/[\\/:*?"<>|]+/g," ").replace(/\s+/g," ").trim()}.${ext}`;
async function saveDoc(k){const pdf=k==="pdf",what=pdf?"PDF":"Word file",ext=pdf?"pdf":"docx",mime=pdf?"application/pdf":"application/vnd.openxmlformats-officedocument.wordprocessingml.document",name=docName(ext);
  let fh=null;
  /* the "Save as" window must open first, while the tap still counts */
  if(window.showSaveFilePicker){try{fh=await window.showSaveFilePicker({suggestedName:name,types:[{description:what,accept:{[mime]:["."+ext]}}]});}
    catch(e){if(e&&e.name==="AbortError")return;fh=null;}} /* cancelled: stop. Not allowed here (like a framed preview): save to Downloads */
  toast(`Making the ${what}…`);
  try{const blob=pdf?await pdfBlob():await wordBlob();
    if(fh){const w=await fh.createWritable();await w.write(blob);await w.close();toast(`${what} saved as “${fh.name}”`);}
    else{const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(u),60000);toast(`${what} downloaded. Look in your Downloads folder`);}}
  catch(_){toast(`The ${what} couldn’t be made. Use Print instead`);}}

/* PDF: each page drawn like Copy as image (as a JPEG), one picture per PDF page, Long bond 8.5 in wide (612 pt) */
async function pdfBlob(){const imgs=[];
  for(const p of await pagePics()){const b=await picBlob([p],"image/jpeg",0.92),bm=await createImageBitmap(b);
    imgs.push({bytes:new Uint8Array(await b.arrayBuffer()),w:bm.width,h:bm.height,ph:p.h*0.75});if(bm.close)bm.close();}
  const enc=new TextEncoder(),parts=[],offs=[];let len=0;
  const put=x=>{const b=typeof x==="string"?enc.encode(x):x;parts.push(b);len+=b.length;};
  const obj=(n,body)=>{offs[n]=len;put(`${n} 0 obj\n`);body();put("\nendobj\n");};
  put("%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n");
  obj(1,()=>put("<< /Type /Catalog /Pages 2 0 R >>"));
  obj(2,()=>put(`<< /Type /Pages /Kids [${imgs.map((_,i)=>`${3+i*3} 0 R`).join(" ")}] /Count ${imgs.length} >>`));
  imgs.forEach((im,i)=>{const n=3+i*3,ph=im.ph.toFixed(2),cs=`q 612 0 0 ${ph} 0 0 cm /Im0 Do Q`;
    obj(n,()=>put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 ${ph}] /Resources << /XObject << /Im0 ${n+1} 0 R >> >> /Contents ${n+2} 0 R >>`));
    obj(n+1,()=>{put(`<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.bytes.length} >>\nstream\n`);put(im.bytes);put("\nendstream");});
    obj(n+2,()=>put(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`));});
  const size=3+imgs.length*3,xref=len;
  put(`xref\n0 ${size}\n0000000000 65535 f \n`+offs.slice(1).map(o=>String(o).padStart(10,"0")+" 00000 n \n").join(""));
  put(`trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts,{type:"application/pdf"});}

/* Word: a real .docx (Word, Google Docs, WPS and LibreOffice open it) built from the preview's own pages.
   Each page is laid out off screen like the preview, then read back: paragraphs, tables, side-by-side blocks
   (as borderless tables) and photos, with the sizes, fonts, colours and borders the preview shows.
   The letterhead sits behind every page; each page's margins are its padding in the preview. 1 px = 15 twips = 9525 EMU. */
const OX_W="http://schemas.openxmlformats.org/wordprocessingml/2006/main",OX_R="http://schemas.openxmlformats.org/officeDocument/2006/relationships",
  OX_WP="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing",OX_A="http://schemas.openxmlformats.org/drawingml/2006/main",
  OX_PIC="http://schemas.openxmlformats.org/drawingml/2006/picture",OX_PKG="http://schemas.openxmlformats.org/package/2006/relationships";
const XML_HEAD=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`;
const twp=px=>Math.round((Number(px)||0)*15);
const hexC=c=>{const m=String(c).match(/[\d.]+/g);if(!m||m.length<3||(m.length>3&&+m[3]===0))return null;return m.slice(0,3).map(v=>Math.round(+v).toString(16).padStart(2,"0")).join("").toUpperCase();};
const xmlText=s=>esc(String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,""));
const oxGraphic=(rid,id,cx,cy)=>`<a:graphic xmlns:a="${OX_A}"><a:graphicData uri="${OX_PIC}"><pic:pic xmlns:pic="${OX_PIC}"><pic:nvPicPr><pic:cNvPr id="${id}" name="Picture ${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic>`;
/* pictures go in as PNG or JPEG (Word can't show every type a phone camera makes) */
async function oxImage(src,el){try{const b=await (await fetch(src)).blob();
  if(/^image\/(png|jpeg)$/.test(b.type))return{bytes:new Uint8Array(await b.arrayBuffer()),ext:b.type==="image/png"?"png":"jpeg"};
  const im=el||await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=src;});
  const c=document.createElement("canvas");c.width=im.naturalWidth;c.height=im.naturalHeight;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0);
  const j=await new Promise(r=>c.toBlob(r,"image/jpeg",0.9));return j?{bytes:new Uint8Array(await j.arrayBuffer()),ext:"jpeg"}:null;}catch(_){return null;}}
/* a .docx is a zip; files are stored as they are (no compression), which every app reads */
let crcT=null;
function crc32(b){if(!crcT){crcT=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;crcT[n]=c>>>0;}}
  let c=~0;for(let i=0;i<b.length;i++)c=crcT[(c^b[i])&255]^(c>>>8);return (~c)>>>0;}
function zipBlob(files,type){const enc=new TextEncoder(),out=[],cd=[];let off=0,cdLen=0;
  for(const f of files){const name=enc.encode(f.name),data=typeof f.data==="string"?enc.encode(f.data):f.data,crc=crc32(data);
    const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(12,0x21,true);h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,name.length,true);
    const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(14,0x21,true);c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,name.length,true);c.setUint32(42,off,true);
    out.push(new Uint8Array(h.buffer),name,data);cd.push(new Uint8Array(c.buffer),name);off+=30+name.length+data.length;cdLen+=46+name.length;}
  const e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cdLen,true);e.setUint32(16,off,true);
  return new Blob([...out,...cd,new Uint8Array(e.buffer)],{type});}

async function wordBlob(){
  const host=document.createElement("div");host.setAttribute("aria-hidden","true");
  host.style.cssText=`position:fixed;left:-20000px;top:0;width:${PIC_W}px;pointer-events:none`;
  host.innerHTML=`<div class="paper" style="width:${PIC_W}px"><div class="paper-in">${AREA==="liq"?lpaperHTML():paperHTML()}</div></div>`;
  document.body.appendChild(host);
  try{if(document.fonts&&document.fonts.ready)await document.fonts.ready;
    const imgs=[...host.querySelectorAll("img")];
    await Promise.all(imgs.map(i=>i.decode?i.decode().catch(()=>{}):null));
    const media=[],rels=[],picOf=new Map();
    for(const im of imgs){const f=await oxImage(im.getAttribute("src"),im);if(!f)continue;
      const n=`image${media.length+1}.${f.ext}`,rid=`rIdImg${media.length+1}`;media.push({name:"word/media/"+n,data:f.bytes});
      rels.push(`<Relationship Id="${rid}" Type="${OX_R}/image" Target="media/${n}"/>`);picOf.set(im,{rid,nw:im.naturalWidth,nh:im.naturalHeight});}
    const pg0=host.querySelector(".pg"),bg=pg0&&(getComputedStyle(pg0).backgroundImage.match(/^url\(["']?([^"')]+)/)||[])[1];
    const lh=bg?await oxImage(bg):null;if(lh)media.push({name:"word/media/letterhead."+lh.ext,data:lh.bytes});
    let pid=0;
    const CS=n=>getComputedStyle(n),px=v=>parseFloat(v)||0,shown=cs=>cs.display!=="none"&&cs.visibility!=="hidden";
    const bdr=(side,cs)=>{const S=side[0].toUpperCase()+side.slice(1),w=px(cs[`border${S}Width`]),s=cs[`border${S}Style`];if(!w||s==="none"||s==="hidden")return"";
      return `<w:${side} w:val="${{dashed:"dashed",dotted:"dotted",double:"double"}[s]||"single"}" w:sz="${Math.max(2,Math.round(w*6))}" w:space="0" w:color="${hexC(cs[`border${S}Color`])||"000000"}"/>`;};
    const spacer=h=>`<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="${Math.max(1,twp(h))}" w:lineRule="exact"/></w:pPr></w:p>`;
    const rPr=cs=>{const f=cs.fontFamily.split(",")[0].replace(/["']/g,"").trim(),c=hexC(cs.color);
      return `<w:rPr><w:rFonts w:ascii="${esc(f)}" w:hAnsi="${esc(f)}" w:cs="${esc(f)}"/>${+cs.fontWeight>=600?"<w:b/>":""}${cs.fontStyle==="italic"?"<w:i/>":""}${c&&c!=="000000"?`<w:color w:val="${c}"/>`:""}<w:sz w:val="${Math.round(px(cs.fontSize)*1.5)}"/>${cs.textDecorationLine.includes("underline")?'<w:u w:val="single"/>':""}</w:rPr>`;};
    /* inline content of one paragraph: text, line breaks and photos */
    const collect=(n,out)=>{if(n.nodeType===3){const cs=CS(n.parentElement);out.push({t:cs.textTransform==="uppercase"?n.data.toUpperCase():n.data,cs});return;}
      if(n.nodeType!==1)return;const cs=CS(n);if(!shown(cs))return;
      if(n.tagName==="BR"){out.push({br:1});return;}if(n.tagName==="IMG"){out.push({img:n});return;}
      for(const k of n.childNodes)collect(k,out);};
    const runs=items=>{const r=[];let sp=true;
      for(const it of items){if(it.t!=null){let t=it.t.replace(/\s+/g," ");if(sp)t=t.replace(/^ /,"");if(!t)continue;sp=t.endsWith(" ");r.push({...it,t});}
        else{const l=r[r.length-1];if(it.br&&l&&l.t)l.t=l.t.replace(/ $/,"");sp=true;r.push(it);}}
      while(r.length&&r[r.length-1].t!=null){const l=r[r.length-1];l.t=l.t.replace(/ $/,"");if(l.t)break;r.pop();}
      let x="",has=false;
      for(const it of r){if(it.t){has=true;x+=`<w:r>${rPr(it.cs)}<w:t xml:space="preserve">${xmlText(it.t)}</w:t></w:r>`;}
        else if(it.br)x+="<w:r><w:br/></w:r>";
        else if(it.img){const m=picOf.get(it.img),b=it.img.getBoundingClientRect();if(!m||!b.width||!b.height||!m.nw||!m.nh)continue;
          const s=Math.min(b.width/m.nw,b.height/m.nh),cx=Math.round(m.nw*s*9525),cy=Math.round(m.nh*s*9525),id=++pid;has=true;
          x+=`<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Picture ${id}"/>${oxGraphic(m.rid,id,cx,cy)}</wp:inline></w:drawing></w:r>`;}}
      return has?x:"";};
    const para=(items,cs,first,last)=>{const r=runs(items);if(!r)return"";const lhp=px(cs.lineHeight),ti=px(cs.textIndent),
        b=(first?bdr("top",cs):"")+(last?bdr("bottom",cs):"");
      return `<w:p><w:pPr>${b?`<w:pBdr>${b}</w:pBdr>`:""}<w:spacing w:before="${first?twp(px(cs.marginTop)):0}" w:after="${last?twp(px(cs.marginBottom)):0}"${lhp?` w:line="${twp(lhp)}" w:lineRule="atLeast"`:""}/>${ti?`<w:ind w:firstLine="${twp(ti)}"/>`:""}<w:jc w:val="${{center:"center",right:"right",end:"right",justify:"both"}[cs.textAlign]||"left"}"/></w:pPr>${r}</w:p>`;};
    const isBlock=n=>n.nodeType===1&&(n.tagName==="TABLE"||(d=>d!=="none"&&d!=="contents"&&!d.startsWith("inline"))(CS(n).display));
    /* children laid out in a row (flex or grid) become a borderless table, so they stay side by side */
    const inRow=(el,cs)=>{const d=cs.display,row=(d.includes("flex")&&!cs.flexDirection.startsWith("column"))||(d.includes("grid")&&cs.gridTemplateColumns.trim().split(/\s+/).length>1);
      if(!row||[...el.childNodes].some(n=>n.nodeType===3&&/\S/.test(n.data)))return false;
      const kids=[...el.children].filter(k=>shown(CS(k)));if(kids.length<2)return false;
      const tops=kids.map(k=>Math.round(k.getBoundingClientRect().top));return new Set(tops).size<kids.length;};
    const gridTable=(rows,box,real,trs)=>{const ed=rows.flat().flatMap(c=>[c.l,c.r]).sort((a,b)=>a-b),E=[];ed.forEach(e=>{if(!E.length||e-E[E.length-1]>1.5)E.push(e);});
      if(E.length<2)return"";
      const at=x=>{let b=0;for(let i=1;i<E.length;i++)if(Math.abs(E[i]-x)<Math.abs(E[b]-x))b=i;return b;};
      const grid=E.slice(1).map((e,i)=>Math.max(1,twp(e-E[i]))),wOf=(a,b)=>grid.slice(a,b).reduce((s,v)=>s+v,0);
      const par=box.parentElement,pc=CS(par),base=par.getBoundingClientRect().left+px(pc.paddingLeft)+px(pc.borderLeftWidth);
      const empty=(a,b)=>`<w:tc><w:tcPr><w:tcW w:w="${wOf(a,b)}" w:type="dxa"/>${b-a>1?`<w:gridSpan w:val="${b-a}"/>`:""}</w:tcPr><w:p/></w:tc>`;
      const cont=rows.map(()=>[]);
      let x=`<w:tbl><w:tblPr><w:tblW w:w="${twp(E[E.length-1]-E[0])}" w:type="dxa"/><w:tblInd w:w="${twp(E[0]-base)}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${grid.map(g=>`<w:gridCol w:w="${g}"/>`).join("")}</w:tblGrid>`;
      rows.forEach((cells,i)=>{cells.forEach(c=>{for(let k=1;k<c.rs&&i+k<rows.length;k++)cont[i+k].push({...c,cont:true});});
        const items=[...cells,...cont[i]].map(c=>({...c,a:at(c.l),b:at(c.r)})).filter(c=>c.b>c.a).sort((p,q)=>p.a-q.a);
        let pos=0,tcs="";
        for(const c of items){if(c.a<pos)continue;if(c.a>pos)tcs+=empty(pos,c.a);
          const cs=CS(c.el),span=c.b-c.a;let p=`<w:tcW w:w="${wOf(c.a,c.b)}" w:type="dxa"/>${span>1?`<w:gridSpan w:val="${span}"/>`:""}${c.cont?"<w:vMerge/>":c.rs>1?'<w:vMerge w:val="restart"/>':""}`;
          if(real){const b=["top","left","bottom","right"].map(s=>bdr(s,cs)).join(""),fill=hexC(cs.backgroundColor)||hexC(CS(c.el.parentElement).backgroundColor);
            p+=`${b?`<w:tcBorders>${b}</w:tcBorders>`:""}${fill?`<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>`:""}<w:tcMar><w:top w:w="${twp(px(cs.paddingTop))}" w:type="dxa"/><w:left w:w="${twp(px(cs.paddingLeft))}" w:type="dxa"/><w:bottom w:w="${twp(px(cs.paddingBottom))}" w:type="dxa"/><w:right w:w="${twp(px(cs.paddingRight))}" w:type="dxa"/></w:tcMar>`;}
          p+=`<w:vAlign w:val="${{middle:"center",bottom:"bottom"}[cs.verticalAlign]||"top"}"/>`;
          let body=c.cont?"":blockXML(c.el);if(!/(<\/w:p>|<w:p\/>)$/.test(body))body+="<w:p/>";
          tcs+=`<w:tc><w:tcPr>${p}</w:tcPr>${body}</w:tc>`;pos=c.b;}
        if(pos<grid.length)tcs+=empty(pos,grid.length);
        /* rows keep at least the preview's height (the photo boxes stay tall); header rows repeat on a new page */
        const rh=real?trs[i].getBoundingClientRect().height:0;
        x+=`<w:tr>${real?`<w:trPr>${trs[i].parentElement.tagName==="THEAD"?"<w:tblHeader/>":""}${rh?`<w:trHeight w:val="${twp(rh)}" w:hRule="atLeast"/>`:""}</w:trPr>`:""}${tcs}</w:tr>`;});
      return x+"</w:tbl>";};
    const blockXML=el=>{const cs=CS(el);if(!shown(cs))return"";
      const around=t=>t?(px(cs.marginTop)>1?spacer(px(cs.marginTop)):"")+t+spacer(px(cs.marginBottom)):"";
      if(el.tagName==="TABLE"){const trs=[...el.rows];
        return around(gridTable(trs.map(tr=>[...tr.cells].map(td=>{const b=td.getBoundingClientRect();return{el:td,l:b.left,r:b.right,rs:td.rowSpan||1};})),el,true,trs));}
      if(inRow(el,cs)){const rows=[];
        [...el.children].filter(k=>shown(CS(k))).forEach(k=>{const b=k.getBoundingClientRect();let r=rows.find(R=>Math.abs(R.top-b.top)<2);if(!r)rows.push(r={top:b.top,cells:[]});r.cells.push({el:k,l:b.left,r:b.right,rs:1});});
        rows.sort((a,b)=>a.top-b.top);return around(gridTable(rows.map(r=>r.cells),el,false));}
      const groups=[];let cur=null;
      for(const n of el.childNodes){if(isBlock(n)){cur=null;groups.push({block:n});}else{if(!cur)groups.push(cur={inl:[]});cur.inl.push(n);}}
      const g=groups.filter(x=>x.block||x.inl.some(n=>n.nodeType===1||(n.nodeType===3&&/\S/.test(n.data))));
      let x="";
      if(g.length&&g[0].block&&px(cs.marginTop)>1)x+=spacer(px(cs.marginTop));
      g.forEach((x2,i)=>{if(x2.block)x+=blockXML(x2.block);else{const it=[];x2.inl.forEach(n=>collect(n,it));x+=para(it,cs,i===0,i===g.length-1);}});
      if(g.length&&g[g.length-1].block&&px(cs.marginBottom)>1)x+=spacer(px(cs.marginBottom));
      return x;};
    /* one Word section per preview page: Long bond 8.5 × 13 in, margins = the page's padding */
    const pages=[...host.querySelectorAll(".pg")];
    const sect=pb=>{const c=CS(pb);return `<w:sectPr>${lh?'<w:headerReference w:type="default" r:id="rIdHdr"/>':""}<w:pgSz w:w="12240" w:h="18720"/><w:pgMar w:top="${twp(px(c.paddingTop))}" w:right="${twp(px(c.paddingRight))}" w:bottom="${twp(px(c.paddingBottom))}" w:left="${twp(px(c.paddingLeft))}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>`;};
    const body=pages.map((pg,i)=>{const pb=pg.querySelector(".pg-body")||pg,x=blockXML(pb);
      return i<pages.length-1?x+`<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/>${sect(pb)}</w:pPr></w:p>`:x+sect(pb);}).join("");
    const files=[
      {name:"[Content_Types].xml",data:`${XML_HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>${lh?'<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>':""}</Types>`},
      {name:"_rels/.rels",data:`${XML_HEAD}<Relationships xmlns="${OX_PKG}"><Relationship Id="rId1" Type="${OX_R}/officeDocument" Target="word/document.xml"/></Relationships>`},
      {name:"word/document.xml",data:`${XML_HEAD}<w:document xmlns:w="${OX_W}" xmlns:r="${OX_R}" xmlns:wp="${OX_WP}"><w:body>${body}</w:body></w:document>`},
      {name:"word/styles.xml",data:`${XML_HEAD}<w:styles xmlns:w="${OX_W}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults></w:styles>`},
      {name:"word/_rels/document.xml.rels",data:`${XML_HEAD}<Relationships xmlns="${OX_PKG}"><Relationship Id="rIdStyles" Type="${OX_R}/styles" Target="styles.xml"/>${lh?`<Relationship Id="rIdHdr" Type="${OX_R}/header" Target="header1.xml"/>`:""}${rels.join("")}</Relationships>`}];
    if(lh)files.push(
      {name:"word/header1.xml",data:`${XML_HEAD}<w:hdr xmlns:w="${OX_W}" xmlns:r="${OX_R}" xmlns:wp="${OX_WP}"><w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr><w:r><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="0" behindDoc="1" locked="1" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionV><wp:extent cx="7772400" cy="11887200"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/><wp:docPr id="9999" name="Letterhead"/><wp:cNvGraphicFramePr/>${oxGraphic("rIdLh",9999,7772400,11887200)}</wp:anchor></w:drawing></w:r></w:p></w:hdr>`},
      {name:"word/_rels/header1.xml.rels",data:`${XML_HEAD}<Relationships xmlns="${OX_PKG}"><Relationship Id="rIdLh" Type="${OX_R}/image" Target="media/letterhead.${lh.ext}"/></Relationships>`});
    return zipBlob([...files,...media],"application/vnd.openxmlformats-officedocument.wordprocessingml.document");}
  finally{host.remove();}}

/* toast (glass, control layer) */
/* the toast's button says "Undo" unless another label is given (like "Copy next page"), which also stays longer */
let tT;function toast(msg,undo,label){const t=$("#toast");$("#toastMsg").textContent=msg;const a=$("#toastAct");a.hidden=!undo;a.textContent=label||"Undo";a.onclick=()=>{undo&&undo();t.classList.remove("show");};t.classList.add("show");clearTimeout(tT);tT=setTimeout(()=>t.classList.remove("show"),undo?(label?12000:6000):2600);}

/* [Rafa] phone: dock slides away while the keyboard is up; header compacts on scroll */
$("#app").addEventListener("focusin",e=>{if(touch()&&/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))$("#dockWrap").classList.add("away");});
$("#app").addEventListener("focusout",()=>setTimeout(()=>{if(!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))$("#dockWrap").classList.remove("away");},50));
$("#app").addEventListener("scroll",()=>$("#topbar").classList.toggle("compact",$("#app").scrollTop>24),{passive:true});

/* ================= [Kai] lens: real edge refraction on the dock, Chromium only ================= */
const LENS=false; // the v3 dock lens; refraction now lives in src/glass.js
function lensMap(w,h,r){const c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d"),img=x.createImageData(w,h),band=Math.min(18,h/3);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const qx=Math.max(Math.abs(i+.5-w/2)-(w/2-r),0),qy=Math.max(Math.abs(j+.5-h/2)-(h/2-r),0);
    const dIn=Math.min(Math.max(Math.abs(i+.5-w/2)-(w/2-r),Math.abs(j+.5-h/2)-(h/2-r)),0)+Math.hypot(qx,qy)-r; /* signed distance, <0 inside */
    const d=-dIn,k=d<band?Math.pow(1-d/band,2):0;let vx=(w/2-i),vy=(h/2-j);const L=Math.hypot(vx,vy)||1;vx/=L;vy/=L;
    const o=(j*w+i)*4;img.data[o]=128+vx*k*127;img.data[o+1]=128+vy*k*127;img.data[o+2]=128;img.data[o+3]=255;}
  x.putImageData(img,0,0);return c.toDataURL();}
function placeholders(){$("#qa").placeholder=wide()?"Write a line… e.g. Food 450 light refreshments for guests":"e.g. Food 450 refreshments";$("#lqa").placeholder=wide()?"Add a receipt line… e.g. 10 Cheezy Red @8.10":"e.g. 10 Cheezy Red @8.10";}
let lensKey="";function sizeLens(){if(!LENS)return;const el=$("#dock"),w=Math.round(el.offsetWidth),h=Math.round(el.offsetHeight);if(!w||!h)return;const k=w+"x"+h;if(k===lensKey)return;lensKey=k;
  const m=$("#lensMap");m.setAttribute("href",lensMap(w,h,18));m.setAttribute("width",w);m.setAttribute("height",h);}

/* ================= liquidation: model ================= */
const lp=i=>Number(i.price)>0;
const lTot=i=>(Number(i.units)||0)*(Number(i.price)||0);
const lActual=()=>L.items.reduce((a,b)=>a+lTot(b),0);
const lAllot=()=>L.budget.reduce((a,b)=>a+b.allot,0);
const lPending=()=>L.items.filter(i=>!lp(i)).length;
const reqTot=r=>r.items.reduce((a,[,,v])=>a+v,0);
const exc=v=>v<0?"("+nf.format(-v)+")":nf.format(v);
const dShort=d=>d?new Intl.DateTimeFormat("en-PH",{month:"short",day:"numeric",year:"numeric"}).format(new Date(d+"T00:00")):"—";
function lGroups(){const G=L.budget.map(b=>({id:b.id,name:b.name,note:b.note,allot:b.allot,rows:L.items.filter(i=>i.g===b.id)}));
  const x=L.items.filter(i=>i.g==="x");if(x.length)G.push({id:"x",name:"Not in the request",allot:0,extra:true,rows:x});return G;}
const gAct=g=>g.rows.reduce((a,b)=>a+lTot(b),0), gPen=g=>g.rows.some(i=>!lp(i));
/* the approved request's budget categories come in; receipts are added under them */
function pickReq(id){if(L.req&&L.req.id!==id)LRS[L.req.id]=snapL();const r=REQS.find(x=>x.id===id);L.req=r;L.open=null;
  L.budget=r.items.map(([name,note,allot],i)=>({id:"b"+i,name,note,allot}));
  const s=LRS[id];if(s){L.items=s.items;L.uid=s.uid;L.stage=s.stage;L.submitted=s.submitted;L.log=s.log||[];L.preparedBy=s.preparedBy||null;L.updated=s.updated||null;L.proof=s.proof||blankProof();}else{L.updated=null;L.proof=blankProof();L.items=buildFromTrack(r);L.uid=L.items.length;L.stage=0;L.submitted=null;L.log=[];L.preparedBy=null;}
  L.d={name:r.name,date:r.date,venue:r.venue,fund:r.fund,allot:String(reqTot(r))};L.shown=lActual();}
function clearReq(){L.proof=blankProof();L.req=null;L.budget=[];L.items=[];L.uid=0;L.open=null;L.submitted=null;L.d={name:"",date:"",venue:"",fund:"Org funds",allot:""};L.shown=0;}
function fillCID(){}
function guessG(name){const w=s=>(s.toLowerCase().match(/[a-z]{4,}/g)||[]);const nw=w(name);let best=null,sc=0;
  L.budget.forEach(b=>{const bw=w(b.name+" "+(b.note||""));const s=nw.filter(x=>bw.some(y=>y.startsWith(x.slice(0,4))||x.startsWith(y.slice(0,4)))).length;if(s>sc){sc=s;best=b.id;}});
  if(best)return best;
  /* "Food/Refreshments/Materials" covers food and supplies: match the item's kind to any part of the category name */
  const c=guessCat(name),covers=b=>b.name.split(/\s*\/\s*|\s+and\s+|,\s*/).some(part=>knownCat(part)===c||guessCat(part)===c);
  const hit=c!=="Other"&&L.budget.find(covers);if(hit)return hit.id;if(c!=="Other")return "x";
  const last=L.items[L.items.length-1];return last?last.g:(L.budget[0]?L.budget[0].id:"x");}
const gOpts=cur=>L.budget.map(b=>`<option value="${b.id}"${b.id===cur?" selected":""}>${esc(b.name)}</option>`).join("")+`<option value="x"${cur==="x"?" selected":""}>Not in the request</option>`;
/* receipt details carry over from the last line in the same category, until "New receipt" */
let newRcpt=false;
const lastRcpt=g=>{const r=[...L.items].reverse().find(i=>i.g===g&&(i.store||i.inv||i.ref));return r?{store:r.store,inv:r.inv,ref:r.ref}:null;};
const nextRef=()=>{const n=new Set(L.items.filter(i=>/^Receipt #\d+$/.test(i.ref)).map(i=>i.ref)).size;return `Receipt #${n+1}`;};

/* ================= liquidation: the semester tracker (the Drive sheet, inside the Hub) =================
   One entry feeds both: receipts typed into a report are the tracker's rows. */
const LRS={};
const snapL=()=>({items:JSON.parse(JSON.stringify(L.items)),budget:L.budget,uid:L.uid,stage:L.stage,submitted:L.submitted,log:L.log||[],preparedBy:L.preparedBy||null,updated:L.updated||null,proof:JSON.parse(JSON.stringify(L.proof||blankProof()))});
function buildFromTrack(r){return (TRACK_RC[r.id]||[]).map((x,k)=>{const[gi,name,store,inv,ref,u,p]=x;return{id:k+1,g:"b"+gi,name,units:u,unit:"",price:p,store,inv,ref};});}
function evData(id){const r=REQS.find(x=>x.id===id);
  if(L.req&&L.req.id===id)return{r,items:L.items,stage:L.stage};
  if(LRS[id])return{r,items:LRS[id].items,stage:LRS[id].stage};
  return{r,items:buildFromTrack(r),stage:0};}
const evAllot=r=>r.ok&&!r.provisional?reqTot(r):null; /* a draft started before approval has no allotted budget yet */
const rcBlocks=items=>{const B=[];items.forEach(i=>{const k=[i.g,i.inv,i.ref,i.store].join("|"),b=B[B.length-1];if(b&&b.k===k)b.rows.push(i);else B.push({k,rows:[i]});});return B;};
const LR_LABEL=["LR draft","LR with the Chair","LR with the Adviser","LR with the CSC","LR approved"];
function trkRow(id){const{r,items,stage}=evData(id),A=evAllot(r),T=items.reduce((a,b)=>a+lTot(b),0),open=L.trk===id;
  const pend=items.some(i=>!lp(i)),df=A==null?null:A-T,blocks=rcBlocks(items),nRc=blocks.filter(b=>b.rows[0].inv||b.rows[0].ref||b.rows[0].store).length;
  const name=r.short||r.name;
  const lr=!items.length?'<span class="tag-st">Not started</span>':`<span class="tag-st s${stage}">${LR_LABEL[stage]}</span>`;
  const meta=A==null?'<span class="dim">No approved budget yet</span>':`${items.length} ${items.length===1?"line":"lines"} · ${nRc} ${nRc===1?"receipt":"receipts"} · ${lr}`;
  const ex=df==null?"—":pend?'<span class="need">pending</span>':(df<0?"("+nf.format(-df)+")":nf.format(df));
  const cats=r.items.length>1;
  const body=!items.length?`<p class="empty-note" style="padding-left:0">${A==null?"There’s no approved budget for this event in the tracker yet, so there’s nothing to liquidate.":"No receipts yet."}</p>`
    :blocks.map(b=>{const r0=b.rows[0],has=r0.inv||r0.ref||r0.store,cat=(r.items[Number(r0.g.slice(1))]||[])[0]||"Not in the request",bt=b.rows.reduce((a,x)=>a+lTot(x),0);
      return `<div class="rc"><div class="rc-h"><span class="rc-n"><b>${has?esc([r0.ref,r0.store].filter(Boolean).join(" · ")||"Receipt"):esc(cat)}</b>${has&&r0.inv?`<span>${esc(r0.inv)}</span>`:""}${has&&cats?`<span>${esc(cat)}</span>`:""}</span><span class="rc-t tab">${nf.format(bt)}</span></div>
        <ul class="rc-l">${b.rows.map(x=>`<li><span class="p">${esc(x.name)}</span><span class="q tab">${x.units} × ${lp(x)?nf.format(x.price):"—"}</span><span class="t tab">${lp(x)?nf.format(lTot(x)):'<span class="need">needs a price</span>'}</span></li>`).join("")}</ul></div>`;}).join("");
  const acts=A==null?"":`<div class="acts trk-acts"><button class="ghost sm" type="button" data-evprev><svg class="i"><use href="#i-zoom"/></svg>Preview report</button><button class="key sm" type="button" data-evopen>${items.length?"Open report":"Start report"}<svg class="i"><use href="#i-arrow"/></svg></button></div>`;
  return `<div class="item trk${df!=null&&!pend&&df<0?" over":""}" data-ev="${id}" data-open="${open}">
    <button class="rowbtn" type="button" aria-expanded="${open}" aria-controls="tv-${id}">
      <span class="c-ev"><span class="nm">${esc(name)}</span><span class="mt">${meta}</span>${A==null?"":`<span class="mt ph tab">${peso(T)} of ${peso(A)}</span>`}</span>
      <span class="c-n tab">${A==null?"—":nf.format(T)}</span><span class="c-n tab">${A==null?"—":nf.format(A)}</span><span class="c-amt">${ex}</span>
    </button>
    <div class="editor" id="tv-${id}"><div><div class="trk-ed">${body}${acts}</div></div></div></div>`;}
function semTotals(){let T=0,A=0,over=0;REQS.forEach(r=>{const a=evAllot(r);if(a==null)return;const its=evData(r.id).items;if(!its.length)return;/* an event counts once it has receipts */const t=its.reduce((s,b)=>s+lTot(b),0);T+=t;A+=a;if(t>a)over++;});return{T,A,over,n:REQS.length};}
function renderTracker(){
  $("#trkRows").innerHTML=REQS.map(r=>trkRow(r.id)).join("");
  const{T,A}=semTotals(),df=A-T;
  $("#trkTot").innerHTML=`<span class="c-ev">Semester total</span><span class="c-n tab">${nf.format(T)}</span><span class="c-n tab">${nf.format(A)}</span><span class="c-amt"><span>${df<0?"("+nf.format(-df)+")":nf.format(df)}</span></span>`;}
function renderRailTrack(){const{T,A,n}=semTotals(),df=A-T;
  $("#railTrack").innerHTML=`<dt>Events</dt><dd>${n}</dd><dt>Allotted</dt><dd class="tab">${peso(A)}</dd><dt>Actual</dt><dd class="tab">${peso(T)}</dd><dt>${df<0?"Deficit":"Excess"}</dt><dd class="tab">${peso(Math.abs(df))}</dd>`;}
$("#trkRows").addEventListener("click",e=>{const row=e.target.closest(".item.trk");if(!row)return;const id=row.dataset.ev;
  if(e.target.closest(".rowbtn")){L.trk=L.trk===id?null:id;$$("#trkRows .item").forEach(x=>{const o=x.dataset.ev===L.trk;x.dataset.open=o;x.querySelector(".rowbtn").setAttribute("aria-expanded",o);});
    if(L.trk){const el=$(`#trkRows .item[data-ev="${L.trk}"]`);setTimeout(()=>el.scrollIntoView({block:"nearest",behavior:reduced()?"auto":"smooth"}),230);}return;}
  if(e.target.closest("[data-evopen]")){openEvent(id);return;}
  if(e.target.closest("[data-evprev]")){previewEvent(id);}});
function openEvent(id){if(!L.req||L.req.id!==id)pickReq(id);renderReqs();renderLedgerL();go("items");}
function previewEvent(id){const prev=L.req&&L.req.id;let html;
  if(prev===id)html=lpaperHTML();else{pickReq(id);html=lpaperHTML();if(prev)pickReq(prev);else{LRS[id]=snapL();clearReq();}}
  openZoom(html);}

/* ================= liquidation: request picker ================= */
function renderReqs(){$("#reqList").innerHTML=REQS.map(r=>{const on=!!L.req&&L.req.id===r.id,dis=!r.ok;
  return `<button class="reqrow" type="button" role="radio" aria-checked="${on}"${dis?' aria-disabled="true"':""} data-req="${r.id}"><span class="rd" aria-hidden="true"></span>
    <span><span class="nm">${esc(r.name)}</span><span class="mt">${[r.date?dShort(r.date):"",r.venue?esc(r.venue):"",r.provisional?"Draft before approval":r.ok?"Allotted "+peso(reqTot(r)):""].filter(Boolean).join(" · ")}</span>${dis?`<span class="why">${esc(r.why)}</span>`:""}</span>
    <span class="st">${on?"Selected":r.provisional?"Not approved yet":r.ok?(r.approved?"Approved "+r.approved:"Approved"):"Not yet"}</span></button>`;}).join("");}
$("#reqList").addEventListener("click",e=>{const b=e.target.closest("[data-req]");if(!b)return;const r=REQS.find(x=>x.id===b.dataset.req);
  if(!r.ok){toast(r.why);return;}
  if(L.req&&L.req.id===r.id)return;
  const had=L.items.some(lp),snap=JSON.stringify({...L,req:L.req&&L.req.id});
  pickReq(r.id);saved();renderReqs();renderLedgerL();renderMeta();renderDock();
  const nb=$(`[data-req="${r.id}"]`);nb&&nb.focus();
  toast(`Items from “${r.name}” are in`,had?()=>{Object.assign(L,JSON.parse(snap));L.req=REQS.find(x=>x.id===L.req)||null;saved();renderReqs();renderLedgerL();renderMeta();renderDock();}:undefined);});

/* ================= liquidation: ledger ================= */
const lU=it=>`${it.units}${it.unit?" "+esc(it.unit):""}`;
const lMt=it=>lp(it)?`${lU(it)} × ${peso(it.price)}`:`${lU(it)} · <span class="need">needs the price</span>`;
const lMx=it=>{const x=[it.store,it.inv,it.ref].filter(Boolean).map(esc).join(" · ");return x||'<span class="dim">no store or invoice yet</span>';};
function lRowHTML(it,inked){
  const open=L.open===it.id,pen=!lp(it),i=it.id;
  return `<div class="item${pen?" pencil":""}${inked?" inked":""}" data-id="${i}" data-open="${open}">
    <button class="rowbtn" type="button" aria-expanded="${open}" aria-controls="led${i}">
      <span class="c-part"><span class="nm">${esc(it.name)}</span><span class="mt">${lMt(it)}</span><span class="mx">${lMx(it)}</span></span>
      <span class="c-qty tab">${it.units} ${esc(it.unit)}</span><span class="c-cost tab">${pen?'<span class="need">needs the price</span>':nf.format(it.price)}</span>
      <span class="c-amt" data-am>${pen?"—":nf.format(lTot(it))}</span>
    </button>
    <div class="editor" id="led${i}"><div><div class="ed">
      <div class="field"><label for="ln${i}">Particulars</label><textarea class="line-in" rows="1" id="ln${i}" data-f="name">${esc(it.name)}</textarea></div>
      <div class="three">
        <div class="field"><label for="lu${i}">Units</label><div class="stepper"><button type="button" data-q="-1" aria-label="One less">−</button><input id="lu${i}" data-f="units" inputmode="numeric" value="${it.units}"><button type="button" data-q="1" aria-label="One more">+</button></div></div>
        <div class="field"><label for="lt${i}">Unit</label><input class="line-in" id="lt${i}" data-f="unit" list="units" autocomplete="off" value="${esc(it.unit)}"></div>
        <div class="field money-f"><label for="lc${i}">Price</label><div class="money"><span class="peso" aria-hidden="true">₱</span><input class="line-in" id="lc${i}" data-f="price" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${pen?"":nf.format(it.price)}"></div></div>
      </div>
      <div class="tprice">Total price <b data-tp>${peso(lTot(it))}</b></div>
      <div class="trio">
        <div class="field wide-f"><label for="ls${i}">Brand / store</label><input class="line-in" id="ls${i}" data-f="store" autocomplete="off" value="${esc(it.store)}"></div>
        <div class="field"><label for="li${i}">Invoice number</label><input class="line-in" id="li${i}" data-f="inv" autocomplete="off" value="${esc(it.inv)}"></div>
        <div class="field"><label for="lr${i}">Reference</label><input class="line-in" id="lr${i}" data-f="ref" autocomplete="off" value="${esc(it.ref)}"></div>
      </div>
      <div class="field"><label for="lk${i}">Charged to</label><select class="line-in" id="lk${i}" data-f="g">${gOpts(it.g)}</select></div>
      <div class="acts"><button class="textbtn danger" type="button" data-remove><svg class="i"><use href="#i-trash"/></svg>Remove</button><button class="ghost sm" type="button" data-done>Done</button></div>
    </div></div></div></div>`;
}
function renderLedgerL(inkedId){
  const G=lGroups();$("#lempty").hidden=!!L.req;
  $("#lgroups").innerHTML=G.map(g=>{const a=gAct(g),pen=gPen(g),df=g.allot-a;
    const head=`<div class="lrow gname" role="presentation"><span class="c-part">${esc(g.name)}</span><span class="c-qty"></span><span class="c-cost"></span><span class="c-amt"><small>${L.req&&L.req.provisional?"Not approved yet":"Allotted"}</small>${g.extra||(L.req&&L.req.provisional&&!g.allot)?"—":nf.format(g.allot)}</span></div>`;
    const body=g.rows.length?g.rows.map(it=>lRowHTML(it,it.id===inkedId)).join(""):`<p class="gempty">No receipt yet. Write one above and charge it to this item.</p>`;
    const act=`<div class="lrow sub"><span class="c-part">Actual expense</span><span class="c-qty"></span><span class="c-cost"></span><span class="c-amt"><span data-gact="${g.id}">${nf.format(a)}</span></span></div>`;
    const diff=`<div class="lrow diff${!pen&&df<0?" def":""}" data-gd="${g.id}"><span class="c-part">Excess (Deficit)</span><span class="c-qty"></span><span class="c-cost"></span><span class="c-amt"><span data-gdiff="${g.id}">${pen?'<span class="need">pending</span>':exc(df)}</span></span></div>`;
    return head+body+act+diff;}).join("");
  $$("#lgroups textarea").forEach(fit);
}
function refreshG(gid){const g=lGroups().find(x=>x.id===gid);if(!g)return;const a=gAct(g),pen=gPen(g),df=g.allot-a;
  const ea=$(`[data-gact="${gid}"]`),ed=$(`[data-gdiff="${gid}"]`),row=$(`[data-gd="${gid}"]`);if(!ea||!ed)return;
  ea.textContent=nf.format(a);ed.innerHTML=pen?'<span class="need">pending</span>':exc(df);row.classList.toggle("def",!pen&&df<0);}
function updL(li,it){const pen=!lp(it);li.classList.toggle("pencil",pen);li.querySelector(".nm").textContent=it.name||"Untitled receipt";
  li.querySelector(".mt").innerHTML=lMt(it);li.querySelector(".mx").innerHTML=lMx(it);
  li.querySelector(".c-qty").textContent=`${it.units} ${it.unit}`;li.querySelector(".c-cost").innerHTML=pen?'<span class="need">needs the price</span>':nf.format(it.price);
  li.querySelector("[data-am]").textContent=pen?"—":nf.format(lTot(it));
  const tp=li.querySelector("[data-tp]");if(tp)tp.textContent=peso(lTot(it));
  refreshG(it.g);saved();renderDock();}
function toggleL(id,force){const was=L.open===id;L.open=(force===false||was)?null:id;
  $$("#lgroups .item").forEach(li=>{const o=Number(li.dataset.id)===L.open;li.dataset.open=o;li.querySelector(".rowbtn").setAttribute("aria-expanded",o);});
  if(L.open){const li=$(`#lgroups .item[data-id="${L.open}"]`),it=L.items.find(i=>i.id===L.open);li.querySelectorAll("textarea").forEach(fit);
    setTimeout(()=>{(lp(it)?li.querySelector('[data-f="name"]'):li.querySelector('[data-f="price"]')).focus({preventScroll:true});li.scrollIntoView({block:"nearest",behavior:reduced()?"auto":"smooth"});},60);}
  else if(was){const b=$(`#lgroups .item[data-id="${id}"] .rowbtn`);b&&b.focus({preventScroll:true});}}
let lastDelL;function removeL(id){const i=L.items.findIndex(x=>x.id===id);lastDelL={it:L.items[i],i};L.items.splice(i,1);L.open=null;saved();renderLedgerL();renderDock();
  toast(`Removed “${lastDelL.it.name}”`,()=>{L.items.splice(lastDelL.i,0,lastDelL.it);saved();renderLedgerL(lastDelL.it.id);renderDock();});}
$("#lgroups").addEventListener("click",e=>{const li=e.target.closest(".item");if(!li)return;const id=Number(li.dataset.id),it=L.items.find(i=>i.id===id);
  if(e.target.closest(".rowbtn")){toggleL(id);return;}
  const q=e.target.closest("[data-q]");if(q){it.units=Math.max(1,(Number(it.units)||0)+Number(q.dataset.q));li.querySelector('[data-f="units"]').value=it.units;updL(li,it);return;}
  if(e.target.closest("[data-done]")){toggleL(id,false);return;}
  if(e.target.closest("[data-remove]"))removeL(id);});
$("#lgroups").addEventListener("input",e=>{const f=e.target.dataset.f;if(!f||f==="g")return;const li=e.target.closest(".item"),it=L.items.find(i=>i.id==li.dataset.id);
  let v=e.target.value;if(f==="units"||f==="price"){v=v.replace(/[^\d.]/g,"");it[f]=v===""?"":Number(v);}else it[f]=v;if(e.target.tagName==="TEXTAREA")fit(e.target);updL(li,it);});
$("#lgroups").addEventListener("change",e=>{const f=e.target.dataset.f;const li=e.target.closest(".item");if(!li)return;const it=L.items.find(i=>i.id==li.dataset.id);
  if(f==="g"){it.g=e.target.value;saved();renderLedgerL();renderDock();const s=$(`#lgroups .item[data-id="${it.id}"] [data-f="g"]`);s&&s.focus();return;}
  if(f==="price"&&e.target.value){const v=Number(e.target.value.replace(/[^\d.]/g,""));if(v>0)e.target.value=nf.format(v);}});

/* quick add for receipts: same sentence parser, charged to the best-matching budget item */
function renderReadsL(){const p=parse($("#lqa").value),r=$("#lreads");const g=k=>$(`#lentry [data-lg="${k}"]`);
  if(!p||!L.req){r.hidden=true;["qty","cost","amt"].forEach(k=>g(k).textContent="");return;}
  r.hidden=false;g("qty").textContent=`${p.qty}`;const has=Number(p.cost)>0;g("cost").textContent=has?nf.format(p.cost):"";g("amt").textContent=has?nf.format(p.qty*p.cost):"";
  if(p.incomplete){r.innerHTML=`Reads as <b>${p.qty}</b> of… <span class="warn">add what it is</span>`;return;}
  const price=has?(p.how==="total"&&p.qty>1?`<b>${peso(p.tot)}</b> total → <b>${peso(p.cost)}</b> each`:`<b>${peso(p.cost)}</b> each`):`<span class="warn">no price yet, you can add it later</span>`;
  const sel=$("#lqaG"),gid=sel&&r.dataset.for===p.name?sel.value:guessG(p.name);r.dataset.for=p.name;
  const rc=newRcpt?null:lastRcpt(gid);
  const on=rc?`on <b>${esc(rc.ref||rc.inv||rc.store)}</b>${rc.store&&rc.ref?" · "+esc(rc.store):""} <button class="textbtn" type="button" id="lNewR">New receipt</button>`:`<span class="dim">new receipt</span>`;
  r.innerHTML=`Reads as <b>${p.qty}</b> · <b>${esc(p.name)}</b> · ${price} · ${on}
    <span class="grow"></span><label class="sr" for="lqaG">Budget category</label><select class="cat-select" id="lqaG" style="max-width:220px">${gOpts(gid)}</select>
    <button class="ghost sm" type="submit" form="lentry">Add</button>`;}
$("#lqa").addEventListener("input",renderReadsL);
$("#lqa").addEventListener("keydown",e=>{if(e.key==="Escape"){$("#lqa").value="";newRcpt=false;renderReadsL();}});
$("#lreads").addEventListener("change",e=>{if(e.target.id==="lqaG")renderReadsL();});
$("#lreads").addEventListener("click",e=>{if(e.target.id==="lNewR"){newRcpt=true;renderReadsL();$("#lqa").focus();}});
$("#lentry").addEventListener("submit",e=>{e.preventDefault();
  if(!L.req){toast("Choose an approved request first");return;}
  const p=parse($("#lqa").value);if(!p){$("#lqa").focus();return;}
  if(p.incomplete){toast("Add what it is, like “10 Cheezy Red @8.10”");return;}
  const sel=$("#lqaG"),g=sel?sel.value:guessG(p.name),rc=newRcpt?null:lastRcpt(g);
  const it={id:++L.uid,g,name:p.name,units:p.qty,unit:"",price:p.cost,store:rc?rc.store:"",inv:rc?rc.inv:"",ref:rc?rc.ref:(g==="x"||/prize/i.test((L.budget.find(b=>b.id===g)||{}).name||"")?"":nextRef())};
  L.items.push(it);newRcpt=false;saved();renderLedgerL(it.id);renderDock();
  $("#lqa").value="";renderReadsL();$("#lqa").focus();
  const el=$(`#lgroups .item[data-id="${it.id}"]`);el&&el.scrollIntoView({block:"nearest",behavior:reduced()?"auto":"smooth"});
  if(!lp(it))toast("Added in pencil. It still needs a price");else if(!rc&&it.ref)toast(`Started ${it.ref}. Add its store and invoice number`);});

/* ================= liquidation: page 1 letter, page 2 the table grouped by budget category ================= */
function lpaperHTML(){const G=lGroups(),d=L.d,A=lAllot(),T=lActual(),df=A-T;
  const act=d.name?`<b><i>${esc(d.name)}</i></b>`:`<span class="p-need">activity name</span>`;
  const p1=page(`${addressee("Liquidation Report")}
    <p class="lt-p">On behalf of the ${esc(ORG.name)}, we present the ${act} liquidation report that took place on <b>${d.date?dDoc(d.date):'<span class="p-need">date</span>'}</b>, with a total amount of <b>${wordsCaps(T)} (${pm(T)})</b> to your esteemed office.</p>
    <p class="lt-p">The liquidation table, including the corresponding receipts, has been appropriately enclosed on the succeeding page.</p>
    <p class="lt-thanks">Thank you very much!</p>
    <div class="sgs two lab2"><div><p class="lt-sub">Prepared by:</p>${sig(ORG.president,"President")}</div><div><p class="lt-sub">Endorsed by:</p>${sig(prep(L),"Treasurer")}</div></div>
    <p class="lt-sub">Noted by:</p>
    <div class="sgs">${sig(ORG.adviser,"Faculty Adviser")}</div>`);
  let rows="";
  G.forEach(g=>{const a=gAct(g),pen=gPen(g),gd=g.allot-a,n=Math.max(g.rows.length,1);
    rows+=`<tr class="lq-cat"><td colspan="6">${esc(g.name)}</td><td></td><td></td><td></td><td></td></tr>`;
    const sums=`<td class="c blu" rowspan="${n}">${pm(a)}</td><td class="c blu" rowspan="${n}">${g.extra?"—":pm(g.allot)}</td><td class="c blu${!pen&&gd<0?" p-def":""}" rowspan="${n}">${pen?'<span class="p-need">pending</span>':exc2(gd)}</td>`;
    if(!g.rows.length){rows+=`<tr><td colspan="7" class="p-empty">No receipt yet</td>${sums}</tr>`;return;}
    /* consecutive lines with the same invoice, reference and store are one receipt */
    const blocks=[];g.rows.forEach(r=>{const k=[r.inv,r.ref,r.store].join("|");const b=blocks[blocks.length-1];if(b&&b.k===k)b.rows.push(r);else blocks.push({k,rows:[r]});});
    let first=true;
    blocks.forEach(b=>{const bt=b.rows.reduce((s,r)=>s+lTot(r),0),bn=b.rows.length,r0=b.rows[0];
      const noR=!(r0.inv||r0.ref||r0.store);
      b.rows.forEach((r,k)=>{rows+=`<tr>${k===0?(noR?`<td colspan="3" rowspan="${bn}"></td>`:`<td class="c" rowspan="${bn}"><b>${esc(r0.inv)}</b></td><td class="c" rowspan="${bn}"><b>${esc(r0.ref)}</b></td><td class="c" rowspan="${bn}"><b>${esc(r0.store)}</b></td>`):""}
        <td class="c">${esc(r.name)}</td><td class="c">${lp(r)?pm(r.price):'<span class="p-need">needs price</span>'}</td><td class="c">${r.units}</td>
        ${k===0?`<td class="c" rowspan="${bn}"><b>${pm(bt)}</b></td>`:""}${first?sums:""}</tr>`;first=false;});});});
  if(!L.req)rows=`<tr><td colspan="10" class="p-empty">Choose an approved request. Receipts you add appear here</td></tr>`;
  const th=["Invoice Number","Reference","Brand / Store","Particulars","Price","Units","Total Price","Actual Expense","Allotted Budget","Excess (Deficit)"];
  const p2=page(`<h3 class="pt">Liquidation Report</h3>
    <table class="pt-table lq-t"><thead><tr>${th.map(t=>`<th>${t}</th>`).join("")}</tr></thead><tbody>${rows}
    ${L.req?`<tr class="pt-tot"><td colspan="7">TOTAL</td><td class="c">${pm(T)}</td><td class="c">${pm(A)}</td><td class="c">${exc2(df)}</td></tr>`:""}</tbody></table>`,"wide");
  return withStamp(p1+p2+proofPagesHTML(),L,"lr:"+(L.req&&L.req.id));}
const exc2=v=>v<0?"("+pm(-v)+")":pm(v);

/* ================= proof (optional): winner IDs and other photos, printed after the table ================= */
const blankProof=()=>({ids:{},pages:[]});
const prizeGroups=()=>L.budget.filter(b=>/prize/i.test(b.name)).map(b=>b.id);
const places=()=>{const g=prizeGroups();return L.items.filter(i=>g.includes(i.g)).map(i=>i.name.trim()).filter(Boolean);};
const proofNeeded=()=>places().length>0;
function proofState(){const P=L.proof||(L.proof=blankProof()),pl=places();
  const need=pl.reduce((n,p)=>n+(P.ids[p]?.front&&PHOTOS.has(P.ids[p].front)?0:1)+(P.ids[p]?.back&&PHOTOS.has(P.ids[p].back)?0:1),0);
  return{P,pl,need,extra:P.pages.reduce((n,g)=>n+g.photos.length,0)};}
function proofOk(){const{pl,need,extra}=proofState();return (pl.length>0||extra>0)&&need===0;}
const ph=id=>id&&PHOTOS.get(id);
function slotHTML(key,id,label){const u=ph(id);
  return u?`<div class="ph-slot has"><img src="${u}" alt="${esc(label)}"><div class="ph-acts"><button class="textbtn" type="button" data-ph-add="${key}">Replace</button><button class="textbtn danger" type="button" data-ph-del="${key}">Remove</button></div></div>`
    :`<button class="ph-slot" type="button" data-ph-add="${key}"><svg class="i" aria-hidden="true"><use href="#i-camera"/></svg><span>${esc(label)}</span></button>`;}
function renderProof(){const{P,pl}=proofState();let h="";
  if(pl.length){
    h+=`<div class="sheet sheet-pad"><h2>Cash Prize Winner ID</h2><p class="lede">The front and back of each winner’s student ID. Take a photo or choose one from your gallery. Prints after the table.</p>
      <div class="ph-places">${pl.map(p=>{const v=P.ids[p]||{};return `<div class="ph-place"><div class="ph-h">${esc(p)}</div><div class="ph-pair">${slotHTML("id|"+p+"|front",v.front,"Front of ID")}${slotHTML("id|"+p+"|back",v.back,"Back of ID")}</div></div>`;}).join("")}</div></div>`;}
  h+=`<div class="sheet sheet-pad"><h2>Other proof <span class="opt">(optional)</span></h2><p class="lede">A page of photos for anything else the CSC asks for, like receipts or event documentation. Each page prints after the table.</p>
    ${P.pages.map((g,i)=>`<div class="ph-page"><div class="field"><label for="phT${i}">Page title</label><input class="line-in" id="phT${i}" data-ph-title="${i}" autocomplete="off" placeholder="e.g. Official Receipts" value="${esc(g.title)}"></div>
      <div class="ph-grid">${g.photos.map((id,k)=>slotHTML("pg|"+i+"|"+k,id,"Photo "+(k+1))).join("")}${slotHTML("pg|"+i+"|new",null,"Add a photo")}</div>
      <button class="textbtn danger" type="button" data-ph-pgdel="${i}" style="justify-self:start;margin:0">Remove this page</button></div>`).join("")}
    <button class="textbtn" type="button" id="phPgAdd" style="margin-top:var(--s4)">+ Add a page of photos</button></div>`;
  $("#lproofBody").innerHTML=h;}
let phTarget=null;
$("#lproofBody").addEventListener("click",e=>{const P=L.proof,b=e.target.closest("[data-ph-add],[data-ph-del],[data-ph-pgdel],#phPgAdd");if(!b)return;
  if(b.id==="phPgAdd"){P.pages.push({title:"",photos:[]});saved();renderProof();$(`#phT${P.pages.length-1}`).focus();return;}
  if(b.dataset.phAdd){phTarget=b.dataset.phAdd;$("#proofFile").value="";$("#proofFile").click();return;}
  if(b.dataset.phDel){const[k,a,c]=b.dataset.phDel.split("|");let was;
    if(k==="id"){was=P.ids[a][c];P.ids[a][c]=null;}else{was=P.pages[+a].photos.splice(+c,1)[0];}
    dropPhoto(was);saved();renderProof();renderSteps();renderDock();
    toast("Photo removed",()=>{keepPhoto(was);if(k==="id")P.ids[a][c]=was;else P.pages[+a].photos.splice(+c,0,was);saved();renderProof();renderSteps();renderDock();});return;}
  if(b.dataset.phPgdel){const i=+b.dataset.phPgdel,was=P.pages.splice(i,1)[0];saved();renderProof();renderSteps();
    toast(`Removed “${was.title||"page of photos"}”`,()=>{P.pages.splice(i,0,was);saved();renderProof();renderSteps();});}});
$("#lproofBody").addEventListener("input",e=>{const t=e.target.closest("[data-ph-title]");if(!t)return;L.proof.pages[+t.dataset.phTitle].title=t.value;saved();});
$("#proofFile").addEventListener("change",async e=>{const f=e.target.files&&e.target.files[0];if(!f||!phTarget)return;const[k,a,c]=phTarget.split("|"),P=L.proof;
  let id;try{id=await addPhoto(f);}catch(err){toast("That photo couldn’t be read. Try another one");return;}
  if(k==="id"){P.ids[a]=P.ids[a]||{};if(P.ids[a][c])dropPhoto(P.ids[a][c]);P.ids[a][c]=id;}
  else{const g=P.pages[+a];if(c==="new")g.photos.push(id);else{dropPhoto(g.photos[+c]);g.photos[+c]=id;}}
  saved();renderProof();renderSteps();renderDock();toast("Photo added. It stays on this device");});
function proofPagesHTML(){if(!L.req)return"";const{P,pl}=proofState();let out="";
  const cell=(id,what)=>{const u=ph(id);return u?`<td class="c ph-cell"><img src="${u}" alt=""></td>`:`<td class="c ph-cell"><span class="p-need">${esc(what)}</span></td>`;};
  if(pl.length)out+=page(`<table class="pt-table ph-t"><thead><tr><th colspan="${pl.length}">Cash Prize Winner ID</th></tr><tr>${pl.map(p=>`<th>${esc(p.toUpperCase())}</th>`).join("")}</tr></thead>
    <tbody><tr>${pl.map(p=>cell(P.ids[p]?.front,p+" ID, front")).join("")}</tr><tr>${pl.map(p=>cell(P.ids[p]?.back,p+" ID, back")).join("")}</tr></tbody></table>`);
  P.pages.filter(g=>g.photos.some(id=>PHOTOS.has(id))).forEach(g=>{
    out+=page(`<table class="pt-table ph-t"><thead><tr><th colspan="2">${esc(g.title||"Proof")}</th></tr></thead><tbody>${
      g.photos.filter(id=>PHOTOS.has(id)).reduce((rows,id,i,arr)=>i%2?rows:rows+`<tr>${cell(id,"")}${arr[i+1]?cell(arr[i+1],""):'<td class="ph-cell"></td>'}</tr>`,"")}</tbody></table>`);});
  return out;}
// photos load from the device after start; redraw what shows them
loadPhotos().then(()=>{if(AREA==="liq"&&(L.step==="proof"||L.step==="review"||L.step==="done"))go(L.step,{instant:true,noFocus:true,force:true});});

/* start over (liquidation): clears the picked request and every receipt, only after confirmation */
$("#lresetBtn").addEventListener("click",()=>{const n=L.items.length;
  $("#lrcD").textContent=L.req?`The picked request and ${n===1?"1 receipt line":n+" receipt lines"} will be removed.`:"Nothing is picked yet.";
  $("#lresetConfirm").hidden=false;$("#lrcNo").focus();});
$("#lrcNo").addEventListener("click",()=>{$("#lresetConfirm").hidden=true;$("#lresetBtn").focus();});
$("#lresetConfirm").addEventListener("keydown",e=>{if(e.key==="Escape"){e.stopPropagation();$("#lrcNo").click();}});
$("#lrcYes").addEventListener("click",()=>{const snap=JSON.stringify({...L,req:L.req&&L.req.id});
  if(L.req)LRS[L.req.id]={items:[],budget:L.budget,uid:0,stage:0,submitted:null};clearReq();L.stage=0;L.shown=0;$("#lresetConfirm").hidden=true;$("#lqa").value="";renderReadsL();renderReqs();renderLedgerL();saved();go("details",{noFocus:true,force:true,instant:true});
  toast("Report cleared",()=>{Object.assign(L,JSON.parse(snap));L.req=REQS.find(x=>x.id===L.req)||null;saved();renderReqs();renderLedgerL();go("details",{noFocus:true,force:true,instant:true});});});

/* ================= area switch: Budget Requests | Liquidation ================= */
function setArea(a,o={}){if(a===AREA&&!o.force)return;AREA=a;$("#device").dataset.folder=a;/* the folder tint follows the document type */
  $$("[data-area]").forEach(b=>{b.removeAttribute("aria-current");if(b.dataset.area===a)b.setAttribute("aria-current","page");});
  $$("[data-state]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.state===D().mode));
  S.offline=D().mode==="offline";setSave(S.offline?"offline":"saved");
  closePop();closeZoom(true);$("#resetConfirm").hidden=true;$("#lresetConfirm").hidden=true;
  go(D().step,{instant:true,noFocus:true,force:true});}

/* ================= one budget request per event: S is the open one, BRS keeps the others ================= */
const BRS={};
const snapS=()=>JSON.parse(JSON.stringify({ev:S.ev||null,items:S.items,uid:S.uid,step:S.step,stage:S.stage,submitted:S.submitted,d:S.d,log:S.log||[],preparedBy:S.preparedBy||null,updated:S.updated||null,marks:S.marks||null,review:S.review||null}));
function loadS(snap){Object.assign(S,{open:null,mode:"filled",log:[],preparedBy:null,updated:null,marks:null,review:null,past:false,...snap,submitted:snap.submitted?new Date(snap.submitted):null});
  S.shown=total();syncDetails();renderLedger();if(S.submitted)setStamp(S.submitted);}
function openBR(ev,pre){if(S.ev===ev)return;
  if(S.ev&&!S.past)BRS[S.ev]=snapS();
  const s=BRS[ev];
  if(s){delete BRS[ev];loadS(s);}
  else loadS({ev,items:[],uid:0,step:"details",stage:0,submitted:null,d:{...blankD(),...(pre||{})},log:[],preparedBy:null,updated:Date.now()});
  persist();}
const brState=ev=>S.ev===ev?S:(BRS[ev]||null);
const brList=()=>[...(S.ev&&!S.past?[S.ev]:[]),...Object.keys(BRS)];
/* an approved budget request from before the app (the sample tracker's own): shown as its paper, read only, never saved as a draft.
   It carries what the tracker has: the event, its lines and allotted amounts; approved Sep 18, 2026, as the hub lists it (Dec 21). */
const PAST_AT=Date.parse("2026-09-18T12:00");
function openPastBR(id){const r=REQS.find(x=>x.id===id);if(!r)return false;
  if(S.ev&&!S.past)BRS[S.ev]=snapS();
  const items=(r.items||[]).map(([cat,note,a],k)=>({id:k+1,cat,note:note||"",amt:Number(a)||0}));
  loadS({ev:"past:"+id,past:true,items,uid:items.length,step:"done",stage:4,submitted:new Date(PAST_AT),
    d:{...blankD(),name:r.name||"",date:r.date||"",venue:r.venue||"",fund:r.fund?"Other":"",fundOther:r.fund||"",allot:String(reqTot(r))},
    log:[{to:4,at:PAST_AT,by:"",role:"csc",note:""}],preparedBy:null,updated:PAST_AT});
  return true;}
/* a budget request becomes a request you can liquidate. In this draft, sending it (stage 1 or later) counts as
   approved, so the liquidation report follows on by itself with the request's name, date, venue, fund and lines.
   Later edits to the request flow into the report; unsending it turns the report back into a draft. */
function syncApproved(){for(const ev of brList()){const st=brState(ev);if(!st)continue;
  const ex=REQS.find(r=>r.id===ev);
  if(st.stage<1){ /* unsent: the report goes back to a draft that is not approved yet */
    if(ex&&ex.fromBR){ex.fromBR=false;ex.provisional=true;delete ex.approved;}
    continue;}
  const at=(st.log||[]).filter(x=>x.to===4).pop();
  const f={name:st.d.name||"Untitled event",short:st.d.name,date:st.d.date,venue:st.d.venue,fund:fundLabel(st.d),
    approved:at?new Intl.DateTimeFormat("en-PH",{month:"short",day:"numeric"}).format(new Date(at.at)):"",items:st.items.map(i=>[i.cat,i.note||"",amt(i)])};
  if(ex&&!ex.provisional&&!ex.fromBR)continue; /* an old approved request from the tracker stays as it is */
  if(ex&&ex.fromBR){Object.assign(ex,f);continue;} /* keep the same object: an open report points at it */
  if(ex)REQS.splice(REQS.indexOf(ex),1); /* the early draft becomes a real request; its receipts stay */
  REQS.push({id:ev,...f,ok:true,fromBR:true});}}

/* drafts in any order: a liquidation can be started before its budget is approved.
   Its categories come from the budget request draft if there is one; it can't be sent until approval. */
function ensureReq(ev,pre={}){let r=REQS.find(x=>x.id===ev);if(r&&r.ok)return r;
  const b=brState(ev),old=r;
  r={id:ev,name:pre.name||(b&&b.d.name)||"Untitled event",short:pre.name||(b&&b.d.name)||"",date:pre.date||"",venue:pre.venue||"",fund:"",ok:true,provisional:true,
    items:b&&b.items.length?b.items.map(i=>[i.cat,i.note||"",amt(i)]):[["All expenses","",0]]};
  if(old){r.name=old.name;r.short=old.short||old.name;r.date=old.date||r.date;r.venue=old.venue||r.venue;REQS.splice(REQS.indexOf(old),1,r);} /* a tracker event with no approved budget yet */
  else REQS.push(r);
  if(LRS[ev]&&!LRS[ev].items.length)delete LRS[ev]; /* start the draft clean */
  persist();return r;}

/* where × goes: a report opened from the hub closes back to the hub, not the tracker */
const BACK={hub:false,label:null}; /* label: where "Back to …" returns, when not Events */

/* who prepared it: the first Treasurer who works on a document signs it */
/* a person, never the placeholder: before sign-in the app used to record "Treasurer" as the preparer (fixed Dec 26, 2026; browsers that saved it are read as nobody yet) */
const byWhom=d=>d&&d.preparedBy&&d.preparedBy!=="Treasurer"?d.preparedBy:null;
function stampPreparer(){const d=D(),u=me();if(d&&!byWhom(d)&&getSession()&&workRole()==="treasurer"&&(AREA==="req"||L.req))d.preparedBy=u.name;}
const prep=d=>byWhom(d)||ORG.treasurer;

/* status log: who moved a document and when */
function logStage(doc,to,note){const u=me();doc.updated=Date.now();(doc.log||(doc.log=[])).push({to,at:Date.now(),by:u.name,role:u.role,note:note||""});}

/* ================= saving on this device (front-end draft; the server comes later) ================= */
const SAVE_KEY="sectreas:treasurer:v1";let BOOTED=false;
function setStamp(d){$("#stampDate").textContent=new Intl.DateTimeFormat("en-PH",{month:"short",day:"numeric",year:"numeric"}).format(d).toUpperCase().replace(",","")+" · "+new Intl.DateTimeFormat("en-PH",{hour:"numeric",minute:"2-digit"}).format(d).toUpperCase();}
function persist(){if(!BOOTED)return;
  syncApproved(); /* every change keeps each liquidation report in step with its budget request */
  const lrs={...LRS};if(L.req)lrs[L.req.id]=snapL();
  const data={v:1,at:Date.now(),area:AREA,
    S:S.past?{ev:null,items:[],uid:0,step:"details",stage:0,submitted:null,d:blankD(),log:[]} /* a past request is only looked at */
      :{ev:S.ev||null,items:S.items,uid:S.uid,step:S.step,stage:S.stage,submitted:S.submitted,d:S.d,log:S.log||[],preparedBy:S.preparedBy||null,updated:S.updated||null,marks:S.marks||null,review:S.review||null},
    BRS:{...BRS},PROV:REQS.filter(r=>r.provisional),L:{step:L.step,req:L.req&&L.req.id},LRS:lrs};
  try{localStorage.setItem(SAVE_KEY,JSON.stringify(data));}catch(e){}}
function loadSaved(){try{const d=JSON.parse(localStorage.getItem(SAVE_KEY)||"null");return d&&d.v===1?d:null;}catch(e){return null;}}
function wipeSaved(){try{localStorage.removeItem(SAVE_KEY);}catch(e){}}
const toDate=v=>v?new Date(v):null;
function restore(d){
  for(const k in BRS)delete BRS[k];Object.assign(BRS,d.BRS||{});
  for(const r of d.PROV||[]){const i=REQS.findIndex(x=>x.id===r.id);if(i<0)REQS.push(r);else if(!REQS[i].ok)REQS.splice(i,1,r);}
  if(!d.S.ev&&DEMO)d.S.ev="hack";
  syncApproved();
  Object.assign(S,{mode:"filled",open:null,offline:!navigator.onLine,...d.S,submitted:toDate(d.S.submitted)});S.shown=total();syncDetails();renderLedger();
  clearReq();for(const k in LRS)delete LRS[k];
  for(const [k,v] of Object.entries(d.LRS||{}))LRS[k]={...v,submitted:toDate(v.submitted)};
  /* one time: drop saved copies of the old real receipts, so the sample receipts load instead */
  try{if(!localStorage.getItem("sectreas:samples:v1")){const OLD=/Puregold|Calix|Johnny|National Book Store|Shwartz|Tarts Deli|L\.A\. Bakeshop|Revue School|McDonald|Acknowledgement Rec/;
    for(const k of Object.keys(LRS))if((LRS[k].items||[]).some(i=>OLD.test(i.store||"")))delete LRS[k];
    if(d.L.req&&!LRS[d.L.req]&&TRACK_RC[d.L.req])d.L.req=null;localStorage.setItem("sectreas:samples:v1","1");}}catch(e){}
  if(d.L.req&&REQS.some(x=>x.id===d.L.req))pickReq(d.L.req);else d.L.step="tracker";L.step=d.L.step||"tracker";L.shown=lActual();renderReqs();renderLedgerL();
  setArea(d.area==="liq"?"liq":"req",{force:true});
  const sub=D().submitted;if(sub)setStamp(sub);
  const st=D().step||"details";go(st,{instant:true,noFocus:true,force:true});}
addEventListener("pagehide",persist);
addEventListener("offline",()=>{S.offline=true;setSave("offline");toast("You’re offline. Changes save on this device and sync later");});
addEventListener("online",()=>{S.offline=false;saved();});

/* ================= sample data (first run only; ?state= and ?reset in the URL for testing) ================= */
function setState(m){S.mode=m;S.log=[];S.preparedBy=null;S.ev="hack";for(const k in BRS)delete BRS[k];S.uid=0;S.open=null;S.offline=m==="offline";S.submitted=null;S.stage=0;
  if(m==="empty"){S.items=[];S.d=blankD();}
  else{S.items=SAMPLE.map(s=>({id:++S.uid,...s}));
    S.d={...blankD(),name:"Chapter Hackathon 2026",date:"2026-11-21",venue:"Computer Laboratory",participants:"AUF CCS Students",allot:m==="over"?"10000":"15000",
      purpose:SAMPLE_PURPOSE,program:SAMPLE_PROGRAM.map(p=>({...p}))};
    if(m==="attn")S.items.push({id:++S.uid,cat:"Transportation",note:"Van rental for the guest judges",amt:""});}
  S.shown=total();syncDetails();renderLedger();saved();$("#resetConfirm").hidden=true;$$("[data-state]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.state===m));}
function setStateL(m){L.mode=m;if(L.req)LRS[L.req.id]=snapL();L.req=null;delete LRS.cid;L.stage=0;L.submitted=null;L.step=L.step||"edit";S.offline=m==="offline";newRcpt=false;
  if(m==="empty"){clearReq();}
  else{pickReq("cid");fillCID();
    if(m==="attn")L.items[L.items.length-1].price="";
    if(m==="over"){L.items.find(i=>i.name==="1st Place").price=650;
      L.items.push({id:++L.uid,g:"x",name:"Masking tape, 48 mm",units:2,unit:"",price:45,store:"Sample Office Supply",inv:"SAMPLE-0003",ref:"Receipt #3"});}}
  L.shown=lActual();renderReqs();renderLedgerL();saved();$$("[data-state]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.state===m));}
function reviewGo(k){const liq=AREA==="liq",Dd=D();
  if(k==="done"||k==="approved"){const bad=liq?(!L.req||L.items.some(i=>!lp(i))):(!S.items.length||S.items.some(i=>!priced(i)));
    if(bad)(liq?setStateL:setState)("filled");
    if(Dd.step!=="done")submit();Dd.stage=k==="approved"?4:1;go("done",{noFocus:true,instant:true});return;}
  go(k,{force:true,noFocus:true});}
$$("[data-state]").forEach(b=>b.addEventListener("click",()=>{(AREA==="liq"?setStateL:setState)(b.dataset.state);go(D().step==="done"?"review":D().step,{instant:true,noFocus:true,force:true});if(b.dataset.state==="offline")toast("You’re offline. Changes save on this device and sync later");}));
$$("[data-view]").forEach(b=>b.addEventListener("click",()=>{document.body.classList.toggle("phone",b.dataset.view==="phone");$$("[data-view]").forEach(x=>x.setAttribute("aria-pressed",x===b));}));
$$("[data-glass]").forEach(b=>b.addEventListener("click",()=>{document.body.classList.toggle("solid",b.dataset.glass==="solid");$$("[data-glass]").forEach(x=>x.setAttribute("aria-pressed",x===b));renderDock();}));
new ResizeObserver(()=>{const d=$("#device");d.classList.toggle("tall",d.clientHeight>d.clientWidth*1.1);sizeLens();placeholders();}).observe($("#device"));

const qs=new URLSearchParams(location.search);
if(qs.get("view")==="phone"){document.body.classList.add("phone");$$("[data-view]").forEach(x=>x.setAttribute("aria-pressed",x.dataset.view==="phone"));}
if(qs.get("glass")==="solid")document.body.classList.add("solid");
if(qs.has("reset")){wipeSaved();qs.delete("reset");history.replaceState(null,"",location.pathname+(qs.size?"?"+qs:"")+location.hash);}
const snap0=qs.get("state")?null:loadSaved();
if(snap0){restore(snap0);}
else{
const st0=qs.get("state")||"filled";setState(st0);setStateL(st0);
const a0=(qs.get("area")==="liq"||/^#liquidation/.test(location.hash))?"liq":"req";
setArea(a0,{force:true});
const st=qs.get("step")||(a0==="liq"?"tracker":"details");
if(st==="done"||st==="approved")reviewGo(st);else go(st,{instant:true,noFocus:true,force:true});}
BOOTED=true;persist();
if(qs.get("type")){(AREA==="liq"?$("#lqa"):$("#qa")).value=qs.get("type");(AREA==="liq"?renderReadsL:renderReads)();}

/* the hub shell (src/hub.js) drives the flows through this */
/* for the review screen (src/review.js): the open request as it prints, and a redraw after its values change */
const brPaper=()=>{const keep=AREA;AREA="req";const h=paperHTML();AREA=keep;return h;};
const lrPaper=()=>{const keep=AREA;AREA="liq";const h=lpaperHTML();AREA=keep;return h;};
const refreshBR=()=>{S.shown=total();syncDetails();renderLedger();saved();};
export const TR={openPastBR,brPaper,lrPaper,refreshBR,semTotals,rcBlocks,lp,ensureReq,BRS,openBR,brState,brList,syncApproved,BACK,prep,S,L,LRS,REQS,ORG,STAGE,evData,evAllot,reqTot,lTot,total,go,setArea,pickReq,openEvent,snapL,saved,toast,logStage,setStamp,
  area:()=>AREA,showArea:a=>{AREA=a;}, /* which document Print, Download and Copy use while one is only being viewed */
  doc:()=>D(),stampFmt};
