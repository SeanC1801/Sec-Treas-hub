# Backend design: Supabase (cloud-hosted), for the College of Computer Studies

Router: [agents.md](../00_CORE/agents.md). Timeline: [timeline.md](../01_SPECS/timeline.md). Decisions: [decisions.md](../03_TRACKING/decisions.md). Schema: [supabase/schema-sketch.sql](supabase/schema-sketch.sql). Tests: [supabase/schema-tests.sql](supabase/schema-tests.sql).

Status: **Sean's choice as of December 7, 2026. To be confirmed with the seniors and the CCS admins before anything is built.** This replaces the November 24 proposal. The AWS draft ([backend-draft-aws.md](backend-draft-aws.md)) was rejected as over-engineered.

## What we are building the backend for

- Used by the College of Computer Studies and its non-mandated organizations, with records kept for years.
- Runs in the cloud (serverless or managed). No servers for the students or the admins to look after.
- Cheap and predictable; the college plans to pay for long-term use, so a small monthly cost is fine.
- Easy to debug and easy for admins to take over.
- Safe: the data and who can reach it are both protected.
- Fits the seniors' suggestions: email to the President, access per officer, a status history, handing documents over ([treasurer.md](../01_SPECS/treasurer.md) T5 to T9, [secretary.md](../01_SPECS/secretary.md) S5 to S9).
- Accounting-grade: the Treasurer's budget, liquidation and tracker numbers must always add up.

## What we will use, and why

```mermaid
flowchart LR
  U[Officer's phone or laptop] --> W[Hub website<br/>Vite app, as now]
  W -->|supabase-js| A[Supabase Auth<br/>Google, @auf.edu.ph]
  W -->|supabase-js| P[(Supabase PostgreSQL<br/>tables, security rules,<br/>functions and triggers)]
  W -->|signed links| S[(Supabase Storage<br/>private files)]
  P -.-> E[Edge Function<br/>approval email]
  G[GitHub Action] -.->|keep-alive, nightly backup| P
```

| Part | What we use | Why |
|---|---|---|
| Database | **Supabase PostgreSQL**, cloud-hosted, region Singapore | SQL with transactions, exact money types, constraints and views. Standard PostgreSQL, so the data can leave with `pg_dump` and the admins already know SQL. |
| Sign-in | **Supabase Auth with Google**, limited to @auf.edu.ph | Built in. A before-user-created hook can refuse other domains. No passwords to handle. |
| Who can see and edit what | **Row level security** plus a `memberships` table | The database itself enforces organization and role, so a mistake in the website cannot leak another organization's data. |
| Business rules | **PostgreSQL functions and triggers**: the approval chain, locks, history, copy-last-year | Rules live where the data lives. The website cannot skip them. |
| Files | **Supabase Storage**, private bucket, short-lived links | Receipt photos, winner IDs, exported PDFs. |
| Email to the President | **An Edge Function plus an email provider**, or a Google Apps Script on the organization's Gmail. Not chosen yet. | Supabase does not send custom app emails on its own. The free limits of the providers are not checked. |
| Scheduled work | **pg_cron** in the database for reminders (confirm it is enabled), and a **GitHub Action** (already used) for the weekly keep-alive and a nightly backup dump | Free, and the admins can see both. |
| Website | **The current Vite app, with the `supabase-js` library**. Hosting is still open (see questions). | No rewrite. |
| PDF and Word downloads | **In the browser** (tasks T3 and S3) | Needs no server. |

Not used, and why:

| Option | Why not |
|---|---|
| AWS (Lambda, RDS, S3, Cognito) | Rejected as over-engineered for this size. Many parts, a longer learning path, and a free plan that ends. See [backend-draft-aws.md](backend-draft-aws.md). |
| EC2 | A server the admins must patch, secure and back up. No benefit here. |
| Next.js | The hub is a Vite app that works. A rewrite adds risk and no new feature. |
| Self-hosting Supabase | Many containers for the admins to run. Cloud-hosted is simpler. The exit path stays open because it is plain PostgreSQL. |
| Convex | Good transactions, but no SQL, the most lock-in, and reports are harder. |
| Firebase | NoSQL; weak for accounting reports and history. |

## Is this a good design? An honest view

Strengths:

- It matches the Treasurer's real needs: exact money, totals the database calculates, approved amounts that cannot change, and a history nobody can edit.
- It is the smallest design that meets the requirements: one platform for the database, sign-in and files.
- It is portable and understandable by admins who know SQL.
- The schema sketch passes 54 checks on a local PostgreSQL 16 (see "How it was tested").

Risks, and how to handle each:

1. **Security lives in the policies.** In this design the browser talks to the database directly, so a wrong row level security policy or grant could expose data. Keep the 54 checks, add one test per new table, have two admins review every policy, and test as every role before launch. Never put the service key in the website or the repository.
2. **The free plan is a trap for long-term use.** It has [no automatic backups and pauses after a week without use](https://supabase.com/kb/faqs/platform/free-plan-backups). Plan for Pro from production, and keep a nightly dump as a second copy.
3. **Rules not in the database can be bypassed.** Anything that matters (who may approve, what is locked, the history) must be a function, trigger or policy, not website code.
4. **Vendor dependence.** Mitigated by plain PostgreSQL and a practiced restore.
5. **The region cannot be changed after the project is created.** Choose Singapore (`ap-southeast-1`) deliberately, and check the data protection officer first.
6. **The Google domain restriction must be tested.** The before-user-created hook only runs for new accounts, so also gate existing accounts with the custom access token hook, and check that Google sign-ups are handled the way the docs describe.
7. **The cost is not final.** See the next section.
8. **Time.** Aim for a pilot for AUF-ACM only by December 31. The rest follows in January.

## Money and accounting rules

- Money is stored as whole centavos (`bigint`), never a floating-point number. Display it as pesos in the website.
- A receipt item's total is calculated by the database from units and unit price, rounded to the nearest centavo.
- Allotted, actual and excess (deficit) are calculated in a view, not typed in. The tracker and the liquidation report can never disagree.
- Every row has an organization and an academic year.
- Nothing is hard-deleted. Records are archived.
- Once a document is sent, its amounts are locked. To change an approved document, the Treasurer reopens it with a reason; it goes back to Draft, its revision goes up, and the history records it. This is how senior suggestion T6 ("editable") works with approval.

## The data model

Full SQL: [supabase/schema-sketch.sql](supabase/schema-sketch.sql).

| Table | Holds |
|---|---|
| `organizations` | Each CCS organization (AUF-ACM first) |
| `memberships` | Who belongs to which organization, in which role (treasurer, secretary, core officer, president, adviser, admin), and whether their access is on (task S8) |
| `events` | Activities, dates, venue, budget due date, academic year |
| `budget_requests` and `budget_lines` | The request and its lines in centavos, status, revision, Google Drive link (task T5) |
| `liquidation_reports`, `receipts`, `receipt_items` | The report, each receipt, each purchased item linked to a budget line, with the calculated total |
| `files` | Which private file belongs to which record |
| `status_events` | Append-only history of every status change: who, when, from, to, note (tasks T9 and S9) |
| `v_budget_vs_actual` (view) | Allotted, actual and excess for each request: the Budget Tracker's numbers |

Not modeled yet: minutes and certificate batches (same pattern, `org_id` on every row), and handing a document to another officer (S9; needs an owner column and a handover function).

## How the key rules work

- **The approval chain:** one function, `advance_status`, is the only way to change a status. It checks the signed-in person's role for each move: the Treasurer sends, the President signs, the Adviser notes, the Treasurer records the CSC's approval. Anyone else is refused, and every move is written to the history. Nobody, not even the Treasurer, can set a status by hand.
- **Locks:** triggers refuse edits to budget lines and receipt items once the document leaves Draft or Returned.
- **History:** `status_events` has no update or delete rights, and a trigger refuses changes even from the table's owner.
- **Copy last year:** `clone_budget_request` copies a past request and its lines into a new draft for a new event, under the caller's own permissions.
- **Isolation:** every table checks organization membership. An outsider sees no rows, and cannot create or copy anything in another organization.

## How it was tested

The sketch was run on a local PostgreSQL 16 with a stand-in for Supabase's sign-in. The 54 checks cover:

- the Code in the Dark sample figures (₱2,000.00 allotted, ₱1,971.00 actual, ₱29.00 excess) calculated by the database,
- negative amounts, zero units and a second request for the same event all refused,
- a Google Drive link accepted and other links refused,
- status cannot be written by hand, and each role can make only its own move,
- locks after sending and approval, and reopening with a reason and a revision,
- history that cannot be changed, even by the owner,
- an outsider, the Secretary, a visitor who is not signed in, and a user with no membership all blocked as expected,
- cloning a past budget.

Run them yourself from the `supabase/` folder: `createdb hub_test`, then `psql -v ON_ERROR_STOP=1 -q -d hub_test -f schema-tests.sql`. They run on a local scratch database only.

**Not tested yet:** a real Supabase project (its default grants and extensions differ), Google sign-in, the domain hook, Storage, email, and load.

## Security checklist for the real project

1. The Supabase organization belongs to the college's admins (at least two), not a personal account.
2. Separate development and production projects.
3. Row level security on every table, and explicit grants (as in the sketch).
4. Sign-in only for @auf.edu.ph, using the before-user-created hook and the custom access token hook; test both.
5. The service key never leaves the server side. The website uses only the public key.
6. A private Storage bucket, with short-lived links and only the needed policies.
7. Backups: Pro daily backups, a nightly dump to a place only admins reach, and a practiced restore before launch.
8. Test every role, a user from another organization, and a signed-out visitor, on the real project.
9. Student data: ask the college's data protection officer about the Data Privacy Act of 2012 before real data goes in.
10. Alarms and spending alerts: use the spend cap, and watch the dashboard logs.

## Speed and cost

- A few dozen officers will not stress the database. The slow moments would be a paused free project waking up, or a faraway region. Use the Singapore region, add indexes on organization, year and event, page long lists, and calculate totals in views.
- Skip caches and live updates until measurements call for them.
- [Supabase Pro](https://supabase.com/pricing) is $25 a month and, as of the pages checked on December 7, 2026, includes an 8 GB database, 100 GB of file storage, 250 GB of traffic, 100,000 monthly active users and a $10 compute credit, with a spend cap on by default. Point-in-time recovery is an extra, listed at $100 a month per 7 days; start without it.
- The free [Vercel plan](https://vercel.com/docs/plans/hobby) is for personal or non-commercial use; [Vercel Pro](https://vercel.com/pricing) is $20 a month. Ask whether the college's use counts as non-commercial, or host the website elsewhere.
- Budget starting point: about **$25 a month**, or **$45 a month** if the website needs Vercel Pro. Check the live pricing pages again before the budget request, since they change.

## Build and study plan (soft deadline: before January)

Aim for December 31: a **pilot for AUF-ACM only** with sign-in and budget requests saved in Supabase.

| Week | Study | Build | Done when |
|---|---|---|---|
| Dec 7 – 13 | PostgreSQL basics, row level security, how Supabase Auth works | Development project in Singapore; load the sketch; run the 54 checks; Google sign-in | You can explain each table and policy, and the checks pass on the real project |
| Dec 14 – 20 | Policies and the domain hook | Memberships; the @auf.edu.ph restriction; a private Storage bucket; a data layer for budget requests in new files, not the officers' files | An officer signs in and saves a budget request; an outsider sees nothing |
| Dec 21 – 27 | Views and functions (holiday week, plan lightly) | Liquidation, receipts and the Budget Tracker view; the status chain connected to the screens (T8) | The tracker matches the chapter's sheet; the chain moves a request end to end |
| Dec 28 – 31 | Backups and security review | Restore test; production project; pilot for AUF-ACM | The checklist passes with the admins |
| January | Email, handovers | Minutes and certificates, email to the President (T8), handovers (S9), other organizations | Rollout plan agreed with CCS |

The officers' tasks run to December 29. Build the data layer in new files first, and switch the existing screens only after their pull requests are merged, to avoid conflicts.

## Questions for the seniors and CCS admins

1. Who owns the Supabase organization, and who are the admins (at least two)?
2. Is about $25 a month (about $45 with Vercel Pro) approved, and who pays?
3. Is a December 31 pilot for AUF-ACM only acceptable?
4. Which email route: an Edge Function with an email provider, or an Apps Script on the organization's Gmail?
5. Does the data protection officer need to review the setup, and must the data stay in the Philippines?
6. Where should the website be hosted for production?
7. Who may switch an officer's access on or off: the President, the Adviser, or both?
8. How many years of history must be kept, and who may see past years?
9. Which organizations join, and when?

## Sources

- [Supabase pricing](https://supabase.com/pricing) and [billing](https://supabase.com/docs/guides/platform/billing-on-supabase)
- [Free plan backups](https://supabase.com/kb/faqs/platform/free-plan-backups) and [database backups](https://supabase.com/docs/guides/platform/backups)
- [Before-user-created hook](https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook) and [auth hooks](https://supabase.com/docs/guides/auth/auth-hooks)
- [Available regions](https://supabase.com/docs/guides/platform/regions) and the [data residency FAQ](https://supabase.com/legal/privacy-resources/data-residency-and-transfers-faq)
- [Vercel Hobby plan](https://vercel.com/docs/plans/hobby) and [Vercel pricing](https://vercel.com/pricing)

Prices and limits change. Check them again before the budget request.
