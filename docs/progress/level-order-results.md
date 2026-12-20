# Level order: bot results (run 50591392918, commit 5631919)

Clear rate at the three bot delays (strong 30 ms / medium 80 ms / weak 250 ms), deaths per run at 80 ms, difficulty points (tools/difficulty.js botScore: 100 - weighted clear rate).
Runs per cell: 60 or the first-run value; levels marked `*` use the 300-run re-run. I = intro (light `l`, heavy `H`), B = boss.

| Level | Role | Strong % | Medium % | Weak % | Deaths/run | Points | Runs | Flags |
|---|---|---|---|---|---|---|---|---|
| 1 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 2 | l | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 3 | l | 100 | 100 | 80 | 0.07 | 6 | 30 |  |
| 4 | l | 100 | 100 | 100 | 0.03 | 0 | 30 |  |
| 5 | B | 47 | 57 | 13 | 1.8 | 59 | 30 | final(partner of 50) |
| 6 | l | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 7 | l | 100 | 97 | 10 | 0.33 | 28 | 30 |  |
| 8 | l | 100 | 83 | 26 | 1.34 | 30 | 300* | clear, spike |
| 9 | l | 100 | 100 | 100 | 0.03 | 0 | 300* | spike(partner of 8) |
| 10 | B | 65 | 36 | 3 | 2.43 | 67 | 300* | final(partner of 50) |
| 11 | H | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 12 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 13 | - | 100 | 100 | 80 | 0.4 | 6 | 30 |  |
| 14 | - | 100 | 100 | 97 | 0.1 | 1 | 30 |  |
| 15 | B | 70 | 57 | 10 | 1.73 | 54 | 30 | final(partner of 50) |
| 16 | H | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 17 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 18 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 19 | - | 100 | 97 | 77 | 0.13 | 8 | 30 |  |
| 20 | B | 67 | 40 | 13 | 2.13 | 61 | 30 | final(partner of 50) |
| 21 | H | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 22 | - | 99 | 83 | 50 | 1.06 | 23 | 300* | spike |
| 23 | - | 100 | 100 | 100 | 0.02 | 0 | 300* | spike(partner of 22) |
| 24 | - | 100 | 100 | 100 | 0.03 | 0 | 30 |  |
| 25 | B | 0 | 27 | 79 | 2.53 | 64 | 300* | boss |
| 26 | - | 93 | 83 | 87 | 0.8 | 13 | 30 |  |
| 27 | - | 97 | 63 | 0 | 1.8 | 47 | 30 | spike |
| 28 | - | 100 | 100 | 97 | 0 | 1 | 30 | spike(partner of 27) |
| 29 | - | 100 | 100 | 100 | 0.03 | 0 | 30 |  |
| 30 | B | 36 | 23 | 5 | 2.57 | 79 | 300* | boss |
| 31 | H | 100 | 100 | 97 | 0 | 1 | 30 |  |
| 32 | - | 100 | 97 | 77 | 0.37 | 8 | 30 |  |
| 33 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 34 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 35 | B | 58 | 28 | 17 | 2.52 | 68 | 300* | boss |
| 36 | - | 97 | 77 | 30 | 1.57 | 32 | 30 | spike |
| 37 | - | 100 | 100 | 97 | 0 | 1 | 30 | spike(partner of 36) |
| 38 | - | 56 | 27 | 2 | 2.6 | 73 | 300* | clear, spike |
| 39 | - | 100 | 100 | 100 | 0 | 0 | 30 | spike(partner of 38) |
| 40 | B | 92 | 90 | 78 | 0.73 | 13 | 300* | boss |
| 41 | H | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 42 | - | 100 | 100 | 100 | 0 | 0 | 30 | heavy(partner of 43) |
| 43 | H | 100 | 100 | 100 | 0.03 | 0 | 30 | heavy |
| 44 | - | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 45 | B | 73 | 73 | 67 | 1.77 | 29 | 30 |  |
| 46 | H | 100 | 100 | 100 | 0 | 0 | 30 |  |
| 47 | - | 100 | 100 | 97 | 0 | 1 | 30 |  |
| 48 | - | 100 | 77 | 7 | 1.53 | 38 | 30 | spike |
| 49 | - | 100 | 100 | 100 | 0 | 0 | 30 | spike(partner of 48) |
| 50 | B | 73 | 83 | 80 | 0.93 | 20 | 30 | final |

## PASS RULES

- **FAIL** level 8: 83% at 80 ms, levels 1-9 need >= 90%
- **FAIL** boss 25: 27% at 80 ms, must be 35-85%
- **FAIL** boss 30: 23% at 80 ms, must be 35-85%
- **FAIL** boss 35: 28% at 80 ms, must be 35-85%
- **FAIL** level 38: 27% at 80 ms, needs >= 50%
- **FAIL** boss 40: 90% at 80 ms, must be 35-85%
- **FAIL** level 8 is 30 points harder than level 9 (max 15)
- **FAIL** level 22 is 23 points harder than level 23 (max 15)
- **FAIL** level 27 is 46 points harder than level 28 (max 15)
- **FAIL** level 36 is 31 points harder than level 37 (max 15)
- **FAIL** level 38 is 73 points harder than level 39 (max 15)
- **FAIL** level 48 is 38 points harder than level 49 (max 15)
- **FAIL** heavy intro 43 is only 0 points easier than level 42 (needs 10)
- **FAIL** level 50 (83%) is not the lowest 80 ms rate: 5 (57%), 10 (36%), 15 (57%), 20 (40%), 22 (83%), 25 (27%), 26 (83%), 27 (63%), 30 (23%), 35 (28%), 36 (77%), 38 (27%), 45 (73%), 48 (77%) are as low or lower

## Top death spots at 80 ms (bosses and flagged levels)

- level 5: laser at 60% x21, laser at 30% x17, boss at 80% x11
- level 8: laser at 30% x173, laser at 40% x89, laser at 60% x76
- level 9: void at 60% x8, void at 80% x1
- level 10: boss at 80% x278, laser at 70% x176, laser at 10% x65
- level 15: boss at 80% x23, laser at 60% x11, boss at 90% x7
- level 20: boss at 80% x38, laser at 50% x10, boss at 90% x4
- level 22: laser at 40% x238, laser at 60% x58, void at 60% x18
- level 23: void at 10% x2, void at 50% x2, void at 60% x1
- level 25: boss at 80% x696, boss at 90% x60, void at 60% x2
- level 27: laser at 0% x16, laser at 10% x15, laser at 40% x13
- level 30: boss at 80% x323, rotor at 0% x170, rotor at 10% x107
- level 35: boss at 80% x279, laser at 20% x263, laser at 40% x117
- level 36: laser at 60% x27, laser at 70% x11, laser at 0% x5
- level 38: rotor at 20% x290, laser at 80% x167, rotor at 50% x116
- level 40: boss at 80% x172, boss at 90% x44, void at 30% x3
- level 43: void at 60% x1
- level 45: boss at 80% x28, rotor at 50% x14, rotor at 10% x8
- level 48: laser at 30% x26, laser at 80% x16, laser at 40% x3
- level 50: boss at 80% x27, boss at 90% x1
