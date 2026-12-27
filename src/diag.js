// What went wrong, for whoever is looking into it: `hubTrouble()` in the browser's console lists the last 50.
// It keeps a place in the code, a short code and the kind of error. Never the error's own message, a record, a name or an address:
// an error message can quote what someone typed. Nothing is sent or saved anywhere, and it is gone when the page closes.
const LIST = [];
export function trouble(code, error) {
  LIST.push({ at: new Date().toISOString(), code, kind: error?.name || "problem", where: placeOf(error) });
  if (LIST.length > 50) LIST.shift();
  if (import.meta.env.DEV) console.warn(`[hub] ${code}: ${error?.name || "problem"}`, placeOf(error)); // while developing only
}
// "hub.js:312:9": the first line of the stack that names a file
const placeOf = (e) => (/([\w.-]+\.js)[^:\s)]*:(\d+):(\d+)/.exec(String(e?.stack || "").split("\n").slice(1).join("\n")) || []).slice(1, 4).join(":");
addEventListener("error", (e) => trouble("page-error", e.error));
addEventListener("unhandledrejection", (e) => trouble("promise-error", e.reason));
window.hubTrouble = () => LIST.map((x) => ({ ...x }));
