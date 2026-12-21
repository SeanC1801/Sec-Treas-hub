# Skills ledger

Every skill used on the v2 redesign: what it was asked, what it flagged (quoted), and what changed because of it. A skill with no entry here counts as unused. Source of the skills: github.com/sickn33/agentic-awesome-skills (MIT), installed at user scope (`~/.claude/skills/`) after reading each SKILL.md. Nothing was added to the repo's dependencies.

## Installed and used

### tastegate (stas4000/tastegate via the repo above)
- **How it runs:** `~/.claude/skills/tastegate/.venv/bin/python ~/.claude/skills/tastegate/run-with-brave.py <url> --out <new folder>`. Playwright (Python) lives in its own virtual environment inside the skill folder; `run-with-brave.py` is a 15-line wrapper that points Playwright at the Brave already on this Mac, so no Chromium was downloaded.
- **Asked (baseline, Dec 20):** gate the live site https://sec-treas-hub.vercel.app/.
  - Flagged: `tastegate PASS: 0 fail, 0 warn.` It only reaches the sign-in page. Its craft floor, applied by eye to the other screens by research agent A: "An eyebrow label (small uppercase letter-spaced text) above headings" on every screen; "Mixed corner radii with no rule" (sidebar about 20 px, cards about 2 px, toggles about 12 px).
  - Changed: the v2 directions set one radius rule per direction, written in each spec.
- **Asked (v2 directions, first gate):** gate the landing, Events and document of each direction (`?solo=` frames).
  - Flagged: `d1-daylight/doc: tastegate FAIL: 40 fail` (text_overlap: `"Packed lunch" overlaps "Packed lunch"`; tiny_text: `11.5px on a phone`, `11px on a phone`); `d1-daylight/landing: FAIL tiny_text … 10px on a phone`; `d3-cyanotype/landing: low_contrast button.snd "Sound off" 1.00:1, needs 4.5:1 at 15px`; `d3-cyanotype/doc: low_contrast … h2 "Budget request" 1.21:1` and, after the first fix, `td "Total" 1.38:1, needs 4.5:1 at 18px`.
  - Changed: the hidden ink layer of each line is now `visibility:hidden` until it inks (the overlap was the pencil and ink copies of the same words); every phone label is at least 12 px; the Cyanotype sound switch has a solid navy fill; the blueprint page has a real blue background, and "Total" is drawn in blueprint white until the page develops (a real defect: dark ink on blue).
- **Asked (v2 directions, second gate):** all twelve screens (landing, Events, Inbox, document × 3).
  - Result: `tastegate PASS: 0 fail, 0 warn.` on all twelve.

### anti-ui-slop
- **Asked (baseline):** research agent A scored the live screens for generic tells.
  - Flagged: "No light model" (AUDIT_v1_tells #15); the baseline is "one navy on one stock sky, with one size and weight step for headings, so every screen looks the same"; "content is a white card on a blurred sky, and nothing is staged at screen scale"; pencil, ink and stamp "are icons, not transformations".
  - Changed: every v2 direction makes the document itself transform (pencil lines ink across, the sky or the page changes with each signature) and gives the finished moment its own light.
- **Asked (v2 directions, blue rebuild):** a fresh reviewer who had not seen the work judged the screenshots.
  - Flagged (high): "Two landings open with a marketing tagline: d3 'Drafted in blue. Signed in white.' … and d1 'The Treasurer and Secretary's office.' Next to the d1 tagline, a decorative APPROVED stamp floats in empty white space." (high): "d2 uses cartoon puffy clouds, strings, and four tall folder cards." (should-fix): "The theme leaks into labels: 'Ink the lines', 'Develop: ink the lines', 'Exposure', 'Blueprint. Nothing is inked yet.', 'The string is tied off' … Every finish screen adds drifting stars or motes, which read as sparkle."
  - Changed: every landing now says "Sign in" with one plain line; Daylight's floating stamp is gone; The Bureau's clouds are soft (blurred); the keys say "Send to the AUF-ACM Chair", the sidebar says "Signatures", the statuses are plain ("Draft.", "Every line is filled in. Ready to send."); no drifting stars, motes or specks remain.
  - Left: the reviewer's verdicts were "D1 partly, D2 yes, D3 mostly yes" before these fixes; not re-reviewed after them.

### accessible-animation
- **Asked (v2 directions):** the same fresh reviewer read shared.js and each `moments` object against the skill and its guide.
  - Flagged (high): "shared.js:56: under reduced motion, a transform-only animation starts at opacity 0. So press(), give() and the send lift make the button, or the whole paper, blink out and fade back." (high): "The 'one ambient loop' rule is broken … None has a pause control (WCAG 2.2.2)." (medium): "reduced() is read only once, with no listener for a system change … In inkLine's reduced path the fade happens while the ink is still off position."
  - Changed: under reduced motion a movement with no fade in it simply doesn't play; every screen runs at most one loop, with a visible "Pause motion" key; loops are cancelled when the system or the setting turns motion down; the reduced ink path puts the ink in place before it fades in. Checked in the browser on Daylight's finish: full motion runs one loop (40 s) and nothing over 480 ms, transform and opacity only; reduced runs no loop and only 150 ms fades.

### design-how-ui-review (arla6ka/design.how)
- **Asked (v2 directions):** the same reviewer reviewed Events, Inbox and the document screens against the skill's criteria.
  - Flagged (should-fix): "On d1-doc-phone.png … the status line sits on top of the 'Treasurer Drafting/Signed' and 'CSC Waiting' labels." "On all doc-finish-phone shots, the APPROVED stamp covers amounts … the text says 'all four signatures', but the paper shows three signature lines." "After sending, the main button reads 'Sent · Unsend', so the heaviest action on the screen becomes an undo. Phone Events shows status as icons only."
  - Changed: Daylight's phone status sits below the path; phone stamps are smaller and sit in the header's right margin; every paper has four signature lines (Treasurer, AUF-ACM Chair, Adviser, CSC) and each fills as it's signed; after sending, the dock says "Sent to the AUF-ACM Chair" with a small "Unsend"; phone Events marks carry a spoken label ("Budget: Sent").
  - Also flagged: the paper's display fonts conflict with the chapter's decision that documents print in Arial (decisions.md, 2026-11-04). Changed: the paper is Arial in all three directions; tastegate now warns "headings set in arial" there, which is the chapter's choice.

## Read, not installed (and why)
- **design-taste-frontend:** its section 9 asks for a "Perpetual Motion" bento of always-animating cards, which breaks the rule against looping motion on work screens. Its typography and colour rules overlap with tastegate's craft floor, which is installed.
- **interface-review:** reviews a branch or diff and hands severity to the `better-*` skills it depends on. It fits Phase 3 (reviewing the built change), not mockups; to be installed with its dependencies then.
- **ghost-qa:** headless Playwright QA across widths; `npm run check` (scripts/hub-check.mjs) already does this for every screen at 375/1280/1440.
- **Sound-library skills:** skipped as allowed; every sound is generated in the browser (docs/design/SOUNDS.md).

## Stage 1 build (The Bureau, December 20, 2026)

### tastegate
- **Asked:** gate the built sign-in screen (http://localhost:5173/).
  - Flagged: `WARN default_display_font [desktop] h1.b-display "SecTreas Hub": headings set in inter`; `NOTE console error [mobile]: Failed to load resource: … 404` (the missing favicon, also found on the live site). `tastegate PASS: 0 fail, 1 warn.`
  - Changed: added `public/favicon.svg` (a blue folder on navy). Inter stays: Sean chose it to match mindmarket.com, and the craft floor lets the brief override its font rule.

### anti-ui-slop and design-how-ui-review (fresh scored reviewer, round 1)
- **Asked:** score the build against the live site on Design, Usability, Creativity and Content (pass bar 8).
  - Flagged: Design 7.5 ("the pale table panel barely separates from the sky"); Usability 7.5 ("every status is the same navy with only tiny glyphs, so Approved, In progress and Returned don't stand out when scanning"); Creativity 7 ("the bureau idea only shows up on the finished paper. Events and Inbox are ordinary well-made tables"); Content 8. Before: 6 / 7 / 5.5 / 7.5. Also: the evening screenshot was a copy of the normal one.
  - Changed (round 1): Approved is a navy-outlined chip and Returned a filled navy chip (blue only), so statuses scan apart; each Inbox row for a budget request or liquidation report shows the routing string, a route of dots cyan up to the desk that has it; the list blocks have a faint edge; the evening screenshot was retaken.

### accessible-animation (fresh motion, sound and psychology auditor)
- **Asked:** audit every Stage 1 moment against the motion, sound and banned-pattern rules.
  - Flagged: "The fade is 480 ms (bureau.css), above the 400 ms slow limit"; "this screen says 'five moments', but Profile … say 'four'"; "Choosing a sound option replaces the buttons, so keyboard focus is lost"; "the first sound renders all five clips first … The first stamp thud may land after the strike"; the motion check doesn't measure CSS transitions.
  - Changed: the evening fade is 400 ms; the sign-in copy names the moments the way Profile does; focus moves to the answer; the sounds are drawn on the first touch when sound was already on. Left: the motion check still doesn't time CSS transitions (the one transition, the evening fade, was checked by reading the code).

### Fresh scored reviews: the final result (three rounds, the most the brief allows)
| Round | Design | Usability | Creativity | Content | Before (live site) |
|---|---|---|---|---|---|
| 1 | 7.5 | 7.5 | 7 | 8 | 6 / 7 / 5.5 / 7.5 |
| 2 | 7.5 | 7.5 | 7 | 8 | 6 / 7 / 5 / 7 |
| 3 | 7.5 | 7.5 | 7 | 8 | 6 / 7 / 5 / 7 |
- **Pass bar not met** (8 on Design, Usability and Creativity). What held it back, in the reviewers' words: "the document page stacks three navy masses (header, left rail, dock), so nothing leads"; "the approval chain appears twice (the rail list and the status track)"; "the finished moment barely reads … no lamp is visible on the paper"; "the folders mostly disappear after sign-in"; "Events and Inbox are ordinary well-made tables". Its three suggestions for round 4 (not done): a finish that is unmistakably day → evening with a visible pool of light; one routing string from "Who has it" to the holder, with the duplicate status track removed; folder tabs carried into Inbox rows and documents.
- Note on round 3's day frame: it was taken right after the evening class was removed, during the 400 ms fade back, so it looks dimmer than the real day state.

## Rounds 4 and 5 (amendments A to G, December 21, 2026)

### tastegate
- **Asked:** gate the built sign-in (production build), the glass mockup and the C mockups.
  - Flagged: sign-in `tastegate PASS: 0 fail, 1 warn` (`default_display_font`: Inter, Sean's choice). Glass mockup: `text_overlap [desktop] x1`: paper text under the glass slip ("Transport, supplies" overlaps "With the Adviser"), which is glass doing its job over content; `x5` at phone width, where the mockup's desktop frames do not fit. C mockups: `"A4" overlaps "Liquidation report"` on desktop, and phone-width overlaps and tiny text in the desktop-only frames.
  - Changed: the shelf in the C mockup got room so its spines no longer run into the deadline cards. The mockups stay desktop-only (they are for picking a direction, not built screens).

### anti-ui-slop and design-how-ui-review (fresh scored reviewer, round 4)
- **Asked:** score round 4 against the live site (pass bar 8).
  - Flagged: Design 7, Usability 7, Creativity 7, Content 7.5. In its words: "r4-events-grid has no cover photos and no folder tabs; generic rounded cards"; "the two stacked switches push the content down" on phones; "the lamp pool greys out the letter body"; "r4-signin-375 has the logo overprinting the kicker"; "'Record' is a bare word, not a button"; on Budget Tracker "the heading '2 over budget' sits above all 7 events"; over navy the dock "reads as a solid pale-blue bar, not glass … acceptable".
  - Changed (round 5): grid cards are folders whose tab names the document on top of the pile in its tint; both switches on one row on phones; search lines up with the title; the lamp lights the room behind the paper; the phone sign-in logos sit in the flow; "Record" is a chip; Budget Tracker groups rows into Over budget / Within budget / No budget yet, each with a spent-against-allotted bar; the solid dock over navy is a dimmer pale blue. Left: the printed letterhead's cyan bars (the chapter's format; Sean's call); the delete bin stays on each Events row on phones (moving it would change an existing control, which needs Sean's OK).

### Automated gates (`npm run check`, final run)
- `All checks passed.` 225 checks, 0 console errors: screens at 375 / 1280 / 1440; type (Inter, 400/500/700, the eight sizes); no cyan; the Events view switch; no split words; glass placement, count, nesting and labels ≥ 4.5:1; Send asks first; the phone slip on a 4× slower CPU (0 slow frames in every run); opening a document in 3D on a 4× slower CPU (1 slow frame on the warm-up run, then 0); motion (≤ 500 ms, transform and opacity only, nothing moves under reduced motion); the stamp at p95 16.7 ms; sound.
- Lighthouse, performance (Brave, headless): live site mobile 92 / 86, desktop 99 → this build mobile 91 / 92, desktop 100; CLS 0 both.

### Fresh scored reviews, rounds 4 and 5 (the most the brief allows)
| Round | Design | Usability | Creativity | Content | Before (live site) |
|---|---|---|---|---|---|
| 4 | 7 | 7 | 7 | 7.5 | 6 / 6.5 / 4 / 6 |
| 5 (best) | 7 | 7.5 | 7 | 7.5 | 6 / 6.5 / 4 / 6.5 |
- **Pass bar not met** (8 on Design, Usability and Creativity). Round 5's reviewer, in its words: "the display titles are tracked very tight (−0.06em) … reads as a stock Inter-startup template"; "the printed letterhead's cyan bars are the loudest thing on screen"; "the waiting row shows both 'Record' and 'With the CSC Treasurer', so whose move it is reads as contradictory"; "'Budget on top' … is unclear"; "the routing string is almost invisible; in lists it turns into generic dot pips"; "Tracker, Profile and Guides are plain white sheets" (the C mockups wait for Sean's pick).
- Round 5's reviewer saw two evening frames: the "day" shot had been taken after the evening began. The script now takes the day frame after the fade back (`r5-finished-day-1280.jpg` is the bright sky).
