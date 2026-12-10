# Findings: check of the hub on November 20, 2026

Router: [agents.md](../00_CORE/agents.md). Back to: [overview.md](../02_CONTEXT/overview.md). Tasks that fix these: [treasurer.md](../01_SPECS/treasurer.md), [secretary.md](../01_SPECS/secretary.md).

## How the hub was checked

- Sizes: desktop at 1280 px and 1440 px wide, phone at 375 px wide.
- Every visible button, link and field on each screen was scrolled into view and tested for:
  - covered by something else,
  - running off the edge of the screen,
  - too small to tap (under 32 px),
  - missing a name for screen readers.
- Every safe button on the hub screens was pressed to make sure it does something. Delete, send, sign-out and print buttons were skipped.
- The bottom bar on each step was checked while scrolling to the end of the page.
- The four download links in Templates and guides were opened.
- The browser console was watched for errors.

## What passed

- Sign-in screen: all buttons clear on desktop and phone.
- Sidebar: open, collapse, and phone drawer (menu button, close by tapping outside or pressing Esc) all work.
- Events: grid view, list view, the View menu, filters, search, New event, the event page, Edit name/dates/venue, Add photo, and Back to all events. Nothing covered, nothing dead.
- Budget Tracker: all buttons respond; totals still add up (₱14,750.00 allotted, ₱14,591.45 actual, ₱158.55 excess).
- Profile and Templates and guides: everything responds; all four downloads open.
- Budget Request (Details, Program flow, Budget, Preview & print) and Liquidation Report (Request, Receipts, Proof, Preview & print), on desktop and phone: nothing covered; the bottom bar stays at the bottom; the last item on each page can be scrolled above it.
- Phone: the menu button stays in the top-left corner while scrolling and is never covered.
- No errors in the browser console.

## Bugs found

### F1. Minutes: the bottom bar scrolls away and covers content (phone and desktop)

- Where: Minutes, every step (Details, Notes, Action items, Preview & print).
- Steps to see it:
  1. Switch to Secretary on the Events page.
  2. Open Code in the Dark, then "Minutes · Meeting, Sep 11, 2026".
  3. Scroll down on Details.
- What happens: the "Next / Continue" bar moves up with the page and ends up in the middle of the screen, covering attendee names. On Preview & print (desktop) the Print / Back to draft bar floats over the printed page. Buttons hit while checking: an attendee chip, "Everyone was there", "Delete these minutes", a topic heading, a topic note, an action item.
- What should happen: the bar stays fixed at the bottom of the screen, like it does in the Budget Request.
- Why: the bar (`.dock-wrap`, built in `src/minutes.js`, styled in `src/styles.css`) sits inside `#sec`, and `#sec` is the element that scrolls (`src/minutes.css`, `overflow:auto`). So the bar scrolls with the content.
- Fixed by task: [secretary.md](../01_SPECS/secretary.md), S1. **Fixed on 2026-12-10** (branch `secretary/S1-secretary-fixes`): the bar is `position:sticky` at the bottom of `#sec`, and the screen is a column so it also sits at the bottom on short pages.

### F2. Certificates: the bottom bar covers the signatory fields (desktop)

- Where: Certificates, Details step, desktop.
- Steps to see it:
  1. Switch to Secretary on the Events page.
  2. Open General Assembly, then its certificate batch.
  3. Scroll to the bottom of Details.
- What happens: the "Next / Continue" bar sits on top of the "Left" signatory's name and title fields, even when scrolled all the way down.
- Why: same cause as F1. The bar is inside `#cert`, which is the element that scrolls (`src/certs.css`).
- Fixed by task: [secretary.md](../01_SPECS/secretary.md), S2. **Fixed on 2026-12-10**, same fix scoped to `#cert`. The audit found it worse than first noted: after scrolling, the bar floated mid-screen on desktop and at the top on a phone.

### F3. Budget Tracker: the Open and Start buttons are too small to tap

- Where: Budget Tracker, the "Budget Request Document" and "Liquidation Report Document" columns. Desktop and phone.
- What happens: each Open / Start button is about 37 × 26 px. The hub's rule is at least 44 px tall.
- Code: `renderTracker()` in `src/hub.js`; style `.tk-tbl .docs .textbtn` in `src/hub.css`.
- Fixed by task: [treasurer.md](../01_SPECS/treasurer.md), T1.

## Not bugs (checked and fine)

- Budget Request, Budget step: the Qty and Price each fields look covered, but they sit inside the closed "Work it out from quantity × price" section, so they are hidden on purpose.
- Add photo on an event page opens the computer's file picker. It works; the check cannot see the picker.
- The glass bottom bar blurs content that scrolls under it. Everything can still be scrolled above it.

## Missing features (not bugs)

- Copy link for documents waiting on the President or Adviser was removed with the old Home page. Task: [treasurer.md](../01_SPECS/treasurer.md), T2.
- No PDF or Word download. Every document can only be printed. Tasks: [treasurer.md](../01_SPECS/treasurer.md), T3 and [secretary.md](../01_SPECS/secretary.md), S3.
- Not yet tested on a real Android phone: glass effect speed, camera for photos, printing. Tasks: [treasurer.md](../01_SPECS/treasurer.md), T4 and [secretary.md](../01_SPECS/secretary.md), S4.

## Secretary hub audit: December 10, 2026

Checked by Claude for Sean, signed in as Ian (Secretary), at desktop (1024 px) and phone (375 px). Ian handed the Secretary side to Sean; Sean approved each fix below before it was made. All fixed on branch `secretary/S1-secretary-fixes` ([secretary.md](../01_SPECS/secretary.md), S1, S2 and S10).

| # | What was wrong | Fix |
|---|---|---|
| F4 | Certificates: a name too long for one line printed cut off at both edges; the preview page did not warn, and "Print all" still printed it. | Names that don't fit on one line at the smallest size wrap onto two balanced lines. A name too long even for two lines is flagged on the page and in Names, and "Print all" is blocked until it is shortened. |
| F5 | Minutes marked "Final" could still be edited with no notice. | Final minutes are locked (read-only) with a note and a "Back to draft" button, like an approved budget request. |
| F6 | The Secretary had no list of all minutes or certificate batches; minutes were found only if they mentioned an event's name. | "Minutes" and "Certificates" in the sidebar (Secretary only) open the existing lists. |
| F7 | On final minutes the main button was "Back to draft" and Print was secondary. | Final: Print is the main button. Draft: "Mark as final" stays the main button. |
| F8 | Attendee and "assigned" chips showed selection only by a darker border (unselected border about 24% opacity), 36 px tall. | Selected chips are filled dark with a check mark; unselected have a stronger border; 44 px tall. |
| F9 | Minutes preview on a phone was about 7 px text with no way to enlarge it. | "Zoom in to read" (phones) shows the pages at real Letter width (16 px text), scrolled sideways. |
| F10 | Event cards and headers led with budget status while working as Secretary. | As Secretary, the summary starts with certificates and minutes ("No certificates yet · 1 meeting · …"). |
| F11 | Certificate names printed exactly as typed, mixing "Jose Rizal" with all-capital names. | Names always print in capitals; the Names box keeps what was typed. |
| F12 | After signing in, the "Signed out" message was still showing. | The message is cleared on sign-in (everyone). |
| F13 | Phone step tabs were cut off at the edge ("tails"), with no sign the strip scrolls. | The tab strip fades at its edges. |
| F14 | Ian could switch to the Treasurer view. | A Secretary always works as Secretary; the switch is hidden for them. Treasurers keep it. |
| F15 | Certificates: the left panel's name count stayed at the old number while typing ("Names 3" beside "12 names"). Found by Sean in testing. | The count updates as you type. |
| F16 | Certificates: repeated names gave one warning line per repeat (all saying "listed twice", even for four copies) and still printed. Found by Sean in testing. | One summary ("3 names are repeated (9 extra lines)") with a "Remove repeats" button (keeps the first of each, with Undo). "Print all" is blocked until each name is listed once. Fixed on branch `secretary/S10-certificate-repeats`. |

Not changed: Treasurer screens (checked after the fix: the Budget Request bar, the switch and the sidebar are as before).

