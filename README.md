# Pulse Anchor

Arcade game prototype (canvas + Web Audio).

    npm install
    npm run dev            # add -- --host to open on your phone
    npm run build          # output in dist/

Game code is in `public/js/`, loaded in numbered order. Styles are in `src/style.css`.

## Difficulty check

    node tools/bot.js            # clear rate and deaths per level
    node tools/bot.js --chunks   # same for each hand-made chunk

The bot is weaker or stronger than a person in places: use it to compare levels, then play the outliers.

## Store art

Thumbnails and a gameplay clip are in `store-art/` (see its README for specs and how to regenerate). Capture tools: `tools/store-art/`.

## Portals and the revive ad

`index.html` loads the Poki SDK (`game-cdn.poki.com/scripts/v2/poki-sdk.js`). `Portal` in `public/js/07-audio.js` calls `PokiSDK.init()` at boot, then `gameLoadingFinished()`.
"Watch ad to revive" only shows when a rewarded-ad SDK is really usable (Poki initialised, or CrazyGames present). With no SDK, or an SDK blocked by an ad blocker, the button is hidden and there is no fake countdown.
For local testing of the revive flow, open the game with `?debug=1`: the old 3 s placeholder ad comes back.

## Hazards worth knowing

- **Laser warning.** A laser (gate or rotor) sleeps dim and harmless until you are within `CFG.LASER_ARM_DIST` (800 px), then glows amber for `CFG.LASER_WARN_T` (0.8 s) before it turns dangerous. Practice lasers and the boss gate are unchanged.
- **Drifting mines** (levels 21+, `mine` column in the level table). A spiked orb sliding across a hop. It kills on touch; Overdrive destroys it (+400).
- `GATE_EASE` in `08a-levels.js` widens laser gates near the start of a chosen level (used for level 10).

## Free mode

One endless climb from the menu: no level screens, one life, a random course every run, built from the same chunks as the levels (`public/js/08c-free.js`). Basics for 1000 m, then gates, rotors, wind, glass and mines, each alone in its own 500 m stretch, then all mixed; early gates and rotors are wider/slower and ease back later, and Void speed, tightness and hard chunks are capped. After 3-4 hard chunks an easy one follows. Free-mode gates always cover the anchor the ball swings from (a gap edge near a wall opens up to the wall), because a rope swing tops out at the gate line. Death shows the cause, score, height and best score; one rewarded-ad revive per run puts the ball back at the last anchor it held.

    node tools/bot-free.js         # bot at 30 / 80 / 250 ms reaction delay: where runs end, which chunks kill, how early hazards were visible
    node tools/bot-free.js --stress # every hazard chunk on its own, repeated all climb: deaths per 100 plays by height band
    node tools/test.js             # all rules, incl. layouts of every level / bonus / daily staying identical (tools/layouts.json)
    node tools/browser-check.js free|replay    # real browser, phone + desktop (needs Playwright, see the file header)
