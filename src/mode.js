/* Which data this build uses. Set at build time with VITE_HUB_MODE:
   "demo" (the default): fictional records and test users, kept only in this browser; the sign-in screen, Settings and a mark on every paper say so.
   "live": the backend and real sign-in. Not connected yet, so a live build shows a notice and loads nothing.
   There is never a silent fall back from live to demo, and the two never share storage (demo keys start "sectreas:"). */
const raw = String(import.meta.env.VITE_HUB_MODE || "demo").trim().toLowerCase();
export const MODE = raw === "demo" || raw === "live" ? raw : "invalid";
export const DEMO = MODE === "demo";
export const DEMO_PREFIX = "sectreas:";
/* printed on every page of every paper in demo mode, so a demo printout can't pass for a real one */
export const DEMO_MARK = DEMO ? `<div class="demo-mark" aria-hidden="true">DEMO · SAMPLE DATA · NOT A REAL DOCUMENT</div>` : "";
/* puts the demo back to its starting state: every demo key, the demo photo store, then a reload */
export async function resetDemo() {
  if (!DEMO) return;
  Object.keys(localStorage).filter((k) => k.startsWith(DEMO_PREFIX)).forEach((k) => localStorage.removeItem(k));
  await new Promise((done) => { const q = indexedDB.deleteDatabase("sectreas"); q.onsuccess = q.onerror = q.onblocked = () => done(); });
  location.reload();
}
