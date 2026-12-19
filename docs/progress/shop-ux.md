# Shop UX pass progress

BASE_SHA = 4269aa865545d4fde59279cdd5b7f47d5c26294b

Scope: shop screen look and flow only (index.html #shop, src/style.css, public/js/11a-shop.js, 11b-shop-econ.js). No game rules, levels, anchors, physics or Overdrive touched. Prices, economy numbers and save format are unchanged.

## Steps
| Step | Status | Commit | Files touched |
|---|---|---|---|
| 1/3 Layout | done | see git log | index.html, src/style.css, public/js/11a-shop.js, docs/progress/shop-ux.md |
| 2/3 Buy and equip flow | done | see git log | public/js/11b-shop-econ.js, src/style.css, docs/progress/shop-ux.md |
| 3/3 Verify | done (bot job still running when recorded) | see git log | docs/progress/shop-ux.md |

## What changed and why
- The item grid had about 1.5 rows of room on a phone (preview, equipped strip, controls row, tabs and a two-button footer all stacked). The equipped strip is gone (tabs already jump to the equipped item), hitbox / glow / replay are three 44 px icon buttons in one slim bar, and the grid is 3 columns. About 6 items are visible at once instead of 3.
- New "now trying" bar under the preview: item name with a rarity-coloured edge and a plain state line: Equipped / Owned, previewing / Previewing, not yours yet. The state was only spoken to screen readers before.
- Tabs show owned counts (e.g. 1/8) and all six fit on a 360 px phone without sideways scrolling.
- Cards: name, then price (muted when you cannot afford it yet) and, from 480 px wide, rarity on the same row. The rarity frame still shows rarity on phones; the name is in the bottom panel and in each card's aria-label.
- Bottom panel: name + rarity first, one description line, one big button. The price is only in the button (it was shown twice).
- Buy now also equips (BUY & EQUIP, confirm sheet says so). Bundles still only hand over their items.
- When short on gems the button is a progress meter (gems you have / price) and "How to earn more" is a collapsible line instead of a paragraph.
- The gem chip pops when the balance changes (off with prefers-reduced-motion).
- Header subtitle shortened so it no longer truncates ("Looks only. Play stays the same.").
- Removed from the DOM: #shopTools, #shopLoadout, old .sw switch markup. TRY button moved to the bar as a replay icon (same id btnShopTry).

## Assumptions
- Auto-equip on buy is wanted (the old flow needed a second tap). Old saves are unaffected.
- Visual check was done with a local Chromium at 390x844, 360x640 and 1280x800 (screenshots only, no bots or tests run locally).

## Known issues to check in the final step
- Not covered by the verify workflow: how it looks. Look at a real phone.

## Step 3 verify result
- Verify workflow run (task=all, base_sha=BASE_SHA above): https://github.com/buildwith-manish/pulse-anchor/actions/runs/50514561386
- byte-identity: success. unit-tests: success. bot-clear-rates: still running when this was written; check the run page. Nothing in the diff touches game code, so no change is expected.
- Deploy workflow fails at actions/configure-pages@v5 on every push, before and after this task (runs 50508940375 and 50512757852 are from earlier commits). The build step passes. Most likely GitHub Pages is not enabled for the repo (Settings, Pages, Source: GitHub Actions).

## Follow-up: phone check of the built page
- Checked the single-file build at 390x844, 360x640 and 844x390. Menu, shop and play screens fit with no sideways scroll. In landscape the menu scrolls (the overlay is scrollable) instead of fitting.
- Daily shelf: all three cards now share one shape and the header is one line ("Today's shelf 20% off, new shelf in 6h 32m"; the midnight-local-time note is in the header tooltip).
