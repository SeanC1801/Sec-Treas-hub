# Changelog: from the first build to now

Kept from the officer handoff (Nov 20 to Dec 15, 2026) when it was removed. The task files it mentions (treasurer.md, secretary.md, timeline.md, rules.md) are in the git history; what was left open is in the README's "Ideas for later".

How to check any entry yourself: `git show <commit> --stat`.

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
