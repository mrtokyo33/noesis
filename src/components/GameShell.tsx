import { Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { GAME_COMPONENTS } from '@/games/components';
import { batterySeconds, GAMES } from '@/games/registry';
import type { Difficulty, GameId, GameOutcome, Highlight, Mode, PlayLevel } from '@/games/types';
import { NBACK_N, SCHULTE_SIZE } from '@/games/difficulty';
import type { Rng } from '@/lib/prng';
import type { PsychResult } from '@/lib/psychometrics/scoring';
import { displayPercentile, isSpeedMeasure, tierOf } from '@/lib/psychometrics/scoring';
import type { MeasureId } from '@/lib/psychometrics/norms';
import { useT } from '@/lib/i18n';
import { levelSpec } from '@/games/levelSpecs';
import { primeAudio, sfx } from '@/lib/audio';
import { Icon } from './Icon';
import { TDial } from './ui';
import { InfoTip, Term } from './InfoTip';
import { HL_TERM } from '@/content/glossary';
import { TUTORIALS } from '@/games/tutorial';
import { DifficultyPicker, LevelMark } from './Difficulty';
import { useNoesis } from '@/store/useNoesis';
import { celebrateScore } from '@/lib/celebrate';
import '@/games/game.css';

type Phase = 'intro' | 'countdown' | 'play' | 'scoring' | 'result';

export interface ShellResult {
  psych: PsychResult;
  highlights: Highlight[];
  /** The screen already pushed its own moment (battery done, new division…). */
  celebrated?: boolean;
}

interface Props {
  gameId: GameId;
  mode: Mode;
  /** Difficulty (the daily battery always plays "medium"). */
  level: Difficulty;
  rng: Rng;
  nbackLevel: number;
  position?: { i: number; n: number };
  /** i18n key for the position label (default "game i of n"). */
  positionKey?: string;
  /** Overrides the mode chip text (e.g. "Focused"). */
  modeLabel?: string;
  onStart?: () => void;
  onOutcome: (o: GameOutcome) => Promise<ShellResult> | ShellResult;
  resultActions: (r: ShellResult) => ReactNode;
  /** Extra panel shown above the result actions (e.g. Arena rating change). */
  resultExtra?: ReactNode;
  onQuit: () => void;
  /** Skip the intro (e.g. "play again"). */
  autoStart?: boolean;
  /** Endless run (Arena): harder after every hit, over after three mistakes. */
  endless?: boolean;
  /**
   * Arena: the intro is the level choice (the tutorial opens on demand). `endless` says
   * whether the game offers an endless run.
   */
  picker?: { value: PlayLevel; onChange: (l: PlayLevel) => void; endless: boolean };
}

export function GameShell({
  gameId,
  mode,
  level,
  rng,
  nbackLevel,
  position,
  positionKey = 'shell.gameOf',
  modeLabel,
  onStart,
  onOutcome,
  resultActions,
  resultExtra,
  onQuit,
  autoStart,
  endless,
  picker,
}: Props) {
  const t = useT();
  const lang = useNoesis((s) => s.settings.lang);
  const meta = GAMES[gameId];
  const Game = GAME_COMPONENTS[gameId];
  const [phase, setPhase] = useState<Phase>(autoStart ? 'countdown' : 'intro');
  const [count, setCount] = useState(3);
  const [result, setResult] = useState<ShellResult | null>(null);
  const [slowTip, setSlowTip] = useState(false);
  // The tutorial is open by default; the player can fold it away.
  const [howTo, setHowTo] = useState(true);
  // The intro is always the full step-by-step tutorial.
  const Tut = TUTORIALS[gameId];
  const outcomeRef = useRef(onOutcome);
  outcomeRef.current = onOutcome;

  const n = mode === 'daily' ? nbackLevel : NBACK_N[level];
  const max = SCHULTE_SIZE[level] ** 2;
  const arena = mode !== 'daily';
  // The daily battery may play a shorter version (Sudoku: a quick grid).
  const secs = arena ? meta.seconds : batterySeconds(gameId);
  const duration =
    secs >= 120
      ? t('shell.durationMin', { m: Math.round(secs / 60) })
      : t('shell.duration', { s: secs });

  function start() {
    primeAudio();
    onStart?.();
    setPhase('countdown');
  }

  useEffect(() => {
    if (phase !== 'countdown') return;
    setCount(3);
    sfx.tick();
    const ids = [
      window.setTimeout(() => {
        setCount(2);
        sfx.tick();
      }, 700),
      window.setTimeout(() => {
        setCount(1);
        sfx.tick();
      }, 1400),
      window.setTimeout(() => {
        sfx.go();
        setPhase('play');
      }, 2100),
    ];
    return () => ids.forEach(clearTimeout);
  }, [phase]);

  const handleComplete = useCallback(
    async (o: GameOutcome) => {
      setPhase('scoring');
      // Scores are compared with the norms of the level played.
      const r = await outcomeRef.current({ ...o, level: o.level ?? level });
      // All correct, but a low score that came from speed: say so, or it reads as unfair.
      setSlowTip(
        o.raw.accuracyRatio >= 0.999 &&
          r.psych.tScore < 45 &&
          (Object.keys(o.measures) as MeasureId[]).some(isSpeedMeasure),
      );
      setResult(r);
      sfx.complete();
      setPhase('result');
      // A strong or a rough game gets its beat (endless runs and screens with their own
      // moment handle it themselves; implausible runs get nothing).
      if (!r.celebrated && !endless && !r.psych.flagged) celebrateScore(r.psych.tScore);
    },
    [level, endless],
  );

  return (
    <div
      className="container game-stage"
      data-measuring={phase === 'countdown' || phase === 'play' || phase === 'scoring'}
    >
      <div className="game-bar">
        <button
          type="button"
          className="btn ghost icon"
          onClick={onQuit}
          aria-label={t('shell.quit')}
        >
          <Icon name="x" size={20} />
        </button>
        <div className="row" style={{ '--gap': '8px' } as React.CSSProperties}>
          <Icon name={gameId} size={16} className="muted" />
          <span className="small" style={{ fontWeight: 600 }}>
            {t(`game.${gameId}.name`)}
          </span>
          {position && (
            <span className="tiny dim">· {t(positionKey, { i: position.i, n: position.n })}</span>
          )}
        </div>
        <span
          className={`chip ${mode === 'daily' ? 'slate' : endless ? 'violet' : modeLabel ? 'amber' : ''}`}
          style={{ fontSize: 11 }}
        >
          {endless
            ? t('diff.endless')
            : (modeLabel ?? (mode === 'daily' ? t('shell.official') : t('shell.practice')))}
          {arena && !endless && ` · ${t(`diff.${level}`)}`}
        </span>
      </div>

      {phase === 'intro' && picker && (
        <div className="game-body stagger arena-intro">
          <div className="arena-intro-head">
            <div className="game-card-icon lg">
              <Icon name={gameId} size={30} />
            </div>
            <h1>{t(`game.${gameId}.name`)}</h1>
            <p className="muted">{t(`game.${gameId}.desc`)}</p>
          </div>
          <div className="arena-intro-pick">
            <span className="eyebrow">
              <Term term="difficulty">{t('diff.label')}</Term>
            </span>
            <DifficultyPicker<PlayLevel>
              value={picker.value}
              onChange={picker.onChange}
              endless={picker.endless}
              spec={(d) => levelSpec(gameId, d, t, lang)}
            />
            <p className="tiny muted" key={picker.value}>
              {t(`diff.hint.${picker.value}`)}
            </p>
          </div>
          <button type="button" className="btn primary lg arena-go" onClick={start}>
            <Icon name="play" size={16} />
            {t('shell.play')}
            {picker.value !== 'endless' && (
              <span className="tiny" style={{ opacity: 0.6 }}>
                {duration}
              </span>
            )}
          </button>
          <button type="button" className="btn ghost sm" onClick={() => setHowTo((v) => !v)}>
            <Icon name="info" size={16} />
            {howTo ? t('shell.hideHowTo') : t('shell.howTo')}
          </button>
          {howTo && (
            <Suspense fallback={<span className="muted">{t('common.loading')}</span>}>
              <Tut n={n} max={max} onStart={start} />
            </Suspense>
          )}
        </div>
      )}

      {phase === 'intro' && !picker && (
        <div className="game-body stagger" style={{ justifyContent: 'flex-start', paddingTop: 16 }}>
          <div
            className="stack"
            style={
              { alignItems: 'center', textAlign: 'center', '--gap': '8px' } as React.CSSProperties
            }
          >
            <div className="row" style={{ '--gap': '6px' } as React.CSSProperties}>
              <span className="chip">
                {gameId} · {t(`game.${gameId}.tag`)}
              </span>
              <span className="chip">
                <Icon name={meta.axis} size={16} />
                {t(`axis.${meta.axis}`)}
              </span>
            </div>
            <h1>{t(`game.${gameId}.name`)}</h1>
            {arena && (
              <span className={`chip diff-chip d-${endless ? 'endless' : level}`}>
                <LevelMark level={endless ? 'endless' : level} />
                {t(`diff.${endless ? 'endless' : level}`)}
              </span>
            )}
          </div>
          {howTo && (
            <Suspense
              fallback={
                <div className="card" style={{ width: '100%', maxWidth: 560, minHeight: 360 }}>
                  <span className="muted">{t('common.loading')}</span>
                </div>
              }
            >
              <Tut n={n} max={max} onStart={start} />
            </Suspense>
          )}
          <button type="button" className="btn ghost sm" onClick={() => setHowTo((v) => !v)}>
            <Icon name="info" size={16} />
            {howTo ? t('shell.hideHowTo') : t('shell.howTo')}
          </button>
          <button
            type="button"
            className="btn lg tut-skip"
            onClick={start}
            style={{ minWidth: 220 }}
          >
            <Icon name="play" size={16} />
            {t('shell.skipTutorial')}
            <span className="tiny" style={{ opacity: 0.55 }}>
              {duration}
            </span>
          </button>
        </div>
      )}

      {phase === 'countdown' && (
        <div className="game-body">
          <span className="eyebrow">{t('shell.ready')}</span>
          <div className="countdown">
            <span className="n" key={count}>
              {count}
            </span>
          </div>
        </div>
      )}

      {(phase === 'play' || phase === 'scoring') && (
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            pointerEvents: phase === 'scoring' ? 'none' : undefined,
            opacity: phase === 'scoring' ? 0.6 : 1,
            transition: 'opacity 180ms',
          }}
        >
          <Suspense
            fallback={
              <div className="game-body">
                <span className="muted">{t('common.loading')}</span>
              </div>
            }
          >
            <Game
              rng={rng}
              mode={mode}
              level={level}
              nbackLevel={nbackLevel}
              endless={endless}
              onComplete={handleComplete}
            />
          </Suspense>
        </div>
      )}

      {phase === 'result' && result && (
        <div className="game-body stagger" style={{ justifyContent: 'flex-start', paddingTop: 12 }}>
          <span className="eyebrow">
            <Term term="tscore">{t('shell.result')}</Term>
          </span>
          <TDial t={result.psych.tScore} label="T" />
          <div
            className="stack"
            style={{ alignItems: 'center', '--gap': '4px' } as React.CSSProperties}
          >
            <h2 className="term-label">
              {t(`tier.${tierOf(result.psych.tScore)}`)}
              <InfoTip term="tier" />
            </h2>
            <p className="muted term-label">
              {t('shell.better', { p: displayPercentile(result.psych.percentile) })}
              <InfoTip term="percentile" />
            </p>
            <p className="tiny dim term-label">
              {t('shell.provisional', { se: Math.round(result.psych.standardError * 10) })}
              <InfoTip term="provisional" size={13} />
            </p>
          </div>
          {slowTip && (
            <p className="card tight small slow-tip">
              <Icon name="check" size={16} />
              <span>{t('shell.slowTip')}</span>
            </p>
          )}
          <div
            style={{
              width: '100%',
              maxWidth: 520,
              display: 'grid',
              gap: 10,
              gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
            }}
          >
            {result.highlights.map((h) => (
              <div key={h.label} className="card tight">
                <div className="tiny muted">
                  {HL_TERM[h.label] ? (
                    <Term term={HL_TERM[h.label]!}>{t(h.label)}</Term>
                  ) : (
                    t(h.label)
                  )}
                </div>
                <div
                  className="num"
                  style={{ fontSize: 18, fontWeight: 600, letterSpacing: '-0.02em' }}
                >
                  {h.value}
                </div>
              </div>
            ))}
          </div>
          {resultExtra}
          <div
            className="row wrap center"
            style={{ '--gap': '10px', marginTop: 6 } as React.CSSProperties}
          >
            {resultActions(result)}
          </div>
        </div>
      )}
    </div>
  );
}
