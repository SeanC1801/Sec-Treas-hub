# T10: Inbox tab for Budget Requests and Liquidation Reports

Router: [agents.md](../../00_CORE/agents.md). Log rules: [rules.md](../../00_CORE/rules.md), part 10. Changelog: [changelog.md](../changelog.md).

- Who: Nico
- Task file: 01_SPECS/treasurer.md, T10
- Branch: Treasurer (Nico, 2026-12-10: "we will alwyas work on treasurer branch")
- Due: not set yet (Nico, 2026-12-10, on scheduling: "skip for now")
- Started: 2026-12-10
- Status: in progress

## 1. Initial: how it is before any change

- What the person saw, in their words: "i was planning an inbox wherein the president will receive a \"Verify document\" request from the treasurer"
- What the AI saw, with proof: no inbox; a signer finds documents with the "Needs action" filter on Events and acts in the "Who signs" panel (`openPath()` in `src/hub.js`).
- Also seen: a request returned while closed opened with its steps locked and no Send button (headless test: `"send":false,"lockedSteps":4`).

## 2. Plan (agreed before any change)

- Plan in plain words: an Inbox tab for the Treasurer, President and Adviser, worked out from each document's status. Part 1 of 4 (T10 to T13).
- Files to change: `src/review.js`, `src/review.css` (new), `src/hub.js`, `index.html`
- Agreed by Nico on 2026-12-10: approved the plan in Claude Code's plan approval step.

## 3. Senior check

- Needed: not for the inbox list; yes for T11 to T13 (they change how documents are approved).
- Asked Alexis on: not asked
- Answer on: none

## 4. Changes (one line per step, in order)

- 2026-12-10 `src/review.js`: builds the inbox lists from each document's status.
- 2026-12-10 `src/hub.js`: Inbox tab, waiting count in the sidebar, hidden in Secretary mode.
- 2026-12-10 `index.html`: inbox icon and the new stylesheet.
- 2026-12-10 `src/review.css`: count in the sidebar; "1 document" no longer wraps.
- 2026-12-10 `src/prototype.js`: `go()` opens a returned document at Preview, where it can be fixed and sent again.
- 2026-12-10 `src/hub.js`, `src/review.css`: the Adviser sees a Budget Request or Liquidation Report only once the President has signed it. Nico, asked "Should the document be completely hidden from the Adviser until Lauren has approved it?": "yes". Checked in headless Edge (inbox and event page, before and after signing), and the Adviser's return reaching the Treasurer.

## 5. Checks

- Desktop (1280 px or wider): passed in headless Edge: send, President inbox, return with a note, Treasurer inbox, reopen with Send button, Secretary has no Inbox tab. Not yet checked by Nico.
- Phone (375 px, and real phone if used): President inbox at 375 px in headless Edge, no sideways overflow. Real phone not checked.
- Bottom bar stays at the bottom: not checked
- Console errors: none in the headless run
- `npm run build`: passed
- Not checked: the Adviser's inbox on screen, a Liquidation Report in the inbox, the CSC "Record" list, the collapsed sidebar, the phone drawer.

## 6. Commands given to the person (they typed these)

```
git add src/review.js src/review.css src/hub.js src/prototype.js index.html "SecTreas - Harness/01_SPECS/treasurer.md" "SecTreas - Harness/04_LOGS"
git commit -m "T10: inbox for budget requests and liquidation reports"
git push origin Treasurer
```

## 7. Final

- Pull request: none yet
- Final: no, still to do: Nico's own check on desktop and phone
- Sean told: pull request comment no, direct message no
- Changelog entry added: no
- Due: not set / Done: not done / Late: not applicable
- Merged by Sean: not merged
