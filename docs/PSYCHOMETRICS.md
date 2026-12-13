# Noesis — Psychometric Engine

Noesis is a **game**. This document describes the measurement model running underneath it, so the
numbers shown to players (T-scores, tiers, percentiles, the Cognitive Graph) mean something.

## 1. Pipeline

```
raw play (RT ms, hits, moves…) ──► measures ──► z (norms) ─┐
                                                           ├─► MAP θ̂ ± SE ──► T = 50 + 10θ ──► tier / percentile
dichotomous items (a, b, c) ──► 3PL likelihood ────────────┘
                     session θ̂ ──► Kalman-style update of Cognitive Graph sub-nodes (with drift + decay)
```

Code: `src/lib/psychometrics/` (`irt.ts`, `norms.ts`, `scoring.ts`, `sdt.ts`, `normal.ts`).

## 2. Item Response Theory

`P(θ) = c + (1 − c) / (1 + e^(−D·a(θ − b)))`, with **D = 1.702** (logistic ≈ normal ogive).

- **Estimation:** MAP on a dense grid (θ ∈ [−4, 4], step 0.005) with a N(0, 1) prior per session.
  MAP is finite for all-correct / all-wrong patterns, unlike MLE.
- **Standard error:** `SE = 1 / √(Σ I_i(θ̂) + Σ 1/se_k² + 1/σ²_prior)`, with 3PL information
  `I(θ) = D²a² · (Q/P) · ((P − c)/(1 − c))²`.
- **Partial credit** (second attempt, sub-optimal solutions) enters as a fractional score.

| Game | Item | a | b | c |
|---|---|---|---|---|
| G2 Matrix | level 1 / 2 / 3 | 1.2 / 1.4 / 1.5 | −1.0 / 0.1 / 1.0 | 1/8 (8 options) |
| G4 Rotation | 45° / 90° / 135° (+0.15 mirror) | 1.1 | −0.9 / −0.3 / 0.4 | 0.5 (binary) |
| G6 Deduction | 3×3 / 4×4 puzzle | 1.2 / 1.3 | 0.2 / 1.2 | 0 |
| G7 Tower | 4 / 5 / 7 moves (BFS optimum) | 1.2 | −0.6 / 0 / 0.9 | 0 |

Item parameters are *provisional priors*; Phase 3 calibrates them on aggregated responses.
Arena difficulty levels reuse these items (e.g. Matrix "hard" = levels 2/3/3, Tower "extreme" =
7/8/8 moves, B_BY_MOVES 3–8); Deduction adds b = −0.4 for the easy (direct-facts) 3×3 puzzle and
b = 1.8 for the extreme 4×4 puzzle with no direct facts.

## 3. Continuous measures as Gaussian evidence

Each continuous measure is standardised, `z = ±(f(x) − μ)/σ` (`f = ln` for right-skewed RTs), and enters
the posterior as `z_obs = θ + ε`, `Var(ε) = (1 − r)/r`, where `r` is the measure's reliability. Noisy
measures (switch cost, r ≈ .5) move θ less than stable ones.

| Measure | μ | σ | r | Anchor |
|---|---|---|---|---|
| Dual 2-back d′ (log-linear corrected) | 2.0 | 0.9 | .70 | Jaeggi et al. 2008; Lawlor-Savage & Goghari 2016 |
| Dual 3-back d′ | 1.3 | 0.8 | .70 | 3-back < 2-back (n-back ALE meta-analysis) |
| Switch cost (ms) | 140 | 95 | .50 | 115 ± 92 ms young adults (Front. Aging Neurosci. 2023) + simultaneous-cue encoding |
| Stroop inverse efficiency (RT/acc) | ln 957 | 0.25 | .75 | Townsend & Ashby 1983 |
| Schulte 5×5 time (s) | ln 42 | 0.33 | .75 | practice bands 20–35 s advanced, 35–60 s intermediate |
| Mental rotation correct RT (ms) | ln 3200 | 0.35 | .80 | Shepard & Metzler 1971 (≈ 17–20 ms/°) |
| Matrix solve time (s) | ln 32 | 0.45 | .55 | Goldhammer et al. 2015 |
| Tower excess moves | 2.5 | 2.5 | .60 | Tower of London adult norms (PEBL; Michalec et al. 2017) |
| Sudoku solve time + 30 s/error (s) | ln 720 | 0.50 | .60 | casual players ≈ 10–15 min on medium grids (provisional) |

**Arena difficulty.** Each level is compared with what a typical player does *on that level*
(`LEVEL_NORMS` in `norms.ts`; N-back N and Schulte size have their own measure ids). A T of 50
means "typical for this level" on any of them, so the Arena Elo needs no per-level correction.
Level means: Schulte 4×4 / 6×6 / 7×7 = ln 22.5 / ln 70 / ln 108 s; dual 1-back d′ 2.9; Sudoku
easy / hard / extreme = ln 400 / ln 1200 / ln 1900 s; the others scale the medium mean (see code).

## 4. Guards against gaming the score

- **Speed–accuracy trade-off:** RT-based evidence is withheld when accuracy is near chance
  (Switch < 60 %, Rotation < 75 %, Matrix < 2/3 solved); Stroop uses the inverse efficiency score.
- **Biological floor:** median RT < 120 ms → session flagged, T capped at 50, never fed to the graph;
  the server rejects such records as well.
- **Anticipations / random clicking:** mental-rotation answers < 400 ms score 0 and trigger a time penalty.
- **One official run per day (the device's local date).** Practice (Arena) never updates θ, XP or Synapse points.

## 5. Longitudinal model (Cognitive Graph)

Each sub-node keeps a posterior `θ ± SE`. A session estimate (weak prior, σ = 2.5) updates it by
normal–normal conjugacy after inflating the prior variance by `0.004 × idle days` (ability drifts).
Session SE is divided by √w, where w is the game's contribution weight to that node.
Displayed θ decays logarithmically after 3 idle days: `θ − 0.12·ln(1 + (idle − 3)/7)`.

Node states: **locked** (no data) · **training** (< 3 sessions) · **consolidated** · **mastery** (percentile > 90).

## 6. Determinism

`seed = cyrb53("noesis:YYYY-MM-DD")` → Mulberry32. Each game forks a labelled sub-stream, so every
player gets identical stimuli for the same date on their clock. Verified by `src/games/generators.test.ts`.

## 7. Timing

Stimulus onset is stamped in the `requestAnimationFrame` callback after the React commit; responses use
`event.timeStamp` (same high-resolution timebase as `performance.now()`), captured locally on
`pointerdown`/`keydown`.

> Scores are for training and entertainment. Noesis is not a clinical or diagnostic instrument.
