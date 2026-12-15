# SecTreas Hub backend: a proposal for the College of Computer Studies

Schema: [supabase/schema-sketch.sql](supabase/schema-sketch.sql). Tests: [supabase/schema-tests.sql](supabase/schema-tests.sql). Decisions: [../history/decisions.md](../history/decisions.md).

Version 2.1, December 15, 2026. Prepared by Sean Caling (AUF-ACM Student Chapter) with Claude. Supabase was chosen over AWS with the seniors' agreement. This version adds:
- how each part of the platform gets used
- what is deliberately left out
- the front-end architecture

## In one minute

- **What it is.** The SecTreas Hub already lets a Treasurer and a Secretary prepare budget requests, liquidation reports, minutes and certificates in the chapter's exact format, send them to the AUF-ACM Chair and the Adviser, and track every one. Today it saves everything on one device. This backend saves it in one secure place, for every officer, every organization, and every year.
- **The idea in one line.** **The database is the system**:
  - Rules, approvals, history, reminders, search, the job queue and the statistics all live inside one managed PostgreSQL.
  - The website is a thin, fast client.
  - Tiny functions only do what a database cannot: send email, serve a calendar file, delete files.
- **What it runs on.** [Supabase](https://supabase.com) in its Singapore region, plus a free static web host. No servers for students or the college to look after.
- **What it costs.** About **US$25 a month (roughly ₱1,500)** for **all** CCS organizations together.
- **Why it can be trusted with money and approvals.**
  - The database itself enforces who may see and do what.
  - Every approval is tied to an exact, unchangeable copy of the document.
  - Every approved document carries a code anyone can check online.
- **Proof so far.** The full design runs on PostgreSQL 16 and passes **79 automated checks**.
  - It covers the approval chains, the review with changes, the locks, the money totals and who sees what.
  - It also covers the email queue with retries, conflicting saves, search, reminders, the purge of personal files, approval statistics, the calendar feed and the public verification.

## 1. What the college and the organizations get

| For | What changes |
|---|---|
| Treasurers and Secretaries | Documents saved for the whole organization, on any device, even with weak campus Wi-Fi. Sent for approval with one tap. They see where each one is. Returned work is fixed, not retyped. Deadlines appear in their Google Calendar. |
| The AUF-ACM Chair, Advisers | One Inbox, an email when it is their turn, and the paper itself to correct in red and green, then approve or send back. |
| The next year's officers | Every past document, approval and total, searchable. A term ends on a date and access stops by itself. |
| The college office (CCS dean, student affairs) | Read-only oversight of every organization: budgets against spending, and **how long each approval step takes**, so bottlenecks show as numbers. |
| Anyone holding a printout | A verification code (and QR) on every approved document, checked on a public page. |
| Other CCS organizations | The same hub, with their own letterhead, signatories and approval chain, set up as data. No new version of the app. |

## 2. Requirements this design is held to

1. **Accounting-grade money.**
   - Exact centavos.
   - Totals calculated by the database.
   - Approved amounts locked.
2. **Approvals that mean something.**
   - Only the right person acts.
   - Every move is recorded permanently.
   - An approval points at exactly what was approved.
3. **One system for many organizations.** Strict separation, with read-only oversight for the college.
4. **Privacy by design** under the Data Privacy Act of 2012.
   - Personal data has limited access and a delete date.
   - The data is stored in a nearby region.
5. **Nothing lost, nothing done twice.** Emails, reminders and clean-ups are queued in the same step as the change that caused them, and retried until done.
6. **Nothing to babysit.**
   - Managed services.
   - Automatic backups.
   - Reviewed, tested deployments.
7. **Cheap, predictable, portable.**
   - One small bill.
   - Standard PostgreSQL.
   - No lock-in we cannot leave.
8. **Fast on a phone on campus Wi-Fi.** Small first load, works with a weak connection, nothing lost if the connection drops.
9. **Simple enough for students and college IT to take over.** The rules are in SQL, with tests next to them.

## 3. The architecture

```mermaid
flowchart LR
  subgraph Phone["Officer's phone or laptop: installable app (PWA)"]
    UI["Screens<br/>(the current hub)"]
    DL["Data layer<br/>cache, offline outbox,<br/>conflict check"]
    RN["Document renderers<br/>(one per kind: screen, print, PDF, verify)"]
    UI --- DL
    UI --- RN
  end
  DL -->|sign in: Google, @auf.edu.ph| AUTH["Supabase Auth<br/>+ domain hook"]
  DL -->|reads, act() for every move| DB
  DL -->|resumable uploads, signed links| ST[("Storage<br/>private")]
  RT["Realtime<br/>my notifications,<br/>who is viewing"] --> DL
  subgraph DB["Supabase PostgreSQL: the system"]
    T[("tables + row level security")]
    F["act(): the only way a document moves"]
    O[("outbox: jobs queued in the same transaction")]
    V["views: Inbox, Budget Tracker, turnaround"]
    S["search: full text"]
    C["pg_cron: worker every minute,<br/>reminders 7:00, purge 2:00"]
  end
  DB --> RT
  C -->|claim jobs| EF["Edge Functions<br/>email, calendar .ics,<br/>file purge, export"]
  EF --> MAIL["Resend<br/>(email)"]
  EF --> ST
  CAL["Google Calendar"] -->|private .ics link| EF
  PUB["Public verify page<br/>(QR on the printout)"] -->|verify_document(code)| DB
  GH["GitHub: migrations, 79+ checks,<br/>end-to-end tests, nightly backup"] --> DB
  HOST["Static host<br/>Cloudflare Pages or Vercel"] -->|app files| Phone
```

| Part | Choice | Why |
|---|---|---|
| Database | **Supabase PostgreSQL**, **one project for all organizations**, region **Singapore** | Transactions, exact money, constraints, views and functions, in the closest region. Standard PostgreSQL, so `pg_dump` takes everything elsewhere. |
| Sign-in | **Supabase Auth with Google**, `@auf.edu.ph` only, enforced by a server hook | University accounts and no passwords to store. Admins use two-factor sign-in. |
| Rules | **Row level security on every table**; **`act()`** for every move of a document; approval chains as **data** | The website cannot skip a rule. A new organization, or a different chain, takes a row, not a programmer. |
| Background work | **A transactional outbox inside the database**, worked by **pg_cron** plus **Edge Functions** | A job (an email, a clean-up) is saved in the same step as the change, so it is never lost and never sent twice. Failed jobs retry with growing waits. |
| Files | **Storage**, private, paths by organization and document, signed links that expire in minutes, **resumable uploads**, **image transformations** for thumbnails | Receipts upload reliably from phones, previews are small, and personal files are never public. |
| Live updates | **Realtime**: each person's notifications, and who else is viewing a document (presence) | The Inbox badge updates by itself, and "Nico is editing this" prevents clashes before they happen. |
| Email | **Resend**, called by an Edge Function | The free tier (100 a day) covers the college. The database decides who to tell; the function only delivers. |
| Calendar | **A private .ics link per officer**, served by an Edge Function | Events and due dates appear in Google Calendar. The link stops working when the term ends. |
| Search | **PostgreSQL full-text search** | Find any document from any year in milliseconds. A separate search service is not needed at this size. |
| Statistics | **Views over the history** (`v_turnaround`, `v_budget_vs_actual`) | Approval bottlenecks and spending come from data the system already keeps. |
| Hosting | **Cloudflare Pages** (free, unlimited bandwidth) or **Vercel** (Meeting mode's 27 MB speech engine file is over Cloudflare's 25 MiB per-file cap; load it from a CDN there) | A static site. Vercel's free plan is for non-commercial personal use, so the college should confirm it. |
| Delivery | **GitHub**: migrations, database checks and end-to-end tests on every pull request; reviewed deploys | Every change is reviewed, tested and reversible. |

## 4. Using the whole platform, not just the tables

Each job below runs on something the US$25 plan already includes. **No extra service, server or bill.**

| Need | Where it runs | How |
|---|---|---|
| Who may do what | Database (row level security, grants) | Tested for every role, an outsider, last year's officer, the college office and a signed-out visitor |
| Moving a document | Database function `act()` | Submit, approve, approve with changes, confirm, return, unsend, reopen, hand over |
| Proof of what was approved | Database (`document_versions`, SHA-256) | Frozen copies; the approval points at one; the printout's code checks it |
| Inbox | Database view `v_inbox` and Realtime | Always correct, because it is worked out from the documents themselves |
| Email that never gets lost | Database outbox, pg_cron, Edge Function | Queued in the same transaction; claimed with `SKIP LOCKED`; retried after 2, 4, 8 and 16 minutes, then left for a person to check |
| Two people saving at once | Database (`lock_version`) | A save made on an old copy changes nothing, and the app says "someone saved first" and shows the newer copy |
| Reminders | pg_cron, every morning (`send_due_reminders`) | Budget due in 2 days and not sent; liquidation due the day after the event. Only current officers, once a day. |
| Deleting personal data on time | pg_cron, nightly (`purge_expired_files`) plus an Edge Function that deletes the files | Winners' IDs disappear after their delete date, which keeps the hub within the Data Privacy Act |
| Search across years | Database full-text index | Within the person's own organizations only |
| Where approvals get stuck | Database view `v_turnaround` | The median hours per step, per organization and kind, for the college office |
| Calendar | Edge Function and `calendar_feed()` | A private subscribe link per officer |
| Public verification | Database function `verify_document()` and a tiny public page | Organization, document, approval date, fingerprint |
| Hand-over and data requests | Edge Function (export) | An organization's records as a file, for a new adviser or a data subject's request |
| Backups | Supabase daily backups plus a nightly GitHub Action `pg_dump` | A practiced restore each term |
| *Later, optional:* reading receipts | Edge Function calling an AI model | Reads store, date and items from a photo for the Treasurer to check (see section 9) |

## 5. What we deliberately leave out, and why

A good design is also what it refuses. At this scale (hundreds of people, thousands of documents a year), each of these would add cost and things that can break, and nothing in return.

| Not used | Why not |
|---|---|
| AWS, or a set of microservices | Many parts to secure and pay for. One database with functions does the same job with fewer failure points. |
| A message broker (Kafka, RabbitMQ, SQS) | The outbox table, `SKIP LOCKED` and pg_cron give reliable, retried jobs inside the same transaction. Supabase Queues (pgmq) is there if volume ever grows. |
| A cache (Redis) | The whole working set fits in the database's memory, and the views are fast at this size. |
| A search engine (Elasticsearch, Algolia) | PostgreSQL full-text search is enough, and it respects row level security automatically. |
| GraphQL, or a custom API server | Supabase's REST API plus `act()` cover every screen. There is no API server to host. |
| Server-side PDF rendering (headless Chrome) | The browser already makes exact PDFs. The approved copy is stored as data, and the same renderer redraws it anywhere. |
| One project per organization | It would cost US$10 a month more per organization, and the college couldn't see across them. Row level security is the standard way to separate them. |
| A rewrite in React or Next.js | The hub works and is fast. The improvements in section 7 need no framework. |
| Firebase, Convex | Not SQL. Money reports and history would be harder, and more locked in. |

## 6. The data model

| Table | What it holds | The rule it enforces |
|---|---|---|
| `organizations` | Each CCS organization, with its letterhead and signatories as settings | Everything belongs to one |
| `memberships` | Office (Treasurer, Secretary, Chair, Adviser, officer, org admin), term dates, private calendar link | Access ends at the term's end, by itself |
| `college_admins` | The college office's people | They read everything and change nothing |
| `workflow_steps` | The approval chains | A document moves only along its chain |
| `events` | Activities, dates, venue, budget due date, academic year | |
| `documents` | Every document, any kind: step, owner, revision, verification code, save counter, search index | Its step changes only through `act()` |
| `document_versions` | A frozen copy at each send, and each reviewer's corrected copy, with SHA-256 | Can never change |
| `document_events` | Every move: who, when, which copy, on whose behalf, credited to whom | Append-only, even for the owner |
| `reviews` | Marks (replace, comment, remove) and the corrected copy | The owner confirms only that exact copy |
| `budget_lines`, `receipts`, `receipt_items` | Money in centavos; item totals calculated | Locked once sent |
| `certificate_recipients` | One row per name | A repeated name is refused, whatever the capitals or spacing |
| `files` | Private files, and whether they are personal data | Personal files need a delete date |
| `notifications` | Your turn, returned, confirm changes, approved, budget due, liquidation due | Private to each person |
| `outbox` | Jobs: email, archive, digest | Only the server's workers can touch it |
| Views | `v_inbox`, `v_budget_vs_actual`, `v_turnaround` | Calculated, so they never disagree with the data |

## 7. The front end: the same app, made solid for real use

The hub's screens stay. What changes is underneath them.

| Change | Why it matters | How |
|---|---|---|
| **One data layer** (`src/data/`) | Today, 17 places in 6 modules save to the device directly. | Screens call `store.load`, `store.save` and `store.act`. One implementation keeps the device storage (for demos and offline); the other uses Supabase. Modules switch one at a time, so nothing breaks at once. |
| **Renderers that draw a document from its data** (`src/render/`) | Today the paper is drawn from the editor's state. | Each kind gets one function, from document data to paper. The editor's preview, the review screen, Print and PDF, and the public verify page all use it. An approved document can be redrawn exactly, years later, from its frozen copy. |
| **Installable and offline-tolerant (PWA)** | Campus Wi-Fi drops; officers use phones. | A web manifest and a service worker cache the app. Saves made offline wait in an outbox on the device and sync when the connection returns. A save on an old copy is caught by `lock_version`, and the app shows both versions. |
| **Live, and no clashes** | Two Treasurers, one draft. | A Realtime subscription to my notifications updates the Inbox badge and shows a short message ("Lauren approved your minutes"). Presence on an open document shows "Nico is editing this". |
| **Smaller first load** | The whole app loads as one file today. | Minutes, Certificates, the Treasurer flows and the PDF code load only when opened (dynamic `import()`). |
| **Uploads that survive a bad connection** | Receipt photos from phones. | Photos shrink in the browser to about 300 KB, then upload resumably to a signed link with a progress bar. Thumbnails come from Storage's image transformations. |
| **QR verification on prints** | Paper leaves the system. | Approved documents print a small QR code and the code, linking to the public verify page. |
| **Safety nets for student developers** | People rotate every year. | Type-checked JavaScript (`// @ts-check` with database types generated by Supabase), a linter, and end-to-end tests in a real browser that replay each chain as every role on every pull request. These are the flows tested by hand during the draft. |
| **Security headers** | Defense in depth. | A Content Security Policy that allows only the hub, Supabase and the fonts. The service key never reaches the browser. |

## 8. Who can do what

| | Treasurer | Secretary | AUF-ACM Chair | Adviser | Officer | Org admin | College office | Another organization | Signed out |
|---|---|---|---|---|---|---|---|---|---|
| Read the organization's documents | Yes | Yes | Yes | Yes | Yes | Yes | Yes (read-only) | No | No |
| Write budget requests and liquidation reports | Own, while draft | No | No | No | No | No | No | No | No |
| Write minutes and certificates | No | Own, while draft | No | No | No | No | No | No | No |
| Take a step in the chain | Submit, record the CSC | Submit | Sign or approve | Note | No | No | No | No | No |
| See winners' IDs | Yes | No | Yes | Yes | No | No | No | No | No |
| Manage offices and terms | No | No | No | Yes | No | Yes | No | No | No |
| Reopen or hand over a document | Own | Own | No | No | No | Yes | No | No | No |
| See approval statistics | Own organization | Own organization | Own organization | Own organization | Own organization | Own organization | Every organization | No | No |
| Check a verification code | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes |

**The default chains**, stored as rows:

| Document | Step 1 | Step 2 | Step 3 | Step 4 |
|---|---|---|---|---|
| Budget Request, Liquidation Report | Treasurer submits | AUF-ACM Chair signs | Adviser notes | Treasurer records the CSC's approval |
| Minutes, Certificates | Secretary submits | AUF-ACM Chair approves | | |

**Who must sign again after changes.** If the first signer approves with changes, the owner's confirmation counts as that signer's approval. If a later signer changes the document, the earlier signers haven't seen the new version, so it goes back to the Chair.

## 9. Security and privacy

1. Row level security and explicit grants on every table.
   - The step, the copies and the codes can't be written directly; only `act()` changes them.
   - The server's job functions can't be called from the website.
2. History and frozen copies refuse every change, even from the database owner.
3. Offices expire with their term, and so do reminders, notifications, calendar links and handovers. The tests caught a version that still notified last year's Treasurer.
4. Personal files are visible to the Treasurer and signers only. They need a delete date and are purged nightly.
5. Officers can't read each other's calendar links.
6. The Supabase organization belongs to the college, with two or more admins using two-factor sign-in. Development and production are separate projects, and the service key stays on the server.
7. Sign-in is limited to `@auf.edu.ph` on the server, and an outside account is tested against it.
8. Supabase's Security Advisor and the full checks run on staging before every release.
9. Data Privacy Act of 2012:
   - The college's Data Protection Officer reviews the setup.
   - A privacy notice is shown at first sign-in.
   - Collect only what the documents need.
   - Breaches are reported to the National Privacy Commission within 72 hours.
   - Proposed retention: financial records 5 years; winners' IDs until the liquidation is approved plus 6 months.
10. **AI receipt reading (optional, later).** If the college wants it, an Edge Function sends a receipt photo to an AI model, which fills in the store, date and items for the Treasurer to check. It only starts after the Data Protection Officer agrees, a cost per receipt is checked, and each organization opts in. It is off by default.

## 10. Operations

| Area | Plan |
|---|---|
| Environments | Local (the Supabase CLI in Docker), **staging** for officers to test, **production** for real data. |
| Changes | Migrations in the repository. Pull requests run the database checks and the browser tests. A merge deploys to staging, and production deploys after an admin approves. |
| Scheduled jobs (pg_cron) | Every minute: the email worker. 7:00 Manila time: reminders. 2:00: purge expired personal files. Weekly: an Adviser digest, if wanted. |
| Backups | Supabase daily backups (7 days), plus an encrypted nightly `pg_dump` to storage only the college admins reach. A restore drill before launch and once a term. |
| Monitoring | Supabase logs, query performance and Security Advisor; the spend cap stays on. The outbox shows any job that failed 5 times. |
| Moving today's data | On first sign-in, the hub offers to move that device's drafts into the organization. |
| Hand-over | Offices change through memberships; the college owns the project, repository and domain. |

## 11. Cost

Checked December 15, 2026. Prices change, so check again before the budget request.

| Item | Monthly | Notes |
|---|---|---|
| Supabase Pro, one project for all organizations | **US$25** | Includes a Micro instance's compute credit, an 8 GB database, file storage, 250 GB transfer and 100,000 monthly users. The spend cap is on by default. Realtime, Edge Functions, pg_cron, Storage and Auth are all included. [Pricing](https://supabase.com/pricing), [compute](https://supabase.com/docs/guides/platform/manage-your-usage/compute) |
| Email (Resend free) | US$0 | 100 a day, 3,000 a month. [Limits](https://resend.com/docs/knowledge-base/account-quotas-and-limits) |
| Hosting (Cloudflare Pages free) | US$0 | Unlimited bandwidth. [Limits](https://developers.cloudflare.com/pages/platform/limits). Or Vercel Pro at US$20 a month if the college prefers Vercel. |
| AI receipt reading | US$0 now | Optional and later; the cost is to be checked before anyone opts in |
| **Total** | **About US$25 (roughly ₱1,500)** | For every CCS organization together |

**Expected size.** Ten organizations with 15 officers each is 150 people, and about 1,600 documents a year. Shrunk receipt photos come to about 2 to 3 GB a year. That is years of room on the plan.

## 12. What it does not do

- It is not the university's accounting system of record. The hub records the CSC's decision.
- No payments, bank details or grades.
- CSC officers don't sign in the hub (they could later).

## 13. Risks

| Risk | Handling |
|---|---|
| A wrong policy exposes data | A test per role and an outsider for every table, two reviewers per policy, and the Security Advisor before each release |
| The real project differs from the local tests | We run the same checks on staging, with separate tests for the domain hook, Storage and Realtime |
| Dependence on one vendor | Plain PostgreSQL, nightly dumps, and a data layer that could point elsewhere |
| The region can't be changed later | Singapore, chosen with the Data Protection Officer |
| Students graduate | The college owns the accounts; the rules and tests live with the code |
| Time (holidays) | Staging first, then a small pilot, then growth |

## 14. The plan

| When | Build | Done when |
|---|---|---|
| Dec 16 to 22 | The college creates the Supabase organization. Staging in Singapore; the sketch turned into migrations; checks running in GitHub; Google sign-in and the domain hook. | 79+ checks pass on staging; an outside account is refused |
| Dec 23 to Jan 4 (holidays, lighter) | The data layer and renderers; Treasurer documents on Supabase with the Inbox and review | A budget request goes end to end on staging |
| Jan 5 to 17 | Minutes and certificates; Storage; the email worker; Realtime; moving each device's drafts | The AUF-ACM pilot runs on production |
| Jan 18 to 31 | The PWA and offline outbox; the verify page and QR; calendar links; the college view; the restore drill; the Data Protection Officer's review | The security checklist passes with the college |
| February | A second organization, then the rest of the CCS | Each set up as data |
| Later | Optional AI receipt reading, if approved | |

## 15. Decisions needed from the college

1. Who owns the Supabase organization and the domain, and who are the two or more admins?
2. Is about US$25 a month approved, and from which budget?
3. Does the Data Protection Officer agree to the Singapore region and the retention periods?
4. Which hosting: Cloudflare Pages (free), or Vercel?
5. Who sets the offices for each organization: the Adviser, an org admin, or the college office?
6. Should the college office have read-only access to every organization, including approval statistics?
7. Which organizations join after AUF-ACM, and when?
8. Is AI receipt reading of interest later?

## 16. How it was tested

[supabase/schema-tests.sql](supabase/schema-tests.sql) loads the sketch into a scratch PostgreSQL 16, with a stand-in for Supabase's sign-in. It then walks made-up officers through every chain. **79 of 79 checks pass** (December 15, 2026). By area:
- **Treasurer chain:**
  - totals, refused amounts and duplicates
  - no hand-written steps
  - the frozen copy and locks
  - order of turns
  - approve with changes, then confirm
  - a later signer's changes sending it back to the Chair
  - recording the CSC
- **Verification and history:**
  - the code and fingerprint
  - permanent history and copies
  - reopening with a reason
  - handover
- **Minutes and Certificates:**
  - the Chair-only chain
  - the corrected copy becoming the approved copy
  - repeated names refused
  - returning and resending
- **Who sees what:**
  - other organizations, last year's officer and the college office
  - private notifications
  - personal files
- **Custom chains:** an organization's own chain, alongside the default.
- **The platform pieces:**
  - one email job per notification
  - jobs not taken twice
  - retries with waits
  - no outbox access from the website
  - a save on an old copy refused
  - search within one's own organizations
  - reminders to current Treasurers only, once a day
  - purging after the delete date
  - approval statistics
  - private calendar links that stop with the term

To run it, from the `supabase/` folder:
1. `createdb hub_test`
2. `psql -v ON_ERROR_STOP=1 -q -d hub_test -f schema-tests.sql`

Use a scratch database only.

**Not tested yet:**
- a real Supabase project
- Google sign-in and the domain hook
- Storage policies
- Realtime
- the Edge Functions
- load

These are the first week's work on staging.

## Sources

- Supabase: [pricing](https://supabase.com/pricing), [compute usage](https://supabase.com/docs/guides/platform/manage-your-usage/compute), [billing](https://supabase.com/docs/guides/platform/billing-on-supabase), [backups](https://supabase.com/docs/guides/platform/backups), [auth hooks](https://supabase.com/docs/guides/auth/auth-hooks), [regions](https://supabase.com/docs/guides/platform/regions)
- Resend: [account quotas and limits](https://resend.com/docs/knowledge-base/account-quotas-and-limits)
- Cloudflare Pages: [limits](https://developers.cloudflare.com/pages/platform/limits)
- Vercel: [Hobby plan](https://vercel.com/docs/plans/hobby), [pricing](https://vercel.com/pricing)
- Philippine Data Privacy Act of 2012 (Republic Act 10173)
