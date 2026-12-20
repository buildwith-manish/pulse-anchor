# Level order: bot results (run 50637332594, commit 578b9a5)

Clear rate at the three bot delays (strong 30 ms / medium 80 ms / weak 250 ms), deaths per run at 80 ms, difficulty points (tools/difficulty.js botScore: 100 - weighted clear rate).
Runs per cell: 60 or the first-run value; levels marked `*` use the 300-run re-run. I = intro (light `l`, heavy `H`), B = boss.

| Level | Role | Strong % | Medium % | Weak % | Deaths/run | Points | Runs | Flags |
|---|---|---|---|---|---|---|---|---|
| 1 | - | 100 | 100 | 100 | 0 | 0 | 60 |  |
| 2 | l | 100 | 100 | 100 | 0 | 0 | 60 |  |
| 3 | l | 98 | 100 | 98 | 0.08 | 1 | 60 |  |
| 4 | l | 100 | 100 | 98 | 0.12 | 1 | 60 |  |
| 5 | B | 99 | 90 | 40 | 1.26 | 23 | 300* | boss |
| 6 | l | 100 | 100 | 100 | 0.02 | 0 | 60 |  |
| 7 | l | 99 | 93 | 41 | 0.87 | 21 | 300* | spike |
| 8 | l | 100 | 100 | 96 | 0.14 | 1 | 300* | spike(partner of 7) |
| 9 | l | 100 | 100 | 100 | 0.03 | 0 | 60 |  |
| 10 | B | 38 | 36 | 11 | 2.35 | 71 | 300* | final(partner of 50) |
| 11 | H | 100 | 100 | 98 | 0.47 | 1 | 60 |  |
| 12 | - | 100 | 100 | 100 | 0.08 | 0 | 60 |  |
| 13 | - | 98 | 85 | 41 | 1.04 | 25 | 300* | spike |
| 14 | - | 100 | 100 | 75 | 0.02 | 8 | 300* | spike(partner of 13) |
| 15 | B | 52 | 48 | 7 | 2.17 | 63 | 60 | final(partner of 50) |
| 16 | H | 100 | 100 | 100 | 0 | 0 | 60 |  |
| 17 | - | 100 | 100 | 100 | 0 | 0 | 60 |  |
| 18 | - | 52 | 93 | 62 | 1.07 | 27 | 60 |  |
| 19 | - | 90 | 88 | 30 | 0.72 | 29 | 60 |  |
| 20 | B | 50 | 65 | 12 | 1.87 | 55 | 60 | final(partner of 50) |
| 21 | H | 100 | 100 | 100 | 0.03 | 0 | 60 |  |
| 22 | - | 100 | 95 | 55 | 0.67 | 16 | 60 |  |
| 23 | - | 99 | 97 | 52 | 0.64 | 16 | 300* |  |
| 24 | - | 100 | 100 | 91 | 0.15 | 3 | 300* |  |
| 25 | B | 88 | 42 | 25 | 2.3 | 52 | 60 | final(partner of 50) |
| 26 | - | 98 | 97 | 58 | 0.65 | 14 | 60 |  |
| 27 | - | 99 | 94 | 39 | 0.86 | 21 | 300* | spike |
| 28 | - | 100 | 100 | 100 | 0 | 0 | 60 | spike(partner of 27) |
| 29 | - | 98 | 88 | 25 | 1.22 | 28 | 60 |  |
| 30 | B | 35 | 48 | 28 | 2.07 | 61 | 60 |  |
| 31 | H | 100 | 100 | 100 | 0 | 0 | 60 |  |
| 32 | - | 100 | 100 | 70 | 0.27 | 9 | 60 |  |
| 33 | - | 98 | 98 | 73 | 0.4 | 10 | 60 |  |
| 34 | - | 100 | 100 | 98 | 0 | 1 | 60 |  |
| 35 | B | 62 | 52 | 20 | 1.92 | 55 | 60 |  |
| 36 | - | 100 | 100 | 90 | 0 | 3 | 60 |  |
| 37 | - | 87 | 75 | 60 | 0.8 | 27 | 60 | spike |
| 38 | - | 98 | 97 | 70 | 0.52 | 11 | 60 | spike(partner of 37) |
| 39 | - | 100 | 100 | 98 | 0.07 | 1 | 60 |  |
| 40 | B | 49 | 38 | 32 | 2.33 | 61 | 300* |  |
| 41 | H | 100 | 100 | 100 | 0.03 | 0 | 60 |  |
| 42 | - | 100 | 95 | 57 | 0.23 | 15 | 60 |  |
| 43 | H | 100 | 100 | 100 | 0 | 0 | 60 |  |
| 44 | - | 100 | 100 | 100 | 0 | 0 | 60 |  |
| 45 | B | 30 | 60 | 35 | 1.75 | 55 | 60 |  |
| 46 | H | 100 | 100 | 100 | 0 | 0 | 60 |  |
| 47 | - | 100 | 100 | 98 | 0.05 | 1 | 60 |  |
| 48 | - | 100 | 95 | 72 | 0.72 | 11 | 60 |  |
| 49 | - | 93 | 88 | 38 | 1.12 | 26 | 60 |  |
| 50 | B | 87 | 83 | 27 | 1.37 | 33 | 60 | final |

## PASS RULES

- **FAIL** boss 5: 90% at 80 ms, must be 35-85%
- **FAIL** level 7 is 20 points harder than level 8 (max 15)
- **FAIL** level 13 is 17 points harder than level 14 (max 15)
- **FAIL** level 27 is 21 points harder than level 28 (max 15)
- **FAIL** level 37 is 16 points harder than level 38 (max 15)
- **FAIL** level 50 (83%) is not the lowest 80 ms rate: 10 (36%), 15 (48%), 20 (65%), 25 (42%), 30 (48%), 35 (52%), 37 (75%), 40 (38%), 45 (60%) are as low or lower

## Top death spots at 80 ms (bosses and flagged levels)

- level 5: boss at 80% x271, laser at 70% x106, laser at 30% x2
- level 7: rotor at 80% x115, rotor at 60% x57, rotor at 40% x38
- level 8: laser at 70% x37, laser at 80% x2, void at 70% x1
- level 10: boss at 90% x390, rotor at 80% x157, rotor at 60% x51
- level 13: well at 50% x109, rotor at 50% x85, rotor at 70% x70
- level 14: well at 80% x3, void at 40% x1, void at 20% x1
- level 15: boss at 90% x94, well at 30% x18, rotor at 60% x12
- level 20: boss at 90% x83, laser at 50% x12, void at 50% x7
- level 25: laser at 70% x74, boss at 90% x34, rotor at 30% x21
- level 27: laser at 60% x67, well at 50% x65, well at 80% x62
- level 30: boss at 90% x88, laser at 70% x15, rotor at 30% x14
- level 35: boss at 90% x75, laser at 50% x20, rotor at 30% x11
- level 37: well at 50% x37, void at 50% x9, void at 20% x2
- level 38: rotor at 80% x16, rotor at 20% x11, rotor at 50% x4
- level 40: boss at 90% x534, void at 40% x109, laser at 50% x26
- level 45: boss at 90% x64, laser at 60% x32, void at 60% x5
- level 50: boss at 90% x30, laser at 60% x26, laser at 50% x10
