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
