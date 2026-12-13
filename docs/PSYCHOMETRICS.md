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

| Game         | Item                            | a               | b                 | c               |
| ------------ | ------------------------------- | --------------- | ----------------- | --------------- |
| G2 Matrix    | level 1 / 2 / 3                 | 1.2 / 1.4 / 1.5 | −1.0 / 0.1 / 1.0  | 1/8 (8 options) |
| G4 Rotation  | 45° / 90° / 135° (+0.15 mirror) | 1.1             | −0.9 / −0.3 / 0.4 | 0.5 (binary)    |
| G6 Deduction | 3×3 / 4×4 puzzle                | 1.2 / 1.3       | 0.2 / 1.2         | 0               |
| G7 Tower     | 4 / 5 / 7 moves (BFS optimum)   | 1.2             | −0.6 / 0 / 0.9    | 0               |

Item parameters are _provisional priors_; Phase 3 calibrates them on aggregated responses.
Arena difficulty levels reuse these items (e.g. Matrix "hard" = levels 2/3/3, Tower "extreme" =
7/8/8 moves, B_BY_MOVES 3–8); Deduction adds b = −0.4 for the easy (direct-facts) 3×3 puzzle and
b = 1.8 for the extreme 4×4 puzzle with no direct facts.

## 3. Continuous measures as Gaussian evidence

Each continuous measure is standardised, `z = ±(f(x) − μ)/σ` (`f = ln` for right-skewed RTs), and enters
the posterior as `z_obs = θ + ε`, `Var(ε) = (1 − r)/r`, where `r` is the measure's reliability. Noisy
measures (switch cost, r ≈ .5) move θ less than stable ones.

| Measure                               | μ       | σ    | r   | Anchor                                                                             |
| ------------------------------------- | ------- | ---- | --- | ---------------------------------------------------------------------------------- |
| Dual 2-back d′ (log-linear corrected) | 2.0     | 0.9  | .70 | Jaeggi et al. 2008; Lawlor-Savage & Goghari 2016                                   |
| Dual 3-back d′                        | 1.3     | 0.8  | .70 | 3-back < 2-back (n-back ALE meta-analysis)                                         |
| Switch cost (ms)                      | 140     | 95   | .50 | 115 ± 92 ms young adults (Front. Aging Neurosci. 2023) + simultaneous-cue encoding |
| Stroop inverse efficiency (RT/acc)    | ln 957  | 0.25 | .75 | Townsend & Ashby 1983                                                              |
| Schulte 5×5 time (s)                  | ln 42   | 0.33 | .75 | practice bands 20–35 s advanced, 35–60 s intermediate                              |
| Mental rotation correct RT (ms)       | ln 3200 | 0.35 | .80 | Shepard & Metzler 1971 (≈ 17–20 ms/°)                                              |
| Matrix solve time (s)                 | ln 32   | 0.45 | .55 | Goldhammer et al. 2015                                                             |
| Tower excess moves                    | 2.5     | 2.5  | .60 | Tower of London adult norms (PEBL; Michalec et al. 2017)                           |
| Sudoku solve time + 30 s/error (s)    | ln 720  | 0.50 | .60 | casual players ≈ 10–15 min on medium grids (provisional)                           |

**Arena difficulty.** Each level is compared with what a typical player does _on that level_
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

## 8. Endless runs (Arena)

An endless run climbs a difficulty staircase until the third mistake. Every answer is a
dichotomous IRT item whose difficulty `b` grows with the level it was asked at; θ̂ is the MAP
estimate over the whole run with the usual N(0, 1) prior, and T = 50 + 10θ̂ as everywhere else.

- **Why it measures well.** The staircase keeps raising `b` until the player starts failing, so
  most items land near θ, where a 2PL/3PL item gives the most information. A long run yields a
  small SE; a run that ends early yields an honest, wide SE (shown on the result as ±T).
- **The stopping rule is ignorable.** Stopping after three errors depends only on observed
  responses, so the likelihood (and therefore MAP) is unaffected by it (Mislevy & Chang, 2000).
  `src/games/endless.test.ts` checks that simulated players of θ = −1, 0, +1 are recovered.
- **Calibration.** Each game anchors its staircase so that a typical adult (θ = 0) fails around
  the level that matches the standard game's typical accuracy (details per game below).
- **Score vs. T.** The points (1 + level per hit) are the game score and the personal record;
  the T-score is the measurement. Endless runs never change the Elo.

| Game            | Climbs by                                                                          | Item                                  | a       | b                                        | c   |
| --------------- | ---------------------------------------------------------------------------------- | ------------------------------------- | ------- | ---------------------------------------- | --- |
| G3 Switch       | answer window −150 ms per level (5 hits)                                           | each card                             | 1.0     | −1.6 + 0.09·level                        | 1/3 |
| G4 Rotation     | angle → cubes → time limit (2 hits)                                                | each pair                             | 1.1     | angle b + 0.1·(cubes − 9) + 0.6·pressure | 0.5 |
| G2 Matrix       | rule level → 4×4 → time limit (1 hit)                                              | each matrix                           | 1.2–1.5 | level b + 0.4 (4×4) + 0.6·pressure       | 1/8 |
| G9 Math         | problem tier every 2 levels, time 9 s → 3 s (3 hits)                               | each problem                          | 1.2     | −1.6 + 0.35·tier + 0.5·pressure          | 0   |
| G11 Sequence    | rule type follows the level; time limit 40 s → 12 s from level 4 (1 hit)           | each series                           | 1.4     | rule b + up to 0.5·pressure              | 0   |
| G12 Corsi       | one block longer per hit; a miss repeats the length (1 hit)                        | each sequence                         | 1.5     | (length − 6.3) / 1.1                     | 0   |
| G13 Trails      | trails alternate A/B, 8 + 3 circles per level, 2.6 → 1.3 s per circle (1 hit)      | each trail; each wrong tap or timeout | 1.0     | −1.6 + 0.25·level                        | 0   |
| G14 Minesweeper | a board per level, 6×6 → 10×13, 10 % → 22 % mines, time limit from level 4 (1 hit) | each board; each mine hit or timeout  | 1.0     | −1.4 + 0.3·level                         | 0   |
| G10 Compare     | tier every 2 levels, window 5 s → 1.2 s (4 hits)                                   | each pair                             | 1.2     | −1.8 + 0.3·tier + 0.6·pressure           | 0.5 |

## 9. Arena games

Games added for the Arena only (they are not part of the daily battery, so they never touch
the latent traits; they have Elo, endless records and per-level norms like every Arena game).

### G9 Math — arithmetic fluency

- **Construct.** Number Facility, the speeded-arithmetic factor of the ETS Kit of Factor-Referenced
  Tests (Ekstrom et al., 1976); in CHC it is a narrow ability of processing speed (Gs-N) with a
  quantitative component (Gq). Same format as the Woodcock–Johnson Math Fluency subtest.
- **Task.** 60 s of single problems; the answer is typed and checks itself when it has as many
  digits as the right one (no options, so no guessing). Tiers: 0 single-digit sums · 1 subtraction
  within 20 · 2 crossing the ten · 3 times tables · 4 two-digit sums / exact division ·
  5 borrowing / 2-digit × 1-digit · 6 three terms · 7 beyond the tables.
- **Score.** `math.rate` = correct answers per minute, log-normal; a wrong answer only costs its
  own time (the standard fluency rule). Reliability of timed arithmetic is high (r ≈ .8–.9).
- **Norms (provisional).** Medium (tiers 1–4) ≈ 15/min (log-SD 0.35); easy ≈ 22, hard ≈ 9,
  extra hard ≈ 6.
- **Endless.** Three hits per level, the tier climbs every two levels and the time per problem
  shrinks 9 s → 3 s; a wrong answer or a timeout costs a life.

### G10 Larger or smaller — symbolic magnitude comparison

- **Construct.** Access to numerical magnitude from symbols. Comparison time shows the distance
  effect (Moyer & Landauer, 1967); fractions and decimals add the whole-number bias ("0.45 looks
  larger than 0.5"; Resnick et al., 1989; Siegler, Thompson & Schneider, 2011). Symbolic
  comparison predicts math achievement (r ≈ .30; Schneider et al., 2017, meta-analysis). In CHC
  terms: decision speed (Gs) with a quantitative-knowledge component (Gq).
- **Task.** 30 pairs, 5 s each; always tap the larger (the rule never flips, so the score
  reflects magnitude access, not rule switching). Tiers: 0 single digits far apart · 1 two digits, different
  decades · 2 two digits, close · 3 same-denominator / unit fractions · 4 decimals where the longer
  is smaller · 5 different denominators · 6 fraction vs decimal · 7 close fractions.
- **Score.** `compare.ies` = median correct RT / accuracy (inverse efficiency; Townsend & Ashby,
  1983), only when accuracy ≥ 65 % (fast guessing is never rewarded). The result also shows the
  accuracy on fractions and decimals.
- **Norms (provisional).** Medium ≈ 1250 ms at 94 %; easy ≈ 850 ms at 97 %; hard ≈ 1650 ms at
  90 %; extra hard ≈ 2200 ms at 85 % (log-SD ≈ 0.3).
- **Endless.** Four hits per level; tier every two levels; window 5 s → 1.2 s.

### G11 Sequence — number series completion

- **Construct.** Inductive reasoning (Gf-I): find the rule, extrapolate. Number series are a
  classic Gf marker (Thurstone, 1938; ETS Kit "Number Series"; WJ Number Series). Difficulty is
  driven by rule complexity: how many relations must be held at once and whether the rule is a
  constant difference or a relation between terms (Simon & Kotovsky, 1963; Holzman, Pellegrino &
  Glaser, 1983).
- **Task.** Eight series per run, easiest first; type the next term and confirm (an OK key, so the
  answer's length gives nothing away); 60 s cap per series.
- **Items (2PL, typed so c = 0, a = 1.4).** `+k` −1.8 · `−k` −1.5 · `×k` −1.0 · growing
  differences −0.5 · Fibonacci-like 0.0 · alternating operations +0.3 · two interleaved series
  +0.5 · shifted squares +0.7 · `2x ± c` +1.0.
- **Score.** θ from the items (primary) plus `sequence.time` (mean solving time of correct
  series, r ≈ .5, weighted lightly). Levels change which rules appear, not the item parameters,
  so θ stays comparable across levels.
- **Endless.** One hit per level; the rule type follows the level (sometimes one step back);
  from level 4 a time limit 40 s → 12 s adds up to +0.5 to b.

### G12 Corsi — visuospatial span

- **Construct.** Visuospatial short-term / working memory (Gwm, spatial span): the Corsi
  block-tapping test (Corsi, 1972; Milner, 1971), standardised by Kessels et al. (2000).
  Backward recall adds manipulation (executive load).
- **Task.** Nine blocks in fixed irregular places; 1 block per second (700 ms lit + 300 ms gap).
  Two sequences per length, starting at 3 (easy: 2, slower); the test goes on while at least one of
  the two is right. The first wrong tap ends a sequence (as in digital versions).
- **Items.** Every sequence is a 2PL item, `a = 1.5`, `b = (L − 6.3)/1.1` (+0.5 backward, +0.8
  backward and fast, −0.15 slow easy). This puts the typical adult forward span at ≈ 6 blocks and
  1 SD at ≈ 1.1 blocks (Kessels et al., 2000: 6.2 ± 1.3; tablet versions ≈ 5.5–6, Brunetti et al.,
  2014; backward ≈ 0.5–1 block lower). θ is the MAP over all sequences; the result also shows the
  span (longest right length) and Kessels' total score (span × right sequences).
- **Endless.** Length 2 + level; a mistake costs a life and repeats the length. Beyond nine
  blocks a block may come back (never twice in a row).

### G13 Trails — Trail Making Test (digital)

- **Construct.** Part A: visual search and processing speed (Gs). Part B: the same plus
  set-shifting between two sequences (executive function, attention switching). The TMT is one of
  the most used neuropsychological tests (Reitan, 1958); B − A and B / A isolate the switching
  component (Arbuthnott & Frank, 2000; Sánchez-Cubillo et al., 2009).
- **Task.** Part A (1 → 25) then part B (1-A-2-B … 13-L) on the same board size, circles scattered
  without overlap. A wrong tap flashes; as on paper, the error costs the time it takes to find the
  right circle. Easy 15 + 15, medium 25 + 25 (standard), hard 25 + 31, extra hard 31 + 37.
- **Score.** Two Gaussian measures: `trails.a` and `trails.b` (log completion times). B carries more
  weight through its higher reliability (test–retest r ≈ .8; Wagner et al., 2011). The ratio B ÷ A
  is shown but not scored (ratios are unreliable).
- **Norms (provisional).** Adults 18–34 on paper: A ≈ 23–26 ± 7–9 s, B ≈ 47–51 ± 12–14 s
  (Tombaugh, 2004); medium centred at A 27 s, B 58 s (log-SD 0.3) for touch screens.
- **Endless.** One trail per level, alternating A and B, 8 + 3 circles per level, with a time limit
  of 2.6 s → 1.3 s per circle. Each finished trail is a right item; each wrong tap or timeout a
  wrong one (and a lost life).

### G14 Minesweeper — no guessing

- **Construct.** Deductive reasoning under constraints (Gf-RG) with a working-memory load (several
  constraints held at once). Minesweeper consistency is NP-complete (Kaye, 2000), and ordinary
  boards often force a 50/50 guess, which would put luck into the score. Here every board is
  **no-guess**: it is drawn after the first tap (whose 3×3 area is mine-free, so it always opens)
  and redrawn until a deterministic solver clears it. The solver only uses rules a careful player
  applies: a satisfied number frees its other neighbours; a number with as many hidden neighbours
  as missing mines flags them all; for nested constraints A ⊆ B, B ∖ A holds need(B) − need(A)
  mines; and the total mine count. Generation takes a few milliseconds.
- **Task.** One board: easy 8×8 / 9 mines, medium 9×9 / 13, hard 9×12 / 22, extra hard
  10×13 / 28. Hold a square (or use the flag mode) to flag; tapping a satisfied number opens its
  neighbours (chording). A mine hit adds 20 s and the board stays playable — every hit is a
  reasoning or attention error, since nothing ever needed a guess.
- **Score.** `mines.time` = clear time + 20 s per hit (log-normal, r ≈ .6, provisional).
- **Norms (provisional).** Medium centred at 110 s (log-SD 0.5); easy 65 s, hard 220 s,
  extra hard 330 s.
- **Endless.** A board per level, growing from 6×6 and denser (10 % → 22 %), with a time limit
  from level 4 (1.5 s → 0.8 s per safe cell). A cleared board is a right item; a mine hit or a
  timeout a wrong one.
