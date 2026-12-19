# Shop task progress

BASE_SHA = 13ea99d4a20e238ee0a1260ba38a81d327818e82

## Steps
| Step | Status | Commit | Files touched |
|---|---|---|---|
| 1/6 Data + save | done | 527ca33 | tools/reference/pulse-anchor-shop-preview-v2.html, public/js/02b-items.js, public/js/03-save.js, index.html, docs/progress/shop.md |
| 2/6 Port the art | done | 9cbaa25 | public/js/10a-skins.js, index.html (script tag before 10-rendering.js), docs/progress/shop.md |
| 3/6 Hook into the real game | done | 40ee866 | public/js/10a-skins.js (hook helpers), public/js/10-rendering.js, public/js/09-simulation.js, public/js/11-ui.js, docs/progress/shop.md |
| 4/6 Shop screen | done | 5c9553f | public/js/11a-shop.js (new), index.html (Shop dock button + #shop screen), src/style.css, public/js/12-flow.js (loop + Esc/Space close), public/js/10-rendering.js + 10a-skins.js (hitbox ring), docs/progress/shop.md |
| 5/6 Economy + flow | done | 02ec39c | public/js/11b-shop-econ.js (new), public/js/11a-shop.js, public/js/02b-items.js (SHOP_ECON), public/js/03-save.js (lv, dailyPaid, price-aware shopCanBuy), public/js/09-simulation.js (2 hook lines), index.html, src/style.css, docs/progress/shop.md |
| 6/6 Verify | done | 12a6aa9 | docs/progress/shop.md |

## Prices (change them in ONE place: SHOP_PRICES in public/js/02b-items.js)
Common 100 | Rare 150-250 (default 200) | Epic 300-400 (default 350) | Legendary 500. Bundle: Starter pack 250 (items alone: 450). Starter items cost 0.
Per-item overrides live in SHOP_PRICES.override (e.g. Glass 150, Plasma 250, Planet 300, Glitch 400).

## Assumptions
- The game already has a currency (shards) and a colour-skin system (SKINS, save.skin, save.owned). The shop is SEPARATE and does not touch them: new save.shop = { v:1, owned[], equipped{ball,trail,rope,fx,theme}, gems, glowLevel, hitbox, dailyDone, tiers, seenNew }. "gems" is the new shop currency (not the pink in-level pickups, which still give shards).
- Default item per slot reproduces today's look by calling the game's own drawing: b_game, t_game, r_game, f_game, th_auto (level-driven theme). The reference's defaults (Neon, Comet, Thin beam, Shatter) are normal purchasable items.
- Existing colour skins (SKINS) keep working for the DEFAULT items (b_game/t_game use the game's own drawing, which reads the colour skin). Ported shop items keep the reference art colours (they are fixed-colour designs), so a colour skin does not recolour them.
- Themes: only the 6 existing THEMES (themeIx 0-5); equipping one overrides the level-driven sky/rails for normal levels. Bonus-round theme is never overridden.
- Reference items that needed things the game does not track were remapped to tracked stats: Planet = clear 10 levels, Animated core = 5 no-hit clears, Speed colour = 30 stars, Glitch = 3 boss gates, Pixel burst = finish the daily challenge 5 times (unlock 'daily'). Dropped: reference "Ion Storm set" bundle (one starter bundle only) and its fake lock progress numbers.
- Bundles: buying hands over every item in it (and marks the bundle owned); fixed price, no countdown.
- Daily shelf (step 5): 3 items, 20% off, date-seeded own RNG, honest "changes at midnight (local time)".
- Verify workflow has no "shop" option, so step 6 runs task=all with base_sha above.

- Step 2 module names are sk-prefixed to avoid clashing with the game's own drawTrail/drawRope/drawPlayer: skDrawBall, skDrawTrail (+ skTrailPoints reading the game's trail ring buffer), skDrawRope, skSpawnFx/skDrawFx. Default ids (b_game, t_game, r_game, f_game) are NOT in the module on purpose: step 3 routes them to the game's existing drawing.
- Glow: Off 0 / Soft .4 / Full 1 (default Soft) from save.shop.glowLevel, forced to 0 when the game's LOW quality is on. Ported art uses the reference's soft 'screen' blend.
- Overdrive stays readable with ported ropes: skDrawRope takes (charge, od) and adds a gold under-line; step 3 keeps the game's charge ring and Overdrive aura for every ball.
- t_speed colour ramp is mapped to speeds 200 to 500 px/s (reference used 230 to 280 from its fake physics); retune in step 6 if it never changes colour.
- Effects are analytic (position = function of age), max 6 live effects and ~150 particles drawn per frame, particle count scaled by the game's quality profile and by 0.4 with prefers-reduced-motion (which also drops the glitch RGB flash and the shatter flash ring). Off-screen effects are skipped.

- Step 3 hooks (all read-only on game state): curTheme()/drawBackground hue/updateSide use skThemeOverride(); drawPlayer swaps only the disc for skDrawPlayerBall (charge ring + Overdrive gold aura stay for every ball, portal stretch kept); render() draws shop trail/rope/effects through skDrawUnderHazards() BEFORE barriers, wells, portals, switches and anchors (so all of them sit on top), default trail/rope keep their old draw call and order; releaseTether() non-Overdrive branch and die() call skReleaseFx()/skDeathFx() and only fall back to the game's own bursts when the equipped effect is the default.
- Assumption: shop release effect plays on normal releases only. Overdrive releases keep the game's gold ring + burst unchanged (they are gameplay feedback). The red death ring, well-death bursts and all hazard cues are unchanged for every effect.
- Assumption: shop effects run on their own real-time clock (skNow) so the slowed death time (time += dt*0.3) does not stretch them.
- Assumption: with the Neon Depths... theme items, level-intro label text still shows the level's own theme name (only sky, rails, motif, side panel colours change).
- The shop rope also draws the game's faint reach ring around the anchor (it is a gameplay hint, same alpha as the default rope).

- Step 4: the shop is a new screen (#shop) opened from a 5th dock button "Shop" on the main menu; the old Skins (colour trails) screen is untouched. The big preview is the game's real renderer: while the shop is open the menu loop runs shopDemo() instead of menuDemo(); it scripts a real anchor (demoA), the real ball (P) swinging, released and crashing into a real laser wall (barrier kind 'gate'), and the shop screen leaves a transparent window over the game canvas. The scripted motion is show-only (own tiny gravity, never the game's step()). Selecting a card previews it with everything already equipped (SK_PREVIEW) and never equips; a bundle previews all its items.
- Hitbox toggle draws the ball's real radius P.r (same for every skin), only while the shop is open.
- Mini card previews are static canvases drawn with the same sk* art functions; default items (b_game, t_game, r_game, f_game) use a simple approximation of the classic look in the mini only (the live preview and the game use the real drawing).
- Step 4 buy/equip is the plain two-tap (select, then the one bottom button). Confirm sheet, sounds, animation, earning gems, achievements progress wiring and the daily shelf come in step 5.
- Accessibility: tablist with arrow keys, 44 px targets, aria-pressed cards with full labels, aria-live status line, role=switch hitbox toggle, labelled glow button, Esc/Space close.

- Step 5 economy (all numbers in SHOP_ECON in 02b-items.js): first level clear +15, replay +3, first no-hit clear of a level +10, bonus round (first time) +5, daily challenge first time each day +40 (again same day +5), first clear of a level that has wells / portals / switches +50 each (once per mechanic). Rewards write only save.shop (new fields lv, dailyPaid; missing = defaults) plus a "+N gems" line (#lcGems) on the clear screen. Hooks: one line in levelComplete() after checkAchievements() and one in dailyComplete() after bankRun(), both wrapped in try/catch inside the shop function.
- Prices by rarity are unchanged from step 1 (Common 100, Rare 150-250, Epic 300-400, Legendary 500); change them in SHOP_PRICES. Confirm sheet appears for prices >= SHOP_ECON.confirmAt (300).
- Daily shelf: 3 items (different slots when possible) from non-starter, non-bundle, shop-unlock items, 20% off (rounded to 5), picked with mulberry32(hashStr('pulse-anchor-shelf:' + local date)): its own RNG. Text: "new shelf at midnight (your local time), in Xh Ym" (the real time to local midnight, no pressure wording). Achievement/daily-locked items are never on the shelf.
- Achievement-locked items show a progress bar on the card and in the bottom info. The bottom button stays tappable when gems are short (aria-disabled) so tapping it speaks and shows how to earn gems.
- TRY button replays the preview scene with the item and your loadout; selecting an item already previews it. Neither equips. Buy = Snd.starEarn, equip = Snd.ready, refused = Snd.deny; a 0.55 s pop animation (off with prefers-reduced-motion).
- Assumption: no gems are granted retroactively for levels cleared before the shop existed (save.shop.lv starts empty, so each old level pays its first-clear +15 the next time it is cleared; this is a one-off catch-up, not farmable).

## Known issues to check in the final step
- Shop preview window: the transparent stage relies on the canvas drawing under #shop; check on a wide desktop view and on a short phone (stage height clamp 210 to 340 px).
- Gems currently have NO source (step 5 adds it), so Buy is untestable until then.
- skDrawTrail t_ribbon outer-halo alpha expression is clumsy (clamped to 0.3 max); check how it looks at Full glow.
- Step 5: the shop gem chip on the main menu is not shown (only inside the shop). Check #lcGems placement on the clear screen and the shelf card layout on a 360 px phone.

## Step 6 verify result
- Verify workflow run (task=all, base_sha=BASE_SHA above): https://github.com/buildwith-manish/pulse-anchor/actions/runs/50503896161 -> byte-identity success, bot-clear-rates success, unit-tests success. Run once, nothing needed fixing.
- This proves: every level / Free mode is byte-identical to BASE_SHA at 30 / 80 / 250 ms, the bots clear as before, and all existing tools/test-*.js pass.
- NOT covered by that workflow (it has no shop checks): old-save load of the shop section, equal hitbox for every skin, default skins pixel-identical, frame time with the heaviest trail + effect. These are by construction (shopMigrate falls back to defaults; skins never write P.r; default ids call the game's own drawing; effects capped at 6 live / ~150 particles) but have NOT been run in CI. A tools/test-shop.js would be picked up by task=all automatically.
- Tag: shop-done

## Shop fix: animated card previews (after Shop 6/6)
- New public/js/11c-shop-minis.js (script tag after 11b): every card shows a small animated scene (balls bob, trails follow a path, ropes swing, effects play against a laser, themes and bundles show a swinging ball on that sky). Drawn only while on screen (IntersectionObserver), every other frame, one still frame with prefers-reduced-motion. The old static previews in 11a-shop.js were removed.
- 11a-shop.js: card tile with rarity frame, NEW and Locked tags, bundles span the full row, NEW badge clears once seen, shopRegisterMinis() after each render and after the Glow button (it rebuilds the grid), shopMinisRedraw() on the hitbox switch.
- src/style.css: the reference card look appended at the end (tile frames per rarity, softer glows).
- Not covered by the verify workflow: how it looks. Check on a phone (360 px) and on a wide screen.
