# Backend draft: AWS, for the College of Computer Studies

Router: [agents.md](../00_CORE/agents.md). **Current design: [backend-proposal.md](backend-proposal.md) (Supabase).** Decisions: [decisions.md](../03_TRACKING/decisions.md).

Status: **REJECTED on December 7, 2026 as over-engineered for this project. Kept for reference only. Do not build from this file.** The chosen design is [backend-proposal.md](backend-proposal.md). Original status: draft written November 29, 2026. Take it to the seniors and the CCS admins. Once they agree, Sean records the decision in [decisions.md](../03_TRACKING/decisions.md) and the dates in [timeline.md](../01_SPECS/timeline.md).

## What this draft is built on

Sean, November 29, 2026:

- Used by the College of Computer Studies and its non-mandated organizations, with records kept for years.
- Run by CCS admins who know industry-level architecture.
- The budget is not set yet; paying for long-term use is planned.
- Ship safely while Sean learns AWS. Sean has worked with SQL, databases and backend APIs, mostly with Claude writing the code.
- Soft deadline: before January 2027.
- The seniors suggested considering AWS (serverless, a managed database, file storage), Convex or EC2.

## The recommended design

```mermaid
flowchart LR
  U[Officer's phone or laptop] --> W[Hub website]
  W -->|sign in| C[Cognito + Google]
  W -->|requests| G[API Gateway]
  G --> L[Lambda functions]
  L --> D[(Aurora PostgreSQL<br/>Serverless v2)]
  L --> S[(S3 private bucket<br/>photos and files)]
  L --> E[SES email]
  L -.-> M[CloudWatch logs]
```

| Part | AWS service | What it does here | What you learn |
|---|---|---|---|
| Website | Keep Vercel while building; S3 + CloudFront (or Amplify Hosting) for production | Serves the screens | Static hosting, HTTPS, domains |
| Sign-in | Cognito, with Google | Only @auf.edu.ph accounts get in | Authentication, tokens |
| API | API Gateway (HTTP API) | The front door the website calls | REST APIs, authorizers |
| Server code | Lambda (TypeScript) | Rules: who may create, sign, note, approve | Serverless functions, IAM roles |
| Database | Aurora PostgreSQL Serverless v2, through the RDS Data API | All records and history | SQL schema design, migrations, backups |
| Files | S3, private, short-lived links | Receipt photos, winner IDs, exported PDFs | Object storage, presigned URLs |
| Email | SES | "Please approve" email to the President | Sending domains, sandbox limits |
| Logs | CloudWatch | Find and debug errors | Logs, alarms |
| Setup as code | AWS CDK (TypeScript) | The whole setup written as code, repeatable | Infrastructure as code |

Region to propose: Singapore (`ap-southeast-1`), close to the Philippines. The admins decide, based on data rules.

### Why these choices

- **Serverless where possible.** Lambda runs only when someone uses it. This matches the seniors' "pay for what you use".
- **The database can pause.** Aurora Serverless v2 can scale to zero and pause when idle (AWS added this in November 2024; PostgreSQL 13.15, 14.12, 15.7, 16.3 or newer). Compute charges stop while paused; storage still costs. The first request after a pause can take up to about 15 seconds, so the hub must show a loading message and retry. Open connections, or an RDS Proxy, stop it from pausing.
- **Predictable-cost alternative:** a small always-on RDS PostgreSQL instance. Simpler to understand, no wake-up delay, but billed every hour. Compare both in the AWS Pricing Calculator.
- **PostgreSQL** keeps the SQL skills useful and the data portable.
- **Written as code (CDK)** so the admins can review changes, rebuild the setup, and hand it over each year.

### Not recommended now

- **EC2:** a server you patch, secure, back up and keep running yourself. More upkeep, no benefit at this size.
- **Memcache / ElastiCache:** a cache costs money and adds parts. Add it only if measurements show the database is too slow.
- **Convex:** the simplest to build with, but it is a separate platform, so the admins' AWS skills would not apply. A good fallback only if the AWS plan stalls.

## How the data is organized

Every record belongs to an organization and an academic year, so many organizations and many years fit.

- `organizations`: each CCS organization.
- `users`: one per @auf.edu.ph account.
- `memberships`: user + organization + role (Treasurer, Secretary, core officer, President, Adviser) + access on or off + term dates.
- `events`, `budget_requests`, `budget_lines`, `liquidation_reports`, `receipts`, `minutes`, `certificate_batches`: with `org_id`, `academic_year`, `term`.
- `files`: which S3 object belongs to which record, and who uploaded it.
- `status_events`: append-only history of every status change and handover (who, when, from, to, note).
- Nothing is hard-deleted; old records are archived.

## Security checklist

1. AWS account owned by the college, not a student's personal account. Turn on MFA; never use the root account for daily work; admins sign in through IAM Identity Center.
2. Separate **development** and **production** accounts (AWS Organizations).
3. Sign-in limited to @auf.edu.ph (a pre sign-up Lambda trigger that rejects other domains; to be tested).
4. Every Lambda checks the user's membership and role before reading or writing. Add PostgreSQL row level security as a second lock.
5. Each Lambda gets only the permissions it needs (least privilege).
6. Database password in Secrets Manager; no keys in the code or the repo.
7. S3 bucket: public access blocked, encryption on, files opened only through short-lived links.
8. Backups on, with point-in-time recovery; **practice a restore** before launch.
9. CloudWatch alarms for errors; AWS Budgets alerts for spending.
10. Student data: ask the college's data protection officer about the Data Privacy Act of 2012 (RA 10173) before real data goes in.
11. Test every role, a user from another organization, and a signed-out visitor.

## Costs: what to put in the budget request

- New accounts (since July 2025) get up to $200 in credits and a free plan that ends after 6 months or when credits run out. A long-term system needs a paid plan from the start of production.
- Things that cost money: database compute and storage, backups, S3 storage, Secrets Manager, data transfer, CloudWatch logs beyond free amounts. Lambda, API Gateway, Cognito and SES have free allowances or low per-use prices; check each.
- Cognito: the Lite and Essentials tiers include 10,000 monthly active users free for direct or Google sign-in.
- SES starts in a sandbox (verified addresses only, 200 emails a day). Request production access before launch.
- Build the estimate with the AWS Pricing Calculator for Singapore, using expected organizations, officers and photos per year. Do not quote numbers to the college without it.
- Ask whether the college can join an AWS education program for credits or training.

## What changes in the hub

Today everything is saved in the browser (`localStorage` and IndexedDB). The backend needs one data layer in the front-end that calls the API instead. It touches `src/prototype.js`, `src/hub.js`, `src/minutes.js`, `src/certs.js` and `src/events.js`, which Nico and Ian are changing. Start the data layer after their current pull requests are merged, or agree one owner per file, to avoid conflicts. Use sample data until the security checklist passes.

## Study and build plan (soft deadline: before January)

Aim for December 31: a **pilot for AUF-ACM only** with sign-in and budget requests saved to AWS. Full rollout to all organizations comes after January. Anything more before January is very tight while learning AWS.

| Week | Study | Build | Done when |
|---|---|---|---|
| Nov 30 – Dec 6 | AWS basics: accounts, regions, IAM, billing | Admins set up accounts, MFA, budgets; first Lambda with CDK | You can deploy and delete a small stack, and a spending alert exists |
| Dec 7 – 13 | API Gateway, Lambda, S3, SQL schema design | Tables, one API route, file upload | A request saves a row and a photo in development |
| Dec 14 – 20 | Cognito, tokens, roles | Google sign-in limited to @auf.edu.ph; memberships | Each role can only do what it should |
| Dec 21 – 27 | Backups, logs, errors (holiday week, plan lightly) | Budget requests and status history end to end | A budget request is created, signed, noted and its history shows |
| Dec 28 – 31 | Security review | Restore test; pilot for AUF-ACM | Checklist passed with the admins |
| January onward | SES, scaling, handover | Email, liquidation, minutes, certificates, more organizations | Rollout plan agreed with CCS |

## Questions for the seniors and CCS admins

1. Who owns the AWS account, and who are the admins (at least two)?
2. What monthly budget is proposed, and who approves spending?
3. Aurora Serverless (pauses, variable cost) or a small RDS instance (always on, steady cost)?
4. Do the admins prefer CDK, Terraform or another tool?
5. Where must the data be stored, and does the data protection officer need to review it?
6. Which organizations join, and when?
7. How many years of history, and who may see past years?
8. Will the website move from Vercel to AWS for production?
9. Is a December 31 pilot for AUF-ACM only acceptable?

## Sources

- [AWS Free Tier FAQs](https://aws.amazon.com/free/free-tier-faqs/) and [the July 2025 change](https://aws.amazon.com/about-aws/whats-new/2025/07/aws-free-tier-credits-month-free-plan/)
- [Aurora Serverless v2 auto-pause](https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-serverless-v2-auto-pause.html) and [scaling to zero](https://aws.amazon.com/blogs/database/introducing-scaling-to-0-capacity-with-amazon-aurora-serverless-v2/)
- [Aurora pricing](https://aws.amazon.com/rds/aurora/pricing/)
- [Amazon Cognito pricing](https://aws.amazon.com/cognito/pricing/)
- [Amazon SES production access](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html)

Prices and free allowances change. Check them again before the budget request.
