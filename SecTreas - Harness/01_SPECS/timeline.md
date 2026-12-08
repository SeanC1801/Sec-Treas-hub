# Timeline: everything done before January 2027

Router: [agents.md](../00_CORE/agents.md). Tasks: [treasurer.md](treasurer.md) (Nico), [secretary.md](secretary.md) (Ian). Progress: [PROGRESS.md](../../PROGRESS.md). Updated by Sean on November 30, 2026.

There is one deadline for everyone: everything is finished before January 2027. The last due date is Tuesday, December 29, and the final check on the live hub is Wednesday, December 30. There are no plan choices.

Due dates are **not fixed in advance**. Each person tells Claude when they will start, which weekdays they can work and how many hours a day. A script calculates the dates from the estimates below, the person approves them, and Sean's merge of their review puts them on `main` ([rules.md](../00_CORE/rules.md), part 11). [PROGRESS.md](../../PROGRESS.md) then shows them.

"Due" means the pull request is open and final (no flaws or errors on your localhost). Sean reviews pull requests within one day.

## Estimates

One day is about 4 hours: Claude writes the code in minutes, and most of the time goes into checking on desktop and phone, the task log, and the senior's answer.

| Task | Nico (Treasurer) | Ian (Secretary) | Estimate | Senior check |
|---|---|---|---|---|
| Review your section | T0 | S0 | 1 day | |
| First bug fix | T1 Budget Tracker buttons | S1 Minutes bottom bar | 0.5 day | |
| Second bug fix | T2 Copy link for signers | S2 Certificates bottom bar | 0.5 day | T2 |
| Senior's suggestion 1 | T5 Drive link on budget requests | S5 Events filters | 1 day | |
| Senior's suggestion 2 | T6 Editable budget requests | S6 Check marks and "not submitted" status | 1 day | T6 |
| Senior's suggestion 3 | T7 Sidebar: Budget Requests and Liquidation Reports | S7 No names on the sign-in screen | T7 1 day, S7 0.5 day | |
| Senior's suggestion 4 | T8 Send to the President for approval (screens) | S8 Access settings (screens) | 1 day | T8 |
| Senior's suggestion 5 | T9 Status timeline for each document | S9 Hand a document over to another officer | 1 day | |
| PDF and Word downloads | T3 | S3 | 2 days | T3, S3 |
| Real phone checks | T4 | S4 | 1 day | |

Your own tasks from the review (T10 and up, S10 and up) get an estimate when they are added: 0.5 day for a small fix, 1 day for a small feature, 2 days for a bigger one. Urgent ones are scheduled right after the review.

### Example

Nico starts Wed, Dec 9, works Monday to Saturday, 4 hours a day: the review is done on Dec 9, T1 and T2 on Dec 10 to 11, T5 on Dec 11, and the last task (T4) on Sat, Dec 19. With 2 hours a day on Monday, Wednesday and Friday only, the same work would end in January, so the script says **DOES NOT FIT** and the person must start earlier, work more, or drop tasks with Sean.

## Backend: database and security (Sean)

Sean builds the backend with Supabase ([backend-proposal.md](../02_CONTEXT/backend-proposal.md), chosen December 7; to be confirmed with the seniors and admins). T8 (send to the President) and S8 (access settings) are built as screens now and connected to the backend later.

Sean's backend dates:

- Dec 7 – 13: learn PostgreSQL and row level security; development project in Singapore; load the schema sketch and its tests; Google sign-in.
- Dec 14 – 20: memberships and the @auf.edu.ph restriction; private file storage; a data layer for budget requests in new files.
- Dec 21 – 27: liquidation, receipts and the Budget Tracker view; the status chain connected to the screens.
- Dec 28 – 31: restore test, security review, and a pilot for AUF-ACM only.
- January: email to the President, minutes and certificates, handovers, other organizations.

Nico and Ian do not work on the backend unless Sean gives them a task here. Their screens keep using sample data until the pilot.

## Daily rules

- At the start of each session, Claude shows all your tasks with their due dates and status, then says which is due next.
- Claude keeps your task file's Status line up to date, and you push it on your branch. [PROGRESS.md](../../PROGRESS.md) updates on its own a minute or two after each push (each push marks the tasks it touches as submitted); due dates and your approval come from `main` only ([rules.md](../00_CORE/rules.md), part 12).
- A task counts as finished only when Sean verifies it against the [rubric](../00_CORE/rubric.md) ([rules.md](../00_CORE/rules.md), part 13).
- At the end of each day you work, update your task log in `04_LOGS/tasks/`.
- If a task will be late, tell Sean that day and write it in [blocked.md](../03_TRACKING/blocked.md). Claude then proposes a new schedule and you approve it again.
- If a senior has not answered within a day, tell Sean.
