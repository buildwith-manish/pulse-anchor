# Level beats - human playtest sheet

Fill this in on a real phone. The bots judge fairness and the enforced limits; you judge whether it FEELS harder (this replaces rules a, e, f).
Play in order where you can. Reference columns (bot clear % and seconds, medium 80 ms bot) come from the last CI run (level-beats-results.md); leave them as they are.
Time caps: 100 s normal, 120 s boss, 135 s level 50. Mix letters: see docs/levels.md.

## Check first: bot-blind levels (are they too easy for a human?)
The bots have no real way to die on these, so their numbers say little: 17, 24, 28, 34, 36, 37, 39, 44, 47.

| Level | Mix | Bot clear % | Tries to clear | Too easy? y/n |
|---|---|---|---|---|
| 17 | B W Mi | 100 | | |
| 24 | M B Sw | 100 | | |
| 28 | F W Mi | 100 | | |
| 34 | M B P | 98 | | |
| 36 | F Wl Mi | 100 | | |
| 37 | B Wl Sw | 100 | | |
| 39 | G Sw P | 100 | | |
| 44 | F B Fg | 100 | | |
| 47 | M W | 100 | | |

## Decision rules
- Non-boss level with more than 10 tries: swap a rating-3 beat for rating 2, or remove a rating 2-3 beat.
- 0-1 tries on a level above 11: swap a beat up.
- Fair 2 or less: look at the top death spot in the bot json and widen or move that beat.
- Clear time above the cap: remove a rating <= 1 beat.
- "Felt the same" twice in a row: change the beat order (never the mix table).
- "Not harder than 5 levels earlier" on three levels of the same slot in a row: raise the ratings of that slot's levels.

## All levels

| Level | Sector | Role | Mix | Script | Bot % / s | Tries to clear | Clear time | Fun 1-5 | Fair 1-5 | Felt same as previous? y/n | Harder than same slot 5 levels earlier? y/n |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1 | normal | none | R, R, R, R, R, FIN | 100 / 29 | | | | | - | - |
| 2 | 1 | intro (light) | G | R, R, G1*, R, G1, G1, FIN | 100 / 34 | | | | |  | - |
| 3 | 1 | intro (light) | G L | R, G1, R, L1*, R, L1, G1, L2, FIN | 100 / 63 | | | | |  | - |
| 4 | 1 | intro (light) | L F | R, L1, R, F1*, F1, L2, R, F2+L1, FIN | 100 / 61 | | | | |  | - |
| 5 | 1 | boss | G L F | R, G1, R, L1, F1, R, F2+G1, L3, BOSS | 76 / 74 | | | | |  | - |
| 6 | 1 | breather + intro (light) | L M | R, L1, R, M1*, M1, L1, M2, L1+M2, FIN | 100 / 61 | | | | |  |  |
| 7 | 1 | intro (light) | F S | R, F1, R, S1*, S1, F1+S1, S2, F2, S1, FIN | 98 / 74 | | | | |  |  |
| 8 | 1 | intro (light) | G L B | R, G1, R, B1*, R, B1, L1, G1+B1, L2, B2+L1, FIN | 98 / 72 | | | | |  |  |
| 9 | 1 | pressure + intro (light) | L M W | R, M1, R, W1*, R, W1, L1, M1, W2+L1, L1+M1, FIN | 100 / 73 | | | | |  |  |
| 10 | 1 | boss | L M S W | R, M1, R, L1, S1, R, W1, L1+M1, S1, W1+M1, L2, S3, BOSS | 43 / 102 | | | | |  |  |
| 11 | 2 | intro (heavy) | L Wl | R, L1, R, Wl1*, R, Wl1, L1, Wl2, L1+Wl2, FIN | 100 / 74 | | | | |  |  |
| 12 | 2 | normal | M Wl | R, M1, R, Wl1, M1, R, Wl2, M3, R, M3+Wl3, Wl3, R, FIN | 100 / 85 | | | | |  |  |
| 13 | 2 | normal | S B Wl | R, B1, R, S1, Wl1, R, S2+Wl1, B2+Wl3, R, B2+Wl2, B2+S1, Wl3, FIN | 93 / 88 | | | | |  |  |
| 14 | 2 | normal | G F Wl | R, F1, R, G1, Wl1, R, F1+Wl2, G1+Wl3, R, F3+Wl3, G1+Wl1, Wl3, FIN | 100 / 85 | | | | |  |  |
| 15 | 2 | boss | L M S Wl | R, L1, R, M1, S1, Wl1, R, L1+Wl1, M2+Wl1, S1+Wl2, R, L2, Wl3, BOSS | 60 / 106 | | | | |  |  |
| 16 | 2 | breather + intro (heavy) | F Mi | R, F1, R, Mi1*, R, Mi2, F2, F1+Mi1, FIN | 100 / 61 | | | | |  |  |
| 17 (check first) | 2 | normal | B W Mi | R, B1, R, Mi1, W1, R, B2+W2, Mi3, R, Mi1+W2, B2+Mi1, W3, FIN | 100 / 87 | | | | |  |  |
| 18 | 2 | normal | L Wl Mi | R, L1, R, Mi1, Wl1, R, L2+Wl3, Mi2+Wl3, R, L2+Wl2, Mi2+Wl3, Wl3, FIN | 83 / 91 | | | | |  |  |
| 19 | 2 | pressure | S Wl Mi | R, S1, R, Mi1, Wl1, R, S3+Wl3, Mi2+Wl3, R, S3+Wl3, Mi2+Wl3, FIN | 93 / 84 | | | | |  |  |
| 20 | 2 | boss | L M Wl Mi | R, L1, R, M1, Mi1, Wl1, R, M2+Wl1, L2+Wl2, R, Mi2+Wl2, Mi3, Wl3, BOSS | 72 / 102 | | | | |  |  |
| 21 | 3 | intro (heavy) | G Sw | R, G1, R, Sw1*, R, Sw1, Sw2, G1+Sw2, G2, FIN | 100 / 74 | | | | |  |  |
| 22 | 3 | normal | L Sw | R, L1, R, Sw1, L1, R, L1+Sw1, Sw2, L3, R, L1+Sw3, Sw3, R, FIN | 90 / 103 | | | | |  |  |
| 23 | 3 | normal | F S Sw | R, F1, R, S1, Sw1, R, F1+Sw1, S3, R, F3, Sw3, F1+S1, FIN | 94 / 97 | | | | |  |  |
| 24 (check first) | 3 | normal | M B Sw | R, B1, R, M1, Sw1, R, B2+Sw1, M1+Sw1, R, M2, B2+M1, Sw3, FIN | 100 / 93 | | | | |  |  |
| 25 | 3 | boss | G L S Sw | R, G1, R, L1, S1, R, Sw1, G1+Sw1, S2, R, L1, Sw3, BOSS | 72 / 98 | | | | |  |  |
| 26 | 3 | breather | M S W | R, M1, R, S1, W1, R, M2+W1, S1+W2, R, M2, S2, W2+M1, S1+W2, FIN | 98 / 98 | | | | |  |  |
| 27 | 3 | normal | L M Wl | R, L1, R, M1, Wl1, R, L1+Wl3, M2+Wl3, R, L2, M1+Wl2, Wl3, R, FIN | 91 / 93 | | | | |  |  |
| 28 (check first) | 3 | normal | F W Mi | R, F1, R, Mi1, W1, R, F2+W1, Mi3, R, F2+W1, W3, FIN | 100 / 79 | | | | |  |  |
| 29 | 3 | pressure | L B Sw | R, B1, R, L1, Sw1, R, L1+Sw2, B2+L1, R, L2, Sw3, L3, FIN | 82 / 99 | | | | |  |  |
| 30 | 3 | boss | L M S Sw | R, L1, R, M1, S1, R, Sw1, L1+Sw2, M2, S1, L2, Sw3, BOSS | 58 / 101 | | | | |  |  |
| 31 | 4 | intro (heavy) | G P | R, G1, R, P1*, R, P1, G1, P2, G1+P1, FIN | 100 / 59 | | | | |  |  |
| 32 | 4 | normal | L P | R, L1, R, P1, L1, R, L1+P1, P3, L3, R, P2, P3, FIN | 84 / 83 | | | | |  |  |
| 33 | 4 | normal | F S P | R, F1, R, S1, P1, R, F1+S1, S1+P1, R, F3, P3, FIN | 98 / 84 | | | | |  |  |
| 34 (check first) | 4 | normal | M B P | R, B1, R, M1, P1, R, B2+M1, P3, R, M2, B3, P3, FIN | 98 / 81 | | | | |  |  |
| 35 | 4 | boss | G L S P | R, G1, R, L1, S1, P1, R, G1+P1, L2, S1, G2, L1+P1, P3, BOSS | 58 / 103 | | | | |  |  |
| 36 (check first) | 4 | breather | F Wl Mi | R, F1, R, Mi1, Wl1, R, F2+Wl2, Mi2+Wl3, R, F2, Mi2+Wl2, F1+Mi1, FIN | 100 / 87 | | | | |  |  |
| 37 (check first) | 4 | normal | B Wl Sw | R, B1, R, Sw1, Wl1, R, B2+Sw1, Sw3+Wl3, R, B2+Wl2, Sw3+Wl3, Wl3, FIN | 100 / 91 | | | | |  |  |
| 38 | 4 | normal | F S W | R, F1, R, S1, W1, R, F1+W2, S1+W2, R, F2, S3, W3, FIN | 97 / 92 | | | | |  |  |
| 39 (check first) | 4 | pressure | G Sw P | R, G1, R, Sw1, P1, R, G1+Sw3, G3, R, P2, Sw3, P3, FIN | 100 / 88 | | | | |  |  |
| 40 | 4 | boss | L M Sw P | R, L1, R, M1, Sw1, P1, R, L1+Sw1, M2, L1, Sw1, P3, BOSS | 37 / 98 | | | | |  |  |
| 41 | 5 | intro (heavy) | Sh | R, R, R, Sh1*, R, Sh1, Sh2, R, Sh2, FIN | 100 / 69 | | | | |  |  |
| 42 | 5 | normal | L Mi Sh | R, L1, R, Mi1, Sh1, R, L1+Sh1, Mi3, R, Sh2, L3, Sh3, R, FIN | 90 / 97 | | | | |  |  |
| 43 | 5 | intro (heavy) | Fg | R, R, R, Fg1*, R, Fg1, Fg2, R, Fg2, FIN | 100 / 65 | | | | |  |  |
| 44 (check first) | 5 | normal | F B Fg | R, B1, R, F1, Fg1, R, B3+Fg3, F3+Fg3, R, B2+Fg2, F3+Fg3, Fg3, FIN | 100 / 84 | | | | |  |  |
| 45 | 5 | boss | G L S Sh | R, G1, R, L1, S1, Sh1, R, G1+Sh1, L1, S1, G1, Sh3, BOSS | 62 / 96 | | | | |  |  |
| 46 | 5 | intro (heavy) | W | R, R, R, Ga1*, R, Ga1, Ga2, R, Ga2, FIN | 100 / 65 | | | | |  |  |
| 47 (check first) | 5 | normal | M W | R, M1, R, Ga1, M1, R, M1+Ga2, Ga3, R, M2, Ga2+M1, Ga3, FIN | 100 / 86 | | | | |  |  |
| 48 | 5 | normal | L F P | R, F1, R, L1, P1, R, L1+P1, F3, L3, R, P2, F2+L1, P3, FIN | 83 / 88 | | | | |  |  |
| 49 | 5 | pressure | S Wl Sw | R, S1, R, Sw1, Wl1, R, S1+Sw1, Sw3+Wl3, R, S3+Wl3, Sw3+Wl3, FIN | 93 / 88 | | | | |  |  |
| 50 | 5 | boss | L Sw P Fg | R, L1, R, Sw2, P1, Fg1, R, L1+Sw2, P2+Fg2, L3+Fg2, Sw3+Fg3, P3+Fg3, BOSS | 40 / 95 | | | | |  |  |
