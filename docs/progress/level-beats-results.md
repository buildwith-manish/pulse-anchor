# Level order: bot results (run 50628422852, commit d0865a8)

Clear rate at the three bot delays (strong 30 ms / medium 80 ms / weak 250 ms), deaths per run at 80 ms, difficulty points (tools/difficulty.js botScore: 100 - weighted clear rate).
Runs per cell: 60 or the first-run value; levels marked `*` use the 300-run re-run. I = intro (light `l`, heavy `H`), B = boss.

| Level | Role | Strong % | Medium % | Weak % | Deaths/run | Points | Runs | Flags |
|---|---|---|---|---|---|---|---|---|
| 1 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 2 | l | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 3 | l | 100 | 76 | 22 | 1.28 | 34 | 300* | clear |
| 4 | l | 100 | 79 | 16 | 1.07 | 35 | 300* | clear |
| 5 | B | 83 | 57 | 27 | 2 | 45 | 30 | final(partner of 50) |
| 6 | l | 100 | 100 | 67 | 0.23 | 10 | 30 |  |
| 7 | l | 100 | 93 | 47 | 0.73 | 19 | 30 |  |
| 8 | l | 58 | 58 | 4 | 1.83 | 58 | 300* | clear, spike |
| 9 | l | 93 | 74 | 23 | 1.28 | 37 | 300* | clear, spike(partner of 8) |
| 10 | B | 25 | 9 | 1 | 2.85 | 89 | 300* | boss, final(partner of 50) |
| 11 | H | 83 | 93 | 33 | 1.27 | 28 | 30 | spike |
| 12 | - | 100 | 100 | 100 | 0.03 | 0 | 30 | spike(partner of 11) |
| 13 | - | 93 | 80 | 53 | 1.2 | 25 | 30 | spike |
| 14 | - | 100 | 100 | 83 | 0.03 | 5 | 30 | spike(partner of 13) |
| 15 | B | 36 | 14 | 0 | 2.8 | 85 | 300* | boss, final(partner of 50) |
| 16 | H | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 17 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 18 | - | 81 | 27 | 5 | 2.56 | 66 | 300* | clear, final(partner of 50) |
| 19 | - | 55 | 39 | 26 | 2.21 | 61 | 300* | clear, spike |
| 20 | B | 77 | 70 | 13 | 1.8 | 45 | 30 | spike(partner of 19) |
| 21 | H | 100 | 100 | 100 | 0.07 | 0 | 30 |  |
| 22 | - | 91 | 55 | 3 | 1.93 | 52 | 300* | spike |
| 23 | - | 97 | 97 | 40 | 0.37 | 20 | 30 | spike(partner of 22), spike |
| 24 | - | 100 | 100 | 87 | 0.17 | 4 | 30 | spike(partner of 23) |
| 25 | B | 77 | 67 | 3 | 1.83 | 50 | 30 |  |
| 26 | - | 97 | 97 | 47 | 0.63 | 18 | 30 |  |
| 27 | - | 93 | 90 | 20 | 1.07 | 30 | 30 | spike |
| 28 | - | 100 | 100 | 100 | 0 | 0 | 30 | spike(partner of 27) |
| 29 | - | 97 | 57 | 0 | 2.07 | 50 | 30 |  |
| 30 | B | 32 | 34 | 5 | 2.35 | 75 | 300* | boss |
| 31 | H | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 32 | - | 97 | 80 | 23 | 1.2 | 33 | 30 | spike |
| 33 | - | 100 | 97 | 50 | 0.6 | 16 | 30 | spike(partner of 32), spike |
| 34 | - | 100 | 100 | 100 | 0 | 0 | 30 | spike(partner of 33) |
| 35 | B | 50 | 33 | 3 | 2.37 | 72 | 30 | boss |
| 36 | - | 100 | 100 | 93 | 0 | 2 | 30 |  |
| 37 | - | 93 | 80 | 63 | 0.63 | 22 | 30 |  |
| 38 | - | 97 | 100 | 63 | 0.5 | 12 | 30 |  |
| 39 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 40 | B | 37 | 20 | 7 | 2.63 | 80 | 30 | boss |
| 41 | H | 100 | 100 | 100 | 0.03 | 0 | 30 |  |
| 42 | - | 100 | 93 | 40 | 0.67 | 21 | 30 |  |
| 43 | H | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 44 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 45 | B | 27 | 33 | 3 | 2.37 | 78 | 30 | boss |
| 46 | H | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 47 | - | 100 | 100 | 100 | 0.07 | 0 | 30 |  |
| 48 | - | 97 | 77 | 7 | 1.33 | 39 | 30 |  |
| 49 | - | 87 | 90 | 33 | 1.07 | 28 | 30 |  |
| 50 | B | 80 | 67 | 23 | 1.93 | 43 | 30 | final |

## PASS RULES

- **FAIL** level 3: 76% at 80 ms, levels 1-9 need >= 90%
- **FAIL** level 4: 79% at 80 ms, levels 1-9 need >= 90%
- **FAIL** level 8: 58% at 80 ms, levels 1-9 need >= 90%
- **FAIL** level 9: 74% at 80 ms, levels 1-9 need >= 90%
- **FAIL** boss 10: 9% at 80 ms, must be 35-85%
- **FAIL** boss 15: 14% at 80 ms, must be 35-85%
- **FAIL** level 18: 27% at 80 ms, needs >= 50%
- **FAIL** level 19: 39% at 80 ms, needs >= 50%
- **FAIL** boss 30: 34% at 80 ms, must be 35-85%
- **FAIL** boss 35: 33% at 80 ms, must be 35-85%
- **FAIL** boss 40: 20% at 80 ms, must be 35-85%
- **FAIL** boss 45: 33% at 80 ms, must be 35-85%
- **FAIL** level 8 is 21 points harder than level 9 (max 15)
- **FAIL** level 11 is 28 points harder than level 12 (max 15)
- **FAIL** level 13 is 20 points harder than level 14 (max 15)
- **FAIL** level 19 is 16 points harder than level 20 (max 15)
- **FAIL** level 22 is 32 points harder than level 23 (max 15)
- **FAIL** level 23 is 16 points harder than level 24 (max 15)
- **FAIL** level 27 is 30 points harder than level 28 (max 15)
- **FAIL** level 32 is 17 points harder than level 33 (max 15)
- **FAIL** level 33 is 16 points harder than level 34 (max 15)
- **FAIL** level 50 (67%) is not the lowest 80 ms rate: 5 (57%), 10 (9%), 15 (14%), 18 (27%), 19 (39%), 22 (55%), 25 (67%), 29 (57%), 30 (34%), 35 (33%), 40 (20%), 45 (33%) are as low or lower

## Top death spots at 80 ms (bosses and flagged levels)

- level 3: laser at 80% x236, laser at 60% x113, void at 60% x15
- level 4: laser at 60% x196, laser at 80% x66, void at 60% x36
- level 5: boss at 80% x25, laser at 70% x20, laser at 30% x14
- level 8: laser at 70% x237, void at 70% x146, laser at 80% x76
- level 9: laser at 80% x287, laser at 60% x88, void at 80% x5
- level 10: laser at 20% x245, laser at 50% x215, laser at 70% x159
- level 11: well at 50% x13, laser at 80% x10, laser at 60% x7
- level 12: well at 70% x1
- level 13: well at 50% x17, rotor at 70% x12, rotor at 50% x4
- level 14: void at 90% x1
- level 15: boss at 90% x198, well at 50% x132, laser at 10% x109
- level 18: void at 50% x417, laser at 10% x177, laser at 50% x61
- level 19: well at 50% x262, rotor at 50% x200, rotor at 10% x81
- level 20: boss at 90% x40, laser at 50% x10, void at 50% x2
- level 22: laser at 30% x231, laser at 10% x107, laser at 60% x101
- level 23: rotor at 50% x4, rotor at 60% x3, rotor at 90% x2
- level 24: void at 50% x2, void at 70% x1, laser at 50% x1
- level 25: boss at 90% x23, laser at 70% x17, rotor at 60% x9
- level 27: laser at 60% x13, laser at 10% x10, well at 50% x8
- level 30: boss at 90% x214, laser at 70% x149, laser at 10% x82
- level 32: laser at 60% x13, laser at 30% x8, void at 30% x5
- level 33: rotor at 60% x7, rotor at 30% x5, void at 60% x2
- level 35: boss at 90% x27, laser at 50% x17, laser at 70% x9
- level 40: boss at 90% x35, void at 40% x15, laser at 10% x12
- level 45: boss at 90% x31, laser at 60% x18, laser at 20% x11
- level 50: laser at 60% x21, boss at 90% x12, laser at 50% x12
