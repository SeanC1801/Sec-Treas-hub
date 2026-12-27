// Entry point. The prototype's Treasurer flows run first; the hub shell wraps them.
// feel (motion, sound) and moments (the finished moment) load first: the flows announce an approved paper as they boot.
// The mode gate runs first: outside demo mode it stops here, before any sample data loads (src/mode-gate.js).
import "./diag.js";
import "./mode-gate.js";
import "./feel.js";
import "./moments.js";
import "./depth.js";
import "./prototype.js";
import "./hub.js";
import "./polish.js";

// the certificates' typeface: only certificates use it, so it loads beside the app instead of holding back the first screen
document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Libre+Baskerville:wght@400;700&display=swap" }));
