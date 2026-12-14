# T11 and T12: review a Budget Request, and the Treasurer's side of it

Router: [agents.md](../../00_CORE/agents.md). Log rules: [rules.md](../../00_CORE/rules.md), part 10. Changelog: [changelog.md](../changelog.md).

- Who: Nico
- Task file: 01_SPECS/treasurer.md, T11 and T12 (built together, so a sent-back request can be seen)
- Branch: Treasurer
- Due: not set yet
- Started: 2026-12-10
- Status: in progress

## 1. Initial: how it is before any change

- What the person saw, in their words: "i need you to let lauren highlight or choose a specific part of a document and comment. or change directly into the paper"
- What the AI saw, with proof: the "Who signs" panel only had "Mark as signed/noted" and "Return with a note" (`renderPath()` in `src/hub.js`).

## 2. Plan (agreed before any change)

- Plan in plain words: tap a printed part of the paper to comment, change or remove it; approve, apply and approve, or send back; the Treasurer sees the marks and confirms, applies or edits.
- Files to change: `src/review.js`, `src/review.css`, `src/prototype.js`, `src/hub.js`
- Agreed by Nico on 2026-12-10: approved the plan; answered "Treasurer confirms first", "Whole fields", "President and Adviser".

## 3. Senior check

- Needed: yes, it changes how documents are approved.
- Asked Alexis on: not asked
- Answer on: none

## 4. Changes (one line per step, in order)

- 2026-12-10 `src/review.js`: the review screen (marks, approve, send back, confirm, apply and resend).
- 2026-12-10 `src/review.css`: how the screen and the red and green marks look.
- 2026-12-10 `src/prototype.js`: printed values tagged with `data-rv`; marks saved with each request; cleared on send and unsend.
- 2026-12-10 `src/hub.js`: Budget Requests open on the review screen; a request waiting for confirmation cannot be signed from the panel.

## 5. Checks

- Desktop (1280 px or wider): passed in headless Edge: mark, close and reopen, send back, apply and resend, apply and approve, confirm, Adviser change back to President, both sign, CSC panel. Not yet checked by Nico.
- Phone (375 px, and real phone if used): Treasurer screen seen at 375 px; the paper scrolls sideways inside the screen. Marking on a phone and a real phone not checked.
- Bottom bar stays at the bottom: yes on the review screen in the screenshots
- Console errors: none in the headless run
- `npm run build`: passed
- Not checked: program flow marks, print and downloads after the tagging, keyboard-only use.

## 6. Commands given to the person (they typed these)

```
git add src index.html "SecTreas - Harness/01_SPECS/treasurer.md" "SecTreas - Harness/04_LOGS"
git commit -m "T10 T11 T12: inbox and review for budget requests"
git push origin Treasurer
```

## 7. Final

- Pull request: none yet
- Final: no, still to do: Nico's own check, Alexis's answer
- Sean told: pull request comment no, direct message no
- Changelog entry added: no
- Due: not set / Done: not done / Late: not applicable
- Merged by Sean: not merged
