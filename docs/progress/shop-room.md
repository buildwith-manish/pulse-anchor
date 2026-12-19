# Shop try-on room progress

BASE_SHA = 7fc8bb89113083cb5653c0c6071d37d58626f624

Scope: shop screen look only (index.html #shop, src/style.css, public/js/11a-shop.js, 11b-shop-econ.js, later 11c-shop-minis.js and tools/test-shop.js). No game rules, levels, anchors, physics, Overdrive or RNG touched. Prices, SHOP_ECON, SHOP_PRICES, item ids, save format and shop migration unchanged.

## Steps
| Step | Status | Commit | Files touched |
|---|---|---|---|
| 1/5 Layout and stage size | done | see git log ("Shop room 1/5") | index.html, src/style.css, public/js/11a-shop.js, public/js/11b-shop-econ.js, docs/progress/shop-room.md |
| 2/5 Per-tab camera | done | see git log ("Shop room 2/5") | public/js/11a-shop.js, docs/progress/shop-room.md |
| 3/5 Thumbnail row and bottom bar | not done | | |
| 4/5 Compare and options | not done | | |
| 5/5 Verify | not done | | |

## Step 1 decisions
- New wrapper #shopStageWrap holds #shopStage (height min(max(220px,45vh),520px): 288px at 640 high, 380px at 844, 360px at 800), a 30px fade into the panel, the stage controls (#shopBar, top right) and the "now trying" label (#shopNow, bottom left, dark scrim for contrast). Controls and label sit over the stage so the column below is: tabs, ONE thumbnail row (#shopRow), bottom bar (#shopFoot, unchanged). Hitbox / Glow / Replay buttons stay until step 4 replaces them.
- Removed from browsing: the 3-column grid (#shopGrid, shopRenderGrid), the "Today's shelf" block (shopRenderShelf) and every animated card mini (no shopMiniCanvas / shopRegisterMinis / shopMinisTick calls). Only the live stage animates. 11c-shop-minis.js stays loaded; its static art helpers are reused in step 3.
- Thumbnails (.sTh, 72px tile, bundle 128px) have the rarity ring (epic inner ring, legendary dashed) and a state mark / price inside the tile. They have no item art yet (step 3). Tapping selects only.
- Shelf: no separate block. Shelf prices still come from shopPriceOf (unchanged); the "new shelf in Xh Ym (midnight, your local time)" line shows in the bottom bar when a shelf item is selected. The "-20%" badge comes in step 3.
- Old .sItem / .shItem / #shopShelf CSS is now dead; left in place (no cleanup passes in build steps).

## Step 2 decisions
- The camera is the game's own `zoom` plus a scripted ball path in shopDemo (11a-shop.js). Nothing calls the game's step(); P (the ball object) is only positioned, never its radius, so hitbox and physics values are untouched. Scene sizes are fractions of the stage height in world units, so a higher zoom makes the ball bigger on screen without moving anything out of the stage.
- Per tab: Ball and Bundles = close-up, zoom 3 with a slow 3% pulse, ball sways under the anchor. Trail = no anchor, ball on a figure-eight (about 2.9 s per loop) at zoom 1.1. Rope = zoom 1.5, anchor near the top, wide swing, rope length 62% of the stage. Effects = the existing swing, release and laser crash loop at zoom 1.6, laser only on this tab. Themes = zoom 1, small swing in the middle, no laser, so sky and rails fill the stage.
- The whole loadout is drawn with the selected item swapped in (shopPreviewSync / SK_PREVIEW unchanged). The scene restarts when you change tab or select an item (as before).
- Reduced motion (the game's `prefersReducedMotion`): the scene runs once to a fixed moment (Ball 0.9 s, Trail 1.7 s, Rope 0.7 s, Themes 0.8 s, Effects just after the crash) and is then left alone: no pulse, no loop, no time advance. Replay re-runs it to the same frame.
- Tab change restarts the scene because shopDemo notices the camera key changed.

## Known issues to check in the final step
- Not looked at in a browser yet (build step, no testing). Check the vertical budget at 360x640: stage + tabs + row + bottom bar (with the shelf line and the "how to earn" line) must not overflow.
- Thumbnails have no art until step 3.
- Step 2 not looked at yet: check ball size (about 3x), that the anchor stays on stage in the Ball close-up, that the Trail figure-eight leaves a long readable trail, that rails show on the Themes tab, and that the Effects crash is on stage at zoom 1.6 on 360x640.
- Replay while in reduced motion re-runs to the same frame (expected).
- Dead CSS (.sItem, .shItem, #shopShelf, .sMini) can be removed in the final step.
- The bottom bar can be tall when a shelf item is selected and gems are short (extra line plus the collapsible).
