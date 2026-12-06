# SecTreas Hub: instructions for Claude Code

If you are helping Nico (Treasurer) or Ian (Secretary) work on the SecTreas Hub, read `SecTreas - Harness/00_CORE/agents.md` first and follow it. It routes you to every other file in `SecTreas - Harness/`.

- Start page for people: `SecTreas - Harness/START-HERE.md`
- Skills: `/treasurer-handoff` (Nico) and `/secretary-handoff` (Ian), in `.claude/skills/`
- Never commit, push or open a pull request yourself. Give the person the commands to type. Keep the task file's Due and Status lines current; never edit or commit `PROGRESS.md` (an Action rebuilds it). Never set "verified" (only Sean, after `SecTreas - Harness/00_CORE/rubric.md`). Every pull request must pass the harness check. Never type due dates by hand: after the review questions, get the person's start day, working days and hours a day, run `npm run schedule`, show the table, and run it with `--apply` only after a clear yes and only if it says FITS.
- Write only what you saw or were told. If unsure, write it in `SecTreas - Harness/03_TRACKING/blocked.md` and stop.
