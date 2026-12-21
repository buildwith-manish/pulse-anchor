# Star reveal animation (task file)

BASE_SHA: 4ad4a32aeceb45df19b43a262bf076cb023a99c4

## Goal
Better reveal animation for the existing crystal star on the level-clear screen and on the "all levels cleared" screen. The star icon, star counts and gameplay are unchanged.

## Steps
1. DONE - star reveal animation (this commit)
   - Files: public/js/11-ui.js (crystalBurst(), called from revealClear and finalClearUI), src/style.css
   - Star slams in (scale/tilt overshoot), then the 10 facets flash white bottom-up, 10 sparks fly out, a gold ring and bloom open, a glint shows on the top tip.
   - Tap-to-skip (Anim.skip) and reduced motion (html.rm, Anim.on()) behave as before; no overlay is created when motion is reduced.
   - Fixed: the shop's global `.pop` (pink box-shadow flash) no longer applies to #lcStars / #fnStars stars.
   - Decisions: overlay SVG is created per earned star and removed after 1.6 s; celebration sound timing unchanged (1300 ms).

## Known issues to check in the final step
- Previewed only in a standalone page with the game's CSS/JS, not inside the running game: check on a phone-size level-clear screen and the finish screen.
- Verify workflow not yet run for this change.
