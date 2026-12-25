// Who is signed in. Front-end draft only: the real Google sign-in comes with the backend.
const KEY = "sectreas:session:v1";
export const ROLES = {
  treasurer: "Treasurer",
  president: "AUF-ACM Chair", // the chapter president: shown as the AUF-ACM Chair everywhere in the hub
  adviser: "Adviser",
  secretary: "Secretary",
};
export function getSession() {
  try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; }
}
export function setSession(s) {
  try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch {}
}
// the draft's main profile: a stand-in name, so test printouts never carry a real officer's name
export const TEST_OFFICER = "Test Officer";
// one-time move: the old default profile (a real officer) becomes Test Officer
try { const s = getSession(), F = "sectreas:testofficer:v1"; if (!localStorage.getItem(F)) { if (s && s.name === "Alexis Yumi M. Suzuki") setSession({ role: "treasurer", name: TEST_OFFICER }); localStorage.setItem(F, "1"); } } catch {}
export const me = () => getSession() || { name: "Treasurer", role: "treasurer" };
// Only the generic Test User may work as either officer. Every named account keeps the role it is listed with (Dec 26, 2026).
export const isTester = () => me().name === TEST_OFFICER && me().role === "treasurer";
// the role the person is working in right now. The hub tells this file which side the Test User picked (src/hub.js)
let lens = () => "treasurer";
export const setLens = (f) => { lens = f; };
export const workRole = () => (isTester() ? (lens() === "secretary" ? "secretary" : "treasurer") : me().role);
