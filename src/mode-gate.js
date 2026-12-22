// Imported first by main.js. Demo mode: nothing to do. Live mode with a server address: the server's data must be in
// place first (src/live/boot.js). Otherwise it shows a notice. Whenever the app must not load yet, it throws, which
// stops every later import, so no sample data, test user or demo storage key ever loads outside demo mode (src/mode.js).
import { MODE, DEMO } from "./mode.js";
import { configured } from "./live/api.js";
import { bootLive } from "./live/boot.js";

if (DEMO) {
  // a copy of server data left in this browser is never shown as demo data
  if (localStorage.getItem("sectreas:mode")) Object.keys(localStorage).filter((k) => k.startsWith("sectreas:")).forEach((k) => localStorage.removeItem(k));
} else if (MODE === "live" && configured()) {
  if (!bootLive()) throw new Error("SecTreas Hub: waiting for the server");
} else {
  document.body.innerHTML = `<main class="live-gate"><div><h1>${MODE === "live" ? "Live mode is not connected yet" : "Unknown mode"}</h1>
    <p>${MODE === "live" ? "This build was made for the live system, but no backend address is configured. Nothing was loaded, and no sample data is shown." : "VITE_HUB_MODE must be \"demo\" or \"live\". Nothing was loaded."}</p></div></main>`;
  throw new Error(`SecTreas Hub: ${MODE} mode, so the demo app was not loaded`);
}
