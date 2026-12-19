# WORKING RULES (every task, every session)
WHERE WORK HAPPENS
- Work on the repo directly (main branch) and use GitHub Actions for ALL running of tests and bots. Do not rely on a local sandbox to run the game, the bots or the tests.
- Read the repo with git and the GitHub CLI/API. Use `gh workflow run`, `gh run watch`, `gh run view --log-failed` to run and read results.
STEP DISCIPLINE
- Each task has numbered steps. Build steps contain NO testing and NO bug-fixing passes: write the code for that step only, then commit and push to main right away with the message "<Task> N/M: <what>".
- Do not run tests, bots or byte-identity checks in build steps. Do not go back and fix earlier steps while building. If you notice a problem, write it in the task's progress file under "Known issues to check in the final step" and keep going.
- ALL testing, bot runs, fixes and retuning happen only in the LAST step of a task, using the verify workflow. Fix, push, re-run until green, then stop.
PROGRESS FILE
- Each task has its own file in docs/progress/ (named in the task). Create it in step 1. After EVERY step, update it in the same commit as that step: step status (done/not done), commit SHA, files touched, decisions made, known issues. Start each session by reading it, and resume from the first step not marked done.
- Step 1 also records BASE_SHA: the commit just before the task started (git rev-parse HEAD before any change).
HARD GAME RULES (never break)
- Do NOT change anchor movement, hold/release/grab rules, gravity (380 flight, 520 rope), grab reach, or Overdrive logic. New mechanics act in free flight, or by touch, and never alter how anchors work.
- Levels that a task does not intentionally change must stay BYTE-IDENTICAL at every delay. New mechanics use their OWN seeded RNG, never the shared one. New table columns go at the END of LEVEL_COLS with 0 on every old row.
- Everything dangerous must be visible before it can matter. Lasers red, gold only for switches/pickups, amber only for warnings.
- Never more than two mechanics per level (final boss 40: up to three at low density). No wind with wells or portals.
