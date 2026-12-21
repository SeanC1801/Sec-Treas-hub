# SecTreas Hub: instructions for Claude Code

The hub is a Vite app (`src/`) for the AUF-ACM Student Chapter's Treasurer and Secretary. The officer handoff (task files, skills, progress tracking) finished on December 15, 2026 and was removed; its records are in `docs/history/`.

- Local commits in this repository are allowed (Sean, Dec 22, 2026). Never push, open a pull request or change a remote without Sean's explicit approval.
- Write only what you saw or were told. If something is unclear, ask.
- Never remove an existing feature (views, filters, cover photos, any control) without asking Sean first.
- Ideas set aside for later go in the README's "Ideas for later" section; take an idea off the list when it is built.
- Record each decision in `docs/history/decisions.md` and each change in `docs/history/changelog.md`.
- The backend is a separate repository (`sectreas-hub-backend`). This one talks to it only through its contract; never import backend code or copy its test data here.
- Demo and live never mix: demo data stays behind `src/mode.js`; keep `npm run check:mode` passing.
- Sample data only: no real receipts, personal data or keys in the code or the repository.
