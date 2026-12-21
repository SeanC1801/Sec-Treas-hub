# v2 redesign research (Phase 1, December 20, 2026)

Read-only research before the three v2 directions. Each part was done by a separate agent; what follows is what they observed, shortened.

## A. Baseline (the live site)
- `npm run check` against https://sec-treas-hub.vercel.app: all checks pass, every animation 380 ms or shorter, sound off by default. tastegate: `PASS: 0 fail, 0 warn` (sign-in only).
- The one console error is `/favicon.ico` (404): index.html has no icon link.
- Why it is not award-level: one navy on one stock sky with one heading step, so every screen looks the same; content is a white card on a blurred sky with nothing staged at screen scale; motion never changes a state (pencil, ink and stamp are icons, not transformations). Inbox fills about 15% of the window; the Budget Tracker uses the hero-metric template.

## B. References (observed in the browser)
- **MindMarket:** cream, green, yellow and coral in soft blocks; 35 px panel radius; a cream panel with rounded top corners lifts off a green field; a ribbon path runs section to section and ties the journey together; transitions 0.4–0.6 s, ease-out. Refused: the characters, the preloader, sticky stacks.
- **Terminal Industries:** a scroll-scrubbed sequence inside a sticky block about 3 screens tall; a wireframe front sweeps across a photo while the frame and nav stay fixed. Refused: smooth-scroll hijacking, scroll scrubbing.
- **Ponpon Mania (about):** flat colour fields with hard wipes; drifting cloud blobs; the finale is near-black with about 8 sparse glow dots per screen fading over seconds. Refused: full-page WebGL (a 2.3 MB bundle).
- **Dropbox iconography:** a thin visible guide grid, 1 px rules, sizes 120/64/24, one rule for corners, real UI fragments in the composition.
- **Unleashing:** a silent intro, then a "Start experience" choice with small text saying it uses audio; the sound toggle stays fixed bottom right (without an accessible name). Nothing plays before the click. Refused: the 13 s wait.
- **Awwwards (Mobile & Apps):** Grail (SOTD Nov 4 2026: letters rise with a 45 ms stagger, cubic-bezier(.22,1,.36,1)), Butter (SOTD Sep 28), GoShuin (HM Oct 21: a stamp journal with a "Pause motion" button), Grassfeld (HM Aug 5: budget cards on a rounded panel), Kivo (HM Nov 17: a sliding tab with a colour cross-fade). Refused: preloaders, Lenis smooth scroll, WebGL canvases, endless marquees.
- **Tool layer:** Linear (32 px rows, no dividers, status as a ring that fills), Mercury (thin dividers, small raised cents), Stripe (a quiet grey "Overdue" label, never red; detail opens beside the list), Things (no dividers, quiet "All done").

## C. The alert lines
Already removed in commit ccfd245 (Stage 1): `evNext` no longer builds "never sent" or "was due" text; the Overdue/Today/This week groups are gone; "Needs you" became "Waiting on you". Nothing stored existed only for them (they were computed from dates). What remains serves other purposes: `dueText` ("due Dec 3"), the phase headings ("Budget request due X"), `budgetDue`, and the check script's assertions that the old strings are absent. Nothing needs a decision.

## D. Hero moments
Storyboards for sign-in, send, approve and finish, with a transform-only way to ink a line (a window slides one way while its content slides the other, so no clip-path). Built into all three directions.

## E. Psychology (sources checked)
| Principle | Verdict | Use |
|---|---|---|
| Endowed progress (Nunes & Drèze 2006) | plausible, one field study | not used: fake head starts fail the "explain it out loud" test |
| Goal gradient (Hull 1932; Kivetz et al. 2006) | plausible | the signers' path shows the real steps left |
| Zeigarnik (1927; Ghibellini & Meier 2025 meta-analysis) | folk wisdom (does not replicate) | only "resume where you left off" |
| IKEA effect (Norton et al. 2012) | plausible | not used: adding effort is against the user's interest |
| Peak-end (Kahneman et al. 1993) | proven for remembered pain; plausible for UI | the finished moment, a calm send |
| Aesthetic-usability (Kurosu & Kashimura 1995; Tractinsky 2000) | plausible (Tuch et al. 2012 found the reverse) | justifies craft; not a stand-in for testing |
| Hick's law (Hick 1952; Hyman 1953) | proven for choice reaction time | one primary key per document state |
| Fogg model (2009) | folk wisdom | not cited |

## F. Marks and icons
Five separate systems with different grids and strokes: the 34-symbol sprite (24 grid, 1.75), the `.mk` status masks (16 grid, 1.1–1.7), the track marks (reused at 20/22 px), dots (8, 10, 20 px; the filter and mic dots carry meaning alone), and the stamp. "Done" has four glyphs; `--mk-ret` is defined twice; strokes drift from 1.75 to 5; the Minutes and Certificates rails use numbers where Liquidation uses marks. Each v2 direction replaces these with one grid and one stroke.

## Owner feedback on the first v2 mockups (same day)
- "This looks totally AI slop, and the background exceeds the color theme of any shades of blue and white."
- "I love the design for the events tab where the sidebar pops out from the mvp, but the others it looks AI SLOP, and the color schemes does not fit the AUF-ACM at all."
- Applied: every direction was rebuilt in blues from the chapter's logos (about #62B6F2 and #00B4D8) and white, on the liked shell (a floating navy sidebar beside a white sheet over the sky); the marketing headline and tile collage were removed from the landing; status colours (green, orange) were dropped for shape plus word.
