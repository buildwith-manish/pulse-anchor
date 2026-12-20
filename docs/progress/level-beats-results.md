# Level order: bot results (run 50642161225, commit e1e9572)

Clear rate at the three bot delays (strong 30 ms / medium 80 ms / weak 250 ms), deaths per run at 80 ms, difficulty points (tools/difficulty.js botScore: 100 - weighted clear rate).
Runs per cell: 60 or the first-run value; levels marked `*` use the 300-run re-run. I = intro (light `l`, heavy `H`), B = boss.

| Level | Role | Strong % | Medium % | Weak % | Deaths/run | Points | Runs | Flags |
|---|---|---|---|---|---|---|---|---|
| 1 | - | 100 | 100 | 100 | 0 | 0 | 60 |  |
| 2 | l | 100 | 100 | 100 | 0 | 0 | 60 |  |
| 3 | l | 98 | 100 | 98 | 0.08 | 1 | 60 |  |
| 4 | l | 100 | 100 | 98 | 0.12 | 1 | 60 |  |
| 5 | B | 95 | 82 | 23 | 1.65 | 32 | 60 |  |
| 6 | l | 100 | 100 | 100 | 0.02 | 0 | 60 |  |
| 7 | l | 98 | 98 | 43 | 0.54 | 19 | 300* | spike |
| 8 | l | 100 | 100 | 96 | 0.14 | 1 | 300* | spike(partner of 7) |
| 9 | l | 100 | 100 | 100 | 0.03 | 0 | 60 |  |
| 10 | B | 45 | 41 | 21 | 2.31 | 64 | 300* | final(partner of 50) |
| 11 | H | 100 | 100 | 98 | 0.47 | 1 | 60 |  |
| 12 | - | 100 | 100 | 100 | 0.08 | 0 | 60 |  |
| 13 | - | 99 | 78 | 68 | 1 | 20 | 300* |  |
| 14 | - | 100 | 100 | 75 | 0.02 | 8 | 300* |  |
| 15 | B | 41 | 49 | 16 | 2.37 | 63 | 300* | final(partner of 50) |
| 16 | H | 100 | 100 | 100 | 0 | 0 | 60 |  |
| 17 | - | 100 | 100 | 100 | 0 | 0 | 60 |  |
| 18 | - | 52 | 93 | 62 | 1.07 | 27 | 60 |  |
| 19 | - | 97 | 95 | 37 | 0.62 | 22 | 60 |  |
| 20 | B | 50 | 65 | 12 | 1.87 | 55 | 60 |  |
| 21 | H | 100 | 100 | 100 | 0.03 | 0 | 60 |  |
| 22 | - | 100 | 95 | 55 | 0.67 | 16 | 60 |  |
| 23 | - | 100 | 98 | 60 | 0.52 | 13 | 60 |  |
| 24 | - | 100 | 100 | 93 | 0.17 | 2 | 60 |  |
| 25 | B | 70 | 52 | 28 | 1.97 | 51 | 60 | final(partner of 50) |
| 26 | - | 100 | 95 | 58 | 0.55 | 15 | 60 |  |
| 27 | - | 98 | 88 | 73 | 1.53 | 14 | 60 |  |
| 28 | - | 100 | 100 | 100 | 0 | 0 | 60 |  |
| 29 | - | 98 | 88 | 25 | 1.22 | 28 | 60 |  |
| 30 | B | 37 | 58 | 18 | 1.6 | 59 | 60 |  |
| 31 | H | 100 | 100 | 100 | 0 | 0 | 60 |  |
| 32 | - | 100 | 100 | 70 | 0.27 | 9 | 60 |  |
| 33 | - | 100 | 98 | 65 | 0.38 | 11 | 60 |  |
| 34 | - | 100 | 100 | 98 | 0 | 1 | 60 |  |
| 35 | B | 70 | 58 | 22 | 1.63 | 50 | 60 |  |
| 36 | - | 100 | 100 | 90 | 0 | 3 | 60 |  |
| 37 | - | 86 | 72 | 67 | 0.86 | 26 | 300* | spike |
| 38 | - | 99 | 99 | 76 | 0.59 | 8 | 300* | spike(partner of 37) |
| 39 | - | 100 | 100 | 98 | 0.07 | 1 | 60 |  |
| 40 | B | 53 | 39 | 34 | 2.29 | 59 | 300* | final(partner of 50) |
| 41 | H | 100 | 100 | 100 | 0.03 | 0 | 60 |  |
| 42 | - | 100 | 95 | 57 | 0.23 | 15 | 60 |  |
| 43 | H | 100 | 100 | 100 | 0 | 0 | 60 |  |
| 44 | - | 100 | 100 | 100 | 0 | 0 | 60 |  |
| 45 | B | 17 | 53 | 32 | 1.92 | 62 | 60 |  |
| 46 | H | 100 | 100 | 100 | 0 | 0 | 60 |  |
| 47 | - | 100 | 100 | 98 | 0.05 | 1 | 60 |  |
| 48 | - | 100 | 95 | 72 | 0.72 | 11 | 60 |  |
| 49 | - | 90 | 92 | 45 | 0.7 | 23 | 60 |  |
| 50 | B | 78 | 55 | 11 | 2.07 | 52 | 300* | final |

## PASS RULES

- **FAIL** level 7 is 18 points harder than level 8 (max 15)
- **FAIL** level 37 is 18 points harder than level 38 (max 15)
- **FAIL** level 50 (55%) is not the lowest 80 ms rate: 10 (41%), 15 (49%), 25 (52%), 40 (39%), 45 (53%) are as low or lower

## Top death spots at 80 ms (bosses and flagged levels)

- level 5: boss at 80% x61, laser at 70% x35, void at 70% x3
- level 7: rotor at 80% x66, rotor at 60% x32, rotor at 40% x23
- level 8: laser at 70% x37, laser at 80% x2, void at 70% x1
- level 10: boss at 90% x392, rotor at 30% x111, rotor at 60% x75
- level 15: boss at 90% x456, well at 30% x119, rotor at 60% x72
- level 20: boss at 90% x83, laser at 50% x12, void at 50% x7
- level 25: laser at 70% x67, boss at 90% x22, rotor at 30% x15
- level 30: boss at 90% x60, laser at 70% x14, rotor at 30% x9
- level 35: boss at 90% x72, laser at 50% x19, rotor at 60% x2
- level 37: well at 50% x204, void at 50% x47, void at 20% x3
- level 38: rotor at 20% x83, rotor at 80% x50, rotor at 50% x35
- level 40: boss at 90% x561, void at 40% x76, laser at 50% x28
- level 45: boss at 90% x71, laser at 60% x32, rotor at 60% x6
- level 50: laser at 60% x300, boss at 90% x109, laser at 70% x90
