# Backend features: the list to check before anything is built

For Sean to check, December 21, 2026. Nothing here is built yet. It is drawn from [proposal.md](proposal.md) (v2.1, Dec 15), [the schema sketch](supabase/schema-sketch.sql) and what the hub does today (read from `src/`).

**How to read it**
- **Designed and tested** means the schema sketch has it and the 79 checks of December 15 cover it. I have not re-run the checks today.
- **Designed** means the proposal describes it, but nothing in the sketch or the checks proves it yet.
- **Not designed** means the hub does it today and the proposal does not cover it. These are in section K.
- Tick the box when you agree with a line, and write next to it what to change.

## A. People and access

| | Feature | Where it is today | Status |
|---|---|---|---|
| [ ] A1 | Sign in with Google, `@auf.edu.ph` only; an outside account is refused | A name and an office picked on the sign-in screen | Designed (the domain hook is not tested on a real project) |
| [ ] A2 | Each organization is separate (letterhead, signatories, chains); one project holds all of them | One organization, AUF-ACM | Designed and tested |
| [ ] A3 | Offices (Treasurer, Secretary, AUF-ACM Chair, Adviser, officer, org admin) with a term; access stops by itself on the end date | Four roles, no dates | Designed and tested |
| [ ] A4 | One person can hold two offices (the hub's "Treasurer / Secretary" switch) | The switch on Events | Designed (one row per office) |
| [ ] A5 | The college office reads every organization and changes nothing | Not in the hub | Designed and tested |
| [ ] A6 | Org admins and the Adviser manage offices and terms | Not in the hub | Designed and tested |

## B. Documents and approvals

| | Feature | Where it is today | Status |
|---|---|---|---|
| [ ] B1 | Four kinds: budget request, liquidation report, minutes, certificate batch | The same four | Designed and tested |
| [ ] B2 | Each organization's approval chain is data (default: Treasurer → Chair → Adviser → CSC; minutes and certificates: Secretary → Chair) | Fixed chains in code | Designed and tested |
| [ ] B3 | One function, `act()`, is the only way a document moves; the website cannot skip a step | Any screen can change a stage | Designed and tested |
| [ ] B4 | Sending freezes an exact copy with a fingerprint; the approval points at that copy | Not in the hub | Designed and tested |
| [ ] B5 | The moves: submit, approve, approve with changes, owner confirms, return with a note, undo send, reopen with a reason, hand over | All but reopen and hand over (neither is in the hub) | Designed and tested |
| [ ] B6 | The Chair or Adviser corrects the paper (replace, comment, remove); the owner confirms that exact copy | The review screen | Designed and tested |
| [ ] B7 | If a later signer changes the paper, it goes back to the Chair | Not in the hub | Designed and tested |
| [ ] B8 | Content locks once sent; money locks once sent | Not in the hub | Designed and tested |
| [ ] B9 | Permanent history of every move (who, when, which copy), even the owner cannot edit it | A short log on each document | Designed and tested |
| [ ] B10 | A verification code on every approved document, checked on a public page | Not in the hub | Designed and tested (the public page is not built) |
| [ ] B11 | Two people saving at once: the later save on an old copy is refused and the app shows the newer one | Not needed on one device | Designed and tested |

## C. Money

| | Feature | Where it is today | Status |
|---|---|---|---|
| [ ] C1 | Budget lines in whole centavos | Pesos as numbers | Designed and tested |
| [ ] C2 | Receipts and their items; the database works out every total | The browser works them out | Designed and tested |
| [ ] C3 | Budget against spending per event, and for the semester, with excess or deficit (the Budget Tracker) | Budget Tracker | Designed (`v_budget_vs_actual`) and tested |

## D. Minutes and certificates

| | Feature | Where it is today | Status |
|---|---|---|---|
| [ ] D1 | Minutes wording saved with the document | Minutes | Designed and tested |
| [ ] D2 | One row per certificate name; a repeated name is refused whatever the capitals or spacing | "Remove repeats" in the editor | Designed and tested |
| [ ] D3 | Minutes and certificates go to the Chair only | Same | Designed and tested |

## E. Events

| | Feature | Where it is today | Status |
|---|---|---|---|
| [ ] E1 | Events with date, venue, budget due date, academic year | Events | Designed and tested |
| [ ] E2 | Every document belongs to an event; the liquidation report is due the day after | Same | Designed and tested |

## F. Files

| | Feature | Where it is today | Status |
|---|---|---|---|
| [ ] F1 | Receipt and ID photos in private storage, opened through links that expire in minutes | Photos kept on the device | Designed (storage rules are not tested) |
| [ ] F2 | Winners' IDs are personal data: they need a delete date and are purged every night | Not in the hub | Designed and tested |
| [ ] F3 | Only the Treasurer, the Chair and the Adviser see winners' IDs | Not in the hub | Designed and tested |
| [ ] F4 | Photos shrink in the browser, upload so they can resume after a drop, and show small thumbnails | Shrunk, stored on the device | Designed |

## G. Telling people

| | Feature | Where it is today | Status |
|---|---|---|---|
| [ ] G1 | The Inbox is worked out from the documents themselves, per role | Inbox | Designed (`v_inbox`) and tested |
| [ ] G2 | A private notification for: your turn, returned, confirm changes, approved, budget due, liquidation due | Not in the hub | Designed and tested |
| [ ] G3 | Email for each notification, queued in the same step as the change, retried after 2, 4, 8 and 16 minutes | Not in the hub | Designed and tested (sending is not tested) |
| [ ] G4 | Reminders every morning at 7:00: budget due in 2 days and not sent; liquidation due the day after the event | Not in the hub | Designed and tested |
| [ ] G5 | The Inbox badge updates by itself | Not in the hub | Designed (Realtime is not tested) |
| [ ] G6 | "Nico is editing this" on an open document | Not in the hub | Designed (not tested) |

## H. Finding and reporting

| | Feature | Where it is today | Status |
|---|---|---|---|
| [ ] H1 | Search every document from any year, inside your own organizations | Search on Events | Designed and tested |
| [ ] H2 | A private calendar link per officer (events and due dates in Google Calendar); it stops when the term ends | Not in the hub | Designed and tested (the link server is not built) |
| [ ] H3 | How long each approval step takes, per organization, for the college office | Not in the hub | Designed and tested |
| [ ] H4 | An organization's records as a file, for a hand-over or a data request | Not in the hub | Designed (not built) |

## I. The app itself

| | Feature | Where it is today | Status |
|---|---|---|---|
| [ ] I1 | One data layer (`src/data/`): screens call `load`, `save`, `act`; the device version stays for demos and offline | 11 places in 8 files save straight to the device (the proposal counted 17 in 6 on Dec 15) | Designed |
| [ ] I2 | One renderer per document kind, used by the editor preview, the review, Print, PDF and the verify page | The paper is drawn from the editor's state | Designed |
| [ ] I3 | Installable on a phone; edits made offline wait and sync later | Not in the hub | Designed |
| [ ] I4 | Smaller first load: Minutes, Certificates and PDF code load only when opened | One file | Designed |
| [ ] I5 | A QR code and the verification code on printed approved papers | Not in the hub | Designed |
| [ ] I6 | On first sign-in, offer to move this device's drafts into the organization | Not in the hub | Designed |
| [ ] I7 | Browser security rules (content security policy); the service key never reaches the browser | Not in the hub | Designed |
| [ ] I8 | Checked types and browser tests that replay each chain as each role on every pull request | `npm run check` | Designed |

## J. Running it

| | Feature | Where it is today | Status |
|---|---|---|---|
| [ ] J1 | Three places: local, staging for officers to try, production for real data | Local only | Designed |
| [ ] J2 | Database changes as reviewed migration files; the checks run on every pull request | One sketch file | Designed |
| [ ] J3 | Daily backups, a nightly copy only the college admins can reach, a restore drill each term | None | Designed |
| [ ] J4 | Monitoring, the Security Advisor before each release, the spend cap on | None | Designed |
| [ ] J5 | A privacy notice at first sign-in; financial records kept 5 years; winners' IDs until the liquidation is approved plus 6 months; Data Protection Officer review | None | Designed (needs the college) |
| [ ] J6 | Free static hosting (Cloudflare Pages or Vercel) | Vercel | Designed (the college chooses) |

## K. In the hub today but not in the design

Each of these is something I read in the hub's code or in the schema sketch, and the proposal does not cover it. Each needs your call.

| | What the hub does | What the design has | Your call |
|---|---|---|---|
| [ ] K1 | Events have a cover photo (`photo`), and the letterhead and the two logo files are the chapter's own art | The `files` table needs a document (`document_id` is required), so an event's photo, a letterhead or a logo has no place to live | Add organization files (letterhead, logos, event covers) as a table? Who may change them? |
| [ ] K2 | The five first-semester sample events have an old approved budget request; it now opens as a stamped paper dated Sep 18, 2026 (a date the hub already used for them) | Documents move only through a chain with a frozen copy; nothing describes bringing in history | Import past approved papers as read-only records? With a stamp date and a code, or marked "before the hub"? |
| [ ] K3 | The Chapter sheet shows 13 columns and downloads as CSV | Three views; none is shaped like the sheet | Add one view that returns the sheet's rows, so the CSV and the screen come from the same data? |
| [ ] K4 | Deleting an event removes it, and its documents "may be permanently deleted" (with an undo) | History can never be deleted, even by the owner; events can only be archived | Archive instead of delete? What happens to an event's documents? |
| [ ] K5 | Only the Treasurer sees the Budget Tracker; the Secretary, Chair and Adviser do not | Everyone in the organization may read the data | Should the Chair and Adviser see the tracker (they see the numbers in each document)? |
| [ ] K6 | The Treasurer edits the signatories and the footer officers on Profile | Org admins and the Adviser manage offices; signatory names live in the organization's settings | Who may edit those names, and does a change apply to papers already sent? |
| [ ] K7 | Sound, volume, motion, the Events view (list or grid), the sidebar, the filters, the setup steps ticked, and which approved papers' finish moment has already played are saved per device | Nothing | Keep them on the device, or follow the person across devices? |
| [ ] K8 | Meeting mode turns speech into text in the browser (Whisper, with speaker labels); I found no code in `meeting.js` that uploads audio | Nothing | Confirm the audio is never stored or uploaded, only the minutes' text |
| [ ] K9 | Copy link makes a link to a document, and the hub says links "will work for everyone once the hub has its server" | A document has an id, but no link design | Links open the document for any signed-in member who may see it? |
| [ ] K10 | A receipt line carries a store, an invoice number and a label such as "Receipt #1" | `receipts` has store, invoice number and date; no label | Keep the label, or drop it? |

## What I would do first, once you have checked this

Only a suggestion, not started:
1. Settle section K.
2. Update the proposal and the sketch to match, and re-run the 79 checks.
3. Then the migrations and the data layer, with the college's answers to section 15 of the proposal in hand.
