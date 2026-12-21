# Laser motion - human playtest sheet

Play on a real phone. The bots check fairness and the enforced limits; you judge whether the motion can be read and feels fair.
Bot columns are the 80 ms bot clear rate before moving lasers and with them (run 50752307566); leave them as they are.
Types: SLIDE moves the opening left and right; SHUTTLE moves the line 35 px toward and away; ORBIT does both; STEP jumps the opening between fixed places.
`^` = first meeting of that type. Levels 3-7 and 11 have lasers but must stay still.

| Level | Motion (rating) | Bot before % | Bot now % | Tries | Fun 1-5 | Fair 1-5 | Pattern readable y/n | Note |
|---|---|---|---|---|---|---|---|---|
| 8 | SLIDE 1 ^ | 98 | 100 | | | | | |
| 9 | SLIDE 1 | 100 | 100 | | | | | |
| 10 boss | SLIDE 1 | 43 | 41 | | | | | |
| 15 boss | SLIDE 2 | 60 | 67 | | | | | |
| 18 | SLIDE 1, SHUTTLE 1 ^ | 83 | 100 | | | | | |
| 20 boss | SLIDE 1 | 72 | 62 | | | | | |
| 22 | SLIDE 1, SHUTTLE 2 | 90 | 98 | | | | | |
| 25 boss | SHUTTLE 1 | 72 | 80 | | | | | |
| 27 | ORBIT 2 ^ | 91 | 96 | | | | | |
| 29 | SLIDE 1, ORBIT 2 | 82 | 60 | | | | | |
| 30 boss | ORBIT 2 | 58 | 48 | | | | | |
| 32 | SLIDE 1 | 84 | 85 | | | | | |
| 35 boss | ORBIT 2 | 58 | 62 | | | | | |
| 40 boss | SLIDE 1, SHUTTLE 1 | 37 | 37 | | | | | |
| 42 | SLIDE 1, STEP 2 ^ | 90 | 65 | | | | | |
| 45 boss | STEP 2 | 62 | 53 | | | | | |
| 48 | SLIDE 1 | 83 | 82 | | | | | |
| 50 boss | SLIDE 1 (fog) | 40 | 39 | | | | | |

## Look at these first
- 42 and 29: the biggest drops at 80 ms (90 to 65, 82 to 60).
- 20 and 29: the weak (250 ms) bot almost never clears them (2%, 8%; it was 8% and 17% before). No rule covers the weak bot.
- 18, 27, 42 (and 8): first meetings. Is it clear what the gate is about to do?
- 25 and 18: is the 35 px SHUTTLE travel noticeable at all?

## Tuning rules (in this order)
1. Fair 2 or less, or not readable: lower the type or rating (STEP or ORBIT to SLIDE), or remove the suffix from that gate (it stands still).
2. Then slow it: longer period or dwell (`MOTION` in public/js/08d-motion.js).
3. Then fewer moving gates on the level, then `tight`, then v0 / v1 (max 6).
- A first meeting that needs more than 3 tries: check its note before touching anything else.
- Scripts are in `MOTION_SCRIPTS` (public/js/08b-beats.js). After a change run Verify (task=laser-motion), then "Refresh layout snapshot".
- Never: longer levels, movement or grab changes, a narrower opening, moving boss gates, switch gates or portal walls.
- To switch all motion off: `let MOTION_ON = false` in public/js/08b-beats.js, then refresh the layout snapshot.
