# Store art

Kept outside `public/` on purpose: nothing here ships in the game build (Poki asks for an initial download under 8 MB).

| File | What | Spec |
| --- | --- | --- |
| `thumbnail-static-1080.png` | Static thumbnail (master) | 1080x1080, square, full-bleed, no text |
| `thumbnail-static-628.png` | Same art at Poki's minimum size | 628x628 |
| `thumbnail-animated-1080.mp4` | Animated (hover) thumbnail | 1080x1080, 60 fps, 4.98 s, H.264, no audio, 3.6 MB |
| `gameplay-clip-1280x720.mp4` | Gameplay clip, level 7, portal-wide frame with HUD | 1280x720, 60 fps, 18 s, H.264, no audio, 6.6 MB |

## Poki's requirements (checked 2026, developers.poki.com/guide/game-thumbnail and /guide/your-game-page)

Static: square, full-bleed, at least 628x628, no borders/padding (Poki adds the rounded corners), no text, one clear
foreground object, main character in its default skin in a dynamic pose, must still read on small tiles, avoid colours
close to the Poki playground background `#83FFE7`.

Animated: .mp4, 1:1, at least 1080x1080, 50 fps or more, 4 to 6 s, muted, max 100 MB, 2 to 3 scenes of 1 to 2 s, start
from the static art, hide non-essential UI, no cursor.

## How these were made

* Static thumbnail: the game's own renderer, with the scene posed by `tools/store-art/hero.js` (orb on a tether with its
  trail, an amber target anchor, two shards). Deep navy edges keep it clear of the mint page colour. Checked at
  628, 300, 180, 120 and 80 px on a `#83FFE7` background.
* Animated thumbnail: scene 1 is the same hero pose, still swinging (frame 0 equals the static art); scenes 2 and 3 are
  real gameplay (laser gate + Overdrive glass smash; amber-anchor swing + second smash), HUD and text pops hidden,
  cut square from a phone-shaped view. 0.25 s crossfades.
* Gameplay clip: level 7 played start to finish of the 18 s window, HUD visible, no lives lost.
* Gameplay is real game code in a real browser, stepped at an exact 1/60 s per frame on a virtual clock. **Input comes from
  the repo's bot (`tools/bot.js` logic), not a person.**

## Regenerate

    npm i --no-save playwright && npx playwright install chromium     # once; ffmpeg must be on PATH
    npm run build && npx vite preview --port 4173 &
    node tools/store-art/scout.js 0 12 2          # timeline of deaths / glass / overdrive per level and bot seed
    node tools/store-art/hero.js --still store-art/thumbnail-static-1080.png
    node tools/store-art/hero.js --out /tmp/fA --secs 1.4
    node tools/store-art/capture.js --out /tmp/fB --stage 8 --bot 1 --from 4.8  --secs 2.0 --w 540 --h 960 --dpr 2 --clip 0,235,540,540 --hide-ui
    node tools/store-art/capture.js --out /tmp/fC --stage 8 --bot 1 --from 19.0 --secs 2.1 --w 540 --h 960 --dpr 2 --clip 0,235,540,540 --hide-ui
    node tools/store-art/capture.js --out /tmp/fClip --stage 8 --bot 1 --from 3.0 --secs 18 --w 1280 --h 720
    ffmpeg -framerate 60 -i /tmp/fA/%05d.jpg -framerate 60 -i /tmp/fB/%05d.jpg -framerate 60 -i /tmp/fC/%05d.jpg \
      -filter_complex "[0:v][1:v]xfade=transition=fade:duration=0.25:offset=1.15[ab];[ab][2:v]xfade=transition=fade:duration=0.25:offset=2.9,format=yuv420p,fps=60[v]" \
      -map "[v]" -c:v libx264 -preset slow -crf 17 -r 60 -movflags +faststart -an store-art/thumbnail-animated-1080.mp4
    ffmpeg -framerate 60 -i /tmp/fClip/%05d.jpg -c:v libx264 -preset slow -crf 19 -pix_fmt yuv420p -r 60 -movflags +faststart -an store-art/gameplay-clip-1280x720.mp4
