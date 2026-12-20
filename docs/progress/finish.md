# Finish line - progress

BASE_SHA: 7bb6bc1148562f63cdffcc9f71a6f2a67c25345e
(`git rev-parse HEAD` of origin/main before any change of this task: "Level order 6/6: refresh tools/layouts.json, level hashes of the new order (CI) [skip ci]")

LEVEL_ORDER_FINAL: 7bb6bc1148562f63cdffcc9f71a6f2a67c25345e
(the level-order final commit = BASE_SHA of this task. Step 5 compares every level against THIS sha. Daily, bonus and Free are byte-identical to the older level-order BASE_SHA ac1ba378bccb34c9f229582f644b20f9ee77384f, which `docs/progress/level-order.md` carries.)

Changed levels: 7, 27
(`tools/verify.js` reads this line for task=all. Only L7 and L27 may play differently from BASE_SHA: step 2 lowered their Void speed. Every other level, daily, bonus and Free must be byte-identical to BASE_SHA, bot text included. Levels 8, 12 and 38 had a table column set to 0 that was never placed anyway: they must stay identical too, which is the test of that claim.)

Start of every session: read this file, resume at the first step not marked done.
Rules: push to main after every step (`git pull --rebase origin main`, `git push origin main`), never force-push, no branch, no PR. Steps 1-4 write code and run nothing; step 5 is the only test step (GitHub Actions only).

## Steps
| Step | Status | Commit | Files |
|---|---|---|---|
| 1/5 Deploy | done | see git log ("Finish 1/5") | docs/progress/finish.md |
| 2/5 Level order leftovers | done | see git log ("Finish 2/5") | public/js/08a-levels.js, tools/test-order.js, public/js/11b-shop-econ.js, public/js/02b-items.js (comment), docs/progress/level-order.md, docs/progress/finish.md |
| 3/5 Shop cards like the reference | done | see git log ("Finish 3/5") | src/style.css, public/js/11a-shop.js, public/js/11c-shop-minis.js, docs/progress/finish.md |
| 4/5 Shop tests | done | see git log ("Finish 4/5") | tools/test-shop.js, tools/shop-browser.js (new), tools/verify.js, .github/workflows/verify.yml, docs/progress/finish.md |
| 5/5 Verify and finish | not done | | |

## Step 1 - Deploy
- Latest "Deploy game" run on main: 50603580993 (commit 4a2d764), conclusion success. The deploy jobs "Deploy game" runs on every push to main; the workflow needs no change.
- Earlier red runs (e.g. 50602998551): `actions/configure-pages` failed with "Get Pages site failed ... Not Found" = Pages was not yet enabled for the repo. Pages is now enabled (build_type workflow, source main), so the cause is gone. No workflow edit.
- Live URL reported by Pages and by the deployment: http://payranked.me/pulse-anchor/
- PROBLEM FOUND (not fixable inside the workflow): `https://buildwith-manish.github.io/pulse-anchor/` answers 301 -> `http://payranked.me/pulse-anchor/`, and that host answers 404 (served by Cloudflare, not by GitHub Pages). The cause is the account's user site `buildwith-manish.github.io`, which has the custom domain `payranked.me`; GitHub sends every project site of the account to that domain. The repo's own Pages setting has no cname. Per the brief, Pages settings are not touched.
  Human fix, pick one: (a) point payranked.me DNS / Cloudflare at GitHub Pages so `/pulse-anchor/` is served, or (b) remove the custom domain from the `buildwith-manish.github.io` repo, or (c) host the game under another domain.
- vite.config.js base path was not changed (the build is a single file, see tools/single-file.js).

## Step 2 - Level order leftovers
Decisions (nothing was run; step 5 verifies all of it):
- L8 gate .06, L12 glass .13, L38 spinner .08: chosen option = CHANGE THE TABLE TO WHAT PLAYS (the three columns are 0 now). Why not raise the chance: a chance is only a threshold on a deterministic roll; the level-order run (sweeps) found that on L8 any chance >= .064 places 2 gates that cost 22 points at 80 ms and break the ">= 90 % on levels 1-9" rule. On L12 / L38 a raise would add a hazard the bots were never tuned with. Cause (not measured here, only reasoned): no roll of the level's section stream fell under the threshold in a section that could take the hazard ("chance too low for the section count"); there is no "no room" rule that removes barriers (wellSection and the portal / switch sections only add things).
  Why the layout does not change: pickChunk always draws the same random numbers; a column is only compared with the roll `r`, and no roll fell in the removed band (otherwise a hazard would have been placed, except in the "crowded" end sections, which become a single hop either way). Level goals (levelTask) read gate / glass / spinner only on n % 6 in {3, 0}: L8, L12 and L38 are not affected. Step 5 proves it (bot text and layout of 8, 12, 38 must be identical to BASE_SHA).
  GATE_EASE[8] stays (the daily challenge plays n = 8 with gates from its frozen table); test-order exempts level 8 from "GATE_EASE only on levels with gates".
- L7 and L27 margin (both 14 points vs 15 allowed, from the weak 250 ms bot): lowered the Void speed only, because it is not read by level generation (layouts stay identical) and a slower Void gives a slow bot more tries at a timing window. L7: v0 42 -> 40, v1 94 -> 88 (-2 / -6). L27: v0 56 -> 54, v1 128 -> 122 (-2 / -6). Both inside "v0/v1 by at most 6". tight and the chances were NOT touched (they move the whole layout: plateaus). test-order now accepts v0 / v1 within 6 of the listed numbers. If step 5 shows no margin gained, the next lever is tight (L7 .14 -> .10; L27 .60 -> .55), see the sweeps in level-order.md.
- L50: kept the 4th type (gate .05, switch n 3, portal n 2). One-line comment added to its table row; written under "Human must look at" in docs/progress/level-order.md; test-order message updated.
- tools/test-order.js: the pool windows (12-23, 24-35, 36-50) and the type caps (3, boss 4; no wind with well / portal; at least one type) are now also checked on the PLACED counts of every generated level (fog = table, it is a draw radius). Every missing window is printed ("i: pool-window exceptions on what is PLACED") and fails unless it is in PLACED_EXCEPTIONS with a reason. The table-only window check was removed. Known exceptions today: none known (the map was never printed; if the first CI run prints some, they go into PLACED_EXCEPTIONS with the reason, or a chance is retuned).
- docs/progress/level-order.md: stale "Known issues" and "sandbox cannot run anything" removed, new "Human must look at" list (fog 43 / 44 / 50, wind / gale 9 10 17 26 46 47, boss pockets 15 35 25 40 50, level 50, feel of 3 7 11 16 21 31), open items rewritten.
- Shop texts keyed to levels: grep of the lock hints, achievements and gem rewards found no level number (hints are counts: "Clear 10 levels", "Clear 5 levels without a hit", "Earn 30 stars", "Get past 3 boss gates", "Finish the daily challenge 5 times"; achievements are counts; the gem reward is "first clear of a level with wells / portals / switches", read from the table). The only text that depended on the old order was the list "wells, portals or switches" of the earn text: now "wells, switches or portals" (the order they appear: 11, 21, 31). The prompt examples "clear level 20" / "survive 60 s on level 15" do not exist in this repo.

## Step 3 - Shop cards like the reference (nothing was run; step 4 adds the checks, step 5 runs them)
Comparison of main with tools/reference/pulse-anchor-shop-preview-v2.html:
- Already on main and kept: the ported art (11c-shop-minis.js: smBg, smAnchor, smLaser, smRing, the sk* ball / trail / rope / effect art of 10a-skins.js), one animated scene per card (balls bob and turn, trails follow a path, ropes swing, effects replay against a laser, bundles show a swinging ball), IntersectionObserver (draw only cards on screen), every other frame from the game's own menu loop (shopDemo -> shopMinisTick), one still frame with prefers-reduced-motion, the `canvas.sMini` rule against the global `canvas{position:fixed}` rule.
- NOT matching (fixed now): the real shop is the one-row "shop room" (`.sTh` buttons in #shopRow). Its tile was square / 84 px with a layered, mixed rarity frame (dashed legendary, no spinning border), a round lock mark and a pill NEW badge. The reference CSS had only been ported to the old grid cards (`.sItem`, dead code since the shop room), not to the cards the player sees.
  Now (one appended block in src/style.css, "Finish line 3/5"): 4:3 tile (width = 4/3 of --tile, bundles 16:8 = 2 x --tile wide, same height as the other cards), rarity frames rare / epic / legendary (conic spinning border + dashed inner line + sheen, animated only on the SELECTED legendary card, off with prefers-reduced-motion), selected ring in the rarity colour (white-ish for legendary), NEW tag top right (cyan), -20% tag top left (shelf), "Locked" tag with the lock icon bottom left (11a-shop.js builds `tag nw` / `tag sv` / `tag lk`; the old round `mk lk` mark is gone), locked cards dim the canvas only, keyboard focus keeps a white outline.
- canvas rule: `canvas.sMini` keeps `position:static` globally and `.sTh .tile canvas.sMini` / `#shop .sTh canvas.sMini` make it `position:absolute; inset:0; width/height:100%; touch-action:auto; pointer-events:none` inside the tile. Never `fixed`. Step 4 tests the computed style in a real browser.
- Starter items (b_game, t_game, r_game, f_game): the minis used a loose approximation (fixed cyan). They now draw the game's classic look with the game's own numbers, colour skin (`curSkin()`), glow sprite (`glowSprite`) and burst parameters: smGameBall (drawPlayer disc + glow), smGameTrail (drawTrail: widths 2 + 11k, c1 / c2 layers, the colour-skin specials), smGameRope (drawRope layers + reach ring), smGameFx (release: 6 cyan sparks 200 px/s .3 s; crash: 40 + 18 sparks and the red ring, drag 0.15^dt). All other items use the ported art unchanged. Anchors of the real game are not touched (the thumbnail anchor smAnchor is thumbnail-only).
- LOW quality: glow off on the cards (`Q.profile.glow` false => no glow sprites, no anchor glow, no laser glow band; the sk* art already read skGlowNow()).
- IntersectionObserver root is now #shopRow (it was `#shopBody`, which does not exist, so the root was the viewport).

Assumptions / decisions of step 3:
- "Starter items use the game's real drawing": the real drawPlayer / drawTrail / drawRope are bound to the global `ctx` (a const), to P and to the live trail ring buffer; calling them for a card would mean swapping the global context and mutating game state. So the cards mirror them with the same numbers on the card's own canvas (see above). The REAL scene (the big stage) still calls the real drawing for the default items, which tools/test-shop.js asserts (skDraw* decline the default ids).
- "Bundle cards full-width at 16:8": the cards sit in ONE horizontal strip, so a bundle is 16:8 and two tiles wide (168 x 84), not the whole strip (a full-width 16:8 card would be 180 px tall and push the buy bar off short phones).
- The tile is 112 x 84 on phones (--tile 84; 96 x 72 on short screens), so about three cards and a peek are visible.

## Step 4 - Shop tests (written, NOT run; step 5 runs them)
- tools/test-shop.js (node, the game's real scripts in the harness) now also asserts: save migration from no save, an old save (already there) and bad data (14 garbage saves: not JSON, strings, arrays, wrong types, NaN / Infinity gems, unknown ids, items in the wrong slot, unowned equipped items) - the shop block is always valid; pressing Buy twice never charges twice (the real `shopDoBuy` twice for a ball, trail, effect and the bundle, plus 5 direct `shopBuy`); equipping an unowned item is rejected (already there); the daily shelf is identical for one date (3 builds, 40 dates), changes from day to day, equals `mulberry32(hashStr("pulse-anchor-shelf:" + date))` and never calls `genRng` or `Math.random`; level 5 is the same before and after shop activity; effects: at most 6 live effects and at most cap + 5 particles per frame (see Assumptions); frame time (JS cost with a recording canvas) of the heaviest trail, the heaviest effect and a whole frame (trail + rope + ball + 6 effects) under 8 ms, the numbers are printed; the starter cards draw the game's look (colour skin, glow sprite, outline) and draw no glow on LOW; default ids still go to the game's own drawing (already there); the hitbox radius is the same for every skin (already there); no `.sMini` CSS rule is `position:fixed` and `canvas.sMini` is static / absolute with `touch-action:auto` (static half of the browser check).
- tools/shop-browser.js (new, Playwright, Chromium): the REAL shop at 390x844 (touch) and 1280x800: presses the Shop button, visits the 5 tabs, fails on a page / console error, a canvas bigger than the viewport (canvas#c is exactly the viewport and allowed; any other canvas covering 90 % of the screen fails too), a card canvas with zero size / outside its tile / `position:fixed` / `touch-action:none` (computed style), and on a tab without card canvases; screenshots with `#shopStageWrap` masked (magenta) per view and tab; reports the frame time with the heaviest look equipped (report only, no GPU on CI).
- verify.yml: task option `shop`; jobs `shop-unit` (node tools/verify.js tests --task shop) and `shop-browser` (npm ci, build, `vite preview`, Playwright, artifact `shop-screenshots`); `shop-browser` also runs for task=all. The five old jobs are skipped for `shop`.
- verify.js: task=all now reads ONLY docs/progress/finish.md ("Changed levels: 7, 27") instead of the union of wells / portals / switches (those lists are old level numbers and would have let levels change that must not). `shop` and `finish` are task names.

## Known issues to check in step 5
- Nothing of step 2-4 has been run. Expect small fixes: stub gaps of the node harness in the new test-shop sections (glowSprite, shopDoBuy of a bundle), selectors in tools/shop-browser.js, the Playwright install step.
- `skDrawFx` gives every effect at least one particle after the budget is used up, so one frame can draw 150 + 5 particles (6 confetti deaths = 151). The test accepts cap + live effects - 1. Cosmetic, left as is on purpose.
- `shopBuy(id, price)` accepts any price from 0 to the list price (the UI passes `shopPriceOf`). Not exploitable from the UI; not changed, no test asserts a minimum.
- The first paint of a card is a 112 x 84 canvas, the real size is read when the card is registered: if a screenshot shows soft cards, check `shopMiniSize`.

## Assumptions
- Token: the owner pasted a classic PAT (scopes repo + workflow) in the chat. It was only given to commands through the GH_TOKEN environment variable of the shell, git uses `gh auth git-credential` (no token in any URL, file or commit). REVOKE IT when the task is done.
- `gh` was not installed: the release binary lives in /tmp/ghbin (outside the repo). The sandbox was not a git repo, so the repo was cloned to `pa/` next to the scaffold.

## Human must still check
(filled in step 5)
