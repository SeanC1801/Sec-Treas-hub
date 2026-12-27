# Before real records: security, data access and history

Written Dec 28, 2026, from reading `src/` and the backend's migrations, and from the checks named below. Nothing here was tested against a real Supabase project.

## The limit to keep in mind

**The frontend cannot keep a record confidential.** Whoever has the browser can read everything it holds: the device's owner, its extensions, any code that gets into the page. Roles, hidden buttons, "view only" and "only the Chair sees this" are for clarity on screen. They are **not** a security boundary. That boundary is the server: sign-in, row level security, storage rules and checked functions. Until those are connected, use fictional records only.

## Findings

| # | Severity | Where | What could happen | Fix | State |
|---|---|---|---|---|---|
| 1 | High | Liquidation report, Proof (`slotHTML`, `src/prototype.js`) | A cash-prize line named with HTML ran as code for everyone who opened the report's Proof step. With real accounts that is one officer acting as another | Escape it; one shared `esc()`, now covering both kinds of quotes | **Fixed.** `npm run check:safe` types HTML into the saved text fields and walks the screens as every role |
| 2 | High | Live mode and the demo's `?state=`, `?reset` links | In live mode such a link put sample data in the officer's records, which are then sent to the server, or cleared their local work | Those links are read in demo mode only | **Fixed, tested** with a stand-in server |
| 3 | High | Everything in live mode is copied to this browser's storage (`src/live/sync.js`) and stays after sign-out | On a shared computer the next person can read it | Keep server records in memory; wipe at sign-out. Not done now: reports, minutes and certificates are still kept only there in live mode, so wiping would destroy work | **Needs the backend** to hold those kinds first |
| 4 | High | Who may read (backend, `can_read_doc`) | Every member of the organization can read a document once it was sent, so the Adviser can fetch a request the Chair has not signed. The screen hides it, the server does not | A rule by role and step, if the hiding is meant as confidentiality and not only tidiness | **Needs the backend**, and Sean's decision |
| 5 | High | Comments and messages | The server has no tables for them. "Only the Chair and the officer in charge" exists on screen only | Tables with their own row rules (below) before either is used for real | **Needs the backend** |
| 6 | High | Winners' ID photos (`src/photos.js`) | Kept unencrypted in the browser until removed; all of them are loaded when the app starts | Private bucket, short-lived links, a deletion date; load one when it is shown | **Needs the backend** |
| 7 | Medium | Long histories in live mode | The server gives at most 1,000 rows to one request and does not say so: newer history would have gone missing | `selectAll()` reads page by page | **Fixed, tested** with 1,234 rows |
| 8 | Medium | No browser security headers | Injected code could load more code or send records anywhere; another site could frame the app | `vercel.json`: content security policy, framing only by itself, no referrer to other sites, microphone only for this site | **Fixed in the file.** Tested locally with the same headers; look at the real site after publishing |
| 9 | Medium | Opening another role's document by link or from Events | Another role can walk the Treasurer's steps on screen | Unchanged, it is today's behaviour. The server must refuse the save | **Needs the backend** (`begin_save` already checks the owner) |
| 10 | Medium | Meeting transcripts | Every word said is kept with the minutes in this browser, after approval too | Decide how long to keep one; do not upload it unless that is decided | **Needs a decision** |
| 11 | Medium | "English" in Meeting mode, live | The browser's own speech service may send the audio to its maker. The screen says so. "Tagalog and English" stays on the device | Use the on-device choice for confidential meetings | Known limit |
| 12 | Low | A full browser storage | A change was lost while the screen said "Saved" | A message says so, at most every 30 seconds | **Fixed** (the message itself is new) |
| 13 | Low | Server error pages | Raw text of a failed answer could be shown | Only its number is shown | **Fixed, tested** |
| 14 | Low | Google Fonts, for certificates | Google sees the address of whoever opens the app | Keep the font file here, as Inter is | Open: needs a yes to download it |
| 15 | Low | Addresses | They hold a document's internal key (`#doc=br:hack`), no names or text, and it is removed on opening | Keep it so; ids from the server should be random | Fine today |
| 16 | Medium | Meeting mode's speech engine | The library fetched it, with a script, from a public CDN each time it was needed: someone else's code running inside the hub | Served from this site; the policy refuses the CDN | **Fixed, tested** with both language choices |
| 17 | Low | Exports (PDF, Word, picture, CSV, print) | A file leaves every rule behind | Unavoidable. The demo mark stays on demo papers | Known limit |

Logs: the console gets the kind of error and its place in the code while developing, and nothing more. `hubTrouble()` in the console lists the last 50 on any build. It leaves out error messages, because they can quote what someone typed. Nothing is sent anywhere.

## Where data goes in and out

| Door | File | Holds | Later |
|---|---|---|---|
| Browser storage | `src/store.js`, the only file that uses it (`check:safe` fails otherwise) | Every demo record, by the names in `KEYS` | Demo only, plus settings such as motion and sound |
| Photos | `src/photos.js` | Images | Storage, private bucket |
| Server | `src/live/api.js`, the only file that calls it | Sign-in per tab; `select`, `selectAll`, `insert`, `update`, `rpc` | Stays the one door |
| Server ↔ app | `src/live/sync.js` | Turns the server's rows into the app's records | Shrinks as each kind below reads from the server |

Screens never call storage or the server. They ask the record's own file: `eventList()`, `minutesList()`, `certList()`, `commentsFor(doc)`, `messagesFor()`, and `docs()` in `src/hub.js`. **To move one kind of record to the server, change what is behind its function.** Two things will not be a simple swap: these functions answer at once and a server does not, so each screen needs a "loading" and a "could not load" state; and `src/prototype.js` holds the open request and report as shared state, so it should move last. No classes and no framework were added: plain modules with a few functions fit this app.

## Protections required first

1. **Sign-in:** Supabase Auth with the school's Google accounts, limited to `@auf.edu.ph` **on the server**. No test passwords in a published build (`VITE_TEST_PASSWORD` is for local use). Only the public key in the frontend, never the service key.
2. **Least privilege:** start from no access for `anon` and `authenticated`, then grant what a screen uses. Offices come from `memberships` with their dates, never from anything the browser says.
3. **Row level security on every table, tested by role**, including with a second organization and an ended office. Comments: only the Chair and the document's owner. Messages: only the sender and the people in the role it was sent to; "delete" hides it for that person only.
4. **Checked functions for every action that matters:** submit, sign, note, return, approve, unsend, acknowledge, change officers. Each checks who is calling, the step, and the version they saw (`act()` does this for approvals). Name, role and time come from the server, not the browser.
5. **Storage:** private bucket; a path per organization and document; the same reading rule as the document; stricter for IDs; limits on type and size; links that expire in minutes. The backend's own notes say these rules are not written yet.
6. **Database errors** reach the user as plain messages without the row's contents.
7. **Before going live:** add the project's address to `connect-src` in `vercel.json` (until then the policy blocks it, on purpose); a restore from backup that was tried; the Data Protection Officer's review of ID photos and transcripts; an independent security review.

## A growing history

**Today, in one browser.** A made-up archive, on this Mac, middle of three tries (`npm run check:safe`):

| Archive | Saved | Events page before → after | One letter in search before → after |
|---|---|---|---|
| 25 events with all their documents | 0.2 MB | 227 ms | 62 ms |
| 50 | 0.5 MB | 808 → 25 ms | 199 → 6 ms |
| 300 | 2.7 MB | did not finish in 4 minutes for all screens → 81 ms | → 75 ms |

- Each list is made once per drawing instead of once per event, and long lists (Events, Budget Requests, handled messages) draw 60 rows at a time as you scroll. Order, counts, filters and search still cover everything. With 60 rows or fewer nothing changed.
- **Browsers usually stop at about 5 MB** of storage: at 9 KB per event with everything filled in, somewhere near 500 events, fewer with long meeting transcripts. That is an estimate. Photos are stored apart.
- **Still assumes the whole archive is in memory:** `docs()`, the counts in the headings, search, the "/" menu in messages, the semester totals, and which minutes mention an event (a search of the text). Conversations, the minutes and certificates lists and the reports list draw whole.

**What the server should be asked.** Always name the order and end it with the id, so no two rows tie. Use the last row seen, not a page number, for lists that grow at the top.

| Screen | Ask for | Order | Page |
|---|---|---|---|
| Events, Coming up / Past | events of this organization, date from today / before today, with each document's kind and step, not its contents | date up / date down, id | 60 |
| Events, search and filters | the same, with text, status and kind done by the server (`search_documents` exists: 50 results, no paging or filters yet) | same | 60 |
| Inbox, waiting and with others | documents at my step, or mine and out | last change down, id | all; these stay few |
| Inbox, approved this month | step 4 since the first of the month | approved date down, id | 60 |
| Budget Requests, Reports, Minutes, Certificates | one kind, by step | last change down, id | 60 |
| Budget Tracker | totals added up by the server for one school year (`v_budget_vs_actual`), then its rows | date, id | one year |
| Comments | one document's | time up, id | all |
| Messages | sent by me or to my role, not hidden by me; new ones first | time down, id | 60 |
| A document | its contents, lines, history and photos only when it is opened | history by id | — |

Counts ("Past 214") should be a count from the server. An event's minutes should become a saved link between the two, not a text search. Indexes to add and check: events by organization and date; documents by event; messages by receiver and time; comments by document and time. The existing `documents_by_org` and `document_events_by_doc` cover part of this.

**Not known until tried on Supabase:** speed of the row rules with real numbers, size of photos and transcripts, how many people at once, and how long records must be kept. The last one is the chapter's and the university's to decide; nothing here assumes an answer.
