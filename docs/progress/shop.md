# Shop task progress

BASE_SHA = 13ea99d4a20e238ee0a1260ba38a81d327818e82

## Steps
| Step | Status | Commit | Files touched |
|---|---|---|---|
| 1/6 Data + save | done | 527ca33 | tools/reference/pulse-anchor-shop-preview-v2.html, public/js/02b-items.js, public/js/03-save.js, index.html, docs/progress/shop.md |
| 2/6 Port the art | not done | | |
| 3/6 Hook into the real game | not done | | |
| 4/6 Shop screen | not done | | |
| 5/6 Economy + flow | not done | | |
| 6/6 Verify | not done | | |

## Prices (change them in ONE place: SHOP_PRICES in public/js/02b-items.js)
Common 100 | Rare 150-250 (default 200) | Epic 300-400 (default 350) | Legendary 500. Bundle: Starter pack 250 (items alone: 450). Starter items cost 0.
Per-item overrides live in SHOP_PRICES.override (e.g. Glass 150, Plasma 250, Planet 300, Glitch 400).

## Assumptions
- The game already has a currency (shards) and a colour-skin system (SKINS, save.skin, save.owned). The shop is SEPARATE and does not touch them: new save.shop = { v:1, owned[], equipped{ball,trail,rope,fx,theme}, gems, glowLevel, hitbox, dailyDone, tiers, seenNew }. "gems" is the new shop currency (not the pink in-level pickups, which still give shards).
- Default item per slot reproduces today's look by calling the game's own drawing: b_game, t_game, r_game, f_game, th_auto (level-driven theme). The reference's defaults (Neon, Comet, Thin beam, Shatter) are normal purchasable items.
- Existing colour skins (SKINS) keep working underneath: a shop ball/trail takes its colours from the equipped colour skin so both systems combine.
- Themes: only the 6 existing THEMES (themeIx 0-5); equipping one overrides the level-driven sky/rails for normal levels. Bonus-round theme is never overridden.
- Reference items that needed things the game does not track were remapped to tracked stats: Planet = clear 10 levels, Animated core = 5 no-hit clears, Speed colour = 30 stars, Glitch = 3 boss gates, Pixel burst = finish the daily challenge 5 times (unlock 'daily'). Dropped: reference "Ion Storm set" bundle (one starter bundle only) and its fake lock progress numbers.
- Bundles: buying hands over every item in it (and marks the bundle owned); fixed price, no countdown.
- Daily shelf (step 5): 3 items, 20% off, date-seeded own RNG, honest "changes at midnight (local time)".
- Verify workflow has no "shop" option, so step 6 runs task=all with base_sha above.

## Known issues to check in the final step
- (none yet)
