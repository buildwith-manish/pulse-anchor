# Poki readiness

BASE_SHA: d8b388a43b71d59bf22cb46fbba4651fb5af371f

| Step | Status |
|---|---|
| 1/1 self-hosted fonts, commercial breaks, no input or sound during ads, gameplayStart on first press | done, Verify run 50757523289 green, deployed (811bd9b) |

- Files: index.html, src/style.css, package.json, package-lock.json, public/js/07-audio.js, public/js/12-flow.js, tools/single-file.js, tools/test-poki.js.
- Commercial break before: every new run (startRun) and Next level. Not on Resume (owner's choice, to show fewer ads) or the rewarded revive.
- Left for the owner: check the event order in the Poki Inspector and play on a phone.
