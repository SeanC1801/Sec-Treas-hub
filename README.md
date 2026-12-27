# SecTreas Hub

A web app for the AUF-ACM Student Chapter's Treasurer and Secretary. Fill in a form and the hub makes the official document (budget requests, liquidation reports, minutes, certificates) in the chapter's format, ready to print. It sends each document to the AUF-ACM Chair (and the Adviser, for the Treasurer's documents) through an Inbox, and tracks its approval.

## This repository

The **frontend** of SecTreas Hub, split from the reference project on Dec 22, 2026 with its full history. The backend
(database, security rules, tests) is a separate repository, `sectreas-hub-backend`. The two meet only through the
backend's contract (`contract/v1/`, copied into the frontend when it connects; not connected yet).

## Two modes, never mixed

| Mode | What it uses | How to tell |
|---|---|---|
| **Demo** (default) | Sample records and test users kept only in this browser. No account, no network. | The sign-in screen says "Demo sign-in", and a small Demo note there and in Settings says the records are fictional; every printed or downloaded paper carries a "DEMO · SAMPLE DATA · NOT A REAL DOCUMENT" mark |
| **Live** | The backend (today: a local Supabase on your computer) | A bar at the top says "Local test server". Events, budget requests and their approvals are saved on the server. With no server address it loads nothing. It never falls back to demo data. |

Choose the mode when building: `VITE_HUB_MODE=demo` (default) or `VITE_HUB_MODE=live`. Any other value loads nothing.
Run the two on different addresses (ports 5173 and 5176), so their browser storage stays apart.

**The demo data** keeps the chapter's name, logos, letterhead and officers as signatories (Sean, Dec 22). Every record
is fictional: events, amounts, receipts, stores, meetings, attendance, tasks and certificate names. Amounts were changed
so no figure matches the chapter's own sheet.

## Install, run, test, reset

```bash
npm install
npm run dev                 # demo mode at http://localhost:5173
npm run check               # browser and layout checks (needs the dev server running; about 25 minutes)
npm run check:mode          # demo and live builds never mix (builds and serves its own copies)
npm run check:safe          # builds, then: typed HTML never runs, live mode against a stand-in server, and a large made-up archive (about two minutes)
npm run check:load          # measures how fast the build in dist/ opens on a slow phone connection
npm run check:notes         # the Chair's comments, the Chair's and the Adviser's messages, and who can see or switch what (needs the dev server; about a minute and a half)
npm run build               # logo check, then the production build in dist/
```

To **reset the demo** to its starting state: Settings → "Reset the demo", or "Reset the demo" on the sign-in screen.
It removes every `sectreas:` key and the photo store in this browser, then reloads.

## Live mode on this computer

Needs Docker, the Supabase command-line tool, `psql`, and the backend repository beside this one.

```bash
cd ../sectreas-hub-backend && supabase start && node scripts/seed-local.mjs   # once per start: test accounts and .env.live.local
cd ../sectreas-hub-frontend && npm run live                                   # http://localhost:5176
npm run check:live                                                            # second terminal: draft to approval, and a return
```

**Connected:** sign-in with three local test accounts, events, budget requests, submit, sign, note, the CSC record,
return and unsend.

**Not connected yet:** liquidation reports, minutes, certificates, photos, the Budget Tracker's figures and officer
settings stay in this browser. "Apply my changes and approve" is refused; return with marks instead. The marks
themselves do not travel back to the Treasurer, only the note. School Google sign-in is not built. Refresh to see
others' changes, and use one tab at a time.

## Where things are

| Folder | What it holds |
|---|---|
| `src/` | The app: the hub and Inbox (`hub.js`, `review.js`), the Treasurer's flows (`prototype.js`), Minutes (`minutes.js`), Certificates (`certs.js`); the mode switch (`mode.js`, `demo.css`) |
| `scripts/` | The checks (`hub-check.mjs`, `fit-check.mjs`, `logo-check.mjs`, `mode-check.mjs`, `safe-check.mjs`, `load-check.mjs`) and screenshot scripts |
| `src/store.js`, `src/live/` | The only doors to the browser's storage and to the server. What must exist before real records: [docs/backend-readiness.md](docs/backend-readiness.md) |
| `docs/history/` | Why each choice was made ([decisions.md](docs/history/decisions.md)) and what changed when ([changelog.md](docs/history/changelog.md)) |
| `docs/design/` | The design brief, UX map and design reviews |
| `prototypes/` | Mockups and the component kit page used by the layout check |

## Ideas for later

Ideas set aside for now, with why they wait. When one is built, it comes off this list.

**Backend and platform** (details in the backend repository's `docs/proposal.md`)
- **AI receipt reading.** Reads the store, date and items from a receipt photo for the Treasurer to check. Optional and off by default. It waits for the Data Protection Officer's review and a cost-per-receipt check.
- **CSC officers signing in the hub.** For now the Treasurer records the CSC's approval on its behalf.
- **Supabase Queues (pgmq) instead of the outbox table.** Only if the volume of emails and jobs ever outgrows the table.

**Design, v2 The Bureau** (Stage 1 built Dec 20, 2026, amended in round 4 on Dec 21; Stage 2 waits for Sean's review)
- **The rest of the app on the kit.** Budget Tracker, Settings and Templates and guides are on `src/kit.css`; Events, the Inbox and the document screens are not yet, and the fit check reports (does not fail) their hits until they move.
- **One forward button on the document's early steps.** The dock's "Next" and the form's "Continue" both move forward; removing one needs Sean's OK (the rule on existing features).
- **The printed letterhead's cyan bars.** The interface has no cyan; the letterhead on the printed paper keeps the chapter's own colours until Sean or the chapter says otherwise.
- **The routing string on Events rows.** A small route of dots showing which desk has each document, as the Inbox now does. Waits because it adds an element to every row; to try with officers first.
- **An ambient loop in the finished moment** (slow drifting light). Allowed by the brief, left out: the evening light alone was calmer and needs no pause control.

**Meetings and minutes** (from Jums' ideas, Dec 15, 2026). Meeting mode already does these on the device, with open-source models from Hugging Face:
- live or typed notes, decisions and action items
- Tagalog, English or both, live or from an uploaded recording ("Language spoken"): Whisper large-v3-turbo, 540 MB once, on a computer whose graphics chip can run it; Whisper small, about 240 MB once, on phones and other computers
- English only, for a recording: Whisper base, 76 MB once
- speaker labels: pyannote, 6 MB once
- transcript editing

Still waiting:
- **An AI summary of the meeting.** Tested on Dec 15 with Qwen2.5-0.5B-Instruct running in the browser (Hugging Face Transformers.js):
  - The 4-bit graphics build looped ("2000000…").
  - The 8-bit processor build wrote fluent text about something else.

  A quality check now rejects both, so the feature was left out. It needs a larger model: on the backend, or a 1.5B+ model (over 1 GB) for laptops only. The Secretary would still check the draft, and the Chair would still approve.
- **AI-written minutes and action items.** These would improve on today's rule-based draft, which reads names and dates from each line. Same model question as the summary.
- **Seminar and presentation mode:** study notes, key concepts, Q&A. Useful for the chapter's seminars, but not one of the Secretary's documents. It waits until the minutes side is settled.
- **Search inside transcripts across meetings.** Comes with the backend's full-text search.
- **Hosting note for Meeting mode.** Its speech engine ships with the site: one 27 MB file (6.7 MB compressed), and a 14 MB one for Safari before version 26. Only one is downloaded, and only when Meeting mode transcribes. Vercel serves it as it is. Cloudflare Pages caps a file at 25 MiB, so it would need the engine loaded from a public CDN instead.

- **A speech model trained on Taglish.** None was found on Hugging Face in December 2026 that is open, tested on mixed speech and ready for the browser. The general Whisper model did well enough to use; a chapter-trained one would need many hours of consented recordings.

**Look and feel** (the redesign: Stage 1 and Stage 2 built on Dec 20, 2026 in Direction 1 "The brief, kept"; the other two directions are in `prototypes/directions/`)
- **A "what was checked" line on approved paper** ("5 lines, totals checked, signed by 3 offices"). Shown in the mockup, not built.
- **The approval path inking step by step** when a document moves. Today the path updates in place.
- **The route above the document** from Direction 2 (ink up to where it is, pencil ahead). Works inside Direction 1 without a new colour.
- **The routing slip** from Direction 3 (each office's received and signed dates). It needs a numbering rule from the chapter or the college.
- **Repeats the audits left:** the allotted budget shows in the rail and in its field; the sidebar's "1 waiting" repeats the Inbox group's count; approved minutes say "Approved" in the kicker, the note and the dock.
- **The printed pages keep the chapter's own template colours** (light-blue headings at 3.2:1 on the minutes). Changing them is the chapter's call, not a design one.
- **One top bar for every document flow.** The Treasurer's flows (area tabs, a status badge) and the Secretary's (a close button, "Saved") still differ. Approved layouts, so it waits for a deliberate redesign.

**Treasurer** (left out on Dec 10, 2026)
- **"Copy link" for a document waiting on a signer.** Replaced by Copy as image; the Inbox now covers most of the need.
- **Testing on a real Android phone.** The officers test the prototype instead.
- **A Google Drive link on each budget request** (senior's suggestion).
- **Budget requests editable at any stage** (senior's suggestion). The backend's "reopen with a reason" covers approved ones.
- **The red-and-green review for Liquidation Reports.** It was marked done on Dec 15, but Liquidation Reports are still approved from the "Who signs" panel, not on the paper.
- **A long budget's PDF page looks stretched** (about 10 or more lines). Left for the officers' testing.

**Secretary** (open when the officer tasks closed on Dec 15, 2026)
- **Download Minutes and Certificates as PDF and Word.**
- **Testing on a real Android phone.**
- **Filters on Events:** upcoming, this month, past, no date, and a sort (senior's suggestion).
- **Check marks with "Done", and "Not submitted yet",** on event cards and lists (senior's suggestion).
- **No names on the sign-in screen** (senior's suggestion). The draft's "sign in as" list goes away with real Google sign-in.
- **Access settings: who can use the hub** (senior's suggestion). The backend's memberships and terms are where this lives.
- **Hand a document over to another officer** (senior's suggestion). The backend's `act(..., 'handover')` is ready for it.
