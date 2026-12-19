# SecTreas Hub

A web app for the AUF-ACM Student Chapter's Treasurer and Secretary. Fill in a form and the hub makes the official document (budget requests, liquidation reports, minutes, certificates) in the chapter's format, ready to print. It sends each document to the AUF-ACM Chair (and the Adviser, for the Treasurer's documents) through an Inbox, and tracks its approval.

## Setup

```
git clone https://github.com/SeanC1801/Sec-Treas-hub.git
cd Sec-Treas-hub
npm install
npm run dev
```

Then open http://localhost:5173. All data in the draft is sample data, saved in your browser only.

## Where things are

| Folder | What it holds |
|---|---|
| `src/` | The app: the hub and Inbox (`hub.js`, `review.js`), the Treasurer's flows (`prototype.js`), Minutes (`minutes.js`) and Certificates (`certs.js`) |
| `docs/backend/` | The backend proposal for the College of Computer Studies ([proposal.md](docs/backend/proposal.md)), with the database sketch and its 79 checks (`supabase/`) |
| `docs/history/` | Why each choice was made ([decisions.md](docs/history/decisions.md)), what changed when ([changelog.md](docs/history/changelog.md)), and the known issues ([findings.md](docs/history/findings.md)) |
| `docs/design/` | The design brief, UX map and design reviews |

## Ideas for later

Ideas set aside for now, with why they wait. When one is built, it comes off this list.

**Backend and platform** (details in [the backend proposal](docs/backend/proposal.md))
- **AI receipt reading.** Reads the store, date and items from a receipt photo for the Treasurer to check. Optional and off by default. It waits for the Data Protection Officer's review and a cost-per-receipt check.
- **CSC officers signing in the hub.** For now the Treasurer records the CSC's approval on its behalf.
- **Supabase Queues (pgmq) instead of the outbox table.** Only if the volume of emails and jobs ever outgrows the table.

**Meetings and minutes** (from Jums' ideas, Dec 15, 2026). Meeting mode already does these on the device, with open-source models from Hugging Face:
- live or typed notes, decisions and action items
- transcribing an uploaded recording: Whisper, 76 MB once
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
- **Hosting note for Meeting mode.** Its speech engine ships as one 27 MB file (6.7 MB compressed). Vercel serves it as it is. Cloudflare Pages caps a file at 25 MiB, so it would need the engine loaded from a public CDN instead.

**Look and feel: Stage 2 of the redesign** (Stage 1, Dec 20, 2026: Events, the Inbox, the Budget Request and its finished moment, in Direction 1 "The brief, kept"; see `prototypes/directions/`)
- **The remaining screens in Direction 1:** the event page, Budget Tracker, Profile, Templates and guides, the Liquidation Report, Minutes, Certificates and the review screen. Stage 2 starts only when Sean says so.
- **The finished moment for the Secretary's documents.** Minutes and certificates approved by the Chair don't get the stamp landing yet.
- **A "what was checked" line on approved paper** ("5 lines, totals checked, signed by 3 offices"). Shown in the mockup, not built.
- **The approval path inking step by step** when a document moves. Today the path updates in place.
- **The route above the document** from Direction 2 (ink up to where it is, pencil ahead). Works inside Direction 1 without a new colour.
- **The routing slip** from Direction 3 (each office's received and signed dates). It needs a numbering rule from the chapter or the college.
- **Repeats left by the audit:** the allotted budget shows in the rail and in its field; the sidebar's "1 waiting" repeats the Inbox group's count.
- **One top bar for every document flow.** The Treasurer's flows (area tabs, a status badge) and the Secretary's (a close button, "Saved") still differ. Approved layouts, so it waits for a deliberate redesign.

**Treasurer** (left out on Dec 10, 2026)
- **Bigger Open and Start buttons in the Budget Tracker.** They are still 37 × 26 px, under the 44 px tap target (findings F3).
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
