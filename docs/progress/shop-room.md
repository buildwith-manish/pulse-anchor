# Shop try-on room progress

BASE_SHA = 7fc8bb89113083cb5653c0c6071d37d58626f624

Scope: shop screen look only (index.html #shop, src/style.css, public/js/11a-shop.js, 11b-shop-econ.js, later 11c-shop-minis.js and tools/test-shop.js). No game rules, levels, anchors, physics, Overdrive or RNG touched. Prices, SHOP_ECON, SHOP_PRICES, item ids, save format and shop migration unchanged.

## Steps
| Step | Status | Commit | Files touched |
|---|---|---|---|
| 1/5 Layout and stage size | done | see git log ("Shop room 1/5") | index.html, src/style.css, public/js/11a-shop.js, public/js/11b-shop-econ.js, docs/progress/shop-room.md |
| 2/5 Per-tab camera | done | see git log ("Shop room 2/5") | public/js/11a-shop.js, docs/progress/shop-room.md |
| 3/5 Thumbnail row and bottom bar | done | see git log ("Shop room 3/5") | public/js/11a-shop.js, src/style.css, docs/progress/shop-room.md, docs/progress/shop-room-shots/*.png |
| 4/5 Compare and options | done | see git log ("Shop room 4/5") | index.html, public/js/11a-shop.js, src/style.css, docs/progress/shop-room.md |
| 5/5 Verify | in progress | see git log ("Shop room 5/5") | tools/test-shop.js, docs/progress/shop-room.md |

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

## Step 3 decisions
- Thumbnails: 72px tile (bundle 128px) with ONE static drawing made once per render by the existing art helpers (shopMiniDraw in 11c at a fixed moment, which calls the sk* functions). No timers, no IntersectionObserver, no animation. Rarity ring kept (epic inner ring, legendary dashed + glow). Marks: check (equipped / owned, top right), lock (locked, top right), price pill at the bottom (gem + price, "Equipped", "Owned", "Locked", "In a bundle"). Shelf deals: "-20%" badge top left (from SHOP_ECON.shelfOff) and the sale price in the pill; shopShelf / shopPriceOf untouched. NEW badge shows when there is no sale badge.
- Tapping a thumbnail only selects (stage updates at once). Glow and hitbox toggles redraw the row.
- Bottom bar: name, rarity + slot, price on the right of the same line (struck-through old price on shelf items), ONE description line (bundles: "Includes ..."), the shelf timer line only for shelf items, then one button: BUY & EQUIP / BUY BUNDLE / EQUIP / EQUIPPED / OWNED / NEED N MORE GEMS (purple meter, "How to earn more" stays) / LOCKED with hint and progress (cyan meter). The price is no longer inside the button label (it is in the bar); the button's aria-label still says the price. Confirm sheet (>= SHOP_ECON.confirmAt), gem pop and sounds are unchanged.
- On phones up to 700px high the stage is 38vh (minimum 220px) so the bar fits; on taller phones it is 45vh. The thumbnail row takes the spare height so the bar sits at the bottom edge.

## Step 3 screenshots (headless Chromium, 2x, game page served from the repo, no gems, default save)
Measured: 390x844 stage 380px (45%), tabs, row, bar end at 844, no sideways scroll. 360x640 stage 243px (38%), everything ends at 640, no sideways scroll, no console errors.
- 390x844: ![Ball](shop-room-shots/phone-390-ball.png) ![Trail](shop-room-shots/phone-390-trail.png) ![Themes](shop-room-shots/phone-390-theme.png)
- 360x640: ![Ball](shop-room-shots/phone-360-ball.png) ![Trail](shop-room-shots/phone-360-trail.png) ![Themes](shop-room-shots/phone-360-theme.png)

## Step 4 decisions
- Compare: press and hold anywhere on the stage (pointer capture, so it ends on release even outside the stage; long-press menu blocked) shows the equipped loadout, and the stage label switches to "Equipped / Your current look. Let go to go back." Keyboard and switch users get a visible 44px Compare button (eye icon, top right of the stage, aria-pressed) that toggles it on and off. shopPreviewSync uses the equipped loadout while `shopCompare` is on, so nothing else changes. In reduced motion and on the Effects tab the scene is re-run so the still frame / effect matches the loadout.
- First-time hint "Hold to compare" (top left of the stage, aria-hidden; the button carries the accessible name). It hides after the first compare. The flag is stored under its own localStorage key `pulse-anchor-shop-hint`, NOT in the save, so the save format is untouched; without storage the hint simply shows every time.
- The three icon buttons are gone. One "Preview options" button (gear, aria-haspopup=dialog) opens a bottom sheet with: Show hitbox (switch), Glow (Off / Soft / Full radio group with arrow keys), Replay (closes the sheet and replays). It traps Tab, closes with Esc, the Done button or a tap on the backdrop, and returns focus to the options button. Closing the shop also closes it.
- Space: the game closes the shop on Space (12-flow.js). Inside the shop that made Space unusable on focused buttons (and it would have closed the shop from the new sheet). A capture handler now lets Space through to a focused button inside #shop (Enter already worked). Space with nothing focused still closes the shop. This is the only behaviour change outside the new controls.
- Old ids btnShopTry, btnShopHit and btnShopGlow no longer exist (shopTry in 11b is still used by Replay).

## Known issues to check in the final step
- Not looked at in a browser yet (build step, no testing). Check the vertical budget at 360x640: stage + tabs + row + bottom bar (with the shelf line and the "how to earn" line) must not overflow.
- Thumbnails have no art until step 3.
- Step 2 looked at in the screenshots (Ball, Trail, Themes fine). Still to look at: Rope and Effects tabs, and whether the Trail figure-eight trail is long enough (it shows one comet-length arc).
- Not yet looked at: locked, need-gems, shelf-sale and bundle states in the bottom bar and row at 360x640 (the extra shelf line and the how-to-earn line add height).
- The Themes rails are faint at the stage edges.
- Step 4 not run at all (build step, no testing): check hold-to-compare with touch and mouse, the Compare button and the options sheet with keyboard only (Tab trap, arrows in Glow, Esc), Space on focused shop buttons, and the hint position at 360x640 (top left, next to two 44px buttons).
- Dead CSS (.sItem, .shItem, #shopShelf) and the unused registry code in 11c (shopRegisterMinis, shopMinisTick) can be removed.
- Replay while in reduced motion re-runs to the same frame (expected).
- Step 4 not run at all (build step, no testing): check hold-to-compare with touch and mouse, the Compare button and the options sheet with keyboard only (Tab trap, arrows in Glow, Esc), Space on focused shop buttons, and the hint position at 360x640 (top left, next to two 44px buttons).
- Dead CSS (.sItem, .shItem, #shopShelf, .sMini) can be removed in the final step.
- The bottom bar can be tall when a shelf item is selected and gems are short (extra line plus the collapsible).
