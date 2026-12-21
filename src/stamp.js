// The APPROVED rubber stamp (The Bureau, DESIGN_BRIEF.md v4).
// One stamp-ink blue, drawn once to a PNG so it looks the same on screen, in print and in the PDF:
// a thick outer and a thin inner border with small corners, Inter 700 capitals tracked +6%, the signer and
// the date of approval on a smaller second line; rough edges, uneven ink with small dropouts, and heavier ink
// along one edge as if it was pressed off-centre. Its tilt (-4° to -7°) and small offset come from the
// document's id, so it lands in the same place on every reload. "Approved" is also real text for screen readers.
const INK = "#1D4FA8";
const W = 600, H = 250, SCALE = 1.5;
const cache = new Map(), waiting = new Map();
let fontURL = null;

// a small stable hash of the document id: the same id always gives the same tilt, offset and texture
function hash(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function placement(id) {
  const h = hash(id);
  return { rot: -(4 + (h % 301) / 100), dx: ((h >>> 9) % 25) / 10 - 1.2, dy: ((h >>> 17) % 21) / 10 - 1, heavy: (h >>> 3) % 2 ? "left" : "right", seed: (h % 97) + 1 };
}

async function font() {
  fontURL ||= fetch("/fonts/inter-700.woff2").then((r) => r.blob()).then((b) => new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); }));
  return fontURL;
}
const xml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function svg(word, line2, p, f) {
  const g = p.heavy === "left" ? 'x1="0" x2="1"' : 'x1="1" x2="0"';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W * SCALE}" height="${H * SCALE}" viewBox="0 0 ${W} ${H}">
<style>@font-face{font-family:S;src:url(${f}) format("woff2");font-weight:700}text{font-family:S,Arial,sans-serif;font-weight:700}</style>
<defs>
  <filter id="ink" x="-4%" y="-8%" width="108%" height="116%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="${p.seed}" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="4.5" xChannelSelector="R" yChannelSelector="G" result="rough"/>
    <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="1" seed="${p.seed + 7}" result="grain"/>
    <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -4 0 0 0 3.3" result="dots"/>
    <feComposite in="rough" in2="dots" operator="in" result="speckled"/>
    <feTurbulence type="fractalNoise" baseFrequency=".02 .05" numOctaves="2" seed="${p.seed + 13}" result="patch"/>
    <feColorMatrix in="patch" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -2.6 0 0 0 2.25" result="cover"/>
    <feComposite in="speckled" in2="cover" operator="in"/>
  </filter>
  <linearGradient id="press" ${g}><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#fff" stop-opacity=".93"/><stop offset="1" stop-color="#fff" stop-opacity=".74"/></linearGradient>
  <mask id="m"><rect width="${W}" height="${H}" fill="url(#press)"/></mask>
</defs>
<g mask="url(#m)"><g filter="url(#ink)" fill="${INK}" stroke="${INK}">
  <rect x="10" y="10" width="${W - 20}" height="${H - 20}" rx="14" fill="none" stroke-width="13"/>
  <rect x="29" y="29" width="${W - 58}" height="${H - 58}" rx="6" fill="none" stroke-width="3.5"/>
  <text x="${W / 2}" y="142" text-anchor="middle" font-size="86" letter-spacing="5.2" stroke="none">${xml(word)}</text>
  <text x="${W / 2}" y="194" text-anchor="middle" font-size="30" letter-spacing="2.4" stroke="none">${xml(line2)}</text>
</g></g></svg>`;
}

// the stamp as a PNG data URL (made once per document and date, then cached)
export async function stampURL(id, line2, word = "APPROVED") {
  const key = `${id}|${line2}|${word}`;
  if (cache.has(key)) return cache.get(key);
  if (waiting.has(key)) return waiting.get(key);
  const job = (async () => {
    const src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg(word, line2, placement(id), await font()));
    const img = new Image(); img.src = src; await img.decode();
    const c = document.createElement("canvas"); c.width = W * SCALE; c.height = H * SCALE;
    c.getContext("2d").drawImage(img, 0, 0);
    let url; try { url = c.toDataURL("image/png"); } catch { url = src; } // if the canvas can't be read, the SVG itself still prints
    cache.set(key, url); waiting.delete(key);
    document.querySelectorAll(`img[data-stamp="${CSS.escape(key)}"]`).forEach((i) => { i.src = url; });
    return url;
  })();
  waiting.set(key, job);
  return job;
}

// markup for the paper's first page: the image (filled in as soon as it is drawn) and the words for screen readers
export function stampHTML(id, signer, date, word = "APPROVED") {
  const line2 = `${signer} · ${new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(date).toUpperCase().replace(",", "")}`;
  const key = `${id}|${line2}|${word}`, p = placement(id);
  stampURL(id, line2, word);
  const said = `${word === "APPROVED" ? "Approved" : word} by the ${signer} on ${new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" }).format(date)}`;
  return `<div class="bstamp" data-rot="${p.rot.toFixed(2)}deg" style="--rot:${p.rot.toFixed(2)}deg;--dx:${p.dx.toFixed(2)}cqi;--dy:${p.dy.toFixed(2)}cqi"><img data-stamp="${key.replace(/"/g, "&quot;")}" src="${cache.get(key) || "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"}" alt="" width="${W}" height="${H}"><span class="sr">${said}</span></div>`;
}
