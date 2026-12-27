// Shared by the checks that test a finished build (load-check, safe-check): serves a folder the way the host does (compressed, with the
// headers in vercel.json) and drives a headless browser with a throwaway profile. Nothing here ships with the app.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { brotliCompressSync } from "node:zlib";

export const ROOT = join(import.meta.dirname, "..", "..");
const TYPE = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".wasm": "application/wasm", ".txt": "text/plain" };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// api(path, request, body): answers instead of a file when it returns something (a stand-in for the backend)
export async function serve(dir, api, port = 0) {
  const conf = JSON.parse(readFileSync(join(ROOT, "vercel.json"), "utf8")), cache = new Map();
  const srv = createServer(async (q, r) => {
    if (api) { let body = ""; for await (const c of q) body += c; const a = api(new URL(q.url, "http://x"), q, body); if (a) { r.writeHead(a.status || 200, { "Content-Type": a.type || "application/json" }); return r.end(a.text ?? JSON.stringify(a.json)); } }
    const path = normalize(decodeURIComponent(new URL(q.url, "http://x").pathname)), file = join(dir, path === "/" ? "index.html" : path);
    if (!file.startsWith(dir) || !existsSync(file) || !statSync(file).isFile()) { r.writeHead(404); return r.end(); }
    const head = { "Content-Type": TYPE[extname(file)] || "application/octet-stream", "Cache-Control": "no-cache" };
    for (const h of conf.headers || []) if (new RegExp(`^${h.source}$`).test(path)) for (const { key, value } of h.headers) head[key] = value;
    if (!cache.has(file)) { const raw = readFileSync(file), small = /\.(html|js|mjs|css|svg|txt)$/.test(file); cache.set(file, small ? [brotliCompressSync(raw), true] : [raw, false]); }
    const [body, br] = cache.get(file); if (br) head["Content-Encoding"] = "br";
    r.writeHead(200, { ...head, "Content-Length": body.length }); r.end(body);
  });
  await new Promise((ok) => srv.listen(port, "127.0.0.1", ok));
  return { url: `http://127.0.0.1:${srv.address().port}/`, close: () => srv.close() };
}

export async function browser() {
  const BIN = process.env.CHROME || ["/Applications/Brave Browser.app/Contents/MacOS/Brave Browser", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find(existsSync);
  const port = 9300 + (process.pid % 3000), prof = mkdtempSync(join(tmpdir(), "hub-check-"));
  const br = spawn(BIN, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
  const limit = setTimeout(() => { console.error("timed out"); process.exit(2); }, 5 * 60000);
  process.on("exit", () => { clearTimeout(limit); br.kill(); try { rmSync(prof, { recursive: true, force: true }); } catch { /* the browser may still be closing */ } });
  let url; for (let i = 0; i < 100 && !url; i++) { try { url = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === "page")?.webSocketDebuggerUrl; } catch { /* not up yet */ } await sleep(150); }
  const ws = new WebSocket(url); await new Promise((r) => ws.addEventListener("open", r, { once: true }));
  let id = 0; const pend = new Map(), on = new Map(), errors = [];
  ws.addEventListener("message", (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { const p = pend.get(d.id); pend.delete(d.id); d.error ? p[1](new Error(d.error.message)) : p[0](d.result); }
    if (d.method === "Runtime.exceptionThrown") errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    if (d.method === "Log.entryAdded" && d.params.entry.level === "error") errors.push(`${d.params.entry.text} ${d.params.entry.url || ""}`);
    on.get(d.method)?.(d.params);
  });
  const send = (method, params = {}) => new Promise((ok, no) => { pend.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params })); });
  const js = async (expression) => { const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; };
  for (const d of ["Page", "Runtime", "Network", "Log"]) await send(d + ".enable");
  return { send, js, on, errors, go: async (u, ms = 900) => { await send("Page.navigate", { url: "about:blank" }); await send("Page.navigate", { url: u }); await sleep(ms); } };
}
