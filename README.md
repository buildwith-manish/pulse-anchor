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
