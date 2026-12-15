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

**Meetings and minutes** (from Jums' ideas, Dec 15, 2026; Meeting mode already covers live notes, decisions, action items, speaker labels and transcript editing on the device)
- **Upload a recording and get the transcript.** Needs a speech-to-text service on the backend (an Edge Function), the Data Protection Officer's review, and a cost check.
- **Automatic speaker labels** ("Speaker 3" until confirmed or renamed). The same service as above; today the Secretary picks the speaker from the attendees.
- **An AI summary, and AI-written minutes and action items.** It would improve on today's rule-based draft (names and dates read from each line). The Secretary still checks the draft and the Chair still approves.
- **Seminar and presentation mode:** study notes, key concepts, Q&A. Useful for the chapter's seminars, but not one of the Secretary's documents. It waits until the minutes side is settled.
- **Search inside transcripts across meetings.** Comes with the backend's full-text search.

**Look and feel**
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
