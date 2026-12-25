// Runs before the app in live mode. Returns true when the server's data is already in place and the app may load;
// otherwise it shows the sign-in (or loading) screen, fetches, and reloads the page.
import * as api from "./api.js";
import { pull, push } from "./sync.js";
import "./live.css";

const READY = "sectreas-live:ready";
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const gate = (html) => { document.body.innerHTML = `<main class="live-gate"><div>${html}</div></main>`; };
// local test accounts only, created by the backend's scripts/seed-local.mjs
const TEST = [["treasurer@auf.edu.ph", "Test Treasurer"], ["chair@auf.edu.ph", "Test Chair"], ["adviser@auf.edu.ph", "Test Adviser"]];

function showSignIn(message = "") {
  const can = api.isLocal() && import.meta.env.VITE_TEST_PASSWORD;
  gate(`<h1>SecTreas Hub</h1><p>${can ? "Local test server. Pick a test account." : "School Google sign-in is not built yet, so this server cannot be signed in to."}</p>
    ${message ? `<p class="live-err" role="alert">${esc(message)}</p>` : ""}
    ${can ? TEST.map(([mail, name]) => `<button type="button" data-mail="${mail}">Sign in as ${name}</button>`).join("") : ""}`);
  document.body.querySelectorAll("[data-mail]").forEach((b) => b.addEventListener("click", async () => {
    try { await api.signIn(b.dataset.mail, import.meta.env.VITE_TEST_PASSWORD); location.reload(); }
    catch (e) { showSignIn(e.message); }
  }));
}

async function load() {
  gate(`<h1>SecTreas Hub</h1><p>Loading from the server…</p>`);
  try { await pull(); sessionStorage.setItem(READY, "1"); location.reload(); }
  catch (e) { api.signOut(); showSignIn(`Could not load from the server: ${e.message}`); }
}

/* the running app: send changes, show trouble, offer refresh and sign out */
async function start() {
  await pull(); // a fresh read of what was just written, so push() knows the server's ids and versions
  const bar = document.createElement("div");
  bar.className = "live-bar";
  bar.innerHTML = `<span class="live-say"></span><button type="button" data-live="refresh">Refresh</button><button type="button" data-live="out">Sign out</button>`;
  document.body.prepend(bar);
  const say = bar.querySelector(".live-say");
  const calm = "Local test server: events and budget requests are saved there. Everything else stays in this browser.";
  const state = (err) => { say.textContent = err ? `Not saved: ${err} Press Refresh.` : calm; bar.classList.toggle("bad", !!err); };
  state(null);
  let leaving = false;
  const leave = () => { leaving = true; api.signOut(); location.reload(); };
  bar.addEventListener("click", async (e) => {
    const what = e.target.closest("[data-live]")?.dataset.live;
    if (what === "refresh") { await push(state); location.reload(); }
    if (what === "out") { await push(state); leave(); }
  });
  setInterval(() => {
    if (leaving) return;
    if (!localStorage.getItem("sectreas:session:v1")) return leave(); // signed out from inside the app
    push(state);
  }, 800);
}

export function bootLive() {
  if (!api.session()) { showSignIn(); return false; }
  if (!sessionStorage.getItem(READY)) { load(); return false; }
  sessionStorage.removeItem(READY);
  start();
  return true;
}
