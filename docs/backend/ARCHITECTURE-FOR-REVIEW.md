# SecTreas Hub backend: architecture for an outside reviewer

Written December 21, 2026, for a senior engineer or IT person at the college who has never seen this project. Nothing described here is built. It is a design plus a database sketch plus tests run in a scratch database on a laptop.

## How to read this file

Every statement about the system carries one of three labels.

| Label | Meaning |
|---|---|
| **DESIGNED** | Described in [proposal.md](proposal.md) or [schema-sketch.sql](supabase/schema-sketch.sql). It exists on paper only. Where I read the code of the sketch without running it, that is DESIGNED, not TESTED. |
| **TESTED (E1, E2, E3 or E4)** | A real run happened. The key below gives the date and what ran. |
| **UNKNOWN** | Never tried. It may work, or not. |

Lines marked **Rejected** name an alternative I did not choose and why. Lines marked **Recommendation** or **Question** are opinions or requests, not claims about a running system. All people, organizations and amounts in the tests are made up.

| Key | Date | What ran |
|---|---|---|
| **E1** | 2026-12-21 | The 79 checks in [schema-tests.sql](supabase/schema-tests.sql) against the sketch, in a throwaway PostgreSQL 16.15 on one laptop (macOS). Result: 79 passed, 0 failed. The script rebuilds the scratch schema from nothing each time. The proposal records the same result on 2026-12-15; I did not witness that run. |
| **E2** | 2026-12-21 | Eleven extra probes I wrote today against the same scratch database, to test weak spots I found while reading the sketch. They are not in the repository. Section 12 lists them. |
| **E3** | 2026-12-21 | The hub's front-end checks (`npm run check`: 327 browser checks, plus a layout check with zero hits) and `npm run build`, against the app running on sample data in a headless browser. These test the website only, never a backend. |
| **E4** | 2026-12-21 | One headless-browser run that downloaded the Budget Tracker's sheet as a CSV file: 13 columns, 39 lines. |

## 1. Summary

**What the hub is.** The hub (SecTreas Hub) is a website that helps two student officers, a Treasurer and a Secretary, prepare four kinds of document in their chapter's exact format: budget requests, liquidation reports (the receipts and totals that show how an approved budget was spent), minutes and certificates. They send each document to the chapter's Chair and Adviser to sign, and a budget request or liquidation report then goes to an outside body, the CSC, for final approval. The hub tracks where every document is. The chapter is the AUF-ACM Student Chapter of the College of Computer Studies. These features run in the website today on sample data [TESTED E3].

**Who uses it.** The Treasurer, the Secretary, the Chair (called "president" in the database), the Adviser, and ordinary officers. The college office would be a read-only observer [DESIGNED].

**Today.** The website saves everything in one browser on one device and works on sample data [TESTED E3].

**What the backend adds.** One shared, secure place for all the data. A database that enforces who may do what and in which order. A permanent record of every move. A code on each approved printout that anyone can check online. Email and calendar reminders. All of it is [DESIGNED]. The chosen platform is Supabase, a hosted service built on PostgreSQL (a widely used database), in its Singapore region [DESIGNED].

**The idea in one line [DESIGNED].** The database is the system. It holds the rules. The website is a thin client, and a few small server programs do only what a database cannot, such as sending email.

**Office-building picture, once [DESIGNED].** The phone is the front desk. Behind it is one managed building with a guard (sign-in), a referee (the rules), a fireproof cabinet (records), a locked closet (files), a mail room and an alarm clock. The rest of this file drops the metaphor.

**Rejected:** a custom server written for this project. It would be one more thing for rotating students to host and patch, and the database can enforce the rules itself.

## 2. Scope: one chapter first

**The first release [DESIGNED]:** one organization (the AUF-ACM Student Chapter), about 15 officers, the four document kinds, and the college office as a read-only observer. The pilot would run on a staging project (a practice copy of the real setup, kept apart from production, the real one that holds real data) before any real data is entered.

**The database already carries an organization id on every table [DESIGNED]**, so more organizations are rows of data, not a new design. That is a choice made now so that a later change does not touch every table. The proposal also plans a second organization in February, which this file does not treat as part of the first release.

**What multi-organization would change later, listed separately:**

| Change | Status |
|---|---|
| Each organization gets its own letterhead, logos, signatories and addressee, stored as settings. There is no table for the letterhead or logo files themselves (section 13, K1). | DESIGNED for the settings; UNKNOWN for the files |
| Each organization can have its own approval chain, as rows. One custom two-step chain was exercised. | TESTED E1 |
| Strict separation between organizations. Another organization's member saw no documents, names or search results. | TESTED E1 |
| The same separation has a hole: a signed-in member of one organization can read another's document if they know its id (section 9, T6). This must be fixed before a second organization joins. | TESTED E2 |
| The college office reads every organization and changes nothing. | TESTED E1 |
| Someone must create each new organization and its first administrator. No screen or procedure for this is designed. | UNKNOWN |
| Email volume, storage and database load grow. Section 10 estimates how much. | UNKNOWN |
| The Data Protection Officer reviews each organization's retention. | DESIGNED |

**Rejected:** one Supabase project per organization. The proposal says it costs about US$10 a month more per organization and the college could not see across projects. I did not re-check the US$10 figure today.

**Rejected:** building multi-organization screens now. They are not needed for one chapter.

## 3. System map

```mermaid
flowchart LR
  subgraph DEVICE["Officer's phone or laptop"]
    APP["The hub: a web app running in the browser"]
  end
  subgraph HOST["Website host: static files only"]
    SITE["App files and the public check page"]
  end
  GOOGLE["Google sign-in"]
  subgraph SB["Supabase project, Singapore"]
    AUTH["Auth: sign-in and the domain rule"]
    API["ENTRY POINT: the API door, needs a sign-in pass"]
    DB[("PostgreSQL: tables, rules, act function")]
    ST[("File storage, private")]
    CRON["pg_cron: the scheduler"]
    EF["Edge Functions: email worker, calendar file, file cleaner"]
    RT["Realtime: live updates"]
  end
  RESEND["Resend: email delivery"]
  GCAL["Google Calendar"]
  GH["GitHub: database changes and checks"]
  SITE -->|"1 downloads the app"| APP
  APP -->|"2 signs in"| AUTH
  AUTH -->|"3 asks Google"| GOOGLE
  APP -->|"4 reads and writes, with the pass"| API
  API --> DB
  APP -->|"5 photos by short-lived link"| ST
  RT -->|"6 pushes my notifications"| APP
  CRON -->|"7 every minute"| EF
  EF -->|"8 claims jobs"| DB
  EF -->|"9 sends mail"| RESEND
  GCAL -->|"10 reads a private link"| EF
  APP -->|"11 check a printed code, no sign-in"| API
  GH -->|"12 migrations and checks"| DB
  style API fill:#fde68a,stroke:#b45309,stroke-width:3px
```

All of this is [DESIGNED]. I do not know whether the college has created a Supabase project; I have not, and no check has run on one [UNKNOWN].

**What the parts are, in plain words [DESIGNED]**
- **Browser app:** the existing website. It would keep a small copy of data so it works on weak Wi-Fi, and keep unsent edits to retry later. [DESIGNED]
- **Website host:** a service that serves the app's files and runs no code of its own. The hub is on Vercel today; Cloudflare Pages is the alternative [DESIGNED]. Section 10 says why this is still open.
- **Auth:** Supabase's sign-in service, using Google.
- **API door:** Supabase automatically exposes the database as a web interface (a REST API, meaning ordinary web requests over HTTPS). Every request carries a signed pass (a JWT: a digitally signed token saying who you are). The database reads the person's id from it. This is the one entry point to the data.
- **Database rules:** row level security (RLS) means each table has policies that say which rows a person may read or change. Without a matching policy, a request gets nothing.
- **Edge Functions:** small programs that Supabase runs on demand. They are the only place a secret key lives, and the only part that talks to outside services.
- **pg_cron:** a scheduler inside the database that wakes the email worker every minute, sends reminders at 7:00 Manila time, and cleans up at 2:00.
- **Realtime:** pushes new notifications to an open page.

**The one entry point, and the honest list of side doors [DESIGNED].** The API door carries every read and write of the data. The database accepts exactly one function from a signed-out visitor: the public code check. Four other doors exist.

| Side door | What it allows | Label |
|---|---|---|
| Sign-in endpoints | The Google handshake | DESIGNED |
| File storage links | A photo, for a few minutes, to whoever holds the link | DESIGNED; the storage rules are UNKNOWN |
| Realtime connection | The person's own notifications | DESIGNED; UNKNOWN whether the private-to-each-person rule holds over Realtime |
| Calendar link | A public web address with a secret token that lists the organization's event names and due dates | DESIGNED |

**Rejected:** a separate API server written for this project. Supabase's generated API plus one database function (`act`, section 6) cover every screen, and there is no server to host.

**Rejected:** a message broker (a program that queues jobs between services). A table in the database plus a scheduler does the same job inside one transaction at this size.

## 4. Sign-in and roles

### How a person signs in [DESIGNED unless marked]

1. The person taps "Sign in with Google" on the hub.
2. Google confirms who they are and hands the result to Supabase Auth.
3. A hook (a rule Supabase runs during sign-in) refuses any address that does not end in `@auf.edu.ph`. The proposal calls this the domain rule. **The hook has never been written or run [UNKNOWN].**
4. Supabase issues the signed pass. The app sends it with each request, and the database reads the person's id from it.
5. The database finds the person's offices in a table of memberships (who holds which office, for which dates). A person with no active membership sees nothing.

Things I could not confirm:
- The database also holds a second line of defense: the profiles table refuses an email that does not end in the university domain. No check inserts into that table, so it is untried [UNKNOWN].
- Nothing in the sketch creates a profile row, so no one knows how a person's profile is first created [UNKNOWN].
- Whether every officer has a `@auf.edu.ph` account that works with Google sign-in is assumed, not confirmed [UNKNOWN].
- Administrators are meant to use two-factor sign-in. Ordinary officers would depend on whatever protection their Google account already has [DESIGNED].

**How a person gets an office.** An organization administrator or the Adviser adds a membership row with a role and a start and end date [DESIGNED]. Access stops by itself on the end date. A treasurer whose term had ended saw nothing, was sent no reminders, and their calendar link stopped working [TESTED E1]. How a brand-new officer who has never signed in is added is not designed [UNKNOWN].

**Rejected:** email and password accounts. They would mean storing and resetting passwords.

### Every role

Read: the roles below can all read documents. Note that every member of an organization can read **all** of that organization's documents, including colleagues' unsent drafts. That was tested [TESTED E2]: an ordinary officer saw both draft documents in the organization, and the Secretary saw the Treasurer's draft. The hub's own screen tells a user a draft is "Only you can see it", so the screen and the database disagree (section 13, K5 is related).

| Role | Can see | Can create | Can edit | Never |
|---|---|---|---|---|
| **Treasurer** (owns budget requests and liquidation reports) | All events, documents, copies, history, reviews, money rows and name lists of the organization. Winners' ID photos. Own notifications and own calendar link. [DESIGNED; refusals to non-members TESTED E1] | Events. Budget requests and liquidation reports, with their lines, receipts and items. Files on any document. [DESIGNED] | Own documents while they are a draft or returned. Moves them with `act`: send, unsend, confirm a reviewer's changes, reopen, hand over, and record the CSC's approval as the last step. [TESTED E1] | Sign a step belonging to the Chair or Adviser unless they also hold that office (TESTED E2 shows they can). Change a document once sent [TESTED E1]. |
| **Secretary** (owns minutes and certificates) | The same as the Treasurer, except winners' ID photos. [DESIGNED; E1 tested the same refusal for an ordinary officer] | Minutes, certificate batches and their names. Events. Files. | Own drafts and returned documents. Same owner moves as the Treasurer. [TESTED E1] | Start a budget request [TESTED E1]. Send the Treasurer's document [TESTED E1]. |
| **Chair** (stored as "president") | Everything in the organization, including winners' IDs. [TESTED E1 for the IDs] | Nothing: creating a document needs the Treasurer or Secretary office. [DESIGNED] | Nothing directly. Signs, approves, approves with changes, or returns when it is the Chair's turn. [TESTED E1] | Act out of turn [TESTED E1]. |
| **Adviser** | Everything, including winners' IDs. [DESIGNED] | Nothing. | Notes budget requests and liquidation reports. Has no step in minutes or certificates. [TESTED E1] Manages offices and terms. [DESIGNED] | Act before the Chair [TESTED E1]. The power to manage offices lets an Adviser give themself any office [TESTED E2]. |
| **Officer** (ordinary) | All documents and events of the organization, but not winners' IDs. [TESTED E1, E2] | Events. Files. | Events. | Anything on a document's step. |
| **Org admin** | The organization's documents. [DESIGNED] | Events, offices. | Offices and terms. Reopens or hands over any document. [DESIGNED; no check uses this role] | Sign. |
| **College office** | Every organization, read-only. [TESTED E1] Approval waiting times. [TESTED E1] Not winners' IDs. [DESIGNED] | Nothing. | Nothing. [TESTED E1] | Change anything. |
| **Another organization's member** | Nothing. [TESTED E1] But see T6 in section 9 [TESTED E2]. | Nothing. | Nothing. | Act on the documents [TESTED E1]. |
| **Former officer** (term ended) | Nothing. [TESTED E1] | Nothing. | Nothing. | Receive reminders [TESTED E1]. |
| **Signed-out visitor** | Only the answer to "is this printed code genuine". Reading a table was refused. [TESTED E1] | Nothing. | Nothing. | Everything else. |
| **The server's own key** (the service role) | Everything, including the job queue. It bypasses all rules. It must never reach a browser. [DESIGNED; UNKNOWN that it is kept out] | | | |

The college office's list of people is changed only by someone with direct database access; there is no screen for it [DESIGNED].

## 5. Data

All of this is [DESIGNED]. "Tested" below means the table was filled and read in the scratch database. Two terms: JSON is a plain-text format for structured data, so a "block of JSON" is a small structured record stored in one cell. A SHA-256 fingerprint is a 64-character code computed from a document's content; any change to the content changes it (section 6).

| Table | Plain-English purpose | Key fields | Status |
|---|---|---|---|
| `organizations` | One row per student organization | name, short name, settings (letterhead, logos, CSC addressee, signatory names as one block of JSON), archived date | TESTED E1 |
| `profiles` | One row per signed-in person | full name, email (must end `@auf.edu.ph`) | DESIGNED; no check fills it |
| `memberships` | Who holds which office, and when | organization, person, role, active, start date, end date, private calendar token | TESTED E1 |
| `college_admins` | People at the college office with read-only access | person | TESTED E1 |
| `workflow_steps` | Approval chains as data | organization (blank = college default), document kind, step number, acting role, label, whether an outside body acts | TESTED E1 |
| `events` | Chapter activities | organization, name, date, venue, budget-due date, academic year, archived date | TESTED E1 |
| `documents` | Every document of every kind | organization, kind, event, source (a liquidation report points to its budget request), title, step done, flag (none, returned, waiting to confirm), revision, owner, wording as JSON, save counter, search text, current and approved copy, check code | TESTED E1 |
| `document_versions` | Frozen copies, one per send and one per reviewer's corrected copy | document, number, purpose, the content as JSON, SHA-256 fingerprint, creator, time | TESTED E1 |
| `document_events` | The history: every move | document, action, from and to step, who pressed, on whose behalf (the CSC), whose approval it counts as, which copy, note, time | TESTED E1 |
| `reviews` | What a signer marked and the corrected copy | copy reviewed, reviewer, step held, outcome, marks, corrected copy, how resolved | TESTED E1 |
| `budget_lines` | The budget request's amounts | category, notes, amount in whole centavos (must be above zero), position | TESTED E1 |
| `receipts` | A store receipt on a liquidation report | store, invoice number, date | TESTED E2 only |
| `receipt_items` | Lines on a receipt | description, quantity, unit price in centavos, line total (computed by the database), optional budget line | TESTED E2 only |
| `certificate_recipients` | One certificate name per row | name, award, line number | TESTED E1 |
| `files` | Records of private files | document, storage path, normal or personal, delete-after date (required for personal), uploader | TESTED E1 |
| `notifications` | A message to one person | reason (your turn, returned, confirm changes, approved, budget due, liquidation due), document or event, read and emailed times | TESTED E1 |
| `outbox` | Queued jobs such as emails | topic, content, attempts, run-after time, done time, last error | TESTED E1 |

**Views (saved queries):** `v_inbox` (what waits on me), `v_budget_vs_actual` (allotted against spent per budget request), `v_turnaround` (median hours each approval step waits). Each respects the viewer's rules. All three TESTED E1; the actual-spend half of `v_budget_vs_actual` TESTED E2 only.

```mermaid
erDiagram
  ORGANIZATIONS ||--o{ MEMBERSHIPS : "has officers"
  ORGANIZATIONS ||--o{ EVENTS : "runs"
  ORGANIZATIONS ||--o{ DOCUMENTS : "owns"
  ORGANIZATIONS ||--o{ WORKFLOW_STEPS : "may override chain"
  EVENTS ||--o{ DOCUMENTS : "is about"
  DOCUMENTS ||--o{ DOCUMENT_VERSIONS : "frozen copies"
  DOCUMENTS ||--o{ DOCUMENT_EVENTS : "history"
  DOCUMENTS ||--o{ REVIEWS : "reviewed by"
  DOCUMENTS ||--o{ BUDGET_LINES : "amounts"
  DOCUMENTS ||--o{ RECEIPTS : "liquidation only"
  RECEIPTS ||--o{ RECEIPT_ITEMS : "lines"
  DOCUMENTS ||--o{ CERTIFICATE_RECIPIENTS : "names"
  DOCUMENTS ||--o{ FILES : "attachments"
  DOCUMENTS |o--o| DOCUMENTS : "liquidation points to its budget request"
  PEOPLE ||--o{ MEMBERSHIPS : "holds"
  PEOPLE ||--o{ NOTIFICATIONS : "receives"
```

(`PEOPLE` stands for the sign-in service's own user table, which the sketch only references.)

**Never deleted [DESIGNED; TESTED E1 for the two rule-protected tables].**
- `document_events` and `document_versions` refuse every update and delete, even from the table owner [TESTED E1].
- **But a database administrator can bypass that rule.** In the scratch database the owner emptied the history table and switched the rule off to edit a frozen copy (both rolled back) [TESTED E2]. A Supabase project administrator probably holds the equivalent power [UNKNOWN].
- Documents and events carry an archived date instead of being deleted [DESIGNED]. **But the Treasurer could delete an event that had no documents** [TESTED E2], and the sketch grants delete on memberships, budget lines, receipts, items and names [DESIGNED]. So "nothing is hard-deleted" is only partly true. Section 13, K4 asks for a decision.
- Money rows and names lock once a document is sent. Budget lines and the title were tested [TESTED E1]. Receipts, items and names use the same rule (a trigger: code that runs automatically when a row changes) but were not tested [DESIGNED].
- Personal files are removed on purpose after their delete date [TESTED E1].

**Rejected:** one table per document kind. One table lets the inbox, review, history, handover and check code work the same for all four kinds (the sketch's own reasoning).

**Rejected:** storing money as decimal numbers. Whole centavos in a bigint (a large whole-number type) avoid rounding errors.

## 6. A document's journey

```mermaid
stateDiagram-v2
  state "With the Chair" as WithChair
  state "With the Adviser" as WithAdviser
  state "With the CSC" as WithCSC
  [*] --> Draft
  Draft --> WithChair : Treasurer sends, a frozen copy is made
  WithChair --> Draft : Treasurer unsends, before anyone signs
  WithChair --> Draft : Chair returns with a note
  WithChair --> WithAdviser : Chair signs
  WithAdviser --> WithCSC : Adviser notes
  WithCSC --> Approved : Treasurer records the CSC's approval
  Approved --> Draft : Reopened with a reason
  Approved --> [*]
```

(The Adviser or Chair can also "approve with changes", which sends a corrected copy back to the owner to confirm. The diagram leaves that out.)

**The steps, using the default chain [DESIGNED; walked end to end in E1]:**
1. **Draft.** The owner edits. Wording, money and names can change. The owner may hand the document to another person holding the same office [TESTED E1].
2. **Send.** The database makes a frozen copy of the document, computes its SHA-256 fingerprint (a 64-character code that changes if even one character of the copy changes), and moves the document to step 1. From now on its wording, title and money lines cannot be edited [TESTED E1 for lines and title].
3. **Each signature.** Only the person whose office is next in the chain can act. The Adviser acting before the Chair was refused [TESTED E1]. Every signature adds a row to the history with the person, the time and the copy [TESTED E1].
4. **Approve with changes.** The signer's corrected document is frozen as its own copy. Only the owner can confirm, and only that exact copy is written back [TESTED E1]. If the first signer made the changes, their confirmation counts as that signer's approval. If a later signer did, the document goes back to the Chair [TESTED E1].
5. **Approved.** After the last step the document holds a pointer to the approved copy and a check code [TESTED E1]. For a budget request or liquidation report, the last step is the Treasurer recording that the CSC approved it on paper; the history stores "on behalf of CSC" [TESTED E1]. The CSC does not sign in the hub.
6. **Locked.** Approved documents cannot be edited. They can be reopened only with a written reason, which clears the code and raises the revision number [TESTED E1].

**How a signature is tied to the exact copy [DESIGNED].** The signature is a row in the history that stores the id of the copy that was current when the person acted. Copies and history cannot be changed through the website [TESTED E1].

Where that is weaker than it sounds:
- The signer does not tell the database which copy they looked at. `act` takes no copy number. If the owner unsends and resends while a signer has an old version open, the signer's click approves the newer copy [DESIGNED; read from the code, not run]. The window is small, but it exists.
- For a **liquidation report**, the frozen copy does not include receipts or receipt items, only the budget lines, wording and names. After a report was sent, the copy had no receipts [TESTED E2]. So the fingerprint of a liquidation report does not cover its money, which is the thing the report exists to show. The receipts are protected only by the edit lock [DESIGNED; not run for receipts].
- A person holding two offices can fill two consecutive steps alone. A user with both the Treasurer and Chair offices submitted and signed their own document in two steps [TESTED E2]. The code's own comment says a signer must never be the owner, but the code does not check it.

**The check code on the printout [DESIGNED unless marked].**
- It is ten hexadecimal characters (digits and the letters A to F) computed from the document and the approval time [DESIGNED], so it carries about 40 bits of randomness.
- A signed-out visitor can call one function with a code. It returns the organization name, the kind of document, its title, the approval date and the fingerprint [TESTED E1; an actual row seen in E2]. A wrong code returned nothing, and a reopened document's old code stopped working [TESTED E1].
- **It proves that a document with that title was approved on that date by that organization. It does not prove the paper in your hand has the same words.** The printout does not carry the fingerprint in a form a person can recompute, so a doctored printout with a real code and a matching title would pass [DESIGNED; reasoning from the sketch, not run].
- It reveals more than "genuine": the title and the organization are shown to anyone with the code [TESTED E2].
- Nothing limits how fast a stranger may try codes [UNKNOWN] (section 9, T7).
- The QR code on the printout and the public page are not built [DESIGNED].

**Rejected:** drawing a PDF on the server and fingerprinting the file. The browser already draws exact PDFs; the cost is that the paper and the fingerprint are two steps apart, as described above.

## 7. Files

| Item | Where it is today | Where it would live | Who may read it | Size and growth |
|---|---|---|---|---|
| **Logos** | Static files shipped with the website: two vector files of about 26 KB each, plus two original PNG downloads of 21 KB and 50 KB. | Stay in the website [DESIGNED]. Per-organization logos have no home [UNKNOWN] (K1). | Anyone who can open the website. They are not secret. | About 120 KB in total. No growth. |
| **Letterhead image and certificate background** | Static files: 52 KB and 129 KB. | Stay in the website [DESIGNED]; per organization, UNKNOWN (K1). | Anyone who can open the website. | Negligible. |
| **Event cover photos** | In the browser's own database on one device, shrunk before saving. | No place in the design [UNKNOWN] (K1). | Nobody else can see them today. | UNKNOWN. |
| **Receipt photos and winners' ID photos** | The same browser database. | Private file storage, path `organization/document/name`, opened through links that expire in minutes [DESIGNED]. The database records each file and whether it is personal [TESTED E1]. | Ordinary files: any member and the college office. Personal files: Treasurer, Chair and Adviser only [TESTED E1 for the records; the storage rules themselves UNKNOWN]. | The proposal targets about 300 KB per photo after shrinking in the browser [DESIGNED]. The proposal estimates 2 to 3 GB a year for 10 organizations, so about 0.2 to 0.3 GB for one chapter. That is my division of its figure and was never measured [UNKNOWN]. |
| **Exports (PDF, picture, CSV)** | Drawn in the browser on request and not stored. The Chapter sheet's CSV had 13 columns [TESTED E4]. | The same: not stored. The approved copy is stored as data and redrawn when needed [DESIGNED]. | The person who asked for it. | None. |
| **An organization's full export for a hand-over** | Does not exist. | An Edge Function [DESIGNED, not specified further]. | UNKNOWN: who may ask for it. | UNKNOWN. |
| **Database and file backups** | None. | Daily backups kept for 7 days by Supabase, plus a nightly dump of the database to a store only college administrators reach [DESIGNED]. The plan names no backup of the stored files [DESIGNED; a gap, section 9, T5]. | College administrators. | Small at this scale [DESIGNED]. |

**Two limits worth knowing.** Anyone in the organization may attach a file to any document, including one already approved [TESTED E2]. And whether a photo is "personal" is a flag the website sets; the database only demands a delete date when it is set [DESIGNED]. A winner's ID uploaded as an ordinary file would be visible to every member.

**Rejected:** public storage with unguessable names. Links that expire can be withdrawn, and unguessable names cannot.

## 8. Rules the server enforces, not the browser

Each rule below lives in the database, so the website cannot skip it [DESIGNED]. The last column says whether it was run.

| # | Rule | Failure it prevents | Status |
|---|---|---|---|
| 1 | Money is whole centavos and above zero | A zero or fractional amount | TESTED E1 |
| 2 | A document's step changes only through the `act` function | Someone writing "approved" into a table | TESTED E1 |
| 3 | A document cannot start already approved | Skipping the chain | TESTED E1 |
| 4 | One budget request per event | Two competing requests | TESTED E1 |
| 5 | Only the owner's office may send | The Secretary sending the Treasurer's document | TESTED E1 |
| 6 | Only the office whose turn it is may sign | The Adviser signing before the Chair | TESTED E1 |
| 7 | Sent documents lock: budget lines, title | Editing after signatures | TESTED E1 |
| 8 | The same lock on receipts, receipt items and names | The same | DESIGNED; the rule exists, no check runs it |
| 9 | Sending freezes a copy and its fingerprint | Quiet changes after approval | TESTED E1; does not include receipts (TESTED E2) |
| 10 | The owner can confirm only the reviewer's exact corrected copy | Confirming a different document | TESTED E1 |
| 11 | A later signer's changes send the document back to the Chair | Early signers approving something they never saw | TESTED E1 |
| 12 | History and frozen copies cannot change | Rewriting what happened | TESTED E1; the administrator can bypass (TESTED E2) |
| 13 | Reopening needs a reason and clears the check code | A silent undo of an approval | TESTED E1 |
| 14 | A hand-over goes only to an active holder of the same office | Giving a document to the wrong person | TESTED E1 |
| 15 | Returning needs a reason or marks | A return with no explanation | TESTED E1 |
| 16 | A certificate name cannot appear twice (any capitals, any spacing) | Duplicate certificates | TESTED E1 |
| 17 | Another organization sees none of this one's documents, names or search results | Leakage between organizations | TESTED E1; one hole (TESTED E2) |
| 18 | Access ends on the term's end date, including reminders and the calendar link | Last year's officers still seeing data | TESTED E1 |
| 19 | The college office reads everything and changes nothing | Oversight turning into editing | TESTED E1 |
| 20 | A personal file must carry a delete date | Keeping winners' IDs forever | TESTED E1 |
| 21 | Winners' IDs are visible only to the Treasurer, Chair and Adviser | An ordinary officer seeing IDs | TESTED E1 |
| 22 | The job queue and its functions cannot be called from the website | A user reading or editing queued mail | TESTED E1 |
| 23 | Each notification queues exactly one email job; a job already taken is not taken twice; a failed job waits and retries (2, 4, 8, 16 minutes) | Lost or doubled email | TESTED E1 for the queueing, the lock and one failure; the full four-retry ladder was not run |
| 24 | Reminders go to current Treasurers, once a day, in Manila time | Spam or reminders to former officers | TESTED E1 |
| 25 | Expired personal files are removed and their storage paths handed to a cleaner | Winners' IDs lasting past their delete date | TESTED E1; see the weakness in section 9 (T12) |
| 26 | A save made on an old copy changes nothing | Two devices overwriting each other | TESTED E1 **only if** the save names the version it started from. A save that does not name it overwrote the other (TESTED E2). The server bumps a counter; it does not demand it. |
| 27 | Notifications are private to each person | Reading someone else's messages | TESTED E1 |
| 28 | Search covers only the person's own organizations | Finding another organization's documents | TESTED E1 |

## 9. Threat list

| Threat | What stops it | Still unprotected |
|---|---|---|
| **T1. A stolen login** (someone gets an officer's Google session) | Passes are short-lived, and administrators use two-factor sign-in [DESIGNED]. Every move is recorded with its person and time [TESTED E1]. | The thief can do whatever that officer's office allows, such as signing as Chair. Whether ordinary officers must use two-factor sign-in is outside the project and UNKNOWN. Pass lifetime settings are UNKNOWN. |
| **T2. A rogue officer** | Offices limit who can sign [TESTED E1]; sent documents lock [TESTED E1]; history names the actor [TESTED E1]. | Nothing checks that receipts are genuine. A person holding two offices can sign their own document [TESTED E2]. An Adviser can give themself any office [TESTED E2]. Any member can attach a file to an approved document [TESTED E2]. A Treasurer can delete an event with no documents [TESTED E2]. Two colluding officers produce a valid history. |
| **T3. Tampering after approval** | Application users cannot change frozen copies or history [TESTED E1]. A reopened document loses its code [TESTED E1]. | A database administrator, or anyone holding the server key, can rewrite history and copies [TESTED E2 in the scratch database; Supabase's real administrator powers are UNKNOWN]. Nothing compares the live data to an outside record. **Suggestion (not in the proposal):** publish each approved fingerprint somewhere the administrator cannot edit, such as a signed list kept by the college office. |
| **T4. A leaked file link** | Links expire in minutes [DESIGNED]. | Anyone holding a link can open the file until it expires. The storage rules were never run [UNKNOWN]. A leaked **calendar** link lists the organization's event names and due dates until the term ends [DESIGNED]. The sketch has no way to replace one token short of ending the membership [DESIGNED; read from the code]. |
| **T5. Lost data** | Daily Supabase backups for 7 days, a nightly dump, a restore drill each term [DESIGNED]. | No restore has ever been done [UNKNOWN]. The plan names database backups only, so receipt photos and IDs in file storage have no backup plan [DESIGNED; a gap]. |
| **T6. Cross-organization read** | Row level security hides other organizations' tables [TESTED E1]. | The `snapshot` function runs with the maker's privileges and is open to every signed-in user. A treasurer of **another organization** read a document's title and wording by giving its id [TESTED E2]. It needs the id, which is a random identifier with 122 random bits, but it is a hole in the rule, and it matters as soon as a second organization exists. I did not change the sketch. |
| **T7. Guessing check codes** | The code is 40 bits [DESIGNED]. | The signed-out check has no rate limit in the sketch [UNKNOWN whether Supabase's platform limits apply]. A guess that hits returns a document's title and organization. At a few thousand documents among 10^12 codes, a hit is rare per guess but cheap to automate. |
| **T8. The server key leaks** | The key stays in the Edge Functions and in GitHub's protected settings for the automatic checks, never in the website or the repository [DESIGNED]. | Everything is open to a holder of the key (it bypasses all rules). Rotation steps are not written [UNKNOWN]. |
| **T9. A new table with no rules** | A table with row level security on and no policy is closed by default [DESIGNED]; the Security Advisor and the checks run before each release [DESIGNED]. | The real project's defaults differ from my scratch database [UNKNOWN]; the sketch's explicit permission lines (`revoke` and `grant`) assume a standard setup. The Security Advisor is Supabase's built-in scanner for risky settings. |
| **T10. Fake or leaked email** | Email carries only a notification id in its job [DESIGNED]. | Sender-domain setup (the domain-name settings, called SPF and DKIM, that let a mail reader tell a genuine message from a forged "your turn to sign") is not designed [UNKNOWN]. |
| **T11. A stale save overwrites a newer one** | The counter works if the app uses it [TESTED E1]. | A save without the counter overwrote [TESTED E2]. |
| **T12. A personal file outliving its delete date** | A nightly job deletes the database record and returns the storage paths [TESTED E1]. | The record is deleted **before** the file. If the cleaner crashes in between, the file stays in storage with no record, and nothing retries it [DESIGNED; read from the code, not run]. |
| **T13. Supabase stops serving, or the college wants to leave** | Standard PostgreSQL dumps leave the platform [DESIGNED]. | A restore elsewhere was never tried [UNKNOWN]. |
| **T14. A surprise bill** | A spend cap exists [DESIGNED]. | By Supabase's own documentation the cap does **not** cover compute (the machine that runs the database), extra network addresses or preview branches (section 10). |

## 10. Cost

**Checked 2026-12-21 by a web search of the vendors' own pages. I read search summaries, not the full pages.** Prices change; check again before the budget request.

| Item | Monthly | Source | What the figure includes |
|---|---|---|---|
| Supabase Pro, one project | US$25 | [database-only cost FAQ](https://supabase.com/kb/faqs/platform/database-only-cost), [compute usage](https://supabase.com/docs/guides/platform/manage-your-usage/compute) | Includes US$10 a month of compute credits, which cover one project on a Micro machine (1 GB of memory). The FAQ lists 8 GB of disk, 250 GB of network transfer and daily backups kept 7 days. |
| Email, Resend free plan | US$0 | [account quotas and limits](https://resend.com/docs/knowledge-base/account-quotas-and-limits) | 100 emails a day, 3,000 a month. The day resets at midnight UTC. Each recipient counts separately. When the limit is hit, Resend refuses the email with an error and does not retry it. |
| Website host, Cloudflare Pages free | US$0 | [Pages limits](https://developers.cloudflare.com/pages/platform/limits/) | 25 MiB per file, 20,000 files. **I could not confirm a bandwidth figure today.** The proposal says "unlimited" [UNKNOWN]. |
| Website host, Vercel | UNKNOWN | The hub is on Vercel today. The proposal says Vercel's free plan is for non-commercial personal use and Pro is US$20 a month. | Not re-checked today. |
| **Total the proposal quotes** | about US$25 (about 1,500 pesos) | [proposal.md](proposal.md) | The peso figure uses an exchange rate I did not re-check [UNKNOWN]. |

All of the above is [DESIGNED]: nothing has been bought or used.

**What the price leaves out [DESIGNED unless marked]:**
- The college's own time: reviews, the Data Protection Officer's review, the people who administer the account.
- A domain name and its email records for sending mail [UNKNOWN who owns one].
- Taxes [UNKNOWN].
- Supabase's file storage allowance. I did not find that figure today [UNKNOWN].
- Compute, if it must grow. The spend cap does not cover compute, extra network addresses or preview branches, per Supabase's compute documentation.
- A paid email plan if the free plan's caps are exceeded. Resend's paid plan includes 50,000 emails a month; I did not see its price.
- Developer time to fix the findings in this file.

**If usage grows ten times [DESIGNED estimate; the arithmetic is mine and UNKNOWN until measured].** The proposal's example of ten organizations, 150 people, 1,600 documents and 2 to 3 GB of photos a year is roughly ten times one chapter. My arithmetic, which assumes about four emails per document and one recipient each, is below. The assumptions were not measured.

| | One chapter | Ten times |
|---|---|---|
| Documents a year (the proposal's figure, divided by ten) | about 160 | about 1,600 |
| Emails a year | about 640 | about 6,400 (about 530 a month) |
| Photos a year | about 0.2 to 0.3 GB | about 2 to 3 GB |

- Monthly email stays under the free plan's 3,000 in both cases, but the daily cap of 100 could be hit on a busy day, such as 25 documents moving at once. [UNKNOWN]
- The database's 8 GB disk would hold the text easily. Photos go to file storage, whose allowance I did not find. [UNKNOWN]
- Whether a Micro machine with 1 GB of memory handles 150 people was never tried. [UNKNOWN]
- At one hundred times (about 5,300 emails a month), the free email plan would be exceeded and a paid plan needed. [UNKNOWN]

**Rejected:** AWS or several managed services. Each adds a bill and a set of settings to secure and remember.

## 11. Who owns what

**None of this is decided [UNKNOWN].** The decisions are the college's, and section 13 lists them.

| Question | Position |
|---|---|
| Who owns the Supabase account? | The proposal says the college should, with at least two administrators who use two-factor sign-in. It has not been created, and no one has been named. [DESIGNED] |
| Who pays? | Undecided. The proposal asks the college to approve about US$25 a month and name a budget. [DESIGNED] |
| Who owns the code repository and the domain? | The proposal says the college. [DESIGNED] |
| Who can lock out whom? | A Supabase owner or administrator can remove anyone and can rewrite data (T3). Inside the hub, the Adviser and organization administrators can add and end offices (including their own, T2). The college office cannot change anything. [DESIGNED; TESTED E1 for the college office and E2 for the Adviser] |
| What happens when officers graduate? | Offices end by date and access stops by itself [TESTED E1]. A departing officer's documents move with a hand-over to someone holding the same office [TESTED E1]. The college keeps the account, the code and the tests, so student turnover does not remove the owner [DESIGNED]. |
| What if the only administrator graduates? | The college office would have to add a new one with direct database access [UNKNOWN; no procedure designed]. |
| Who watches the job queue and the alerts after students leave? | Not decided [UNKNOWN]. |

## 12. What is tested and what is not

### E1: the 79 checks, run 2026-12-21

**What ran:** the sketch loaded into a scratch PostgreSQL 16.15, with a stand-in for Supabase's sign-in. Made-up people were walked through the chains. Result: 79 passed, 0 failed.

**They cover [TESTED E1]:**
- The Treasurer chain from draft to approved, including approve with changes, a later signer sending it back, and recording the CSC.
- Minutes and certificate chains, a return and a re-send.
- Frozen copies, fingerprints, history and the locks on budget lines and titles.
- The public code check.
- Reopen and hand-over.
- Who sees what: another organization, a former officer, the college office, the signed-out visitor, winners' IDs, private notifications.
- A second organization with its own chain.
- Job queue, retries, reminders, file purge, search, waiting times and calendar links.

**They do NOT cover (each is UNKNOWN unless E2, below, ran it):**
- Receipts, receipt items and the actual-spend total. The checks never create them.
- The locks on receipts, items and names after sending.
- The profiles table and its domain check.
- Real Supabase behavior. The checks use a stand-in for sign-in and two roles I created, whereas Supabase's own roles and settings differ.
- The web interface. The checks call the database directly as a role, not through the web API with a signed pass.
- File storage rules, Realtime, Edge Functions, actual email, the scheduler, the sign-in hook.
- Two people acting at the same moment. The one stale-save check runs in sequence.
- Load, speed, and moving today's browser data into the database.
- Roles in different combinations (a person with two offices) and the org admin role.
- Someone calling database functions in unintended ways. The probes below found one.

### E2: eleven extra probes, run 2026-12-21 in the same scratch database

| Probe | What was tried | Result |
|---|---|---|
| P1 | A treasurer of another organization calls `snapshot` with a document id | It returned the title and wording |
| P2 | A person with Treasurer and Chair offices submits and signs their own document | Succeeded: step 2, one person in the history |
| P3 | An Adviser inserts themself as Treasurer | Succeeded |
| P4 | A liquidation report with a receipt and one item (20 at 15.00 pesos) | The item total (30,000 centavos) and the tracker's actual spend (30,000) were right. The frozen copy held no receipts. |
| P5 | The public check on a printed code | One row: organization, kind, title, approval time, fingerprint |
| P6 | A save with no version number in its condition | It overwrote the other save |
| P7 | An ordinary officer attaches a file to an approved document | Succeeded |
| P8 | A Treasurer deletes an event that has no documents | Succeeded |
| P9 | The database owner empties the history table (rolled back) | Succeeded |
| P10 | The owner switches off the permanence rule and edits a frozen copy (rolled back) | Succeeded |
| P11 | An ordinary officer and the Secretary read other people's drafts | Both did |

### E3 and E4

The hub's own checks and a CSV download ran against the **front end only**, on sample data. They say nothing about the backend.

### The UNKNOWNs and the first-week experiments that would settle them

| UNKNOWN | Experiment | Done when |
|---|---|---|
| Supabase behaves like the scratch database | Create a staging project, load the sketch, run the 79 checks plus the E2 probes against it | Same pass count, and the probes' defects fixed and covered by new checks |
| Sign-in and the domain rule | Sign in with a university account, then with an outside account | The first works; the second is refused |
| Whether every officer can use Google sign-in | Ask five officers to sign in on staging | All five succeed |
| The web interface enforces the rules | Replay ten rule checks as HTTP requests with real passes | Same results as E1 |
| File storage rules | Upload an ordinary and a personal file; fetch each as each role | Personal files refused to officers; expired links fail |
| Realtime privacy | Subscribe as two people | Neither sees the other's notifications |
| Email | Send ten test emails to a sample inbox, then exceed the daily limit | Retries and failure behavior match the design |
| The scheduler | Schedule the three jobs on staging for two days | They run on time in Manila hours |
| Load | Simulate 150 people reading and saving for 30 minutes | No errors; response time written down |
| Backup and restore | Restore a backup into a new project, including files | Data identical; time taken written down |
| Check-code guessing | Call the public check 10,000 times in a minute | Platform limits or a rate limit stop it |
| Administrator powers | List what a project administrator can do to the data | The list is written |

## 13. The ten gaps and the eight college decisions

Each recommendation is my opinion. "If left open" says what it costs.

### The ten gaps (the hub does it, the design does not cover it)

| # | Gap | Recommendation | If left open |
|---|---|---|---|
| K1 | Event cover photos, the letterhead and the logos have no table; `files` requires a document | Add an organization-files table (kind: letterhead, logo, event cover; storage path). Organization administrators and the Adviser change letterhead and logos; the Treasurer, Secretary and officers change event covers. Keep the two logos in the website for the first chapter. | Cover photos cannot follow a person to a second device. A second organization cannot have its own letterhead. |
| K2 | Five first-semester events show an old approved budget request that has no signatures on record | Import them as read-only records marked "approved before the hub", with no check code, drawn from the tracker's lines and amounts. | The Budget Tracker's semester totals cannot be reproduced from the database. |
| K3 | The Chapter sheet has 13 columns and a CSV, but no view returns those rows | Add one view with the sheet's rows; the screen and the CSV both read it. | The screen and the CSV can disagree. |
| K4 | The hub deletes events; the design says never delete | Archive only. Remove the delete rights on events and offices. | History loses its anchor, and the "never deleted" claim stays false (TESTED E2). |
| K5 | The hub shows the Budget Tracker only to the Treasurer; the database lets every member read the same numbers, including drafts | Decide what is secret. If the Treasurer-only rule matters, enforce it in the database; otherwise let the Chair and Adviser see it, since they sign the budgets. Show members a banner that drafts are visible to colleagues, or restrict drafts to their owner. | The screen's "only you can see it" is untrue (TESTED E2), and a hidden tracker is cosmetic. |
| K6 | The Treasurer edits signatory and footer names in Profile | Only the Adviser and organization administrators edit them. Store the names on each frozen copy. | The frozen copy has no signatory names (read from the sketch's `snapshot`, DESIGNED), so an approved paper redrawn after a name change shows different names. |
| K7 | Sound, volume, motion, list or grid view, sidebar, filters and "already shown" marks live on the device | Keep them on the device. | Nothing material. |
| K8 | Meeting mode turns speech into text in the browser (Whisper, with speaker labels). I found no upload in `meeting.js`. | Confirm audio is never stored or sent, and add a browser rule that blocks outbound audio. | The Data Protection Officer will ask; voices are personal data. |
| K9 | Copy link makes a document link; the hub says links work for everyone once there is a server | A link opens the document only for a signed-in member who may read it; otherwise it shows "not found". | Pasted links keep failing and officers stop trusting them. |
| K10 | A receipt line has a label such as "Receipt #1" | Keep it as a text column, or drop it. | Nothing material. |

### The eight college decisions (from section 15 of the proposal)

| # | Decision | Recommendation | If left open |
|---|---|---|---|
| 1 | Who owns the Supabase organization and the domain, and who are the two or more administrators? | Two named college staff own it, with two-factor sign-in. Students get developer access without billing or owner rights. | Nothing can start. An account made under a student's personal email becomes the first handover problem. |
| 2 | Is about US$25 a month approved, and from which budget? | Approve it with a margin for compute, because the spend cap does not cover compute. | No staging project, so no real test. |
| 3 | Does the Data Protection Officer agree to the Singapore region and the retention periods? | Get a written reply before any real receipt or ID is stored. | Only sample data can be used. |
| 4 | Which hosting? | Stay on the current host for the pilot if its terms allow the use; otherwise Cloudflare Pages, with the 27 MB speech engine file served from elsewhere because of Cloudflare's 25 MiB limit. | The Meeting mode speech engine does not fit on one of the options. |
| 5 | Who sets offices for each organization? | The Adviser plus one student administrator; the college office can correct them. Fix the self-granting hole (T2) first. | Offices are set by whoever has database access. |
| 6 | Does the college office read every organization, including waiting-time statistics? | Yes, read-only, without winners' IDs. | Slow approvals stay invisible. |
| 7 | Which organizations join after AUF-ACM, and when? | None until the first chapter has run a full term on staging and T6 is fixed. | The second organization arrives before the cross-read hole is closed. |
| 8 | Is AI receipt reading of interest later? | Not now. | None; it is off by default. |

## 14. What the project lead does by hand, in order, and the runbook

### Manual steps

These are the steps that need a person with an account, a payment or a decision. I cannot do them and have not tried any. Exact menu names are not confirmed [UNKNOWN]. Commands are [DESIGNED], not run.

1. **Get decisions 1 to 3** from section 13, in writing.
2. **College creates the Supabase organization** and adds two administrators with two-factor sign-in.
3. **Create a staging project in the Singapore region.** Never create production first.
4. **Install the Supabase command-line tool.** It was not installed on this laptop [TESTED: `which supabase` found nothing, 2026-12-21]. Docker was installed [TESTED: `docker --version` reported 29.7.2, 2026-12-21].
5. **Run the database locally:** `supabase init`, then `supabase start`; copy the sketch into numbered migration files (each file describes one database change, applied in order) and run the 79 checks. [DESIGNED]
6. **Link the local folder to staging** with `supabase link`, push migrations with `supabase db push`, and re-run the checks on staging, plus the E2 probes. [DESIGNED]
7. **Create the Google sign-in credentials** in a Google Cloud project the college owns. Enable Google in Supabase Auth and enter the redirect address.
8. **Write and turn on the domain hook**, then test an outside account. [DESIGNED]
9. **Create the Resend account** and verify the sending domain by adding the DNS records (domain-name settings) the service gives you. This needs whoever owns the domain.
10. **Store the secrets** (`supabase secrets set ...`). The service key goes nowhere else, not the repository, not the website. [DESIGNED]
11. **Deploy the Edge Functions** with `supabase functions deploy`. Schedule the three jobs with pg_cron. [DESIGNED]
12. **Connect the repository to the website host.** Give it only the public project address and the public key. The public key is safe in a browser only because the rules protect the data, which is why T6 and T9 matter.
13. **Seed the first organization by hand**, with its officers' memberships, using the SQL editor. [DESIGNED]
14. **Run the first-week experiments** (section 12). Fix every failure. Use sample data until the Data Protection Officer replies.
15. **Run the Security Advisor, a restore drill, and the privacy notice** before any real data.

### Proposed contents of `docs/backend/RUNBOOK.md`

I have not created this file. These are its proposed contents, written against the sketch. None of these queries has run on a real project [UNKNOWN].

| Symptom | Look here, in this order |
|---|---|
| **Sign-in fails** | 1. The sign-in logs in the Supabase dashboard for the failing moment. 2. Does the person's email end in `@auf.edu.ph`? The hook refuses everything else. 3. Is the Google redirect address the same in Google's console and in Supabase? 4. Is the Google consent screen still in test mode? 5. Does the person have an active membership? Signed in with no membership shows an empty hub, not an error. |
| **Saving fails** | 1. The error text in the browser's console. 2. "cannot be edited" means the document was already sent: check `step`. 3. "row-level security" or "permission denied" means the person's role or term: `select role, active, starts_on, ends_on from memberships where user_id = '<id>'`. 4. A save that silently does nothing may be a stale-save; the app must send the version it started from. |
| **Files fail** | 1. The storage logs. 2. Is the link older than a few minutes? Ask for a new one. 3. "check constraint" on insert means a personal file with no delete date. 4. A missing file with a missing record may be T12 (cleaner crashed); compare the storage list to the `files` table. |
| **Approvals are stuck** | 1. The document: `select step, flag, owner_id from documents where id = '<id>'`. 2. Its history: `select action, from_step, to_step, actor, created_at from document_events where document_id = '<id>' order by id`. 3. Who holds the next office: `select user_id from memberships where org_id = '<org>' and role = '<role>' and active`. **If nobody does, nobody is notified and the document waits forever.** 4. The mail queue: `select id, attempts, last_error, run_after from outbox where done_at is null order by id`. Five attempts means it waits for a person. 5. A rate error from Resend means the daily limit (100). |
| **Reminders did not arrive** | Is the scheduled job registered, and did it run today? Does the event have a due date, and has the document already been sent? Is the person an active Treasurer? |
| **A printed code does not verify** | Was the document reopened (the code is cleared)? Was the code typed exactly? The check ignores case and spaces at the ends only. |

## 15. Questions for the reviewer, ranked by risk

1. **Functions that run with the maker's privileges.** `snapshot` leaked across organizations (T6). How would you find every such function and every function granted to signed-in users, and is this pattern acceptable at all, versus plain functions that rely on the row rules?
2. **Separation of duties.** Should `act` refuse a signer who already acted on this document, or who is its owner, and how should the one person who holds two offices be handled?
3. **Backups of stored files, and a restore that includes them.** What do you use, and how often do you drill it?
4. **Rewriting history.** An administrator can empty the history and edit frozen copies (T3). Is a chain of hashes (each history row stores a hash of the previous one) or an outside record of fingerprints worth the cost?
5. **Sign-in assumptions.** Do all `@auf.edu.ph` accounts work with Google sign-in? Can the university enforce two-step verification for officers? Is a hook better than restricting the domain in the university's own Google settings?
6. **Signing the exact copy.** Should `act` take the copy number the signer looked at, to close the unsend-and-resend window?
7. **The public check.** Is a 40-bit code with an unthrottled public function acceptable? Should the page hide the title? Should the printout carry the fingerprint?
8. **Where it runs.** Does the college have its own PostgreSQL or cloud account? Would a hosted service in Singapore satisfy the Data Protection Officer, and how would you plan a move away?
9. **Sending email.** Is the free tier plus a student-managed sending domain acceptable, or does the college have a mail relay with SPF and DKIM already set?
10. **Operations after graduation.** Who owns monitoring, the failed-job list and the on-call question once the students who built it have left?
