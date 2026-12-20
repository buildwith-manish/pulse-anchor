# Level order: bot results (run 50634842290, commit 2d83bb8)

Clear rate at the three bot delays (strong 30 ms / medium 80 ms / weak 250 ms), deaths per run at 80 ms, difficulty points (tools/difficulty.js botScore: 100 - weighted clear rate).
Runs per cell: 60 or the first-run value; levels marked `*` use the 300-run re-run. I = intro (light `l`, heavy `H`), B = boss.

| Level | Role | Strong % | Medium % | Weak % | Deaths/run | Points | Runs | Flags |
|---|---|---|---|---|---|---|---|---|
| 1 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 2 | l | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 3 | l | 100 | 100 | 97 | 0.1 | 1 | 30 |  |
| 4 | l | 100 | 100 | 100 | 0.1 | 0 | 30 |  |
| 5 | B | 99 | 90 | 40 | 1.26 | 23 | 300* | boss |
| 6 | l | 100 | 100 | 100 | 0.03 | 0 | 30 |  |
| 7 | l | 100 | 97 | 47 | 0.9 | 17 | 30 |  |
| 8 | l | 100 | 100 | 90 | 0.13 | 3 | 30 |  |
| 9 | l | 100 | 100 | 100 | 0.07 | 0 | 30 |  |
| 10 | B | 38 | 36 | 11 | 2.35 | 71 | 300* | final(partner of 50) |
| 11 | H | 100 | 100 | 97 | 0.53 | 1 | 30 |  |
| 12 | - | 100 | 100 | 100 | 0.07 | 0 | 30 |  |
| 13 | - | 98 | 85 | 41 | 1.04 | 25 | 300* | spike |
| 14 | - | 100 | 100 | 75 | 0.02 | 8 | 300* | spike(partner of 13) |
| 15 | B | 45 | 52 | 15 | 2.15 | 61 | 300* | final(partner of 50) |
| 16 | H | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 17 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 18 | - | 52 | 90 | 66 | 0.99 | 27 | 300* |  |
| 19 | - | 93 | 87 | 40 | 0.8 | 26 | 30 |  |
| 20 | B | 43 | 67 | 7 | 1.77 | 57 | 30 | final(partner of 50) |
| 21 | H | 100 | 100 | 100 | 0.07 | 0 | 30 |  |
| 22 | - | 100 | 97 | 53 | 0.63 | 15 | 30 |  |
| 23 | - | 100 | 93 | 57 | 0.77 | 16 | 30 |  |
| 24 | - | 100 | 100 | 87 | 0.17 | 4 | 30 |  |
| 25 | B | 87 | 40 | 33 | 2.27 | 50 | 30 | final(partner of 50) |
| 26 | - | 100 | 100 | 57 | 0.47 | 13 | 30 |  |
| 27 | - | 99 | 94 | 39 | 0.86 | 21 | 300* | spike |
| 28 | - | 100 | 100 | 100 | 0 | 0 | 300* | spike(partner of 27) |
| 29 | - | 97 | 87 | 30 | 1.3 | 28 | 30 |  |
| 30 | B | 37 | 47 | 30 | 2.13 | 61 | 30 |  |
| 31 | H | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 32 | - | 100 | 100 | 77 | 0.33 | 7 | 30 |  |
| 33 | - | 100 | 100 | 63 | 0.4 | 11 | 30 |  |
| 34 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 35 | B | 60 | 47 | 30 | 2 | 55 | 30 |  |
| 36 | - | 100 | 100 | 87 | 0 | 4 | 30 |  |
| 37 | - | 87 | 90 | 60 | 0.33 | 20 | 30 |  |
| 38 | - | 97 | 97 | 63 | 0.6 | 13 | 30 |  |
| 39 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 40 | B | 49 | 38 | 32 | 2.33 | 61 | 300* |  |
| 41 | H | 100 | 100 | 100 | 0.03 | 0 | 30 |  |
| 42 | - | 100 | 90 | 50 | 0.43 | 20 | 30 |  |
| 43 | H | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 44 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 45 | B | 20 | 63 | 47 | 1.7 | 53 | 30 |  |
| 46 | H | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 47 | - | 100 | 100 | 100 | 0.07 | 0 | 30 |  |
| 48 | - | 100 | 93 | 83 | 0.8 | 8 | 30 |  |
| 49 | - | 97 | 90 | 33 | 0.97 | 25 | 30 |  |
| 50 | B | 86 | 75 | 27 | 1.51 | 37 | 300* | final |

## PASS RULES

- **FAIL** boss 5: 90% at 80 ms, must be 35-85%
- **FAIL** level 13 is 17 points harder than level 14 (max 15)
- **FAIL** level 27 is 21 points harder than level 28 (max 15)
- **FAIL** level 50 (75%) is not the lowest 80 ms rate: 10 (36%), 15 (52%), 20 (67%), 25 (40%), 30 (47%), 35 (47%), 40 (38%), 45 (63%) are as low or lower

## Top death spots at 80 ms (bosses and flagged levels)

- level 5: boss at 80% x271, laser at 70% x106, laser at 30% x2
- level 10: boss at 90% x390, rotor at 80% x157, rotor at 60% x51
- level 13: well at 50% x109, rotor at 50% x85, rotor at 70% x70
- level 14: well at 80% x3, void at 40% x1, void at 20% x1
- level 15: boss at 90% x494, well at 30% x87, rotor at 60% x42
- level 20: boss at 90% x42, laser at 50% x4, well at 50% x3
- level 25: laser at 70% x42, boss at 90% x15, rotor at 30% x6
- level 27: laser at 60% x67, well at 50% x65, well at 80% x62
- level 28: void at 60% x1
- level 30: boss at 90% x48, laser at 70% x8, rotor at 30% x7
- level 35: boss at 90% x39, laser at 50% x12, rotor at 30% x4
- level 40: boss at 90% x534, void at 40% x109, laser at 50% x26
- level 45: boss at 90% x29, laser at 60% x16, rotor at 60% x3
- level 50: boss at 90% x168, laser at 60% x148, laser at 50% x44
