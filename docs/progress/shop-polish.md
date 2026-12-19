# Shop polish progress

BASE_SHA = 887a1294c55890f657d93118f03514911694b7a8

Scope: shop screen look and feel only (index.html #shop, src/style.css, public/js/11a-shop.js, 11b-shop-econ.js, tools/test-shop.js). No game rules, levels, anchors, physics, Overdrive or RNG touched. Prices, SHOP_ECON, item ids, save format unchanged.
Goal: make the try-on room feel top class: browse with a thumb, feel every action, never wonder what to do next.

## Steps
| Step | Status | Commit | Files touched |
|---|---|---|---|
| 1/5 Swipe to browse, snapping row, counter | done | see git log ("Shop polish 1/5") | index.html, src/style.css, public/js/11a-shop.js, docs/progress/shop-polish.md |
| 2/5 Buy moment (celebration, gem count-down, haptics) | done | see git log ("Shop polish 2/5") | index.html, src/style.css, public/js/11a-shop.js, public/js/11b-shop-econ.js, docs/progress/shop-polish.md |
| 3/5 Smart tabs (can-afford dots, jump to next goal) | not done | | |
| 4/5 Visual polish (sliding tab pill, stage label with price chip, edge fades) | not done | | |
| 5/5 Verify | not done | | |

## Step 1 decisions
- Swipe left/right on the stage = next / previous item in the current tab (needs 40px and mostly horizontal). Hold still for 170 ms = compare (before: instant), so a swipe never flashes the equipped look. Arrow keys on the stage also browse. At the ends the stage gives a small nudge instead of wrapping.
- shopSelect now smooth-scrolls the row to centre the chosen item (instant in reduced motion). Row has scroll snap and soft edge fades; selected tile lifts 3px.
- Counter chip "3 / 8" on the stage (bottom right on phones up to 420px wide, top centre otherwise). Hint text now "Hold to compare / swipe to browse".
- Haptic.buzz('latch') and Snd.ui() on each step.

## Step 2 decisions
- Buying: gem balance counts down with an ease-out tween (250-700 ms, instant in reduced motion), confetti burst + ring in the item's rarity colour on the live stage (uses the preview scene's own particles; skipped in reduced motion), a toast on the stage ("Plasma equipped" / "<Bundle> is yours"), green pulse ring on the button, Haptic 'star'. Equip: toast + Haptic 'latch'. Not enough gems: gem chip shakes + Haptic 'warn' (as well as the existing sound and message).
- Economy, prices, confirm sheet and save are untouched.

## Known issues to check in the final step
- Not run in a browser (build step). Check swipe vs hold on touch and mouse, the counter position at 360x640 (does it cover the stage label?), keyboard arrows not stealing focus from tabs, and that mask-image fades do not hide the selected tile at the right edge.
- Step 2: not run. Check the toast does not cover the ball on the Ball tab, and that burst() particles show when the scene is mid-'dead' phase on Effects (P is -9999 then; fallback uses stage centre).
