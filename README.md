# SecTreas Hub

A web app for the AUF-ACM Student Chapter's Treasurer and Secretary. Fill in a form and the hub makes the official document (budget requests, liquidation reports, minutes, certificates) in the chapter's format, ready to print, and tracks its approval status.

Officers working on the hub (Nico and Ian): start at [SecTreas - Harness/START-HERE.md](SecTreas%20-%20Harness/START-HERE.md).

## Setup

```
git clone https://github.com/SeanC1801/Sec-Treas-hub.git
cd Sec-Treas-hub
npm install
npm run dev
```

Then open http://localhost:5173. All data in the draft is sample data, saved in your browser only.

## Progress

The section below is updated automatically from the task files (the same data as [PROGRESS.md](PROGRESS.md)). Do not edit it by hand.

<!-- PROGRESS:START -->
_Updated 2026-12-15. A task is finished only when Sean has verified it against the [rubric](SecTreas%20-%20Harness/00_CORE/rubric.md)._

### Summary

| Who | Deadlines approved | Verified | Submitted (waiting for Sean) | Tasks left | Late | Next due |
|---|---|---|---|---|---|---|
| Nico (Treasurer) | Not yet | 9 of 9 | 0 | 0 | 0 | All done |
| Ian (Secretary) | Not yet | 0 of 12 | 4 | 12 | 0 | Waiting for start day and approval |

### Nico (Treasurer)

Task file: [treasurer.md](SecTreas%20-%20Harness/01_SPECS/treasurer.md)

| Task | Title | Estimate | Due | Status | Days left | Submitted | Verified | From | Pull request | Read from |
|---|---|---|---|---|---|---|---|---|---|---|
| T0 | Review your section (do this first) | 1 day | Not set (not approved yet) | Verified | Done |  | Tue, Dec 15 | Sean's starting list (Nov 20) | https://github.com/SeanC1801/Sec-Treas-hub/pull/2 | main |
| T1 | Make the Budget Tracker's Open and Start buttons easy to tap | 0.5 day | Not set (not approved yet) | Dropped: Nico skipped it as a minor issue and Sean agreed; the buttons are still 37 × 26 px (F3) | Not needed |  |  | Sean's starting list (Nov 20) |  | main |
| T2 | Bring back "Copy link" for documents waiting on a signer | 0.5 day | Not set (not approved yet) | Dropped: Nico replaced Copy link with Copy as image; links come back with the planned inbox | Not needed |  |  | Sean's starting list (Nov 20) |  | main |
| T3 | Download the Budget Request and Liquidation Report as PDF and Word | 2 days | Not set (not approved yet) | Verified | Done |  | Tue, Dec 15 | Sean's starting list (Nov 20) | https://github.com/SeanC1801/Sec-Treas-hub/pull/2 | main |
| T4 | Test on a real Android phone | 1 day | Not set (not approved yet) | Dropped: Nico skipped it and Sean agreed; the officers test the prototype instead | Not needed |  |  | Sean's starting list (Nov 20) |  | main |
| T5 | Add a Google Drive link to each budget request | 1 day | Not set (not approved yet) | Dropped: Nico skipped it and Sean agreed | Not needed |  |  | senior's suggestion (Nov 24) |  | main |
| T6 | Make budget requests editable at any stage | 1 day | Not set (not approved yet) | Dropped: Nico skipped it and Sean agreed | Not needed |  |  | senior's suggestion (Nov 24) |  | main |
| T7 | Add Budget Requests and Liquidation Reports to the sidebar | 1 day | Not set (not approved yet) | Verified | Done |  | Tue, Dec 15 | senior's suggestion (Nov 24) |  | main |
| T8 | Send to the President for approval (screens now, email later) | 1 day | Not set (not approved yet) | Verified | Done |  | Tue, Dec 15 | senior's suggestion (Nov 24) |  | main |
| T9 | Show a status timeline for each document | 1 day | Not set (not approved yet) | Verified | Done |  | Tue, Dec 15 | senior's suggestion (Nov 24) |  | main |
| T10 | Inbox tab for Budget Requests and Liquidation Reports | 1 day | Not set (not approved yet) | Verified | Done |  | Tue, Dec 15 | your review (2026-12-10) | https://github.com/SeanC1801/Sec-Treas-hub/pull/7 | main |
| T11 | Review a Budget Request: mark changes, then approve or send back | 2 days | Not set (not approved yet) | Verified | Done |  | Tue, Dec 15 | your review (2026-12-10) | https://github.com/SeanC1801/Sec-Treas-hub/pull/7 | main |
| T12 | Treasurer: see the marked changes, fix or confirm, and send again | 1 day | Not set (not approved yet) | Verified | Done |  | Tue, Dec 15 | your review (2026-12-10) | https://github.com/SeanC1801/Sec-Treas-hub/pull/7 | main |
| T13 | Review for Liquidation Reports | 2 days | Not set (not approved yet) | Verified | Done |  | Tue, Dec 15 | your review (2026-12-10) | https://github.com/SeanC1801/Sec-Treas-hub/pull/7 | main |

### Ian (Secretary)

Task file: [secretary.md](SecTreas%20-%20Harness/01_SPECS/secretary.md)

| Task | Title | Estimate | Due | Status | Days left | Submitted | Verified | From | Pull request | Read from |
|---|---|---|---|---|---|---|---|---|---|---|
| S0 | Review your section (do this first) | 1 day | Not set (not approved yet) | Not started | Waiting for approval |  |  | Sean's starting list (Nov 20) |  | main |
| S1 | Minutes: keep the bottom bar at the bottom | 0.5 day | Not set (not approved yet) | Submitted | Waiting for Sean | Thu, Dec 10 |  | Sean's starting list (Nov 20) |  | main |
| S2 | Certificates: stop the bottom bar covering the signatory fields | 0.5 day | Not set (not approved yet) | Submitted | Waiting for Sean | Thu, Dec 10 |  | Sean's starting list (Nov 20) |  | main |
| S3 | Download Minutes and Certificates as PDF and Word | 2 days | Not set (not approved yet) | Not started | Waiting for approval |  |  | Sean's starting list (Nov 20) |  | main |
| S4 | Test on a real Android phone | 1 day | Not set (not approved yet) | Not started | Waiting for approval |  |  | Sean's starting list (Nov 20) |  | main |
| S5 | Filter events by date and by when they take place | 1 day | Not set (not approved yet) | Not started | Waiting for approval |  |  | senior's suggestion (Nov 24) |  | main |
| S6 | Check marks on finished documents, and "Not submitted yet" | 1 day | Not set (not approved yet) | Not started | Waiting for approval |  |  | senior's suggestion (Nov 24) |  | main |
| S7 | No names on the sign-in screen | 0.5 day | Not set (not approved yet) | Not started | Waiting for approval |  |  | senior's suggestion (Nov 24) |  | main |
| S8 | Access settings: who can use the hub (screens now, rules later) | 1 day | Not set (not approved yet) | Not started | Waiting for approval |  |  | senior's suggestion (Nov 24) |  | main |
| S9 | Hand a document over to another officer | 1 day | Not set (not approved yet) | Not started | Waiting for approval |  |  | senior's suggestion (Nov 24) |  | main |
| S10 | Secretary hub fixes from the December 10 audit | 1 day | Not set (not approved yet) | Submitted | Waiting for Sean | Thu, Dec 10 |  | Sean's audit (Dec 10) |  | main |
| S11 | Send Minutes and Certificates to the AUF-ACM Chair: inbox, review and status timeline | 2 days | Not set (not approved yet) | Submitted | Waiting for Sean | Tue, Dec 15 |  | Sean (Dec 15): "copy the process for documentation submission and status timelines from treasurer to secretary" |  | main |

### Pushed work not linked to a task

None. Every pushed branch is linked to a task.
<!-- PROGRESS:END -->
