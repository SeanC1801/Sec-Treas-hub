# Text diet (round 4, section E): 2026-12-21

**Rule (Sean):** every string on a screen is either **Needed** (it prevents a mistake, carries information, or is a real instruction) or **Redundant** (it repeats the tab name, the sidebar, a toggle or the heading above it, or explains what a short label already says). Redundant strings are deleted.

**How the words were counted:** the visible words in the page area, with the sample data, the Treasurer signed in, at 1280 px. Screen-reader-only labels are not counted. Event names and amounts count too, because they are on screen. They are the same before and after.

| Screen | Before | After | Change |
|---|---|---|---|
| **Budget Tracker** | 92 | 64 | **−30%** |
| **Profile** | 182 | 80 | **−56%** |
| **Templates and guides** | 196 | 129 | **−34%** |
| Events (List) | 132 | 129 | −2% (the kicker; the rest is event data) |
| Inbox (empty) | 42 | 27 | −36% |

## Budget Tracker

| String | Verdict | What happened |
|---|---|---|
| "Treasurer · 1st semester, A.Y. 2026–27" (kicker) | "Treasurer" Redundant (the sidebar shows the role); the semester is Needed | Now "1st semester, A.Y. 2026–27" |
| "Budget Tracker" | Needed | Kept |
| "Every event's receipts against its approved budget. It fills itself from the liquidation reports." | Redundant: a subtitle that repeats the tab name | Deleted |
| "Allotted", "Excess" / "Deficit" and the three figures | Needed | Kept |
| "Actual expense" | Needed, but long | "Spent". The chapter sheet keeps the official column name. |
| "At a glance" / "Chapter sheet" (the switch) | Needed | Kept |
| "Each event at a glance" | Redundant: it repeats the switch above it | Deleted; the band now says "2 over budget" |
| "2 over budget" / "All within budget" | Needed | Kept, as the band's heading |
| "₱29.00 left · ₱1,971.00 of ₱2,000.00" (each row) | Spent is derivable (allotted minus left) | "₱29.00 left of ₱2,000.00"; "₱40.00 over ₱2,000.00" |
| "Nothing spent yet · ₱X allotted" | Needed, but long | "Nothing spent of ₱X" |
| Event names, "No approved budget yet" | Needed | Kept |

## Profile

| String | Verdict | What happened |
|---|---|---|
| "AUF-ACM Student Chapter" (kicker) | Redundant: the sidebar's logo names the chapter | Deleted |
| "Your account, the signatories and the officer list." | Redundant: a subtitle listing the sections below | Deleted |
| "You", the name, "Sign out" | Needed | Kept |
| "Treasurer · Signed in with your @auf.edu.ph Google account" | Needed: the role and the account; "Signed in with your" is filler | "Treasurer · @auf.edu.ph Google account" |
| "Sound and motion", "Sound", "Off/On", "Volume", "Play a sample" | Needed | Kept |
| The 50-word sound paragraph | Redundant: a short label works; the disclosure stays on the sign-in gate | Deleted |
| "Motion", "System / Full / Reduced" | Needed | Kept |
| "Reduced turns every movement into a short fade. System follows your device's setting." | Redundant: the three labels say it | Deleted |
| "Signatories" | Needed | Kept |
| "Each document prints the Treasurer or Secretary who prepared it. The others print on every Budget Request and Liquidation report." | Needed: prevents "why two Treasurers?"; long | "Printed on every Budget Request and Liquidation report, with the officer who prepared it." |
| "Our chapter", names, roles ("AUF-ACM Chair", "Treasurer · 1" …) | Needed | Kept |
| "The CSC: the letters go to them" | Needed: the group name; the rest repeats the two role lines | "The CSC" |
| "CSC Treasurer · the letter goes through", "CSC President · the letter is addressed to" | Needed: which line of the letter each one fills | "CSC Treasurer · Through line", "CSC President · Addressee" |
| "Officers", "These print in the letterhead footer of the Budget Request and Liquidation report." | Needed: where they print; long | "Printed in the letterhead footer." |
| "Name / Position / Section", "+ Add an officer", "Restore the chapter's defaults" | Needed | Kept |

## Templates and guides

| String | Verdict | What happened |
|---|---|---|
| "AUF-ACM Student Chapter" (kicker) | Redundant (sidebar) | Deleted |
| "What the hub prints on, how it works for you, and the chapter's deadlines." | Redundant: a subtitle listing the sections; it also collided with the big title | Deleted (the collision is gone) |
| "Templates" | Redundant: it repeats the page title | Deleted |
| File names | Needed | Kept |
| "PNG · Long bond, 8.5 × 13 in · prints behind Budget Requests and Liquidation reports" | Format and size Needed; "prints behind …" Redundant (the name says letterhead) | "PNG · Long bond, 8.5 × 13 in" |
| "JPG · A4 landscape · the artwork behind every certificate" | Same | "JPG · A4 landscape" |
| "PNG with a clear background" (×2) | Needed, but long | "PNG, transparent" |
| "How the hub works for the Treasurer" | Redundant: "for the Treasurer" repeats the role | "How it works" |
| Step 1 "Open an event in Events and tap Budget Request to start its draft. Send it …" | Needed (instruction) | "In Events, open an event and tap Budget Request. Send it to the AUF-ACM Chair once every line has an amount." |
| Step 2 "It goes to the Chair, then the Adviser, then the CSC …" **and** Deadlines "Approval path: …" | The same path said twice; the Deadlines line is not a deadline | Merged into step 2: "The Chair signs, the Adviser notes, the CSC Treasurer receives it and the CSC approves. Record the CSC's steps here." |
| Steps 3 and 4, both deadlines | Needed (instructions and dates) | Kept |

## Events

| String | Verdict | What happened |
|---|---|---|
| "AUF-ACM Student Chapter" (kicker) | Redundant (sidebar) | Deleted |
| A hidden sentence ("Tap an event to open its documents …"), never shown on screen | Dead text | Deleted from the code |
| "Events", "List / Grid", "Treasurer / Secretary", "Search", "New event" | Needed | Kept |
| Column heads, group names with counts, event rows, statuses in words | Needed (information) | Kept |

## Inbox

| String | Verdict | What happened |
|---|---|---|
| "Treasurer" (kicker) | Redundant: the sidebar shows the role | Deleted |
| "Budget Requests and Liquidation Reports that wait on you, and where the others are." | Redundant: a subtitle explaining the tab | Deleted |
| "Nothing waits on you, and nothing is out." + "When you send a budget request or liquidation report, it is listed here with who has it now." | Needed: tells a first-time user what will appear | Kept |

## Sign-in

| String | Verdict | What happened |
|---|---|---|
| "AUF-ACM Student Chapter · Treasurer and Secretary" | Needed: there is no sidebar on this screen | Kept |
| "SecTreas Hub" (display) and the 13-word lede | Needed: the hero (Sean's type spec) | Kept |
| "Sign in", "With your @auf.edu.ph Google account.", "Continue with Google", "Draft only: sign in as" | Needed | Kept |
| The sound gate's sentence | Needed: the sound gate must say in plain words what can play before anything does | Kept |

## The document (budget request)

| String | Verdict | What happened |
|---|---|---|
| Rail: event, date, venue, fund, allotted; the step list with Done / Not done | Needed | Kept |
| "These fill in the letter on page 1." | Needed: prevents typing the letter by hand | Kept |
| Field labels, options, "Next", "Continue" | Needed | Kept. "Next" (dock) and "Continue" (form) both move forward; that is two controls, and removing one needs Sean's OK (the new feature rule). |
