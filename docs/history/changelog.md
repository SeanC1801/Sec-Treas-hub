# Changelog: from the first build to now

Kept from the officer handoff (Nov 20 to Dec 15, 2026) when it was removed. The task files it mentions (treasurer.md, secretary.md, timeline.md, rules.md) are in the git history; what was left open is in the README's "Ideas for later".

How to check any entry yourself: `git show <commit> --stat`.

## December 31, 2026: one test user with four views, the waiting screen, and an email preview

- **Sign-in screen:** no real names any more. One test user starts as Treasurer, Secretary, Chair or Adviser. Real officers stay as signatories on documents.
- **Demo view:** the switch between the four views is in the sidebar on every page (on phones, under More). It replaces the Treasurer / Secretary switch that was only on Events. Each view has its own name (Test Treasurer, Test Secretary, Test Chair, Test Adviser), so the history and the Inbox say who did what. A browser that was signed in as Test Officer carries on as Test Treasurer or Test Secretary.
- **Comments in the demo:** the test user counts as the officer in charge of their role's documents, so the Chair's comments can be shown from both sides. Any other account still needs to be the one who prepared it.
- **Waiting for confirmation:** the screen a person will see after a school sign-in, until an admin confirms them. Opened from the sign-in screen; it only shows the screen.
- **Email preview** (Inbox): the emails this person would get for what is in their Inbox now: who sent it, what it is about, how many items wait, and [Urgent] in the subject when it was marked urgent. Nothing is sent (`src/mail.js`).
- New styles in `src/access.css`. The checks know the new test user, and `npm run check` also opens the two new screens.

## December 28, 2026: Vercel no longer skips a preview by mistake

- Vercel compared only the last commit, so a push that ended in a merge got no preview. It now compares with the version it last published, and builds when there is none. Changes to documents alone still do not build.

## December 28, 2026: bigger on a computer, and a quieter sidebar button

- On a computer everything is drawn 110% of its earlier size (99% scale instead of 90%). Phones and touch screens did not change.
- Beside a list of documents the sidebar still stays open from a window about 1,350 px wide, as before.
- Known, harmless: with a very large browser font, a receipt table on the Chapter sheet can reach 8 px into the empty gap below it. `check:fit` reports it at 1280 px.
- The button that opens and closes the sidebar is now halfway down the bar, just outside its edge, as an arrow with no white circle.

## December 28, 2026: faster, safer inside, and ready for a backend

Nothing was added to or taken from the screens, except where noted. Numbers and findings: `docs/backend-readiness.md`.

- **Opening:** the letterhead and two old sky pictures were stored inside the stylesheet; the pictures were not used any more, and the letterhead is now loaded as a file once the app is up. The certificates' font no longer holds back the first screen. Until the app has chosen a screen only the sky shows, not an empty document frame.
- **Drawing:** each list is made once per drawing (`src/hub.js`), long lists draw 60 rows at a time (`src/rows.js`), and a tracker row's receipts are written when it opens.
- **Fixed:** a prize line's name could run as code on the Proof step; demo links could put sample data in live records; live histories over 1,000 rows would have lost their newest rows; a damaged document link caused an error.
- **New message:** when the browser is out of space, the hub says the last change is not saved. Before, it said "Saved".
- **One place for each thing:** browser storage (`src/store.js`), escaping and dates (`src/text.js`), diagnostics without private content (`src/diag.js`). Unused functions were removed.
- **Security headers** in `vercel.json`.
- **Meeting mode's speech engine** comes from this site instead of a public CDN (`src/ai-worker.js`). The speech models still come from Hugging Face.
- `public/assets/sky-tall.jpg` was removed: nothing used it.
- New checks: `npm run check:safe` and `npm run check:load`.

## December 28, 2026: the Chair's Budget Tracker, and Tagalog in Meeting mode

- **Budget Tracker for the Chair, view only** (`src/hub.js`, `src/review.js`): the same figures, both views and the CSV, from the sidebar and the phone's bottom bar. Each event's Budget Request and Liquidation Report opens as the finished paper, with where it is in the approval chain, and Print, Download PDF, Download Word and Copy as image. Nothing can be typed, started, signed or sent there, and comments and marks stay off the paper, since the faculty may be looking at it. Signing stays in the Inbox and Events. The Treasurer's tracker is as before; the Adviser and the Secretary still have none.
- **Tagalog and English in Meeting mode** (`src/speech.js`, `src/listen.js`, `src/ai-worker.js`, `src/meeting.js`): a "Language spoken" switch. "Tagalog and English" works live and for recordings, and turns speech into text on the device. "English" is what Meeting mode did before, unchanged.
  - Why Tagalog failed: the microphone was fixed to English, and the recording model was never told the language, so it took Tagalog for English and wrote English that nobody said.
  - Now a recording is cut at its pauses, and each part is written in the language heard in it. A Tagalog sentence keeps its English words.
  - Models: Whisper large-v3-turbo on a computer whose graphics chip can run it (540 MB, once), else Whisper small (about 240 MB, once).
- `npm run check:notes` also tests the Chair's tracker and the language switch, four parts at a time.
- Tested on real recordings (FLEURS Filipino and English, and unscripted Taglish from Hugging Face; none is kept in the repository). Words wrong with the large model: 8 to 9% on the clearer Taglish clips, 18% on the harder ones, about 5% on English. The small model gets about 31% of the clearer clips wrong.
- Fixed in the sidebar's movement: opening a document moved the page in a way that made the browser lay it out again at every step, and once in a while the sidebar stayed half open.

## December 28, 2026: the sidebar moves

After a recording Sean chose (`src/side.js`, `src/soft.css`). Same pages, order, sizes and colours.

- **Opening and closing:** the panel's edge slides, the page slides with it, the mark on the current page stretches from a circle into a bar, and the names fade in last. The button is now round and sits on the panel's edge.
- **Hover:** one highlight glides between items. On the narrow rail a small tag names the icon, for the keyboard too (Escape hides it); it replaces the browser's own tooltip.
- **Click:** the mark slides to the page you chose, and the page comes up into place.
- With reduced motion, the sidebar changes at once.
- **One motion for every switch:** the Budget Tracker's "At a glance / Chapter sheet", the guides' switch and Motion in Settings now slide like List / Grid (`src/kit.js`), and so does the mark on the phone's bottom bar. The first group also ignored the hub's own Reduced motion choice; it no longer does.

## December 26, 2026: the Chair's comments and messages, and a role lock

All of this is demo only: kept in this browser and hidden on screen by role. The server has none of it yet, and live mode does not show it.

- **Comments** (`src/comments.js`, `src/review.js`): the Chair comments on selected text or on the whole document, for Budget Requests, Liquidation Reports, Minutes and Certificates. They sit beside the paper, open with the words around them, and are Open or Resolved. If the text changes, the comment says its passage is gone. Only the Chair and the officer in charge (the name on the document) see them, or any count of them. They never change a document or its status. The marks that go with "Send back" work as before, and are now shown only to the same people.
- **Role lock** (`src/session.js`): only Test Officer can switch between Treasurer and Secretary. Named accounts keep their role, whatever was saved before. As Secretary, Test Officer no longer acts for the Treasurer.
- **Messages** (`src/messages.js`): in the Inbox the Chair writes to the Treasurer, the Secretary or both. Typing / lists events and documents; choosing one makes a link. An Urgent button, off to begin with, marks a message urgent; the words are never read for it. The linked event in Events then shows a ! that opens the document until someone in that role acknowledges the message.
- **The Adviser writes too:** the same composer, "/" links and Urgent button, to the Treasurer, the Secretary or the Chair. What the Chair and the Adviser write to each other is one conversation with Reply; a reply also acknowledges the message it answers. The Adviser still sees no document comments, and is only offered links to documents that have reached them.
- **Delete a message** (Chair, Adviser, Treasurer, Secretary): offered once it is acknowledged, or for one you sent, once everyone it went to has acknowledged it. It asks first, and removes only your own copy; linked events, documents, comments and approvals stay.
- Fixed: before anyone signed in, the app recorded "Treasurer" instead of a person as the preparer of the sample budget request, and printed it.
- `npm run check:notes` tests the comments, the lock and the messages.

## December 26, 2026: no demo banner, and pills on Events

- The full-width "Demo mode" banner is gone from every page, and its height goes back to the app. The app is still demo mode with fictional records. A small Demo note says so on the sign-in screen and in Settings, and every paper keeps its "DEMO · SAMPLE DATA · NOT A REAL DOCUMENT" mark.
- Events, List and Grid: every document status is a full pill, Approved included, written "Budget · Approved" where the type is not already a column heading. What a document waits for sits with the documents, not under the venue.
- Grid cards: the name keeps clear of Delete.
- `scripts/mode-check.mjs` now checks that no banner shows and that the sign-in screen says the records are fictional.

## December 26, 2026: a sidebar that follows your role, and Settings

- Sidebar (`src/hub.js`, `src/soft.css`): shared pages first (Events, Inbox, Budget Tracker), then a tray with the role's own documents, then Templates and guides and Settings, then you. Treasurer: Budget Requests, Liquidation Reports. Secretary: Minutes, Certificates. The Chair and the Adviser have no tray; they open documents from the Inbox.
- The Treasurer / Secretary switch on Events changes the sidebar at once. The foot says "Working as Secretary" when a Treasurer does.
- On computers the sidebar now stays beside open documents, as a narrow rail, with the document's kind lit, wherever it was opened from. The document header hides its own logo there, because the sidebar has it.
- New page: Budget Requests, a list of every request by where it stands, with the Inbox's rows, and the events that have none yet, with the same "Start" as on Events. The other three open the list screens that were already there.
- Phones: the Secretary has Minutes and Certificates tabs; the Treasurer has a Documents tab that opens the two.
- Profile is now Settings: "Sound and motion", "Document signatories" (was "Who signs") and the letterhead footer. Every control is kept. The saved key is still `profile`, so nothing stored changes.
- Fixed: the keyboard's place was lost after the role switch; on phones a passing message could cover the open menu; at 320 px Delete sat on a status tag.
- `scripts/hub-check.mjs` also opens Budget Requests, the liquidation list, the phone Documents menu, and a Treasurer working as Secretary.

## December 26, 2026: soft depth, one visual system on every screen

- `src/soft.css` (new, loaded after `screens.css`): colours, depth, corners, buttons, fields, status tags and panels for the whole app. Three depths: sunken (fields, tracks), resting (panels, tiles), raised (buttons, the chosen item). Screen only; the printed papers and the logos are not touched.
- Events: status tags share one size and line up in columns; "Waiting on you" has a navy tab; "Add event" is the main button (`src/hub.js`, a class only).
- Budget Tracker: Allotted, Spent, Excess and Events are tiles, with Allotted in navy. The drawer, the Chapter sheet and the numbers work as before.
- Fields have a visible box instead of an underline. The current step is marked in the document's side panel.
- Fixed: "All events" was hard to read on the sky; Profile fields did not line up; on phones "Sent to the Chair" broke into four lines; at 320 px the Events switches ran off the side; on tablets the sign-in logo covered the title.

## December 22, 2026: live mode, connected to a local backend

- `src/live/`: sign-in, loading and saving through the backend's contract v1. Events, budget requests and approvals.
- Live mode starts empty: no sample records. Demo mode is unchanged.
- `scripts/live-check.mjs` (`npm run check:live`): 23 checks from draft to the CSC's approval, and a return.

## November 4, 2026: first build

- 9790c8a: Added the design prototype and the design documents (`docs/design/`).
- bb59f9d: README states what the repository is for.
- 0c77ccc: Set up the Vite app from the v8 prototype, without the design review bar.
- ff09b2d: Treasurer drafts are saved on the device (browser storage).
- e3343ad: Added the hub shell: sign-in, Home, Tools, Library, Profile, and the approval path panel.
- 23f195a: Drafted the Secretary's Minutes flow on Letter paper.
- 2ea11a8: Drafted the Secretary's Certificates flow.
- 5a0fb18: Two officers per role, "Prepared by" prints the preparer, and the chapter logos.
- e7c0741: Home shows each role's tools; Library opens on Recents, grouped by month.
- a80b7e8: Liquidation: optional Proof step with winner IDs and photo pages.
- f01cfc6: Phone polish: the bottom bar fits, 44 px tap targets, room for the keyboard.

## November 5, 2026: Events

- f65080b: Events page: every activity with all of its documents.
- edcf4cd: Library merged into Events; chapter-blue month bands.
- 41c0705: Home became the welcome and guide page; coloured section bands.
- e3e8fed: "To do" band in ACM cyan from the letterhead.
- b55dfba: Home uses one blue for both roles; sections open and close from their headings.

## November 6, 2026: Home plan and sidebar

- b252538: Home rebuilt to the agreed plan (`docs/design/HOME_PLAN_2026-11.md`, section 9).
- 00eb4d6: Removed the team section and privacy note from the README.
- d413331 ("Updated version"): the sidebar (with a phone drawer and scrim) replaced the top bar and bottom tabs; Home got a two-column layout on desktop.
- 971f45f ("Updated"): "+ Create New" in the sidebar, collapsible sidebar, sidebar search, Templates and guides page, Home filters and foldable groups with status bars, and liquidation drafts that can start before the budget is approved.

## November 7, 2026: Events becomes the main page

- 33c3951 ("Updated version"): Home and "+ Create New" removed; Events is the first page and each event's tool rows start or open drafts. Minutes and certificates use the local date (no more one-day shift). Loading no longer crashes if a saved report is missing.
- 3fcf3f2 ("Update view lists"): Events Grid and List views, the event page with a background photo, the one-bar toolbar with the View menu, and calendar date tiles on cards.

## November 9, 2026: Budget Tracker, Test Officer, sample data

- 64ea6e8: Budget Tracker page in the layout of the chapter's sheet (Treasurer only), "Test Officer" as the default profile, and the main content centred beside the sidebar.
- fbd4dcc: Event cards lift on hover; sidebar search removed; the real receipts replaced with sample receipts in the app and in the archived prototypes.
- 0037e97: Calmer card hover (a 2 px lift and a deeper shadow); date text always fits inside the calendar tile.

## November 20, 2026: check and handoff

- Checked every screen on desktop and phone. Results in [findings.md](findings.md).
- 0568bc9: Added the `Harness/` folder: the handoff for Nico and Ian, with tasks, rules, review questions, decisions, learnings, and these logs.
- (next commit): the folder was renamed from `Harness/` to `SecTreas - Harness/`, and every path now uses the new name; deadlines added (`01_SPECS/timeline.md`, a due date on every task). Every harness file links back to `agents.md`; the skills moved to `.claude/skills/` so they work with no install; `CLAUDE.md` added at the repo root (replacing `AGENTS.md`); START-HERE simplified for Claude Code.

## November 24, 2026: progress file, deadline plans, seniors' suggestions (not committed yet when written)

- `PROGRESS.md` at the repo root, made by `npm run progress` (`scripts/progress.mjs`) from the task files. Replaces putting the due date in commit messages.
- Deadline plans: Plan A (everything by Mon, Nov 30) or Plan B (before Dec 15), chosen once by Nico and by Ian (timeline.md).
- The seniors' suggestions became tasks T5 to T9 (Nico) and S5 to S9 (Ian). Own tasks from the review now start at T10 and S10.
- `AGENTS.md` (for Codex) points to `.agents/skills/`.
- Progress Action and harness check: `.github/workflows/progress.yml` rebuilds `PROGRESS.md` on main from main and every officer branch; `.github/workflows/harness-check.yml` checks every pull request (status not skipped, proof before "submitted", no hand edits, dates not moved silently). Rubric: rubric.md. Sean's setup: github-setup.md.
- Backend proposal for the seniors: [backend-proposal.md](../backend/proposal.md) (Supabase free tier, built for all of CCS). Not decided yet.

## November 24, 2026 (later): README

- README.md rewritten: a short overview, setup, and a Progress section that the Progress Action fills in from the task files (same data as PROGRESS.md). README.md is now Sean-only in the harness check, and README-only commits do not rebuild the site.

## November 29, 2026: AWS backend draft

- backend-draft-aws.md: a draft AWS design (Lambda, API Gateway, Aurora PostgreSQL Serverless v2, S3, Cognito, SES, CDK) with a study and build plan aiming for an AUF-ACM pilot by December 31. Not decided.

## November 30, 2026: soft deadline moved

- One deadline for everyone, before January 2027: Plan A was removed and Plan B moved from before Dec 15. Due dates in timeline.md and both task files; the review (T0, S0) is due Dec 4.

## December 7, 2026: backend decided

- The AWS design was rejected as over-engineered. The backend design is now Supabase, cloud-hosted: [backend-proposal.md](../backend/proposal.md), with a tested schema sketch in [supabase/](../backend/supabase/) (54 checks on a local PostgreSQL 16; not yet on a real Supabase project).

- Due dates now follow each person's own start day: `scripts/schedule.mjs` (`npm run schedule`) calculates them from short estimates and the person approves them; PROGRESS.md reads due dates from main only and shows whether deadlines are approved; the harness check blocks tasks until the review with approved deadlines is merged.

## December 8, 2026: every push counts as submitting

- Nico pushed T0, T1 and T2 (marked "done") on a branch named `Treasurer`, and PROGRESS.md did not show it: progress only read `treasurer/*` branches and did not know "done". Now any pushed branch is read, every push marks the tasks it touches as "Submitted" on the push day (task number in the branch name, in commit messages, or a changed Status line), "done", "finished" and "complete" count as submitted, and pushed work that names no task is listed under "Pushed work not linked to a task". A new workflow (`branch-push.yml`) wakes the Progress workflow on main after every branch push; the Progress workflow retries its push to main if main moved. Officers' pushes never touch PROGRESS.md, so they cannot conflict with it.

## December 10, 2026: Secretary hub fixes (Sean, for Ian)

- Ian handed the Secretary side to Sean. Claude audited it as Ian on desktop and phone ([findings.md](findings.md), F4 to F14) and, with Sean's approval of each choice, fixed it on branch `secretary/S1-secretary-fixes`: the Minutes and Certificates bottom bar stays at the bottom (S1, S2), long certificate names wrap instead of being cut off, names print in capitals, final minutes are locked, Print leads on final minutes, clearer attendee chips, "Zoom in to read" on phones, Minutes and Certificates in the Secretary's sidebar, Secretary-first summaries, no Treasurer switch for the Secretary, and the "Signed out" message no longer follows a sign-in (S10).

- Certificates, after Sean's testing: the left panel's name count updates as you type, and repeated names show one summary with a "Remove repeats" button and block printing until each name is listed once ([findings.md](findings.md), F15 and F16).

- Nico's progress recorded: T0 and T3 submitted Dec 8 through pull request #2 (PDF and Word download, plus Copy as image). T1, T2, T4, T5 and T6 are dropped ([decisions.md](decisions.md)). PROGRESS.md knows a new status, `dropped YYYY-MM-DD: <reason>`: dropped tasks stop counting and pushes don't reopen them. A pushed Status line that already says "submitted <date>" keeps that date.


## December 15, 2026: Nico's inbox, and the Treasurer side finished

- Nico's inbox and review screen (pull request #7, T10 to T13): an Inbox tab for the Treasurer, President and Adviser; signers mark the paper in red and green, then approve, approve with changes, or send it back; the Treasurer confirms or fixes and sends again. main was merged into his branch (the Inbox uses `lensRole()`, so a Secretary never sees it). Sean marked every remaining Treasurer task verified.


- The Secretary's side gets the Treasurer's process (S11, branch `secretary/S11-approvals`): Minutes and Certificates are sent to the AUF-ACM Chair, reviewed on the paper in red and green, and approved, approved with changes or sent back; the Secretary has an Inbox to confirm or fix them; "Who signs" shows their timeline. The review screen now serves every document through a small adapter per kind. The President shows as "AUF-ACM Chair" across the hub.


- Backend proposal version 2 ([backend-proposal.md](../backend/proposal.md)), written for the CCS and its organizations: one Supabase project for all, documents with frozen fingerprinted copies, approval chains as data, the review with changes, verification codes, privacy rules. The schema sketch was rewritten and its 60 checks pass on a local PostgreSQL 16 ([supabase/](../backend/supabase/)).

- Backend proposal 2.1 ([proposal.md](../backend/proposal.md)): "the database is the system". Added a transactional outbox for email with retries, saves refused when made on an old copy, full-text search, morning reminders, a nightly purge of personal files, approval-time statistics for the college office, and private calendar links, all inside the same Supabase project. Also a front-end plan: one data layer, renderers that draw a document from its data, an installable offline-tolerant app, live updates, a smaller first load, resumable uploads, QR verification, and end-to-end tests. 79 of 79 checks pass on PostgreSQL 16; they caught reminders and notifications still reaching a Treasurer whose term had ended.

## December 15, 2026: the officer handoff is finished and removed

- Removed the `SecTreas - Harness/` folder, the treasurer and secretary handoff skills, the progress, branch-push and harness-check workflows, the pull request template, `scripts/`, `PROGRESS.md` and the progress section of the README. Kept and moved to `docs/`: the backend proposal and its database sketch (`docs/backend/`), and the decisions, changelog and findings (`docs/history/`). Open items are now the README's "Ideas for later". GitHub settings and branches were left as they are.

## December 15, 2026: final polish of the front end

- Events: grouped by what needs you (Needs you, Coming up, Past, Not scheduled yet) in both grid and list, with countdowns ("in 6 days", "3 weeks ago") and the one thing each event needs in words ("Liquidation report was due Sep 29"). Compact cards with a date stub instead of the large calendar drawing, and labeled steps ("✓ Budget · ◐ Liquidation") instead of the unlabeled colour bar.
- The event page is a timeline, Before, On the day, After, each with its due date and a "Now" mark. Minutes sit before or after the event by their meeting date.
- Phones: a bottom tab bar (Events, Inbox with its count, Tracker or Minutes, More).
- Budget Tracker: "Each event at a glance" (spent against allotted, over-budget events in amber) above the chapter's sheet. The Budget step shows a meter of the allotted budget. "Start from a past request" now copies an approved budget's lines, with Undo; it was a placeholder.
- Profile: the signatories are a roster, the chapter's officers and the CSC, on cards with initials.
- Minutes: Meeting mode. A live transcript (the browser's speech-to-text where available, or typed), each line marked as a note, decision or action item, speakers picked from the attendees, and "Build the minutes draft", which reads officers and deadlines from each action item. Saved on the device; the Chair still approves.
- Fixes: "Send  to the Chair" double space; the Liquidation rail said "Budget request"; "Swipe sideways" on desktop; "Start over" set apart; approval step labels kept level; the last tracker row clear of the bottom bar; the phone search box hint; venues no longer look like links; a crash when tapping an attendee after the Meeting mode card was added (found while testing).

## December 15, 2026: Veronica audit, pencil-ink-stamp marks, Meeting mode on-device AI

- An audit against the locked brief (DESIGN_BRIEF.md) found that the earlier polish had broken it: pill chips with ✓ ◐ glyphs, a coloured left stripe, a looping record pulse, radius 20, uppercase tracked labels, and the same totals twice on the Budget Tracker. All fixed.
- Every status in the hub now carries a drawn mark from the brief's concept: a dashed pencil ring (not started), a pencil-hatched ring (in progress), an ink drop (sent), a tilted stamp with a tick (approved), a proofreader's return mark (returned). Shape and word, never colour alone.
- Budget Tracker: "At a glance" and "Chapter sheet" are two views of one page, so no total shows twice.
- Meeting mode, on the device with open-source models from Hugging Face (Transformers.js, Apache-2.0), in a background worker:
  - **Transcribe a recording:** Whisper base, 8-bit, 76 MB once. Word for word on a 20-second two-voice test, in 3 seconds.
  - **Label speakers:** pyannote segmentation 3.0, 6 MB. Both voices were told apart; naming one "Speaker N" names all of their lines.
  - Lines split mid-sentence by Whisper's 30-second windows are joined, and Whisper's known inventions over silence ("you") are dropped.
  - The AI summary was tried (Qwen2.5-0.5B-Instruct) and left out: it looped or wandered off topic.
- A waveform icon for audio was added to the icon set.


## December 20, 2026: Stage 1 redesign (research, three directions, Direction 1 built)

- Research for Events, Inbox, one document and the finished-document moment: a screen check at 375, 1280 and 1440 px (80 defects on the current app, worst the Inbox headers at 1.74:1 contrast), a slop audit against the brief, a trace of the "never sent" and "was due" alerts (all built in `evNext`, nothing stored), references, Awwwards motion timings, psychology sources, key moments and a marks inventory.
- Three static mockups in `prototypes/directions/` (start at `index.html`): 1 The brief, kept; 2 The paper trail; 3 The register. Each shows the four screens at phone and desktop, busy and empty, with the finished moment animated and an optional sound behind a gate (off by default, generated in the browser).
- Sean chose Direction 1. Built for Stage 1 on the same day:
  - **Events:** one ledger sheet (Date, Activity, then Budget, Liquidation, Minutes and Certificates as columns, each a mark and a word), grouped Waiting on you (only when something is), Coming up, Past and Not scheduled yet. Search and filters head the sheet. The alert lines and the photo cards are gone.
  - **Inbox:** one sheet. What waits on you, then "Sent, with others", then "Approved this month"; empty groups are not drawn, and an empty Inbox is one sentence.
  - **Budget Request:** the dock's meter is gone (its words stay); the total no longer counts up; the approval track and the rail's finished steps use the marks instead of green dots; the phone step tabs fit at 375 px; every target is 44 px; the step numbers pass 4.5:1.
  - **The finished moment:** the APPROVED stamp lands once on the owner's own letter the first time they see it approved (right after recording the CSC's approval, or on the next open). The dock then says what to do next.
  - **Profile → Sound and motion:** sound off by default with a volume, and motion System / Full / Reduced.
  - **Checks:** `npm run check` (scripts/hub-check.mjs) screenshots every Stage 1 screen at 375, 1280 and 1440 px and checks targets, contrast, overflow, covered buttons, the removed alerts, motion and sound. All pass.
- **Stage 2, the same day** (Sean: "Start Stage 2"):
  - **A bug from Stage 1, fixed:** the Events ledger's class names (`.ledger`, `.lhead`, `.lrow`) were already used by the Budget Request and Liquidation Report sheets, so their column headings broke (Units floating, "Allotted" past the sheet's edge). Renamed to `.evl`, `.evl-h`, `.evl-r`; the Budget step is now in the checks.
  - **Every screen:** coloured section bands are ruled headings; text buttons are 44 px (the Budget Tracker's Open and Start were 37 × 26, findings F3); long titles wrap in the phone top bars and the review bar.
  - **Sign in:** the wordmark is ink (it was white on the light sky, 1.25:1).
  - **Event page:** the header no longer repeats the statuses; "Now" is a plain ink point; "Start draft" is not a pill.
  - **Budget Tracker:** no percentage column; a 4 px rule instead of an 8 px bar.
  - **Profile:** signatories are rows, not cards.
  - **Minutes and Certificates:** the lock note is a white note with a status mark; approved ones carry a small APPROVED stamp that lands once.
  - **Review screen:** everything behind it is inert while it is open.
  - **Checks:** `npm run check` covers 25 screens at 375, 1280 and 1440 px (`--stage 1` or `--stage 2` for one stage). It skips controls clipped inside closed editors and anything behind an open full-screen dialog, and counts tappable words on the paper as text (WCAG 2.5.8).
  - **After a fresh audit found 4 strong tells:**
    - The Minutes and Certificates lists start at the top, and the title isn't repeated on wide screens. The dock no longer repeats the count.
    - "Send back" (review screen) and "Build the minutes draft" (Meeting mode) are never disabled; they say what to do first.
    - The Budget Tracker's bars are gone: they repeated the words above them (DESIGN_BRIEF §10.7). Over-budget events stay amber, in words.
    - The approved note holds the status and Back to draft; the dock shows the paper and Print. The note's Unsend and Back to draft were also in the dock, which put two buttons with one id on the page.
  - **After a second fresh audit found 5 strong tells:**
    - The Minutes and Certificates lists drop their repeated title; the top bar and rail already name them.
    - Profile and Templates and guides each read as one sheet instead of stacked panels.
    - Meeting mode and the review screen sit under the sky. Meeting mode shows no "0" beside an empty list.
    - The Liquidation Report dock no longer repeats the amount allotted.
    - The certificate pager sits above the dock, and Prev and Next are never disabled; they say when you're at the first or last name.
    - The event page header shows the venue only; the step list there was a repeat.
  - `npm run check` now says plainly when no app is running at the address.
  - The check script no longer hangs: a browser step with no answer in 60 s fails the check, a run over 30 minutes stops, and the headless browser closes however the check ends.

## December 20, 2026: the hub at 90% on computers

- Screens 1024 px and wider with a mouse draw the hub at 90%, the way it looks with the browser zoomed out to 90% (`src/stage2.css`). Phones and touch screens are unchanged.
- The More, Copy as image and Past requests menus place themselves in the app's own px, so they still open right above their buttons at 90% (`popAt` in `src/prototype.js`).
- `npm run check` measures targets in the app's own px and notes "drawn at 90%" on the computer screens.
- GitHub: the "protect main" rule no longer waits for the removed `harness-check`, so pull requests merge without `--admin`.

## December 20, 2026: v2 redesign, Phases 1 and 2 (no app changes)

- Research: docs/design/RESEARCH_v2.md (baseline, references observed in the browser, the alert trace, moments, psychology sources, marks inventory).
- Three running mockups in `prototypes/directions-v2/` (Daylight, The Bureau, Cyanotype) with `index.html`, a shared engine (`shared.js`: six generated sounds, motion tokens, the transform-only ink wipe, the ambient loop that pauses when hidden) and self-hosted OFL fonts subset to Latin + ₱ (`fonts/`, licences beside them).
- `node scripts/directions-shots.mjs` screenshots every mockup screen at 1280×800 and 375×812, and the document after each moment, into `prototypes/directions-v2/shots/`.
- Skills: tastegate and design-how-ui-review installed at user scope; docs/history/skills-ledger.md records what each was asked, what it flagged and what changed. All twelve mockup screens pass tastegate.
- The first mockups were rebuilt the same day in blue and white only, after Sean's feedback (see decisions).

## December 20, 2026: v2 Stage 1, The Bureau (waiting for Sean's review)

- **Type:** Inter 400/500/700, self-hosted (`public/fonts/`, OFL), Latin + ₱ subsets, 500 and 700 preloaded, a metric-matched Arial fallback so text doesn't jump. Montserrat is no longer loaded.
- **Sky and colour (`src/bureau.css`):** a generated AUF-ACM blue sky with soft clouds replaces the photo; the sidebar, document header, routing slip and dock are navy panels; lists sit on pale blue blocks; status marks are navy (shape and word carry the meaning).
- **Sign-in:** the name in display type, one large paragraph, three real folders on a visible grid tied by the cyan routing string, and a navy panel with sign-in and a one-time sound choice.
- **Events and Inbox:** one big title; what waits on you is its own folder with a cyan edge and a tab; everything else on one pale block.
- **The document:** the rail is a navy routing slip; the form sits inside a blue folder whose tab names the document type; the approval track is the cyan routing string.
- **Moments:** send slides the folder one desk along; the stamp strikes (360 ms) with a 2 px sheet dip and a one-beat tighter shadow; the first look at an approved paper turns the sky to evening with one lamp on the paper. The stamp sound is a 0.3 s thud; a soft "open" sound follows "Turn sound on".
- **The stamp (`src/stamp.js`):** a textured rubber stamp drawn to PNG, on the paper's first page, in print and in the PDF; real text for screen readers.
- **Fixes on the way:** the approved stamp moment could miss when the paper announced itself before the document view showed (it now waits a few frames); the old stamp overlay never printed.
- **Fresh-eyes rounds (three, as the brief allows):** round 1: Approved and Returned became blue chips so statuses scan apart; Inbox rows show the routing string as a route of dots; the evening fade is 400 ms (the motion audit found 480); the sign-in sound copy matches Profile and keeps keyboard focus. Round 2 fixes: the "Waiting on you" folder keeps its tab and corners under the search bar. Round 3: the routing slip of every document shows "Who has it" with the cyan line, drafts included; bigger route dots, also on phones; a darker room and a visible lamp in the finished moment; the phone Inbox badge is cyan, not orange; the sign-in shows the name once and fits an 800 px window.
- `public/favicon.svg` (a blue folder on navy) ends the favicon 404.

## December 21, 2026: v2 round 4, The Bureau amended (A to G)

- **D · Events Grid view restored:** a List / Grid switch (remembered); Grid shows each event as a folder card with its cover photo, date tile and each document's status. Event names wrap between words only. New rule in CLAUDE.md and AGENTS.md: never remove an existing feature without asking Sean. `npm run check` fails if the switch is missing or broken, or a name splits mid-word.
- **E · Text diet and one type system:** redundant kickers, subtitles and explanations removed (`docs/design/TEXT_DIET.md`; Budget Tracker −30%, Profile −56%, Templates and guides −34%); the Templates and guides title no longer collides with a subtitle; eight named sizes, Inter 400/500/700 only; a type check.
- **A · No cyan:** the routing string is ice on navy and steel on light blocks; folder tabs, badges and route dots follow; green and amber accents became blues. Swatches: `prototypes/directions-v2/swatches.html`. A no-cyan check.
- **G · Glass on three controls** (`src/glass.js`, `src/glass.css`): the document dock (Send asks first: Cancel / Send), the two Events switches (a sliding lens), and on phones the routing slip as a bar with a grabber that replaces the status card. Legibility tuned to what is behind; Chromium-only edge refraction; solid fallbacks. Every other bar, menu and the toast is solid (`.surf`). Glass checks: placement, count, nesting, labels, the confirm step, and the slip's frame times on a 4× slower CPU.
- **B · Depth** (`src/depth.js`, `src/depth.css`): sign-in folders sit at the height their status gives them and tilt toward the pointer; opening a document swings the folder's cover back and lifts the paper out; the stamp presses down along Z. A 3D frame-time check.
- **Plan items:** a deeper evening with a lamp pool centred on the paper (day first); one routing chain on computers; a pale document header; Inbox rows carry folder tabs; smaller page titles; a bin instead of × on event rows; a busier sample Inbox in the checks; sign-in re-cropped.
- **Fixed on the way:** clicks inside the hub re-drew the page (the page matched the tab handler); a cyan glow left in the routing slip.
- **Round 5 (from the round 4 review):** Events grid cards are folders whose tab names the document on top of the pile; phones keep both switches on one row; the lamp lights the room behind the paper; the phone sign-in no longer overlaps its logos; the Inbox verb is a chip; Budget Tracker groups Over budget / Within budget / No budget yet, with a spent bar per event; over navy the dock is a dimmer solid pale-blue bar. C (Budget Tracker, Profile, Templates and guides) stays a mockup for Sean's pick: `prototypes/directions-v2/c-screens.html`.
- **C revised:** the kit (`src/kit.css`, `prototypes/directions-v2/kit.html`), the drawer, desk and shelf rebuilt on it (`c-screens.html`, `?stress=1` for worst-case data), and the fit check (`scripts/fit-check.mjs`, in `npm run check`): zero hits on the kit and the mockups; the app's 555 hits are reported until it moves onto the kit.
- **C in the app:** Budget Tracker (the drawer, plus the Chapter sheet on the kit), Profile (the desk) and Templates and guides (the shelf) are rebuilt on `src/kit.css` and `src/screens.css`; long values wrap in growing fields; the fit check now fails on these three screens too (90 runs, 60 with worst-case data), and also catches form fields whose value is cut.

## December 21, 2026: final design polish (logo, Chapter sheet, documents from Budget Tracker)

- **Logo:** one file per logo in its own colours everywhere (`src/logo.js`); the AUF-ACM mark on a white plate, the AUF CCS mark on navy; no filters. `scripts/logo-check.mjs` runs before `vite build`; `npm run check` adds a per-screen logo check.
- **Chapter sheet:** a header band per event and four columns of receipts, with each receipt's Receipt Total; cards at phone width; no sideways scrolling at any width or at 200% zoom (fit check rule j). **Download as CSV** with the chapter's 13 columns.
- **Documents open directly:** Budget Tracker folders and the sheet's Open buttons open the budget request and the liquidation report in the document viewer; past approved budget requests open as stamped, read-only papers (in Events too); the dock keeps Copy as image, Download and Print after sending; "Back to Budget Tracker".
- **Drawer:** each folder's two document buttons sit below the floor; the folder's height stays its budget.
- Screenshots: `docs/history/ledger/polish-before-*.jpg` and `polish-after-*.jpg` (`scripts/polish-shots.mjs`).
- **Logo, revised:** no plates; two transparent files, `logo-on-dark.svg` (sidebar) and `logo-on-light.svg` (top bar, sign-in), built by `scripts/make-logo-svgs.py`; the collapsed sidebar crops the dark file to its ACM mark. The build check and `npm run check` fail on a background, border, shadow, outline or filter on a logo, any other logo file, or the sidebar logo under 4.5:1 against the pixels behind it. Screenshots: `docs/history/ledger/logo-before-*.jpg`, `logo-after-*.jpg` (`scripts/logo-shots.mjs`).
- **Backend feature list** for Sean to check before any backend work: `docs/backend/features.md` (53 features in sections A to J, each marked designed and tested, designed, or not designed; section K lists 10 things the hub does that the design does not cover). Nothing built. The letterhead stays the chapter's own image (decided).
- **Backend architecture for an outside reviewer:** `docs/backend/ARCHITECTURE-FOR-REVIEW.md` (15 sections; every claim labelled DESIGNED, TESTED or UNKNOWN). Re-ran the 79 schema checks on 2026-12-21 in a scratch PostgreSQL 16.15 (79 passed) and ran 11 extra probes, which found defects in the sketch (not changed): `snapshot()` readable across organizations, no separation of duties, an Adviser can grant themself any office, the frozen copy of a liquidation report omits receipts, and any member can read colleagues' drafts. Prices re-checked by web search. Nothing built.
