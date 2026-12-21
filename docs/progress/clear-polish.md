# Clear-screen polish (task file)

BASE_SHA: 28944ef20058ebea9b3720ac1f78c2fb80d9c42e

## Steps
1. DONE - three changes (this commit)
   - Removed the "+1 LIFE RESTORED" line after bonus rounds (index.html #lcLife, lifeBack + lives++ in levelComplete). Lives reset on NEXT since lives-reset, so the reward did nothing. Bonus stars/score unchanged (they never used lives).
   - Star sound (Snd.shard) and a short vibration (Haptic.buzz('star')) now fire when each star lands (+300 ms after it starts), not at its start. Tap-to-skip stays silent (Anim.later byTimer=false).
   - "ALL LEVELS CLEARED": finishCelebration() in 11-ui.js, two waves of confetti (gold/cyan/pink/white) from the stars, plus Haptic 'finish' pattern. Runs only from finalClearUI, which already runs once per save (save.finishedGame). Skipped with reduced motion.
   - Finish screen: the MENU button is now HOME (home icon, same as the other result screens); same handler (btnFnMenu).
   - Files: index.html, public/js/06-haptics.js, 09-simulation.js, 11-ui.js, src/style.css

## Known issues to check in the final step
- Run verify (task = all).
- Previewed in a standalone page only; check the bonus-round clear screen (no life line), star timing on a phone, and the finish screen once.
