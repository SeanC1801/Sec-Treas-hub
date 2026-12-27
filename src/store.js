// The one door to what this browser keeps. No other file in src/ touches localStorage (scripts/safe-check.mjs fails if one does).
// Two exceptions, each its own door: photos in IndexedDB (src/photos.js) and the live sign-in token, per tab (src/live/api.js).
// This is convenience, not protection: anyone with this browser, its extensions or its developer tools can read all of it.
// Who may see a record is for the server to decide (docs/backend-readiness.md).
import { trouble } from "./diag.js";

export const PREFIX = "sectreas:"; // every key; live mode runs on another address, so the two never share storage
export const KEYS = {
  treasurer: "sectreas:treasurer:v1", // budget requests and liquidation reports (src/prototype.js)
  events: "sectreas:events:v1", minutes: "sectreas:minutes:v1", certs: "sectreas:certs:v1",
  comments: "sectreas:comments:v1", messages: "sectreas:messages:v1",
  org: "sectreas:org:v1", // officers and signatories
  session: "sectreas:session:v1", ui: "sectreas:ui:v1", feel: "sectreas:feel:v1", seen: "sectreas:seen:v1",
  language: "sectreas:meetlang:v1", speechModel: "sectreas:speechmodel:v1",
  mode: "sectreas:mode", samples: "sectreas:samples:v1", testOfficer: "sectreas:testofficer:v1",
};

let full = () => {};
export const onFull = (f) => { full = f; }; // the hub says so on screen when a change could not be kept

export function loadText(key) { try { return localStorage.getItem(key); } catch (e) { trouble("storage-read", e); return null; } }
// the saved value, or null when there is none or it cannot be read
export function load(key) {
  const text = loadText(key); if (!text) return null;
  try { return JSON.parse(text); } catch (e) { trouble(`storage-damaged ${key}`, e); return null; }
}
export function saveText(key, text) {
  try { localStorage.setItem(key, text); return true; } catch (e) { trouble(`storage-full ${key}`, e); full(); return false; }
}
export const save = (key, value) => saveText(key, JSON.stringify(value));
export function drop(key) { try { localStorage.removeItem(key); } catch (e) { trouble("storage-drop", e); } }
export const dropAll = () => Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach(drop);
