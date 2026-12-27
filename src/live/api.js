// The only file that talks to the backend (contract v1): Supabase Auth and REST, with plain fetch.
const URL_ = String(import.meta.env.VITE_SUPABASE_URL || "").replace(/\/$/, "");
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";
const TOKEN = "sectreas-live:session"; // per tab; never in localStorage

export const configured = () => !!(URL_ && KEY);
export const isLocal = () => /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(URL_);
export const session = () => { try { return JSON.parse(sessionStorage.getItem(TOKEN) || "null"); } catch { return null; } };
export const signOut = () => sessionStorage.removeItem(TOKEN);

async function call(path, { method = "GET", body, token, prefer } = {}) {
  const r = await fetch(URL_ + path, {
    method,
    headers: { apikey: KEY, "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}), ...(prefer ? { Prefer: prefer } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text(); let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { if (r.ok) throw new Error("The server's answer could not be read"); } // a proxy's error page: never shown, only its number
  if (!r.ok) throw Object.assign(new Error(data?.message || data?.msg || data?.error_description || `The server answered ${r.status}`), { status: r.status, code: data?.code });
  return data;
}
const keepTokens = (d) => sessionStorage.setItem(TOKEN, JSON.stringify({ token: d.access_token, refresh: d.refresh_token, user: d.user.id, until: Date.now() + (d.expires_in - 60) * 1000 }));
export async function signIn(email, password) { keepTokens(await call("/auth/v1/token?grant_type=password", { method: "POST", body: { email, password } })); }
async function authed(path, opts = {}) {
  let s = session();
  if (!s) throw new Error("Signed out");
  if (Date.now() > s.until) { keepTokens(await call("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: { refresh_token: s.refresh } })); s = session(); }
  return call(path, { ...opts, token: s.token });
}
export const select = (table, query) => authed(`/rest/v1/${table}?${query}`);
// every row, a page at a time: the server gives at most 1,000 rows to one request and does not say when it left some out.
// The query must name an order that no two rows share, so no row is skipped or read twice.
const PAGE = 500;
export async function selectAll(table, query) {
  const out = [];
  for (let rows = null; !rows || rows.length === PAGE; ) out.push(...(rows = await select(table, `${query}&limit=${PAGE}&offset=${out.length}`)));
  return out;
}
export const insert = (table, row) => authed(`/rest/v1/${table}`, { method: "POST", body: row, prefer: "return=representation" }).then((r) => r[0]);
export const update = (table, query, patch) => authed(`/rest/v1/${table}?${query}`, { method: "PATCH", body: patch });
export const rpc = (fn, args) => authed(`/rest/v1/rpc/${fn}`, { method: "POST", body: args });
