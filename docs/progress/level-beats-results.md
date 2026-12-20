# Level order: bot results (run 50641301383, commit 564d0ab)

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
| 7 | l | 100 | 97 | 53 | 0.77 | 15 | 30 |  |
| 8 | l | 100 | 100 | 90 | 0.13 | 3 | 30 |  |
| 9 | l | 100 | 100 | 100 | 0.07 | 0 | 30 |  |
| 10 | B | 48 | 36 | 13 | 2.33 | 68 | 300* | final(partner of 50) |
| 11 | H | 100 | 100 | 97 | 0.53 | 1 | 30 |  |
| 12 | - | 100 | 100 | 100 | 0.07 | 0 | 30 |  |
| 13 | - | 99 | 76 | 45 | 1.21 | 28 | 300* | spike |
| 14 | - | 100 | 100 | 75 | 0.02 | 8 | 300* | spike(partner of 13) |
| 15 | B | 41 | 49 | 16 | 2.37 | 63 | 300* | final(partner of 50) |
| 16 | H | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 17 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 18 | - | 52 | 90 | 66 | 0.99 | 27 | 300* |  |
| 19 | - | 97 | 93 | 40 | 0.63 | 22 | 30 |  |
| 20 | B | 43 | 67 | 7 | 1.77 | 57 | 30 | final(partner of 50) |
| 21 | H | 100 | 100 | 100 | 0.07 | 0 | 30 |  |
| 22 | - | 100 | 97 | 53 | 0.63 | 15 | 30 |  |
| 23 | - | 100 | 100 | 63 | 0.5 | 11 | 30 |  |
| 24 | - | 100 | 100 | 87 | 0.17 | 4 | 30 |  |
| 25 | B | 73 | 50 | 30 | 2 | 50 | 30 | final(partner of 50) |
| 26 | - | 100 | 97 | 53 | 0.47 | 15 | 30 |  |
| 27 | - | 99 | 94 | 39 | 0.86 | 21 | 300* | spike |
| 28 | - | 100 | 100 | 100 | 0 | 0 | 300* | spike(partner of 27) |
| 29 | - | 97 | 87 | 30 | 1.3 | 28 | 30 |  |
| 30 | B | 47 | 67 | 20 | 1.5 | 52 | 30 |  |
| 31 | H | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 32 | - | 100 | 100 | 77 | 0.33 | 7 | 30 |  |
| 33 | - | 100 | 97 | 67 | 0.4 | 11 | 30 |  |
| 34 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 35 | B | 73 | 57 | 30 | 1.77 | 47 | 30 |  |
| 36 | - | 100 | 100 | 87 | 0 | 4 | 30 |  |
| 37 | - | 87 | 90 | 60 | 0.33 | 20 | 30 |  |
| 38 | - | 100 | 100 | 83 | 0.67 | 5 | 30 |  |
| 39 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 40 | B | 49 | 38 | 32 | 2.33 | 61 | 300* |  |
| 41 | H | 100 | 100 | 100 | 0.03 | 0 | 30 |  |
| 42 | - | 100 | 90 | 50 | 0.43 | 20 | 30 |  |
| 43 | H | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 44 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 45 | B | 7 | 53 | 43 | 1.87 | 62 | 30 |  |
| 46 | H | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 47 | - | 100 | 100 | 100 | 0.07 | 0 | 30 |  |
| 48 | - | 100 | 93 | 83 | 0.8 | 8 | 30 |  |
| 49 | - | 90 | 90 | 47 | 0.73 | 23 | 30 |  |
| 50 | B | 86 | 75 | 27 | 1.51 | 37 | 300* | final |

## PASS RULES

- **FAIL** boss 5: 90% at 80 ms, must be 35-85%
- **FAIL** level 13 is 20 points harder than level 14 (max 15)
- **FAIL** level 27 is 21 points harder than level 28 (max 15)
- **FAIL** level 50 (75%) is not the lowest 80 ms rate: 10 (36%), 15 (49%), 20 (67%), 25 (50%), 30 (67%), 35 (57%), 40 (38%), 45 (53%) are as low or lower

## Top death spots at 80 ms (bosses and flagged levels)

- level 5: boss at 80% x271, laser at 70% x106, laser at 30% x2
- level 10: boss at 90% x340, rotor at 30% x183, rotor at 60% x79
- level 13: well at 50% x148, rotor at 50% x109, rotor at 70% x55
- level 14: well at 80% x3, void at 40% x1, void at 20% x1
- level 15: boss at 90% x456, well at 30% x119, rotor at 60% x72
- level 20: boss at 90% x42, laser at 50% x4, well at 50% x3
- level 25: laser at 70% x36, boss at 90% x14, rotor at 30% x5
- level 27: laser at 60% x67, well at 50% x65, well at 80% x62
- level 28: void at 60% x1
- level 30: boss at 90% x29, laser at 70% x10, rotor at 30% x3
- level 35: boss at 90% x40, laser at 50% x10, rotor at 60% x2
- level 40: boss at 90% x534, void at 40% x109, laser at 50% x26
- level 45: boss at 90% x34, laser at 60% x17, void at 60% x3
- level 50: boss at 90% x168, laser at 60% x148, laser at 50% x44
