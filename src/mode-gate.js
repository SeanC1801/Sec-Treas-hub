// Imported first by main.js. In demo mode it does nothing. In any other mode it shows a notice and throws, which stops
// every later import from running, so no sample data, test user or demo storage key ever loads (src/mode.js).
import { MODE, DEMO } from "./mode.js";
if (!DEMO) {
  document.body.innerHTML = `<main class="live-gate"><div><h1>${MODE === "live" ? "Live mode is not connected yet" : "Unknown mode"}</h1>
    <p>${MODE === "live" ? "This build was made for the live system, but no backend address is configured. Nothing was loaded, and no sample data is shown." : "VITE_HUB_MODE must be \"demo\" or \"live\". Nothing was loaded."}</p></div></main>`;
  throw new Error(`SecTreas Hub: ${MODE} mode, so the demo app was not loaded`);
}
