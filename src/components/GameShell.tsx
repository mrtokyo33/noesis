import { Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { GAME_COMPONENTS } from '@/games/components';
import { GAMES } from '@/games/registry';
import type { GameId, GameOutcome, Highlight, Mode } from '@/games/types';
import type { Rng } from '@/lib/prng';
import type { PsychResult } from '@/lib/psychometrics/scoring';
import { displayPercentile, tierOf } from '@/lib/psychometrics/scoring';
import { useT } from '@/lib/i18n';
import { primeAudio, sfx } from '@/lib/audio';
import { useKeyDown } from '@/games/common';
import { Icon } from './Icon';
import { Kbd, TDial } from './ui';
import '@/games/game.css';

type Phase = 'intro' | 'countdown' | 'play' | 'scoring' | 'result';

export interface ShellResult {
  psych: PsychResult;
  highlights: Highlight[];
}

interface Props {
  gameId: GameId;
  mode: Mode;
  variant: string | null;
  rng: Rng;
  nbackLevel: number;
  position?: { i: number; n: number };
  onStart?: () => void;
  onOutcome: (o: GameOutcome) => Promise<ShellResult> | ShellResult;
  resultActions: (r: ShellResult) => ReactNode;
  onQuit: () => void;
  /** Skip the intro (e.g. "play again"). */
  autoStart?: boolean;
}

export function GameShell({
  gameId,
  mode,
  variant,
  rng,
  nbackLevel,
  position,
  onStart,
  onOutcome,
  resultActions,
  onQuit,
  autoStart,
}: Props) {
  const t = useT();
  const meta = GAMES[gameId];
  const Game = GAME_COMPONENTS[gameId];
  const [phase, setPhase] = useState<Phase>(autoStart ? 'countdown' : 'intro');
  const [count, setCount] = useState(3);
  const [result, setResult] = useState<ShellResult | null>(null);
  const outcomeRef = useRef(onOutcome);
  outcomeRef.current = onOutcome;

  const n = variant === 'n4' ? 4 : variant === 'n3' ? 3 : mode === 'daily' ? nbackLevel : 2;
  const max = variant === '6x6' ? 36 : 25;
  const rules = t(`game.${gameId}.rules`, { n, max }).split('|');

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

  useKeyDown((e) => {
    if (e.key === 'Enter') start();
  }, phase === 'intro');

  const handleComplete = useCallback(async (o: GameOutcome) => {
    setPhase('scoring');
    const r = await outcomeRef.current(o);
    setResult(r);
    sfx.complete();
    setPhase('result');
  }, []);

  return (
    <div className="container game-stage">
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
            <span className="tiny dim">
              · {t('shell.gameOf', { i: position.i, n: position.n })}
            </span>
          )}
        </div>
        <span className={`chip ${mode === 'daily' ? 'slate' : ''}`} style={{ fontSize: 11 }}>
          {mode === 'daily' ? t('shell.official') : t('shell.practice')}
        </span>
      </div>

      {phase === 'intro' && (
        <div className="game-body stagger" style={{ justifyContent: 'flex-start', paddingTop: 16 }}>
          <div className="intro-icon">
            <Icon name={gameId} size={40} weight={1.2} />
          </div>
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
            <p className="muted" style={{ maxWidth: 420 }}>
              {t(`game.${gameId}.desc`)}
            </p>
            {variant && <span className="chip amber">{t(`variant.${gameId}:${variant}`)}</span>}
          </div>
          <div className="card" style={{ width: '100%', maxWidth: 520 }}>
            <div className="eyebrow" style={{ marginBottom: 14 }}>
              {t('shell.howTo')}
            </div>
            <ol className="rules">
              {rules.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ol>
            {meta.keys.length > 0 && (
              <div
                className="row wrap"
                style={{ marginTop: 16, '--gap': '6px' } as React.CSSProperties}
              >
                <Icon name="keyboard" size={16} className="muted" />
                <span className="tiny muted">{t('shell.keys')}</span>
                {meta.keys.map((k) => (
                  <Kbd key={k}>{k}</Kbd>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            className="btn primary lg"
            onClick={start}
            style={{ minWidth: 220 }}
          >
            <Icon name="play" size={16} />
            {t('shell.start')}
            <span className="tiny" style={{ opacity: 0.55 }}>
              {t('shell.duration', { s: meta.seconds })}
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
              variant={variant}
              nbackLevel={nbackLevel}
              onComplete={handleComplete}
            />
          </Suspense>
        </div>
      )}

      {phase === 'result' && result && (
        <div className="game-body stagger" style={{ justifyContent: 'flex-start', paddingTop: 12 }}>
          <span className="eyebrow">{t('shell.result')}</span>
          <TDial t={result.psych.tScore} label="T" />
          <div
            className="stack"
            style={{ alignItems: 'center', '--gap': '4px' } as React.CSSProperties}
          >
            <h2>{t(`tier.${tierOf(result.psych.tScore)}`)}</h2>
            <p className="muted">
              {t('shell.better', { p: displayPercentile(result.psych.percentile) })}
            </p>
            <p className="tiny dim">
              {t('shell.provisional', { se: Math.round(result.psych.standardError * 10) })}
            </p>
          </div>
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
                <div className="tiny muted">{t(h.label)}</div>
                <div
                  className="num"
                  style={{ fontSize: 18, fontWeight: 600, letterSpacing: '-0.02em' }}
                >
                  {h.value}
                </div>
              </div>
            ))}
          </div>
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
