# SecTreas Hub — DESIGN_BRIEF.md

## v4 · The Bureau (Stage 1 built 2026-12-20; round 4 amendments A–G on 2026-12-21)
Chosen by Sean from three v2 directions (`prototypes/directions-v2/`). Stage 1 only: sign-in, Events, Inbox, one document (Budget Request / Liquidation Report), and the send, approve and finish moments. Stage 2 screens keep v3 layouts; they only pick up the shared type, sky, sidebar and colours. Styles: `src/bureau.css` (loaded last). Sections 1–12 below are v3 and still hold wherever v4 doesn't override them.

**Concept.** A real office: every document lives in its own blue folder and is carried from desk to desk on one quiet routing string. Every decoration must mean something: the **folder** (document type), the **routing string** (who has it), the **stamp** (approved), the **evening light** (finished). Everything else was cut.

**Unlocked from v3 (Sean, 2026-12-20).** Montserrat is replaced by Inter. The sky photo is replaced by a generated sky. "No pills" is lifted where a design calls for one; Stage 1 uses none. Still locked: no characters, confetti, badges, streaks, fake urgency, shame copy or variable rewards; plain English; sample data only.

**Type: Inter** (matching mindmarket.com as Sean measured it), self-hosted in `public/fonts/` (OFL, licence beside the files): weights 400 / 500 / 700 only, Latin + ₱ subsets of about 27 KB each, 500 and 700 preloaded, Arial metric-matched as the fallback so nothing moves when Inter arrives. ₱ (U+20B1) and tabular figures are in the font (checked in the files; no fallback glyph needed).
| Use | Setting |
|---|---|
| `--fs-display` (sign-in name) | Inter 500, 48–99 px (`clamp`), letter-spacing −0.06em, line-height 0.96 |
| `--fs-title` (page titles) | Inter 500, 36–52 px (`clamp`), −0.06em (was up to 76 px) |
| `--fs-xl` (large paragraph) | Inter 500, 26 px (17 px on phones), −0.06em, line-height 1.2 |
| `--fs-lg` · `--fs-md` | 20 px · 17 px: section figures, item titles |
| `--fs-body` (body and UI) | Inter 500, 15 px, line-height 1.5; 700 only for emphasis |
| `--fs-sm` · `--fs-xs` | 13 px · 12 px: meta lines, labels |
| Money and tables | `font-feature-settings:"tnum"` |
| The official paper | Arial (the chapter's decision for printed documents), unchanged; certificates keep Libre Baskerville |

**One type system (round 4, E).** Eight named steps, `--fs-xs` to `--fs-display` in `src/styles.css`, used everywhere; weights 400, 500 and 700 only; Inter in every piece of interface text, SVG included. `npm run check` fails on any other family, weight or size (printed pages are exempt: they keep the chapter's formats). Text diet: every string was marked Needed or Redundant and the redundant ones deleted (`docs/design/TEXT_DIET.md`).

**Colour: AUF-ACM logo blues, navy, off-white and white, in soft blocks. No cyan (Sean, round 4, A: it irritates the eyes).** Navy `#0A2342` (sidebar, routing slip, keys); AUF-ACM sky `#62B6F2` (the sky, the active item); pale `#EAF5FD` (list blocks, the document header); mist `#D3EAFA` (folder tabs); folder tints Budget `#CFE7FA`, Liquidation `#B5DDF8`, Minutes `#E3F1FC`, Certificates `#EEF7FE`; stamp ink `#1D4FA8` (also "over budget" and "returned"); white paper. **The routing string** is a quiet line chosen by measurement: ice `#B7CCE0` on navy (9.6:1, saturation 0.40), steel `#577A9E` on white and pale (4.5:1 / 4.1:1, saturation 0.29), deep `#2E4F74` on the sky (3.8:1). Status marks are navy: the shape and the word carry the meaning. Text on navy uses `#BFD9F2` (10.8:1) or white (15.8:1); navy on the sky 7.1:1; stamp ink on white 7.7:1. Swatches: `prototypes/directions-v2/swatches.html`. The printed letterhead keeps its own bars (the chapter's format). `npm run check` fails if cyan returns to the interface.

**Logos (Dec 21, 2026): never recoloured, nothing behind them.** Two transparent files with fixed colours (`src/logo.js`): `logo-on-dark.svg` (white AUF DES, light-blue ACM) on the sidebar and dark surfaces; `logo-on-light.svg` (navy AUF DES, stamp-blue ACM) on the top bar, sign-in and light surfaces. No plate, background, border, shadow, glow or filter. `scripts/logo-check.mjs` fails the build otherwise, including the sidebar logo under 4.5:1.

**The new sky.** A flat AUF-ACM blue with five soft white clouds, all CSS gradients (no photo, nothing to license, no download). The finished moment cross-fades it to an evening navy.

**Shape.** Big blocks 32 px; the navy panels 22–28 px; folders square at the top-left (4 / 18 / 18 / 18) with a 14 px tab; keys and fields 12 px; the paper as before.

**The stamp.** `src/stamp.js` draws APPROVED once per document to a PNG: one stamp-ink blue at 0.85 opacity, multiplied onto the paper; rough edges, uneven ink with small dropouts, heavier ink along one edge; a thick outer and a thin inner border; Inter 700 capitals tracked +6%; second line "CSC · DEC 20 2026" (the day of approval). Tilt −4° to −7° and a small offset come from the document id. It sits on the paper's first page, so it shows on screen, in print and in the PDF; only approved papers get it; screen readers read "Approved by the CSC on December 20, 2026".

**Motion (tokens: 100 / 180 / 320 / 380 / 400 ms, ease-out, transform and opacity only; nothing a person starts runs over 400 ms).**
- Send: the folder slides one desk to the right and back (320 ms) while the paper lifts; the routing string reaches the next signer.
- Approve / finish (stamp strike, 360 ms): from 1.2× and 3° past its tilt, contact at 55% held about 100 ms, settles to 1.0 with the smallest overshoot; at contact the sheet dips 2 px and a tighter shadow shows for one beat (180 ms). Plays once per document and approval.
- Finish: the first time the owner sees the approved paper, the stamp lands on the bright sky; once it settles (520 ms) the office goes to a deep evening navy and a visible pool of white-blue lamp light, centred on the paper, lights it (400 ms opacity). No loop, no particles; it ends when they leave the document.
- Reduced motion: every movement becomes a 150 ms fade; the stamp appears at once, still textured.

**Glass: controls only (round 4, G; unlocked by Sean on 2026-12-21; approved from `prototypes/directions-v2/glass.html`).** Exactly three places: (a) the document dock (Send / Back / Print), whose "Send to the AUF-ACM Chair" splits into Cancel / Send as the confirm step; (b) the Events List / Grid switch and the Treasurer / Secretary switch, whose lens slides and stretches between options; (c) on phones only, the routing slip and status card, folded into a bar with a grabber above the dock (tap or drag; computers keep the rail). Never on paper, lists, tables, cards, Inbox rows, folders, the sidebar (navy) or the stamp. No glass on glass (the morph counts as one surface); at most three glass surfaces on screen. Look: a blue-white tint (never grey), blur plus saturate, a thin bright rim on the top-left edge, a soft shadow down-right, concentric radii (outer = inner + padding); only the primary action is tinted (navy), no cyan. Legibility: `src/glass.js` raises the tint until every label passes 4.5:1 against what is really behind (busy text counts), and keeps the glass pale. Over navy (the evening finish), 0.87 was checked by eye and no longer read as glass, so the dock is the solid pale-blue bar there. The ladder: 0 opaque (the floor; also for reduced transparency, more contrast and forced colours); 1 blur + saturate inside `@supports`; 2 Chromium only, edge refraction from an SVG map inside `@supports`, written into the DOM before CSS names it, with an id that changes when the map changes. Refraction is never needed for legibility. Motion: the split and merge 380 ms, the lens 240 ms, the slip 320 ms; transform and opacity only; the goo and refraction filters stay still; reduced motion makes each a 150 ms cross-fade. `npm run check` fails if `.glass` appears anywhere else, if glass nests, if more than three show, or if a label on glass drops under 4.5:1. Every other bar, menu and the toast is a solid surface (`.surf`).

**Depth (round 4, B), with a meaning; CSS 3D only.** Lifted = on your desk: on sign-in, the folder that waits on you sits highest, one that is with someone else sits lower, an approved one lies flat, and the board tilts up to 4° toward the pointer. Open = being read: opening a document swings the folder's cover back (300 ms) and lifts the paper out (320 ms). Pressed = approved: the stamp comes down along Z onto the paper, its shadow wide and soft high up and tight at contact. Light from the top left, shadows down-right. Folders are scaled back by what perspective adds, so text keeps its size at rest. Reduced motion: no tilt or swing; the same depths drawn flat with the same shadows.

**Sound (off by default; the sign-in screen asks once, plainly).** Five generated sounds (`docs/design/SOUNDS.md`); the stamp is a 0.3 s thud: a filtered noise burst and a tone falling from 90 to 70 Hz.

---

**Status: Draft v3 — pending anchor lock (Budget Request flow)**
2026-10-21 · Relocked after v1 was rejected for AI tells. Decisions come from the four-designer council (`COUNCIL.md`), the self-audit (`AUDIT_v1_tells.md`) and the sweep (`TREND_SWEEP_2026-10.md`).

Labels: **[User]** · **[Ref]** sky reference image · **[Council: name]** the member who owns the call · **[Sweep]**.

## 0. Revision log
| Version | Verdict | Lesson |
|---|---|---|
| v0 calm desk | Overwhelming, boring | Never show data twice; get a reference |
| v1 paper in the sky | "All AI tells" | Glass on content, gradient pill, pills everywhere, centered card column, cute copy, no light model |
| **v3 pencil, ink, stamp** | this brief | Content on paper, glass only on controls, one light source, human paper-trail details |

## 1. Concept: pencil, ink, stamp — under one clear sky
- **Sky** (backdrop, never interactive) — the reference image's sky, with fine film grain. [User, Ref, Sweep]
- **Paper** (all content) — a ledger sheet for items, the official document on Review. Solid, square-ish, lit from the top-left. [Council: Ines]
- **Glass** (controls only) — the top bar (phone) and the dock; popovers. Real glass: tint, blur, specular rim, edge refraction where supported. [Council: Kai; Apple HIG]
- **Pencil → ink → stamp** — draft entries appear in gray "pencil" in the right ledger columns while you type; Enter inks them; unfinished items stay in pencil ("needs a price"); submitting stamps the paper SUBMITTED with date and time. [Council: Bea, Kai]

## 2. Light model (new, applies to everything) [Council: Kai]
- One light source: the sun, top-left of the sky.
- Highlights: top and left edges only (1px, white 60–90%).
- Shadows: fall down-right (x ≈ +0.35 × y). Never straight down, never glows.
- Depth is reserved for: the dock, the primary key, popovers, the paper on Review, the stamp. Everything else is flat.

## 3. Typography [User + Council: Ines]
- **Montserrat** (UI): 500 body, 600 labels, 700 titles/numbers. Tabular figures on every amount.
- **IBM Plex Serif** (official paper only).
- Scale: 12 caption · 13 label · 15 body · 16 input · 20 phone title · **36/40 desktop activity title (−0.02em)** · 28 total (22 phone).
- Sentence case. Exception: the stamp (a depicted physical object; real stamps are uppercase).
- Column headers are the headings; no question headings.

## 4. Color [Ref, contrast-checked]
| Token | Value | Use |
|---|---|---|
| ink | `#0B2A4A` | text (14.5:1) |
| ink-2 | `#36506A` | secondary (8.4:1) |
| pencil | `#5A7690` | drafts, placeholders (4.7:1 on paper) |
| action | `#0F5BB5` | links, focus |
| key | `#0C4A98` flat, edge `#072F63` | the primary key (white text 8.6:1) |
| paper | `#FFFFFF`; sheet `#FDFEFF` | content surfaces |
| rule | `#D6E6F5`; double rule `#B9D3EC` | ledger lines (decorative) |
| glass | `rgba(236,246,255,.70)` + blur 18 + saturate 1.8 + brightness 1.05 | controls only |
| stamp ink | `#1D4FA8` | SUBMITTED stamp |
| leaf / sun / error | v1 values | status, always with words |

## 5. Geometry [Council: Ines]
Radius: paper 4 · inputs/tags/buttons 10 · glass bars 18 · popovers 14. **No pills** except the save-status dot. No radius above 18 anywhere.

## 6. Layout [Council: Ines, Rafa]
- **Desktop (≥ 960):** sky + wordmark; a two-column editorial grid: **left rail 300px** (kicker, activity title set big, details as a definition list, the three steps as a vertical list, approval path on Review, close link) and the **sheet** (max 720px). The dock floats over the sheet's bottom. No top bar, no cards.
- **Phone:** one compact glass top bar (close, title, save, step tabs) that shrinks after 24px of scroll; the sheet fills the width; the dock floats at the bottom and **slides away while the keyboard is up**.
- Every number once: line amount, category subtotal (single rule above, accounting style), grand total in the dock (+ "left of allotted" if set).

## 7. Motion budget [Council: Rafa] (tokens updated 2026-12-20, Stage 1)
Only transform and opacity animate. Tokens: instant 100ms (press, toggles), fast 180ms (rows, words), slow 320ms (a document moving), stamp 380ms (the one press); nothing over 500ms. Ease-out `cubic-bezier(.22,1,.36,1)` only; never ease-in. Press = 1px down + edge collapse. New entry = settles in from pencil (opacity .4 → 1, 3px rise, 320ms). The total is set at once (no count-up: it sat in a live region). The stamp lands once, the first time the owner sees an approved document: 1.45 → .97 → 1 with −14° → −6°, 380ms, the paper gives 1.5px. No looping or ambient motion. Reduced motion (Profile or the device): every movement becomes a 150ms fade.

**Sound** (2026-12-20): off by default; Profile → Sound and motion has the switch, a plain disclosure and a volume (default 0.3). Four generated sounds, one paper-and-stamp family, each under 0.5s with a visual twin: ink (a line added), send (a document sent), approve (the stamp lands), error (sending blocked). Never before a tap, never with sound off or the tab hidden. Source and license: `SOUNDS.md`.

## 8. Features [Council: Bea, Rafa]
1. Quick add understands English and Taglish: "60 packs snacks at 65", "60 snacks tig-65", "3 kahon tubig 660", "2 x tape @45".
2. Optional **allotted budget** in Details → dock shows what's left or how much over (sun color + words).
3. **Copy link for the Auditor** + native share; Download PDF/Word.
4. Paper on Review: tap to zoom on phone.
5. Start from a past request (Library, later).
6. Offline-first save state; undo on delete; never-disabled key that explains.

## 9. Glass rules [Council: Kai + Rafa; Sweep]
- Only on: phone top bar, dock, popovers, toast.
- Fill ≥ 70% with blur; text on glass must pass 4.5:1 against white-paper-under-glass *and* deepest sky.
- Specular rim via a masked gradient border (top-left bright).
- Edge refraction (SVG displacement) on the dock only, Chromium only, generated to the dock's real size.
- `prefers-reduced-transparency` / `prefers-contrast: more` → solid `#F4F9FF` with a 1px edge.
- Never animate blur.

## 10. Forbidden list (v3)
1. Glass on content (lists, forms, paper).
2. Gradient buttons; gloss on buttons; pill buttons.
3. Cards for content; a centered column of stacked panels.
4. Radius > 18; uniform radius across tiers.
5. Shadows that ignore the light source; glows.
6. Question headings; puns; "Supercharge"-style copy; emoji.
7. Decorative meters, sparklines, skeleton-line icons.
8. Dev-tool keyboard hint rows in the main UI.
9. Check-in-a-circle success cards.
10. Repeating the same chip set in every row editor.
11. Blur carrying meaning; animated blur.
12. Purple/indigo; uppercase tracked labels (stamp excepted).
13. Same number shown twice; more than one primary key per screen.
14. Fake names (role labels until real names come from Profile).

## 11. Components
*Populated at lock.* Added 2026-12-20: **marks system**: one 16-unit grid, 1.5 stroke, sizes 12 / 16 / 24, five shapes with one meaning each, always beside a word; the same masks draw the Inbox status, the document badge, the approval track and the rail's finished steps (no green dots, no coloured squares). **Ledger rows** for Events (a column per document) and one-sheet lists for the Inbox. Added 2026-12-15: **status marks**, the concept applied to every status (dashed pencil ring = not started, hatched pencil ring = in progress, ink drop = sent, tilted stamp with tick = approved, proofreader's return = returned), always beside the word; **segmented switch** (one view at a time); Expected: sky, glass bar, dock (with lens), key button, ghost (secondary) button, ledger sheet, writing line + pencil row, ledger row + inline editor, category select (one per editor), tag, rail definition list, step list, approval list, paper, stamp, popover, toast.

## 12. Explored & rejected
- v0 calm desk (overwhelming, boring). v1 glass-card column with gel pill (AI tells). Using the reference image itself (text baked in; likely licensed).
