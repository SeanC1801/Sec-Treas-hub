// Who is signed in. Front-end draft only: the real Google sign-in comes with the backend.
import { DEMO } from "./mode.js";
import { KEYS, load, save, drop, loadText, saveText } from "./store.js";
export const ROLES = {
  treasurer: "Treasurer",
  president: "AUF-ACM Chair", // the chapter president: shown as the AUF-ACM Chair everywhere in the hub
  adviser: "Adviser",
  secretary: "Secretary",
};
let seen = null, who = null;
export function getSession() {
  const text = loadText(KEYS.session); // asked for hundreds of times in one drawing, so it is read again only when it changed
  if (text !== seen) { seen = text; who = text ? load(KEYS.session) : null; }
  return who;
}
export function setSession(s) {
  s ? save(KEYS.session, s) : drop(KEYS.session);
}
// The demo has one test user with four views (Dec 31, 2026). Each view has a name of its own, so the history and the Inbox say who did what,
// and nothing on the sign-in screen or on a test printout carries a real officer's name.
export const TEST_NAMES = { treasurer: "Test Treasurer", secretary: "Test Secretary", president: "Test Chair", adviser: "Test Adviser" };
export const testUser = (role) => ({ role, name: TEST_NAMES[role], tester: true });
// before that there was a "Test Officer" (and, before Nov 9, a real officer's name): a browser that still has one becomes the test user, in the same view
if (DEMO) {
  const s = getSession();
  if (s && !s.tester && (s.name === "Test Officer" || (!loadText(KEYS.testOfficer) && s.name === "Alexis Yumi M. Suzuki"))) setSession(testUser(s.name === "Test Officer" && load(KEYS.ui)?.lens === "secretary" ? "secretary" : "treasurer"));
  saveText(KEYS.testOfficer, "1");
}
export const me = () => getSession() || { name: "Treasurer", role: "treasurer" };
// Only the demo's test user may change views. Any other account keeps the role it signed in with, and a live build has no test user.
export const isTester = () => DEMO && me().tester === true;
export const workRole = () => me().role;
