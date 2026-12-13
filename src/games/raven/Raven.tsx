import { useEffect, useMemo, useRef, useState } from 'react';
import { endlessMatrix, generateMatrix, SEGMENTS, type Figure, type Matrix } from './logic';
import { useEndless } from '../endless';
import { EndlessHud, TimeBar } from '../EndlessHud';
import { fmtS, stampOnset, useKeyDown, useTimers } from '../common';
import type { GameProps } from '../types';
import { RAVEN } from '../difficulty';
import type { ItemResponse } from '@/lib/psychometrics/irt';
import { useT } from '@/lib/i18n';
import { sfx, haptic } from '@/lib/audio';
import { useNoesis } from '@/store/useNoesis';
import { Icon } from '@/components/Icon';
import { mean } from '@/lib/psychometrics/normal';
import './raven.css';

const STROKES = [1.5, 3, 4.5];
const HINT_T = 2.5;

export function FigureSvg({ fig, size = 100 }: { fig: Figure; size?: number }) {
  const sw = STROKES[fig.stroke] ?? 1.5;
  const fill =
    fig.fill === 0 ? 'none' : fig.fill === 1 ? 'url(#nz-hatch)' : 'rgba(242,243,245,0.28)';
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      fill="none"
      stroke="var(--text)"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {fig.kind === 'poly' ? (
        <g transform={`rotate(${fig.rot} 50 50)`}>
          <polygon points={polygon(fig.sides, 30)} strokeWidth={sw} fill={fill} />
          {/* orientation pointer — makes rotation visible on symmetric shapes */}
          <line x1="50" y1="50" x2="50" y2="20" strokeWidth={Math.max(1.5, sw * 0.7)} />
          <circle cx="50" cy="20" r={2.6} fill="var(--text)" stroke="none" />
        </g>
      ) : (
        <g>
          {SEGMENTS.map(([x1, y1, x2, y2], b) =>
            fig.segs & (1 << b) ? (
              <line key={b} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={sw} />
            ) : null,
          )}
          <circle
            cx="50"
            cy="50"
            r="8"
            strokeWidth={1.5}
            fill={fig.fill === 0 ? 'var(--l0)' : fill}
          />
        </g>
      )}
    </svg>
  );
}

function polygon(n: number, r: number): string {
  return Array.from({ length: n }, (_, k) => {
    const a = -Math.PI / 2 + (2 * Math.PI * k) / n;
    return `${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`;
  }).join(' ');
}

type Timed = Matrix & { limitMs: number | null };

export default function Raven({ rng, level, endless, onComplete }: GameProps) {
  const t = useT();
  const haptics = useNoesis((s) => s.settings.haptics);
  const { levels } = RAVEN[level];
  const e = useEndless(1);
  const fixed = useMemo<Timed[]>(
    // A rule level drawn twice gets its own sub-stream, or both puzzles would be the same.
    () =>
      endless
        ? []
        : levels.map((lv, k) => ({
            ...generateMatrix(
              levels.indexOf(lv) === k ? rng : rng.fork(`again-${k}`),
              lv,
              RAVEN[level].size,
            ),
            limitMs: null,
          })),
    [rng, level, levels, endless],
  );
  // Endless matrices are drawn one at a time, at the level reached so far.
  const [chain, setChain] = useState<Timed[]>(() => (endless ? [endlessMatrix(rng, 0, 0)] : []));
  const matrices = endless ? chain : fixed;
  const timer = useRef<number | null>(null);
  const [mi, setMi] = useState(0);
  const [attempts, setAttempts] = useState(2);
  const [wrong, setWrong] = useState<number[]>([]);
  const [reveal, setReveal] = useState<number | null>(null);
  const [hints, setHints] = useState(0); // hints shown on current matrix
  const totalHints = useRef(0);
  const items = useRef<ItemResponse[]>([]);
  const times = useRef<number[]>([]);
  const actions = useRef<string[]>([]);
  const onset = useRef(0);
  const later = useTimers();
  const m = matrices[mi];
  const size = m?.size ?? RAVEN[level].size;

  useEffect(() => {
    stampOnset((ts) => (onset.current = ts));
    setAttempts(endless ? 1 : 2);
    setWrong([]);
    setHints(0);
    setReveal(null);
    const limit = matrices[mi]?.limitMs;
    if (limit) timer.current = later(() => choose(-1), limit);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mi]);

  /** `k` −1: the time ran out (endless). */
  function choose(k: number) {
    if (!m || reveal !== null || wrong.includes(k)) return;
    actions.current.push(`${mi}:${k}`);
    if (endless) {
      if (timer.current) clearTimeout(timer.current);
      const ms = performance.now() - onset.current;
      const ok = k === m.answerIndex;
      if (ok) {
        sfx.good();
        times.current.push(ms / 1000);
        if (e.hit(m.item, ms, `${mi}:${k}`)) sfx.levelUp();
        setReveal(k);
        later(advance, 650);
      } else {
        sfx.bad();
        if (haptics) haptic(30);
        if (k >= 0) setWrong([k]);
        const over = e.miss(m.item, ms, `${mi}:${k}`);
        setReveal(m.answerIndex);
        later(over ? finishEndless : advance, 1400);
      }
      return;
    }
    if (k === m.answerIndex) {
      sfx.good();
      const secs = (performance.now() - onset.current) / 1000;
      times.current.push(secs);
      items.current.push({ item: m.item, score: attempts === 2 ? 1 : 0.5 });
      setReveal(k);
      later(advance, 650);
    } else {
      sfx.bad();
      if (haptics) haptic(30);
      setWrong((w) => [...w, k]);
      if (attempts <= 1) {
        items.current.push({ item: m.item, score: 0 });
        setReveal(m.answerIndex);
        later(advance, 1400);
      } else setAttempts(attempts - 1);
    }
  }

  function finishEndless() {
    onComplete(e.outcome([{ label: 'hl.avgTime', value: fmtS(mean(times.current)) }]));
  }

  function advance() {
    if (endless) {
      setChain((c) => [...c, endlessMatrix(rng, mi + 1, e.now().level)]);
      setMi(mi + 1);
      return;
    }
    if (mi + 1 < matrices.length) {
      setMi(mi + 1);
      return;
    }
    const solved = items.current.filter((i) => i.score > 0).length;
    onComplete({
      raw: {
        reactionTimesMs: times.current.map((s) => s * 1000),
        accuracyRatio: solved / matrices.length,
        actionSequence: actions.current,
        falseAlarms: items.current.filter((i) => i.score < 1).length,
      },
      items: items.current,
      measures: solved >= 2 ? { 'raven.time': mean(times.current) } : {},
      penaltyT: totalHints.current * HINT_T,
      highlights: [
        { label: 'hl.solved', value: `${solved}/${matrices.length}` },
        { label: 'hl.hints', value: String(totalHints.current) },
        { label: 'hl.avgTime', value: fmtS(mean(times.current)) },
      ],
    });
  }

  function hint() {
    if (!m || hints >= m.rules.length) return;
    totalHints.current++;
    setHints(hints + 1);
    sfx.tap();
  }

  useKeyDown((e) => {
    const k = Number(e.key);
    if (k >= 1 && k <= 8) choose(k - 1);
  });

  if (!m) return null;
  const cellPx = size === 4 ? 62 : 84;

  return (
    <div className="game-body">
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          <pattern
            id="nz-hatch"
            patternUnits="userSpaceOnUse"
            width="6"
            height="6"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(242,243,245,0.75)" strokeWidth="1.5" />
          </pattern>
        </defs>
      </svg>

      {endless ? (
        <EndlessHud e={e} />
      ) : (
        <div className="game-hud">
          <span className="chip num">{t('raven.matrix', { i: mi + 1, n: matrices.length })}</span>
          <span className={`chip ${attempts === 1 ? 'amber' : ''}`}>
            {t('raven.attempts', { n: attempts })}
          </span>
          <button
            type="button"
            className="btn sm"
            onClick={hint}
            disabled={hints >= m.rules.length || reveal !== null}
          >
            <Icon name="hint" size={16} />
            {t('raven.hintCost', { t: HINT_T })}
          </button>
        </div>
      )}
      {m.limitMs && reveal === null && <TimeBar key={`tb${mi}`} ms={m.limitMs} />}

      <div className="rv-matrix" style={{ gridTemplateColumns: `repeat(${size}, ${cellPx}px)` }}>
        {m.cells.map((f, k) =>
          k === m.cells.length - 1 ? (
            <div key={k} className={`rv-cell rv-missing ${reveal !== null ? 'filled' : ''}`}>
              {reveal !== null && m.options[reveal] ? (
                <FigureSvg fig={m.options[reveal] as Figure} size={cellPx - 8} />
              ) : (
                <span>?</span>
              )}
            </div>
          ) : (
            <div key={k} className="rv-cell">
              <FigureSvg fig={f} size={cellPx - 8} />
            </div>
          ),
        )}
      </div>

      {hints > 0 && (
        <div className="rv-hints stack" style={{ '--gap': '6px' } as React.CSSProperties}>
          {m.rules.slice(0, hints).map((r) => (
            <div
              key={r}
              className="row small rise"
              style={{ '--gap': '8px' } as React.CSSProperties}
            >
              <Icon name="hint" size={16} className="muted" />
              <span>{t(`raven.rule.${r}`)}</span>
            </div>
          ))}
        </div>
      )}

      <div className="rv-options">
        {m.options.map((f, k) => (
          <button
            key={`${mi}-${k}`}
            type="button"
            className={`rv-opt ${wrong.includes(k) ? 'bad' : ''} ${reveal === k ? 'good' : ''}`}
            onClick={() => choose(k)}
            disabled={wrong.includes(k)}
          >
            <FigureSvg fig={f} size={58} />
            <span className="rv-key">{k + 1}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
