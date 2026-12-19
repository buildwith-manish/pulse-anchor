# Portals - progress

BASE_SHA: 41c595f810139dc6ea378f131365c17e7cb688af
(the commit just before "Portals 1/6": the last commit of the gravity-wells task)

Verify workflow: `gh workflow run verify.yml -f task=portals` (reads this file for BASE_SHA and "Changed levels"; tools/verify.js maps task `portals` to docs/progress/portals.md).

## Steps

| Step | Status | Commit | What |
|---|---|---|---|
| 1/6 | done (build only, nothing run) | see git log "Portals 1/6" | data + physics |
| 2/6 | not done | | look-ahead, anchor picking, bots |
| 3/6 | not done | | rendering |
| 4/6 | not done | | hint + NEW banner |
| 5/6 | not done | | level schedule |
| 6/6 | not done | | verify, fix, finish |

## Step 1 - what was built

Files: `public/js/01-config.js`, `public/js/08-world.js`, `public/js/09-simulation.js`, `public/js/12-flow.js`, this file.

- `CFG.PORTAL_R` 38 (drawn radius), `CFG.PORTAL_CATCH` 1.18 (entry zone = drawn radius * 1.18, so a near miss on the player's side still counts), `CFG.PORTAL_CD` 0.25 s.
- `portals[]` (08-world.js): pairs `{ a:{x,y}, b:{x,y}, R, seed }`, empty by default. `addPortal(ax, ay, bx, by, o)`. Own RNG `portalRng = mulberry32(hashStr('pulse-anchor:portals:' + cfg.n))`, re-seeded by `portalInit()` in `buildLevel()`; it never touches `gr()`. `seed` (0..TAU) only de-syncs the look of a pair.
- `portalHop(b)` (09-simulation.js), called from INSIDE `flightStep()` right after the ball has moved and only when `portals.length`: if the ball centre is inside either ring (R * PORTAL_CATCH) the ball is put on the centre of the other ring. Velocity is not touched (same speed, same direction). Then `b.pcd = PORTAL_CD`; while `b.pcd > 0` it counts down by dt and no ring takes the ball. `b.hop = 1 + 2 * pair + enteredSide` records the jump for the effects of step 3 (step() will read and clear `P.hop`).
- A rope never uses a portal because `flightStep()` is never run on a rope. `latch()` and `relocate()` reset `P.pcd` / `P.hop` (the cooldown is frozen on a rope otherwise).
- The look-ahead ball (`lookAheadAnchor`) and the hint ball copy `pcd` from `P`, so they predict the jump with the same code. Nothing else was needed for the target ring to see it.
- `updateFx()` drops a pair once both rings are below the Void cut line.
- No old level has portals: all loops are guarded by `portals.length`, so old levels are byte-identical (not run, to be proven in step 6).

## Changed levels

(filled in step 5)

## Known issues to check in the final step

- The visual reference `pulse-anchor-portals-switches-demo-v2.html` was NOT available: it is not in the repo, its history or the sandbox, so it could not be copied into tools/reference/. Step 3 builds the look from the written description (two white rings, faint dotted link, ripples at entry and exit). Drop the file into tools/reference/ to compare.
- The game already has a global `Portal` (the Poki SDK adapter in 07-audio.js). The new code uses `portals`, `addPortal`, `portalHop`, `portalInit`, `portalRng` and never the name `Portal`.
