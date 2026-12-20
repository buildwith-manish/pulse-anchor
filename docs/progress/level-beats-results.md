# Level order: bot results (run 50627038641, commit 0182e6c)

Clear rate at the three bot delays (strong 30 ms / medium 80 ms / weak 250 ms), deaths per run at 80 ms, difficulty points (tools/difficulty.js botScore: 100 - weighted clear rate).
Runs per cell: 60 or the first-run value; levels marked `*` use the 300-run re-run. I = intro (light `l`, heavy `H`), B = boss.

| Level | Role | Strong % | Medium % | Weak % | Deaths/run | Points | Runs | Flags |
|---|---|---|---|---|---|---|---|---|
| 1 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 2 | l | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 3 | l | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 4 | l | 100 | 100 | 100 | 0.03 | 0 | 30 |  |
| 5 | B | 2 | 2 | 22 | 2.95 | 92 | 300* | boss, final(partner of 50) |
| 6 | l | 100 | 100 | 100 | 0.17 | 0 | 30 |  |
| 7 | l | 100 | 100 | 50 | 0.17 | 15 | 300* |  |
| 8 | l | 100 | 94 | 92 | 0.4 | 5 | 300* |  |
| 9 | l | 99 | 83 | 24 | 1.21 | 31 | 300* | clear |
| 10 | B | 77 | 57 | 10 | 2.33 | 52 | 30 |  |
| 11 | H | 100 | 100 | 100 | 0.33 | 0 | 30 |  |
| 12 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 13 | - | 100 | 100 | 73 | 0.53 | 8 | 30 |  |
| 14 | - | 100 | 100 | 90 | 0 | 3 | 30 |  |
| 15 | B | - | - | - | - | - | 0 | **no data** |
| 16 | H | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 17 | - | 100 | 100 | 100 | 0.07 | 0 | 30 |  |
| 18 | - | 100 | 93 | 53 | 0.8 | 17 | 30 |  |
| 19 | - | 85 | 43 | 8 | 2.31 | 57 | 300* | clear |
| 20 | B | 87 | 70 | 7 | 1.87 | 45 | 30 |  |
| 21 | H | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 22 | - | 100 | 100 | 80 | 0.27 | 6 | 30 |  |
| 23 | - | 100 | 100 | 100 | 0.03 | 0 | 30 |  |
| 24 | - | 100 | 100 | 97 | 0.03 | 1 | 30 |  |
| 25 | B | 94 | 93 | 48 | 0.82 | 20 | 300* | boss |
| 26 | - | 100 | 97 | 60 | 0.63 | 13 | 30 |  |
| 27 | - | 100 | 100 | 57 | 0.23 | 13 | 30 |  |
| 28 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 29 | - | 93 | 53 | 17 | 2.07 | 48 | 30 |  |
| 30 | B | 43 | 14 | 1 | 2.8 | 83 | 300* | boss, final(partner of 50) |
| 31 | H | 100 | 100 | 97 | 0 | 1 | 30 |  |
| 32 | - | 100 | 97 | 77 | 0.37 | 8 | 30 |  |
| 33 | - | 100 | 97 | 83 | 0.6 | 6 | 30 |  |
| 34 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 35 | B | 80 | 53 | 10 | 2.23 | 53 | 30 |  |
| 36 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 37 | - | 100 | 100 | 83 | 0.03 | 5 | 30 |  |
| 38 | - | 100 | 100 | 77 | 0.33 | 7 | 30 |  |
| 39 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 40 | B | 67 | 40 | 7 | 2.17 | 63 | 30 | final(partner of 50) |
| 41 | H | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 42 | - | 97 | 97 | 47 | 0.8 | 18 | 30 |  |
| 43 | H | 100 | 100 | 100 | 0.03 | 0 | 30 |  |
| 44 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 45 | B | 70 | 57 | 37 | 1.97 | 46 | 30 |  |
| 46 | H | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 47 | - | 100 | 100 | 97 | 0 | 1 | 30 |  |
| 48 | - | 97 | 77 | 32 | 1.49 | 32 | 300* | spike |
| 49 | - | 100 | 100 | 75 | 0.42 | 8 | 300* | spike(partner of 48) |
| 50 | B | 39 | 42 | 10 | 2.13 | 68 | 300* | final |

## PASS RULES

- **FAIL** level 15: no bot data
- **FAIL** boss 5: 2% at 80 ms, must be 35-85%
- **FAIL** level 9: 83% at 80 ms, levels 1-9 need >= 90%
- **FAIL** level 19: 43% at 80 ms, needs >= 50%
- **FAIL** boss 25: 93% at 80 ms, must be 35-85%
- **FAIL** boss 30: 14% at 80 ms, must be 35-85%
- **FAIL** level 48 is 24 points harder than level 49 (max 15)
- **FAIL** level 50 (42%) is not the lowest 80 ms rate: 5 (2%), 30 (14%), 40 (40%) are as low or lower

## Top death spots at 80 ms (bosses and flagged levels)

- level 5: boss at 80% x851, laser at 50% x15, laser at 40% x14
- level 9: laser at 40% x210, laser at 30% x136, void at 40% x9
- level 10: boss at 80% x36, rotor at 20% x23, rotor at 60% x7
- level 19: rotor at 30% x201, rotor at 20% x151, rotor at 70% x117
- level 20: boss at 80% x32, laser at 40% x9, boss at 90% x7
- level 25: rotor at 60% x191, rotor at 20% x27, boss at 90% x12
- level 30: rotor at 20% x328, boss at 80% x174, laser at 40% x85
- level 35: boss at 90% x22, boss at 80% x20, rotor at 10% x9
- level 40: laser at 20% x23, laser at 10% x11, boss at 80% x10
- level 45: boss at 80% x14, rotor at 70% x13, rotor at 20% x12
- level 48: laser at 0% x161, laser at 20% x110, laser at 10% x105
- level 49: rotor at 10% x49, rotor at 30% x44, rotor at 60% x23
- level 50: laser at 80% x212, boss at 80% x181, laser at 50% x105
