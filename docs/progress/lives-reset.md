# Lives reset per level (task file)

BASE_SHA: 25a414fcfeccbd57bcb11aeb93c055573b022cb9

## Problem
Hearts carried over between levels: startRun() sets lives = MAX_LIVES, but nextStage() (the NEXT button) went straight to startLevel() without touching lives, so a heart lost in level N stayed lost in level N+1 (and a level started on 1 heart could only earn 1 star).

## Steps
1. DONE - reset lives on NEXT (this commit)
   - Files: public/js/12-flow.js (nextStage: lives = MAX_LIVES before seq++), tools/test-replay.js (new check: NEXT after a clear, with 1 heart left, starts the next level with MAX_LIVES; level 1, level 3 and a bonus round)
   - Decision: bonus rounds also start with full hearts. The "+1 life" reward line after a bonus round still shows but no longer matters.
   - Layouts are not touched (lives do not enter level generation).

## Known issues to check in the final step
- Run verify (task = all) and check test-replay.js plus layout identity.
- Cosmetic: the "life back" line after a bonus round is now redundant (left as is).
