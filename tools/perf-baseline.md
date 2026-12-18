# Pulse Anchor performance baseline

Measured with `node tools/perf-check.js` (headless Chromium 161 via Playwright, 390x844 phone viewport, software rasteriser, CDP CPU throttling, 20 s of real mouse input per run, 2 s warm-up).
Sandbox: 2 vCPU, nothing else running during a measurement. Numbers are for comparing steps with each other, not absolute phone numbers.
Auto-downgrade is frozen during a run. Scenarios: `boss` = level 30 in front of the boss gate, `dense` = level 36 + two particle bursts every 300 ms.

### BASELINE (main @ 7b477ca) (20 s per run, 2026-12-18)

| scenario | quality | dpr | cpu | canvas | fps | avg ms | p95 ms | p99 ms | dropped | busy % | heap mean / max MB | alloc MB/s | GC (per s) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| boss | high | 1 | 4x | 390x844 | 31.3 | 32.1 | 50 | 50.1 | 581 | 99 | 5.4 / 6 | 0.76 | 31 (1.55) |
| boss | high | 1 | 6x | 390x844 | 17.5 | 57.6 | 83.3 | 83.4 | 860 | 100 | 5.2 / 5.8 | 0.44 | 25 (1.25) |
| boss | high | 2 | 4x | 780x1688 | 9.7 | 104.5 | 133.4 | 150 | 1022 | 100 | 5 / 5.4 | 0.23 | 18 (0.9) |
| boss | high | 2 | 6x | 780x1688 | 7.1 | 143.8 | 199.9 | 249.9 | 1083 | 100 | 4.4 / 4.7 | 0.12 | 16 (0.79) |
| boss | high | 3 | 4x | 780x1688 | 10.8 | 93.1 | 133.3 | 150.1 | 995 | 100 | 5.1 / 5.5 | 0.25 | 20 (1) |
| boss | high | 3 | 6x | 780x1688 | 6 | 168.7 | 266.7 | 350 | 1104 | 100 | 4.9 / 5.3 | 0.12 | 13 (0.65) |
| boss | low | 1 | 4x | 390x844 | 45.6 | 22.1 | 33.4 | 50 | 299 | 97 | 5.4 / 6.1 | 0.94 | 38 (1.9) |
| boss | low | 1 | 6x | 390x844 | 26.6 | 37.7 | 66.7 | 83.4 | 674 | 98 | 5.3 / 5.9 | 0.66 | 27 (1.35) |
| boss | low | 2 | 4x | 780x1688 | 19.1 | 52.8 | 83.3 | 100 | 828 | 100 | 4.5 / 5 | 0.42 | 31 (1.55) |
| boss | low | 2 | 6x | 780x1688 | 12.8 | 78.7 | 116.7 | 133.4 | 956 | 100 | 4.4 / 5 | 0.29 | 22 (1.1) |
| boss | low | 3 | 4x | 780x1688 | 19 | 53.1 | 83.3 | 100 | 834 | 100 | 4.5 / 5.1 | 0.44 | 31 (1.54) |
| boss | low | 3 | 6x | 780x1688 | 11.1 | 90.7 | 133.3 | 150 | 990 | 100 | 4.4 / 5 | 0.21 | 19 (0.95) |
| dense | high | 1 | 4x | 390x844 | 26.5 | 37.9 | 66.6 | 66.7 | 677 | 99 | 5.3 / 5.9 | 0.63 | 30 (1.5) |
| dense | high | 1 | 6x | 390x844 | 18.1 | 55.6 | 83.4 | 99.9 | 845 | 100 | 5.2 / 5.7 | 0.42 | 28 (1.4) |
| dense | high | 2 | 4x | 780x1688 | 10.8 | 93.5 | 133.4 | 149.9 | 1010 | 100 | 4.5 / 5 | 0.16 | 25 (1.23) |
| dense | high | 2 | 6x | 780x1688 | 6.4 | 159 | 216.6 | 250 | 1102 | 100 | 5 / 5.3 | 0.12 | 15 (0.74) |
| dense | high | 3 | 4x | 780x1688 | 10.3 | 97.7 | 133.4 | 166.6 | 1011 | 100 | 5.1 / 5.4 | 0.21 | 20 (0.99) |
| dense | high | 3 | 6x | 780x1688 | 6.3 | 159.7 | 216.7 | 250 | 1107 | 100 | 4.4 / 4.8 | 0.05 | 20 (0.98) |
| dense | low | 1 | 4x | 390x844 | 53.4 | 18.8 | 33.4 | 33.4 | 138 | 93 | 5.3 / 6 | 0.89 | 37 (1.85) |
| dense | low | 1 | 6x | 390x844 | 34.9 | 28.9 | 50 | 50.1 | 512 | 98 | 5.2 / 5.7 | 0.65 | 27 (1.35) |
| dense | low | 2 | 4x | 780x1688 | 21.5 | 46.6 | 83.3 | 83.4 | 774 | 100 | 5.1 / 5.5 | 0.44 | 23 (1.15) |
| dense | low | 2 | 6x | 780x1688 | 13 | 77 | 116.7 | 150 | 945 | 100 | 5 / 5.5 | 0.27 | 14 (0.7) |
| dense | low | 3 | 4x | 780x1688 | 22.9 | 43.8 | 66.7 | 83.3 | 747 | 100 | 5.1 / 5.5 | 0.47 | 24 (1.2) |
| dense | low | 3 | 6x | 780x1688 | 13.1 | 76.4 | 116.7 | 149.9 | 942 | 100 | 4.3 / 4.8 | 0.22 | 19 (0.95) |

### Step 1: canvas resolution on Low (dpr cap 1.25, High unchanged)

before → after, same matrix (20 s per run). High rows are the control (unchanged code path, differences are run-to-run noise). Low: the canvas has 2.5x fewer pixels at dpr 2. Checks: tests pass, bot 30/80/250 and bot-free output identical to main, smoke + ring browser checks pass, tools/quality-check.js (Settings toggle, boot default, auto-downgrade resize; HUD boxes unchanged).

| scenario | quality | dpr | cpu | fps | avg ms | p95 ms | dropped | busy % | alloc MB/s | GC/s | canvas |
|---|---|---|---|---|---|---|---|---|---|---|---|
| boss | high | 2 | 4x | 9.7 → 9.9 | 104.5 → 101.8 | 133.4 → 133.4 | 1022 → 1016 | 100 → 100 | 0.23 → 0.22 | 0.9 → 0.9 | 780x1688 → 780x1688 |
| boss | low | 2 | 4x | 19.1 → 29.2 | 52.8 → 34.4 | 83.3 → 50.1 | 828 → 624 | 100 → 99 | 0.42 → 0.71 | 1.55 → 1.35 | 780x1688 → 488x1055 |
| dense | high | 2 | 4x | 10.8 → 10 | 93.5 → 100.9 | 133.4 → 150 | 1010 → 1021 | 100 → 100 | 0.16 → 0.2 | 1.23 → 0.99 | 780x1688 → 780x1688 |
| dense | low | 2 | 4x | 21.5 → 35.9 | 46.6 → 28.1 | 83.3 → 50 | 774 → 491 | 100 → 99 | 0.44 → 0.64 | 1.15 → 1.4 | 780x1688 → 488x1055 |

### Step 2: gradient cache (all 12 gradient sites in 10-rendering.js; there is no shadowBlur anywhere)

before → after, same matrix (20 s per run). Mixed: boss scenes gain 8-12 % avg frame time, dense is within run-to-run noise (about 5 %); allocation / GC rate unchanged because the dominant cost in this software-rasteriser setup is pixel fill, not gradient construction. Anchors, ball and gems have no gradients (glow sprites were already cached in glowSprite()), so there was nothing to pre-draw there. Screenshots (tools/shot-compare.js, 9 scenes x High/Low incl. skins prism/void/nova/emerald/solar/gold): static content differs by at most 5/255 per channel (mean < 0.12); only the random burst particles of two scenes differ between two captures of the same build. Bot / bot-free output identical, tests, smoke, ring check pass.

| scenario | quality | dpr | cpu | fps | avg ms | p95 ms | dropped | busy % | alloc MB/s | GC/s | canvas |
|---|---|---|---|---|---|---|---|---|---|---|---|
| boss | high | 2 | 4x | 9.9 → 10.7 | 101.8 → 93.9 | 133.4 → 133.3 | 1016 → 1005 | 100 → 100 | 0.22 → 0.21 | 0.9 → 0.99 | 780x1688 → 780x1688 |
| boss | low | 2 | 4x | 29.2 → 33.1 | 34.4 → 30.4 | 50.1 → 50 | 624 → 544 | 99 → 99 | 0.71 → 0.65 | 1.35 → 1.55 | 488x1055 → 488x1055 |
| dense | high | 2 | 4x | 10 → 10.1 | 100.9 → 100.2 | 150 → 150 | 1021 → 1027 | 100 → 100 | 0.2 → 0.21 | 0.99 → 0.93 | 780x1688 → 780x1688 |
| dense | low | 2 | 4x | 35.9 → 36.9 | 28.1 → 27.3 | 50 → 50 | 491 → 471 | 99 → 99 | 0.64 → 0.64 | 1.4 → 1.2 | 488x1055 → 488x1055 |

### Step 3: object pools (particles / rings / pops), trail ring buffer, allocation-free anchor pick + target-ring look-ahead (20 s per run, dpr 2, 4x CPU; before = main @ 4cb072c rebuilt in this session)

| scenario | quality | dpr | cpu | fps | avg ms | p95 ms | dropped | script ms/frame | alloc MB/s | GC/s | heap mean MB |
|---|---|---|---|---|---|---|---|---|---|---|---|
| boss | high | 2 | 4x | 9.3 → 10.4 | 107.4 → 96.9 (-10%) | 166.7 → 133.2 | 1023 → 1011 | 1.88 → 1.41 (-25%) | 0.22 → 0.24 | 0.84 → 0.84 | 5 → 5.1 |
| boss | low | 2 | 4x | 32.2 → 31.4 | 31.3 → 32.2 (+3%) | 50 → 50 | 566 → 586 | 2.15 → 2 (-7%) | 0.73 → 0.66 | 1.3 → 1.5 | 5.4 → 5.3 |
| dense | high | 2 | 4x | 10.1 → 10.4 | 99.6 → 97.1 (-3%) | 150.1 → 133.4 | 1040 → 1014 | 1.54 → 1.6 (+4%) | 0.2 → 0.18 | 0.97 → 0.99 | 5.1 → 4.4 |
| dense | low | 2 | 4x | 33.7 → 34.6 | 29.8 → 29 (-3%) | 50 → 50 | 532 → 512 | 1.94 → 1.66 (-14%) | 0.6 → 0.58 | 1.5 → 1.3 | 5.1 → 5.2 |

Step 3 reading. The full-game rows are pixel-fill bound (software rasteriser; script time is only ~2 ms of a 30-100 ms frame), so pooling is
mostly invisible in frame time: High boss -10 %, the other three rows within the ±5 % run-to-run noise (script ms/frame: -25 / -7 / +4 / -14 %).
The JS-only micro benchmark (`node tools/perf-micro.js`, 4000 iterations of 2 bursts + ring + pop + particle update + trail push + target-ring pick on level 36, 4x CPU, no drawing)
shows the actual effect:

| quality | before: ms/iteration, GCs | after: ms/iteration, GCs |
|---|---|---|
| high | 0.0542, 21 | 0.0335 (-38 %), 9 |
| low | 0.0317, 13 | 0.0157 (-50 %), 7 |

Checks: tests pass; bot 30/80/250 (40 runs) and bot-free (20 runs) output byte-identical to the previous main; smoke (phone/desktop x High/Low) and `browser-check.js ring` pass;
18 screenshots (tools/shot-compare.js) pixel-identical on High, Low differs only in the random burst scenes (same build vs itself differs by the same amount).
