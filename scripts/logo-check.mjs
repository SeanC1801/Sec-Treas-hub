// The logos (Sean, Dec 21, 2026): exactly two files, logo-on-dark.svg and logo-on-light.svg, transparent, with fixed colours.
// Runs before every build and fails it when:
//   - src/logo.js does not name exactly those two files, or another logo file is drawn or kept (the chapter's original PNGs are
//     allowed only as the downloads on Templates and guides);
//   - a logo file is not transparent or not fixed in colour (a background shape, currentColor, a style block, a filter);
//   - a style rule that reaches a logo gives it a background, border, box-shadow, outline, filter, backdrop-filter, blend,
//     mask, opacity or fill;
//   - the dark-surface logo's colours fall below 4.5:1 against the sidebar's own background colour.
// npm run check repeats this on the rendered page (scripts/hub-check.mjs "logo"), measuring the pixels actually behind the logo.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const fails = [], fail = (m) => fails.push(m), notes = [];
const walk = (d, out = []) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p, out); else out.push(p); } return out; };

// 1) the two files, named once
const logoSrc = readFileSync(join(ROOT, "src/logo.js"), "utf8");
const block = (name) => (logoSrc.match(new RegExp(`export const ${name} = \\{([^}]*)\\}`)) || [, ""])[1];
const files = [...block("LOGO").matchAll(/"(\/assets\/[^"]+)"/g)].map((m) => m[1]);
const originals = [...block("ORIGINALS").matchAll(/"(\/assets\/[^"]+)"/g)].map((m) => m[1]);
const WANT = ["/assets/logo-on-dark.svg", "/assets/logo-on-light.svg"];
if (files.length !== 2 || !WANT.every((f) => files.includes(f))) fail(`src/logo.js must name exactly ${WANT.join(" and ")}; it names ${files.join(", ") || "nothing"}`);
for (const f of [...files, ...originals]) { try { statSync(join(ROOT, "public", f)); } catch { fail(`${f} is named in src/logo.js but is not in public/`); } }

// 2) no other logo file in public/
for (const p of walk(join(ROOT, "public"))) {
  const web = "/" + relative(join(ROOT, "public"), p).split("\\").join("/");
  if (/(logo|auf-?acm|auf-?ccs)/i.test(web.split("/").pop()) && !files.includes(web) && !originals.includes(web)) fail(`another logo file: public${web}`);
}

// 3) each file: transparent (no shape behind the marks), fixed colours only
const hex = (h) => { h = h.replace("#", ""); if (h.length === 3) h = [...h].map((c) => c + c).join(""); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const fills = {};
for (const f of files) {
  const svg = readFileSync(join(ROOT, "public", f), "utf8"), rel = "public" + f;
  if (/currentcolor/i.test(svg)) fail(`${rel} uses currentColor`);
  if (/<style|style="|filter|mask|opacity|mix-blend|<image|<rect|<circle|<ellipse/i.test(svg)) fail(`${rel} holds a style, filter, mask, opacity, embedded image or a background shape`);
  const fs = [...svg.matchAll(/fill="([^"]+)"/g)].map((m) => m[1]);
  if (!fs.length || fs.some((c) => !/^#[0-9a-f]{3,6}$/i.test(c))) fail(`${rel}: every shape needs a fixed hex fill (found ${fs.join(", ")})`);
  fills[f] = [...new Set(fs.filter((c) => /^#[0-9a-f]{3,6}$/i.test(c)))];
}

// 4) style rules: CSS variables (to resolve the sidebar's colour), then every rule that reaches a logo
// in the order index.html loads them, so a later rule wins as it does in the browser
const order = [...readFileSync(join(ROOT, "index.html"), "utf8").matchAll(/href="\/(src\/[^"]+\.css)"/g)].map((m) => join(ROOT, m[1]));
const cssFiles = [...order, ...walk(join(ROOT, "src")).filter((p) => p.endsWith(".css") && !order.includes(p))];
const vars = {}, rules = [];
for (const p of cssFiles) {
  const css = readFileSync(p, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sel = m[1].trim().replace(/^@[^{]*$/, ""), body = m[2];
    rules.push({ rel: relative(ROOT, p), sel, body });
    if (/(^|,)\s*(:root|html|\.b|\.k|body)\s*(,|$)/.test(sel) || /:root/.test(sel)) for (const d of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g)) vars[d[1]] = d[2].trim();
  }
}
const resolve = (v, n = 0) => (n > 8 ? v : v.replace(/var\((--[\w-]+)(?:,\s*([^)]+))?\)/g, (_, k, dflt) => resolve(vars[k] ?? dflt ?? "", n + 1)));
for (const { rel, sel, body } of rules) {
  if (!/\.logos?\b|data-logo|(?:hd-mark|si-mark|side-brand|hub-title|apphead)[^,]*\bimg\b/i.test(sel)) continue;
  for (const d of body.matchAll(/(?:^|;)\s*([\w-]+)\s*:\s*([^;]+)/g)) {
    const prop = d[1].toLowerCase(), val = d[2].trim().replace(/\s*!important$/, "");
    const off = /^(none|normal|transparent|0|0px|1|initial|unset)$/i.test(val);
    if (/^(background(-color|-image)?|border(-[\w-]+)?|box-shadow|outline(-[\w-]+)?|-webkit-filter|filter|backdrop-filter|-webkit-backdrop-filter|mix-blend-mode|mask[\w-]*|-webkit-mask[\w-]*|opacity|fill|color)$/.test(prop) && !off
      && !(prop === "border-radius")) fail(`${rel}: "${sel}" sets ${prop}: ${val} on a logo`);
  }
}
for (const p of walk(join(ROOT, "src")).filter((x) => /\.(js|html)$/.test(x)).concat(join(ROOT, "index.html"))) {
  const rel = relative(ROOT, p), s = readFileSync(p, "utf8");
  if (rel === "src/logo.js") continue;
  for (const f of [...files, ...originals]) if (s.includes(f.split("/").pop())) fail(`${rel} names ${f}; use LOGO / ORIGINALS from src/logo.js`);
  if (/<svg[^>]*(?:class|id)="[^"]*logo/i.test(s)) fail(`${rel} draws a logo as inline SVG`);
  if (/<img[^>]*\$\{ORIGINALS/.test(s)) fail(`${rel} draws an original PNG as an image; it is a download only`);
}

// 5) the dark-surface logo against the sidebar's own background
const dark = files.find((f) => /on-dark/.test(f));
// the last plain rule for the sidebar itself (.side or .side.surf, as loaded) sets what is behind the logo
const sideBg = rules.filter((r) => /(^|,)\s*\.side(\.surf)?\s*(,|$)/.test(r.sel)).map((r) => (r.body.match(/background(?:-color)?\s*:\s*([^;]+)/) || [])[1]).filter(Boolean).pop();
const bg = sideBg && resolve(sideBg).trim();
if (!bg || !/^#[0-9a-f]{3,6}$/i.test(bg)) fail(`the sidebar's background could not be read as one solid colour (${bg || "none"}), so the dark logo's contrast cannot be checked`);
else for (const c of fills[dark] || []) { const r = ratio(hex(c), hex(bg)); notes.push(`${c} on ${bg} ${r.toFixed(1)}:1`); if (r < 4.5) fail(`logo-on-dark ${c} is ${r.toFixed(2)}:1 on the sidebar ${bg}; it needs 4.5:1`); }

if (fails.length) { console.error("Logo check failed:\n  " + fails.join("\n  ")); process.exit(1); }
console.log(`Logo check: two transparent files (${files.join(", ")}), fixed colours, nothing behind them; on the sidebar ${notes.join(", ")}.`);
