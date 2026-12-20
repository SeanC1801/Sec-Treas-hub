# Decisions already made

Kept from the officer handoff (Nov 20 to Dec 15, 2026) when it was removed. The task files it mentions (treasurer.md, secretary.md, timeline.md, rules.md) are in the git history; what was left open is in the README's "Ideas for later".

## Product and documents

- Two sides: Treasurer (Budget Requests, Liquidation Reports, Budget Tracker) and Secretary (Minutes, Certificates). By 2026-11-04.
- Documents print in Arial. Budget Request and Liquidation Report on Long bond (8.5 × 13 in). Minutes on Letter (8.5 × 11 in). Certificates on A4 landscape. By 2026-11-04.
- Approval chain: Draft → President (signs) → Adviser (notes) → CSC Treasurer (receives) → CSC (approves). The President and Adviser approve in the hub; the Treasurer records the CSC stages. By 2026-11-04.
- "Prepared by" prints the officer who prepared the document. 2026-11-04.
- A liquidation report is due the day after the event. A budget request's due date is set by hand per event. 2026-11-06.
- The design stays: sky background, paper cards, glass only on controls, Montserrat in the app, status always in words, no purple, 44 px tap targets. By 2026-11-04.

## Screens

- Home was removed. Events is the first page; each event's tool rows start or open its drafts. 2026-11-07.
- Events has a Grid view (default, remembered per person) and a List view. Grid cards open an event page with an optional background photo. 2026-11-07.
- The Budget Tracker follows the layout of the chapter's "Breakdown of Expenses" sheet and is for the Treasurer only. 2026-11-09.
- The draft sign-in's default profile is "Test Officer", so test printouts never carry a real officer's name. 2026-11-09.
- Receipts in the app are sample data, never the real purchases from the sheet. 2026-11-09.
- Event cards use a calm hover: a slightly deeper shadow and a 2 px lift, nothing more. 2026-11-09.
- The sidebar has no search; the Events search box is the one search (Ctrl or ⌘ K jumps to it). 2026-11-09.

## Backend

- (Earlier, before the AWS detour) The backend will use Supabase, with Google sign-in for @auf.edu.ph accounts. It is built only after both the Treasurer and Secretary sides are done. Sean designs the backend and its security. 2026-11 (before 2026-11-06).
- Until then, everything is saved in the browser of the device in use.

## Handoff

- Only Nico (Treasurer) and Ian (Secretary) work on the hub in this round. Their seniors validate: Alexis for Nico, Trizy for Ian. 2026-11-20.
- One branch per task and a pull request into `main`. Sean reviews and merges. 2026-11-20.
- The AI may create branches and pull `main`; it never commits, pushes or opens a pull request. The officer types those commands. 2026-11-20.
- After each pull request, the officer tells Sean in a pull request comment and a direct message, saying whether it is final. 2026-11-20.
- Template files go into the code only as blank copies, and only after asking Sean. 2026-11-20.
- Original deadline: everything, including the database and security, by Monday, November 30, 2026 (2026-11-20). Updated on 2026-11-24: Plan A or Plan B per person, and backend dates set by Sean after planning with the seniors.
- Progress is tracked in `PROGRESS.md` at the repo root. A GitHub Action rebuilds it on main hourly and after merges, reading main and every officer branch; officers never commit it. Commit messages stay plain. 2026-11-24 (replaces the commit-message rule of 2026-11-20).
- Each of Nico and Ian chooses once: Plan A (everything by Mon, Nov 30) or Plan B (soft deadline, before Dec 15). 2026-11-24.
- The seniors' suggestions (Nov 24) are tasks T5 to T9 (Nico) and S5 to S9 (Ian). Email to the President and access settings are built as screens now and connected to the backend later. 2026-11-24.
- Deploying to the whole campus is a long-term goal, not this round. The hub stays ACM-only for now. 2026-11-24.
- The repository stays public (the old receipts in git history and officer names are acceptable). Public means branch rules and checks are free. 2026-11-24.
- A task is finished only when Sean verifies it against the 8-point pass/fail rubric (`00_CORE/rubric.md`). Officers set "submitted"; only Sean sets "verified" or "returned". 2026-11-24.
- Every pull request into main must pass the harness check (`.github/workflows/harness-check.yml`), which runs from main so it cannot be bypassed. 2026-11-24.
- The soft deadline (Plan B) is before January 2027, with a final check on Wed, Dec 30, because some members are in a school sports event. Plan B due dates moved, and the review (T0, S0) is due Fri, Dec 4. 2026-11-30 (replaces "before Dec 15" of 2026-11-24).
- Plan A (by Nov 30) is removed: there is one deadline for everyone, before January 2027. 2026-11-30.
- The AWS design (Lambda, RDS or Aurora, S3, Cognito) was rejected as over-engineered. The backend is **Supabase, cloud-hosted (Singapore region)**: PostgreSQL, Supabase Auth with Google limited to @auf.edu.ph, row level security, private Storage, functions and triggers for the approval chain, locks and history. Sean's choice; to be confirmed with the seniors and the CCS admins before building. 2026-12-07 (see `02_CONTEXT/backend-proposal.md`).
- Not used: Next.js (the hub stays a Vite app), self-hosting Supabase, EC2, Convex, Firebase. 2026-12-07.
- Money is stored as whole centavos, never a floating-point number. Allotted, actual and excess are calculated by the database. Approved documents are locked; reopening needs a reason and raises the revision. Status changes only through one function, and the history is append-only. 2026-12-07.
- Pilot target: AUF-ACM only, with sign-in and budget requests saved in Supabase by December 31, 2026. Everything else follows in January. 2026-12-07.
- Due dates are not fixed in advance. Each person gives their start day, working days and hours a day; `npm run schedule` calculates the dates from short estimates (one day is about 4 hours, because Claude writes the code and checking is the slow part); the person approves; Sean's merge of the review puts the approved dates on main; PROGRESS.md reads due dates and the approval from main only. The last due date is Tue, Dec 29 and the final check is Wed, Dec 30. 2026-12-07 (replaces the fixed dates of 2026-11-30).
- No task can be submitted before the person's review (T0 or S0) with approved deadlines is merged. A due date can only move with a new approved schedule or a note in blocked.md. 2026-12-07.
- Every push counts as submitting: PROGRESS.md marks the tasks a push touches as "Submitted" on the push day, from any branch, without waiting for a pull request. Sean still verifies or returns each one against the rubric, and the harness check still guards pull requests and merges. 2026-12-08.
- Ian handed the Secretary side to Sean; Sean finishes it with Claude. 2026-12-10.
- Final minutes are locked until "Back to draft" (like an approved budget request). Certificate names always print in capitals. A Secretary always works as Secretary (no Treasurer switch); Treasurers keep the switch. 2026-12-10.
- Treasurer tasks T1, T2, T4, T5 and T6 are dropped. Nico skipped T1 and T4–T6 as minor issues, and T2 waits for the inbox he plans (he added Copy as image instead of Copy link). The officers test the prototype before more fixes. T0 and T3 count as submitted on Dec 8 through pull request #2. A new status, `dropped YYYY-MM-DD: <reason>`, is written only by Sean. 2026-12-10.
- Nico's side is finished: Sean marked T0, T3 and T7 to T13 verified (the inbox and the review screen, pull request #7), without a separate rubric pass. The officers test the prototype next, and the next step is the backend (Supabase). 2026-12-15.
- The Secretary's documents have an approval chain: Minutes and Certificates go to the AUF-ACM Chair only (no Adviser, no CSC); approval makes minutes final; printing works at every stage. The President is called the "AUF-ACM Chair" in the hub. 2026-12-15.
- Backend, version 2 (proposal to the CCS): Supabase (the seniors agreed over AWS), one project for every CCS organization with row level security; one documents table for all four kinds; approval chains stored as data so each organization can have its own; every send freezes a fingerprinted copy, approvals point at it, and approved documents carry a public verification code; the college office reads every organization and changes nothing. About US$25 a month in total. Production pilot for AUF-ACM aimed at mid-January (staging earlier). 2026-12-15.
- The officer handoff is finished. The harness (tasks, rules, skills, progress tracking, workflows) is removed; decisions, changelog and findings are kept in docs/history. Ideas set aside go in the README's "Ideas for later". 2026-12-15.
- Backend proposal 2.1: everything the platform includes is used before anything is added (outbox, pg_cron, Realtime, full-text search, Edge Functions for email, calendar and file deletion). No message broker, cache, search engine, API server or framework rewrite at this scale. AI receipt reading is an optional later phase, off by default, after the Data Protection Officer and a cost check. 2026-12-15.
- Jums' meeting ideas: build what works on the device now (Meeting mode: live or typed transcript, decisions, action items, speaker labels, editing, a rule-based draft, the Chair's approval). Audio upload, automatic speakers, AI summaries and AI-written minutes, and seminar mode wait for the backend, the Data Protection Officer and a cost check; they are in the README's Ideas for later. 2026-12-15.
- Statuses are drawn as the brief's pencil, ink and stamp marks everywhere. The Budget Tracker shows one view at a time. Meeting mode transcribes recordings and labels speakers on the device with open-source Hugging Face models; nothing is uploaded. An on-device summary is not shipped until a model passes the grounding check. 2026-12-15.
- Stage 1 of the redesign (Events, the Inbox, one document and the finished-document moment) follows Direction 1, "The brief, kept": the locked brief to the letter, with no new colour or font. Directions 2 and 3 stay as mockups in `prototypes/directions/`. Stage 2 waits for Sean. 2026-12-20.
- The event alert lines are removed: "Budget request never sent", "Liquidation report was due …" and "Budget request was due …". Due dates are still shown plainly ("due Dec 3"). Nothing stored existed only for them; they were worked out from dates. 2026-12-20.
- "Needs you" becomes "Waiting on you": it lists only events with a document waiting on the person looking, and is hidden when nothing is. 2026-12-20.
- Events are one ledger sheet (a column per document) instead of photo cards; the grid/list view switch is gone. The Inbox is one sheet; empty groups are left out instead of drawn. 2026-12-20.
- The stamp means approved: it appears only on approved paper, dated the day of approval, and the first look after approval is the finished moment (the stamp lands once). Sending shows no stamp; the paper lifts and the status reads "Sent". 2026-12-20.
- Motion: only transform and opacity; tokens 100 / 180 / 320 / 380 ms, ease-out only; reduced motion (Profile or the device) turns movement into a 150 ms fade. The dock's budget meter and the counting total were removed. 2026-12-20.
- Sound: off by default, four generated sounds (ink, send, approve, error), each with a visual twin, set in Profile with a volume. Nothing plays before a tap, when off, or when the tab is hidden. 2026-12-20.
- Two skills from sickn33/agentic-awesome-skills were installed at user scope after reading them (anti-ui-slop, accessible-animation; MIT). Not installed: tastegate (needs Playwright and a browser download; scripts/hub-check.mjs does the same with no dependency) and the sound-library skills (sfxmint, soundza: downloads and API keys; the hub's sounds are generated locally). 2026-12-20.
- Stage 2 of the redesign (every remaining screen) follows Direction 1 as well: ruled headings instead of coloured bands, people as rows instead of cards, the Budget Tracker's percentages dropped (the words and a thin rule carry it), the event page's header no longer repeats the statuses its timeline lists, and every text button is 44 px. Approved minutes and certificates get the stamp in their note, and it lands once on the Secretary's first look. The review screen makes everything behind it unreachable while open. 2026-12-20.
- The Budget Tracker's per-event bars are removed (DESIGN_BRIEF §10.7: they repeated the words "₱29.00 left · ₱1,971.00 of ₱2,000.00"). Over-budget stays amber, with words. 2026-12-20.
- No key is disabled: a key that can't act yet says what to do first (DESIGN_BRIEF §8.6). 2026-12-20.

