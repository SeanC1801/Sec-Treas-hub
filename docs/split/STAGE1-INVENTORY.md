# Splitting SecTreas Hub into a frontend and a backend repository: Stage 1 inventory

December 21, 2026. Inspection only. Nothing has been created, moved, committed or pushed. This repository stays the reference project and is not restructured.

Labels follow [the architecture review](../backend/ARCHITECTURE-FOR-REVIEW.md):
- **TESTED** means a real run happened today, 2026-12-21.
- **DESIGNED** means it exists on paper only.
- **UNKNOWN** means it was never tried.
- "Read" means I read the code without running it.

## 1. State of this repository

| Fact | Evidence |
|---|---|
| The GitHub repository is **public**. | `gh repo view`: PUBLIC |
| 90 commits are in the local history. The last local commit is from Dec 20 (`4b8947a`). | `git log` |
| **Almost all work since Dec 20 is uncommitted** on branch `design/stage2-direction1`: rounds 4 and 5, the kit screens, the logo, the tracker, the backend feature list and the review file. That is 31 modified files and about 25 new files and folders. | `git status` |
| Size: `src` 768 KB, `public` 472 KB, `prototypes` 25 MB, `docs` 11 MB. | `du` |

## 2. The frontend today

The hub is a Vite web app with plain JavaScript and no framework. All data is saved in the browser of one device: localStorage, plus IndexedDB for photos. 11 places in 8 files write to it directly (read).

**Works on sample data** [TESTED: `npm run check` 327 browser checks and the build passed; read for the list below]:
- Sign-in by picking a role, with no password: Treasurer, Secretary, Chair, Adviser.
- Events: list and grid view, event pages with before, on-the-day and after phases, cover photos, add, edit and delete.
- The Inbox for each role.
- The budget request flow: details, program, budget lines, preview, send with a confirm step, review by the Chair with changes, the stamp, Copy as image, Download (PDF) and Print.
- The liquidation report flow: receipts, proof and winners' IDs, preview, send.
- Budget Tracker (drawer and sheet views, CSV export), Profile, and Templates and guides.
- Minutes, Meeting mode (speech to text in the browser), and certificates.
- Sound and motion settings.

**Incomplete or report-only:**

| Item | State |
|---|---|
| Events, Inbox and document screens are not yet on the shared component kit | Earlier today the fit check reported 555 layout hits on them without failing the build. That number is from before the latest fixes and was not re-run. |
| Copy link | The hub itself says links only work on the same device. |
| The CSC's approval | Recorded by the Treasurer. The CSC has no sign-in. |
| The data layer (`src/data/`), document renderers, offline mode, QR printing, public verify page | Not built [DESIGNED]. |
| AI meeting summary | Rejected after a failed test, per the README. |
| `prototypes/` (25 MB) | Mockups only. They are not part of the app. |

**Known issues the project itself lists:** see the README's "Ideas for later". The ones that affect a split: the kit is not used everywhere yet, and the printed letterhead's colours are left as they are.

## 3. Sample data and test users: where they live and how they load (read)

| What | Where | How it loads |
|---|---|---|
| Fake sign-in and roles | `src/session.js` (`ROLES`, `TEST_OFFICER`), the sign-in screen in `src/hub.js` | The chosen role is saved in `sectreas:session:v1`. There is no password. |
| Organization, signatories, officers | `ORG` in `src/prototype.js`. Edits are saved to `sectreas:org:v1` (`src/hub.js`). | Hard-coded, then overlaid by any saved edits |
| Events | `seed()` in `src/events.js`, built from the tracker requests | Used when `sectreas:events:v1` is empty |
| Budget requests, receipts, approved past requests | `REQS`, `TRACK_RC` and `TRACK_ALLOT` in `src/prototype.js` | Hard-coded; drafts are saved to `sectreas:treasurer:v1` |
| Minutes, with the meeting roster | `SAMPLE()` and `ROSTER0` in `src/minutes.js` | Used when `sectreas:minutes:v1` is empty |
| Certificates | `SAMPLE()` in `src/certs.js` | Used when `sectreas:certs:v1` is empty |
| Photos | `src/photos.js`, in IndexedDB | Added by the user |
| Resetting | No single reset button. The checks clear the browser's storage. | |

**Blocker: the samples are not fictional.**
- `ORG` names a CSC addressee and signatory, the Chair, two Treasurers, two Secretaries, the Adviser and six footer officers with their year and section.
- The sample minutes list about twenty members present, task owners, a staff member's nickname and real meeting details.
- The sample certificates name five people and the Adviser.
- `public/assets/letterhead.png` prints six officers' names in its footer.
- The same names appear in `src/session.js`, `prototypes/archive/*`, `prototypes/directions-v2/c-screens.html` and `docs/design/HOME_PLAN_2026-11.md`.

These look like the chapter's real people and records. They are already in a public repository and its history. They conflict with the project's own rule that the repository holds sample data only. Receipts, stores and invoice numbers are fictional ("Sample Mart", "SAMPLE-0001").

## 4. Backend: what exists and what is only proposed

- **Exists:** a proposal, a feature list, a review file, a SQL sketch and 79 SQL checks. The 79 checks passed today in a scratch PostgreSQL 16.15 on this laptop [TESTED].
- **Does not exist:** no Supabase project, no migrations, no Edge Functions, no sign-in hook and no storage rules. No real environment has ever run [UNKNOWN].

**The security and correctness issues you asked about.** Everything marked TESTED came from probes I ran today in a scratch database, described in section 12 of the review file.

| Issue | Status |
|---|---|
| A treasurer of **another organization** read a document's wording through `snapshot()`. It is a security-definer function, meaning it runs with its creator's rights, and it is granted to every signed-in user. | TESTED |
| An Adviser added themself as Treasurer. The rule that lets advisers and org admins manage memberships covers every role, including their own. | TESTED |
| One person holding the Treasurer and Chair offices submitted and signed their own document. | TESTED |
| A liquidation report's frozen copy has no receipts or receipt items, so its fingerprint does not cover the money. | TESTED |
| A save that does not state its version overwrote the other save. The database only counts versions; it does not demand them. | TESTED |
| Every member, including an ordinary officer, can read colleagues' drafts, while the interface says "Only you can see it". | TESTED |
| Any member can attach a file to an already-approved document. | TESTED |
| A Treasurer can delete an event, and the sketch grants delete on offices and money rows. | TESTED for events; read for the rest |
| The nightly purge deletes a file's record before the file itself, so a crash leaves an untracked personal file. | Read |
| No backup of stored files is planned; only database backups are. | Read |
| The database owner can empty the history and turn off the permanence rule. | TESTED |
| The public check code is 40 bits, and the check has no rate limit. | Read |

## 5. Proposed repository layout

Both would sit **beside** this repository, never inside it. Paths are your decision.

**`sectreas-hub-frontend`**
```
src/            the app (from this repo's src/, minus prototype-only code)
src/data/       one store interface; adapters: demo/ (sample data, fake sign-in, reset) and live/ (backend, later)
src/demo/       fictional organization, people, events and documents; nothing else imports them directly
public/         assets, including a fictional demo letterhead
scripts/        hub-check, fit-check, logo-check, screenshot scripts
contract/       the backend's published types for a pinned version (Stage 4)
docs/           design brief, demo guide, decisions, changelog
.env.example    VITE_HUB_MODE=demo | live (no secrets)
```

**`sectreas-hub-backend`**
```
supabase/config.toml         local only
supabase/migrations/         numbered, from the sketch with the issues above fixed
supabase/tests/              the 79 checks plus one acceptance test per issue in section 4
supabase/functions/          email worker, calendar feed, file cleaner, public verify
fixtures/test-only/          synthetic records loaded only by the tests, never by an environment
contract/v1/                 generated types, the list of callable functions, the document JSON schemas
scripts/guard-seed.sh        refuses to load anything when the target is not local
docs/                        architecture, runbook, threat model, environments
```

**Left behind:**
- `prototypes/`: 25 MB of mockups.
- The design history and ledgers: about 11 MB of screenshots.
- This repository's `.git`, if fresh history is chosen.

## 6. Decisions that block Stage 2

1. **Where to create the two folders.**
2. **History.** Options:
   - Start fresh from today's files. Recommended, because the real names stay out of the new repositories.
   - Copy the history as it is. The names travel with it.
   - Copy the history, then rewrite it to remove the names. Slower, and every old commit id changes.
3. **Who makes commits in the new repositories.** This project's rule is that Claude never commits. The new repositories need at least one commit to exist as repositories.
4. **What replaces the real names.** Either a fully fictional chapter and people, or fictional people under the real chapter name.

The real names in this public repository and its history are a separate matter. Removing them changes this repository, which you asked me to preserve, so I have not touched it.
