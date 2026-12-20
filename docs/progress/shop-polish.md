# Shop polish progress

BASE_SHA = 887a1294c55890f657d93118f03514911694b7a8

Scope: shop screen look and feel only (index.html #shop, src/style.css, public/js/11a-shop.js, 11b-shop-econ.js, tools/test-shop.js). No game rules, levels, anchors, physics, Overdrive or RNG touched. Prices, SHOP_ECON, item ids, save format unchanged.
Goal: make the try-on room feel top class: browse with a thumb, feel every action, never wonder what to do next.

## Steps
| Step | Status | Commit | Files touched |
|---|---|---|---|
| 1/5 Swipe to browse, snapping row, counter | done | see git log ("Shop polish 1/5") | index.html, src/style.css, public/js/11a-shop.js, docs/progress/shop-polish.md |
| 2/5 Buy moment (celebration, gem count-down, haptics) | done | see git log ("Shop polish 2/5") | index.html, src/style.css, public/js/11a-shop.js, public/js/11b-shop-econ.js, docs/progress/shop-polish.md |
| 3/5 Smart tabs (can-afford dots) | done | see git log ("Shop polish 3/5") | public/js/11a-shop.js, src/style.css, docs/progress/shop-polish.md |
| 4/5 Visual polish (sliding tab pill, price in stage label) | done | see git log ("Shop polish 3-4/5") | public/js/11a-shop.js, src/style.css, docs/progress/shop-polish.md |
| 6 Cards like the reference | done | see git log ("Shop polish 6") | index.html, src/style.css, public/js/11a-shop.js, docs/progress/shop-polish.md |
| 5/5 Verify | in progress | see git log ("Shop polish 5/5") | docs/progress/shop-polish.md |

## Step 1 decisions
- Swipe left/right on the stage = next / previous item in the current tab (needs 40px and mostly horizontal). Hold still for 170 ms = compare (before: instant), so a swipe never flashes the equipped look. Arrow keys on the stage also browse. At the ends the stage gives a small nudge instead of wrapping.
- shopSelect now smooth-scrolls the row to centre the chosen item (instant in reduced motion). Row has scroll snap and soft edge fades; selected tile lifts 3px.
- Counter chip "3 / 8" on the stage (bottom right on phones up to 420px wide, top centre otherwise). Hint text now "Hold to compare / swipe to browse".
- Haptic.buzz('latch') and Snd.ui() on each step.

## Step 2 decisions
- Buying: gem balance counts down with an ease-out tween (250-700 ms, instant in reduced motion), confetti burst + ring in the item's rarity colour on the live stage (uses the preview scene's own particles; skipped in reduced motion), a toast on the stage ("Plasma equipped" / "<Bundle> is yours"), green pulse ring on the button, Haptic 'star'. Equip: toast + Haptic 'latch'. Not enough gems: gem chip shakes + Haptic 'warn' (as well as the existing sound and message).
- Economy, prices, confirm sheet and save are untouched.

## Steps 3 and 4 decisions (one commit)
- Tab dot: a purple gem dot on a tab (not the active one) when it holds an item that is unlocked, not owned, not bundle-only and affordable at today's price (uses shopCanBuy / shopPriceOf; nothing new in the economy). The tab's aria-label adds "something you can afford".
- Sliding pill behind the active tab (#shopPill, 280 ms, instant on open / resize / reduced motion); the tab's own background is dropped once the pill exists.
- Stage label now shows the price for items you could buy ("Previewing, not yours yet · 250 gems") so the decision info sits next to the picture. Label gets a blur and soft shadow.

## Step 6 decisions (asked for by the owner, with a screenshot as reference)
- Item cards now match the reference: 84px art tile (72px on phones up to 700px high), name under it, price (gem + number, struck old price on shelf deals) under the name; state text under the name for Equipped / Owned (green check), Locked (lock) and In a bundle. The price pill and the check mark inside the tile are gone; NEW badge top right of the tile, sale badge top left, lock circle bottom right of the tile.
- "Hold to compare" hint pill removed (hold still works, the eye button stays). The leftover hint code is harmless and null-safe.
- Price moved back into the buy button ("BUY & EQUIP · 250 gem") like the reference; the bar keeps only the old struck price on shelf deals. Tab dots shrunk and moved to the corner so they clear the labels.
- Looked at in headless Chromium (390x844 and 360x640, 2x, seeded save with 260 gems): fits, no console errors.
- The FPS badge is the ?debug=1 HUD (05-debug.js, untouched). It is hidden while the shop is open (CSS :has).

## Step 8: Themes tab removed (owner does not want it)
- The Themes tab button is gone from index.html, so the shop has 5 tabs (Ball, Trail, Rope, Effects, Bundles). Nothing else changed on purpose: the theme items stay in the item table (SHOP_ITEMS, prices, ids, save format and tools/test-shop.js all still assert them) but cannot be browsed or bought, and the game keeps its own "sky changes by level" look. The tab code paths for 'theme' in 11a / 11c are dead and can be removed later.
- Side effect to know about: the daily shelf pool still includes theme items, so a day's -20% shelf can pick one that cannot be seen. Excluding them would change the date-seeded shelf and needs a decision.

## Step 10: clean card backgrounds
- Item thumbnails use one soft dark-blue gradient (SM_CLEAN in 11c-shop-minis.js): no light beams, glow, star dots, floor shadow, and (bundles) no rails or laser. The big live stage is unchanged.

## Step 11: stage name card removed
- The "Plasma / Previewing, not yours yet" card on the stage is hidden (#shopNow display:none). Name, rarity and price live in the info bar and the buy button. The clean thumbnail background (step 10) is shared by every tab: Ball, Trail, Rope, Effects, Bundles.

## Step 12: item cards move again (owner asked)
- shopDemo calls shopMinisTick each frame and shopRenderRow ends with shopRegisterMinis(), so the cards on screen redraw every other frame (ball spins and bobs, trail travels, rope swings, effects replay, bundle orbits), on the clean background. Off-screen cards are skipped (IntersectionObserver); reduced motion keeps one still frame. Measured in headless Chromium: every card kind changes between two captures 0.4 s apart, no console errors. tools/test-shop.js passes. Not measured: battery / frame rate on a real phone.

## Step 13: anchor centred in the stage
- Ball / bundle / rope views: the anchor sits at the exact middle of the stage (y0 + hS*0.5, x = W/2). The ball radius is capped by stage height and by the visible width (ball: min(0.26 hS, 0.7 hw); rope: min(0.38 hS, hw*0.95/0.91)) so the ball, rope and orbit ring stay inside the stage on phones (360x640, 390x844) and on a 1440x900 desktop window. Effects keeps its own layout (release and crash needs the laser below); trail has no anchor.

## Step 14: game-size anchor everywhere
- SHOP_CAM_Z is 1 for every tab (the game's own zoom, 08-world.js zoom = 1) and the ball tab's zoom pulse is gone, so the anchor, ball and rope are the same size on Ball, Bundles, Rope, Effects and Trail, as in play. Positions from step 13 are unchanged (anchor centred on Ball / Bundles / Rope).
- Desktop side effect: at zoom 1 the game's own side walls (dashed lines at the world edges) are visible on every tab on wide windows, as they are in the game.

## Step 15: subtitle removed
- "Looks only. Play stays the same." is gone from the shop header (index.html). Checked in headless Chromium: buy + equip + reload keeps gems, ownership and the equipped item, and skEq('ball') (what the game reads in play) returns the equipped ball.
- Open question for the owner: the shop balance is save.shop.gems (earned from clears and dailies), a different number from the main menu's shards (save.shards). Not changed.

## Step 16: two quick wins
- Locked cards show progress (lock + "3 / 10") instead of the word Locked; the buy button already says what to do ("LOCKED \u00B7 CLEAR 10 LEVELS 3/10").
- Tap the selected, owned card a second time to equip it (first tap selects and previews). Bundles and unowned items are unaffected; buying still goes through the button.
- tools/test-shop.js passes. Checked in headless Chromium: first tap keeps the old ball equipped, second tap equips Glass, toast shows, no console errors.

## Step 17: one gem icon for the whole game (owner chose the pink faceted gem)
- ICONS.gem and ICONS.shard are now the same faceted-gem silhouette with white facet lines (ICON_FACETS in 02a-icons.js; sprite and canvas drawIcon both draw them). --gem is #ff8fe3 (same pink as --shard). The in-run pick-up (drawGem in 10-rendering.js) draws the same icon with its glow, so the pick-up, HUD counter, menu chip, results, daily gift and the shop all match.
- Still two separate balances (save.shards and save.shop.gems): NOT merged. Pending the owner's decision.
- Checked in headless Chromium (menu, shop, a level with pick-ups): correct, no console errors. tools/test-shop.js passes.

## Known issues to check in the final step
- Not run in a browser (build step). Check swipe vs hold on touch and mouse, the counter position at 360x640 (does it cover the stage label?), keyboard arrows not stealing focus from tabs, and that mask-image fades do not hide the selected tile at the right edge.
- Step 2: not run. Check the toast does not cover the ball on the Ball tab, and that burst() particles show when the scene is mid-'dead' phase on Effects (P is -9999 then; fallback uses stage centre).
- Steps 3-4: not run. Check the pill lines up when #shopTabs scrolls sideways (offsetLeft is relative to the tab strip), the dot does not clash with the tab counter at 360px, and the pill is inserted as first child (tabs keyboard order unchanged: it is aria-hidden and not focusable).

## Step 5 verify
- First verify run (50524337961) was cancelled to rerun faster. verify.yml now splits the byte-identity bot run into 40 parallel shard jobs (tools/bot-shard.js: levels x delays x base/HEAD spread over shards 6-39, the six Free-mode units on shards 0-5) plus a layouts job; a final byte-identity job downloads the shard artifacts, merges them into the same lvl-*.txt / free.txt files and runs verify.js identity unchanged. Result not yet read; byte-identity, unit-tests (includes tools/test-shop.js) and bot-clear-rates still to check. No game code is in the diff.
- Still to do by eye on a real phone: the Known issues listed above (swipe vs hold, counter position at 360x640, pill alignment, toast position).

## Step 18: owner decisions (Skins screen, gems card, icon colours)
- Removed the old Skins screen and its menu button (the menu dock has 4 buttons). The SKINS data and save.skin stay, so every old save still loads and an equipped skin still colours the default ball and trail. Shards are still earned in levels; they now have no spending screen (a merge with gems is still undecided).
- Removed the "You have N of PRICE gems. How to earn more" card under an unaffordable item. The button still says NEED N MORE GEMS.
- Step 17 stays: the owner chose option A, the pink faceted gem, for the whole game. Commit c3743f4 reverted it by mistake; it is restored (02a-icons.js, 10-rendering.js and the pink --gem rules in style.css are exactly as in 81d2ddd).
