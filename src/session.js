// Who is signed in. Front-end draft only: the real Google sign-in comes with the backend.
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
// the draft's main profile: a stand-in name, so test printouts never carry a real officer's name
export const TEST_OFFICER = "Test Officer";
// one-time move: the old default profile (a real officer) becomes Test Officer
{ const s = getSession(); if (!loadText(KEYS.testOfficer)) { if (s && s.name === "Alexis Yumi M. Suzuki") setSession({ role: "treasurer", name: TEST_OFFICER }); saveText(KEYS.testOfficer, "1"); } }
export const me = () => getSession() || { name: "Treasurer", role: "treasurer" };
// Only the generic Test User may work as either officer. Every named account keeps the role it is listed with (Dec 26, 2026).
export const isTester = () => me().name === TEST_OFFICER && me().role === "treasurer";
// the role the person is working in right now. The hub tells this file which side the Test User picked (src/hub.js)
let lens = () => "treasurer";
export const setLens = (f) => { lens = f; };
export const workRole = () => (isTester() ? (lens() === "secretary" ? "secretary" : "treasurer") : me().role);
