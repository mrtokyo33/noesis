import { useEffect, useMemo, useRef, useState } from 'react';
import { applyMove, CAPACITY, generateTower, stateKey, type TowerState } from './logic';
import { fmtS, stampOnset, useKeyDown, useTimers } from '../common';
import type { GameProps } from '../types';
import { TOWER_MOVES } from '../difficulty';
import type { ItemResponse } from '@/lib/psychometrics/irt';
import { useT } from '@/lib/i18n';
import { sfx, haptic } from '@/lib/audio';
import { useNoesis } from '@/store/useNoesis';
import { Icon } from '@/components/Icon';
import { mean } from '@/lib/psychometrics/normal';
import './tower.css';

const BALL = ['#6f9c86', '#c9a166', '#6f8fae'];
const BALL_LIGHT = ['#a9c9b9', '#e6cfa6', '#abc0d6'];
const PEG_X = [60, 150, 240];
const BASE_Y = 196;
const STEP = 46;

export function Board({
  state,
  held,
  onPeg,
  small = false,
}: {
  state: TowerState;
  held?: { peg: number } | null;
  onPeg?: (p: number) => void;
  small?: boolean;
}) {
  const w = small ? 150 : 300;
  return (
    <svg
      viewBox="0 0 300 220"
      width={w}
      height={(w * 220) / 300}
      className={small ? 'tw-small' : 'tw-board'}
      role={onPeg ? 'group' : 'img'}
    >
      <defs>
        {BALL.map((c, i) => (
          <radialGradient key={i} id={`tw-b${i}`} cx="38%" cy="32%" r="75%">
            <stop offset="0%" stopColor={BALL_LIGHT[i]} />
            <stop offset="55%" stopColor={c} />
            <stop offset="100%" stopColor={c} />
          </radialGradient>
        ))}
      </defs>
      <line
        x1="18"
        y1={BASE_Y + 1}
        x2="282"
        y2={BASE_Y + 1}
        stroke="var(--line-focus)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {PEG_X.map((x, p) => (
        <g key={p} onClick={() => onPeg?.(p)} style={{ cursor: onPeg ? 'pointer' : 'default' }}>
          <rect x={x - 45} y={20} width={90} height={BASE_Y - 10} fill="transparent" />
          <line
            x1={x}
            y1={BASE_Y}
            x2={x}
            y2={BASE_Y - (CAPACITY[p] as number) * STEP - 6}
            stroke="var(--text-2)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          {(state[p] as number[]).map((ball, k) => {
            const lifted = held && held.peg === p && k === (state[p] as number[]).length - 1;
            const y = lifted ? 30 : BASE_Y - 22 - k * STEP;
            return (
              <circle
                key={ball}
                cx={x}
                cy={y}
                r={20}
                fill={`url(#tw-b${ball})`}
                stroke={lifted ? 'var(--text)' : 'rgba(18,19,22,0.6)'}
                strokeWidth={1.5}
                style={{ transition: 'cy 180ms cubic-bezier(0.16,1,0.3,1)' }}
              />
            );
          })}
          {!small && (
            <text
              x={x}
              y={BASE_Y + 18}
              textAnchor="middle"
              fontSize="11"
              fill="var(--text-3)"
              fontWeight="600"
            >
              {p + 1}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

export default function Tower({ rng, level, onComplete }: GameProps) {
  const t = useT();
  const haptics = useNoesis((s) => s.settings.haptics);
  const problems = useMemo(() => generateTower(rng, TOWER_MOVES[level]), [rng, level]);
  const [pi, setPi] = useState(0);
  const [state, setState] = useState<TowerState>(() => problems[0]?.start ?? [[], [], []]);
  const [held, setHeld] = useState<{ peg: number } | null>(null);
  const [moves, setMoves] = useState(0);
  const [status, setStatus] = useState<'play' | 'solved' | 'over'>('play');
  const [shakePeg, setShakePeg] = useState<number | null>(null);
  const onset = useRef(0);
  const firstMove = useRef<number | null>(null);
  const items = useRef<ItemResponse[]>([]);
  const excess = useRef<number[]>([]);
  const planning = useRef<number[]>([]);
  const actions = useRef<string[]>([]);
  const later = useTimers();
  const prob = problems[pi];
  const cap = prob ? prob.optimal * 2 + 4 : 0;

  useEffect(() => {
    if (!prob) return;
    setState(prob.start);
    setHeld(null);
    setMoves(0);
    setStatus('play');
    firstMove.current = null;
    stampOnset((ts) => (onset.current = ts));
  }, [pi, prob]);

  function peg(p: number) {
    if (!prob || status !== 'play') return;
    if (!held) {
      if (!(state[p] as number[]).length) return;
      setHeld({ peg: p });
      sfx.tap();
      return;
    }
    if (held.peg === p) {
      setHeld(null);
      return;
    }
    if ((state[p] as number[]).length >= (CAPACITY[p] as number)) {
      setShakePeg(p);
      sfx.bad();
      if (haptics) haptic(25);
      later(() => setShakePeg(null), 200);
      return;
    }
    if (firstMove.current === null) firstMove.current = performance.now() - onset.current;
    const ns = applyMove(state, held.peg, p);
    const m = moves + 1;
    actions.current.push(`${pi}:${held.peg + 1}>${p + 1}`);
    setState(ns);
    setHeld(null);
    setMoves(m);
    sfx.tap();
    if (stateKey(ns) === stateKey(prob.goal)) {
      const ex = m - prob.optimal;
      excess.current.push(ex);
      planning.current.push(firstMove.current);
      items.current.push({ item: prob.item, score: ex === 0 ? 1 : ex <= 2 ? 0.5 : 0 });
      setStatus('solved');
      if (ex === 0) sfx.complete();
      else sfx.good();
      later(advance, 900);
    } else if (m >= cap) {
      excess.current.push(cap - prob.optimal);
      planning.current.push(firstMove.current);
      items.current.push({ item: prob.item, score: 0 });
      setStatus('over');
      sfx.bad();
      later(advance, 1200);
    }
  }

  function advance() {
    if (pi + 1 < problems.length) {
      setPi(pi + 1);
      return;
    }
    const optimal = items.current.filter((i) => i.score === 1).length;
    const totalExcess = excess.current.reduce((a, b) => a + b, 0);
    onComplete({
      raw: {
        reactionTimesMs: planning.current,
        accuracyRatio: optimal / problems.length,
        actionSequence: actions.current,
        falseAlarms: totalExcess,
      },
      items: items.current,
      measures: { 'tower.excess': totalExcess },
      highlights: [
        { label: 'hl.optimal', value: `${optimal}/${problems.length}` },
        { label: 'hl.excess', value: String(totalExcess) },
        { label: 'hl.planning', value: fmtS(mean(planning.current) / 1000) },
      ],
    });
  }

  useKeyDown((e) => {
    const k = Number(e.key);
    if (k >= 1 && k <= 3) peg(k - 1);
  });

  if (!prob) return null;

  return (
    <div className="game-body">
      <div className="game-hud">
        <span className="chip num">{t('tower.problem', { i: pi + 1, n: problems.length })}</span>
        <span className={`chip num ${moves > prob.optimal ? 'amber' : ''}`}>
          {t('tower.moves', { m: moves, o: prob.optimal })}
        </span>
      </div>

      <div className="tw-goal">
        <span className="eyebrow">{t('tower.goal')}</span>
        <Board state={prob.goal} small />
      </div>

      <div
        className={`tw-main ${shakePeg !== null ? 'shake' : ''} ${status === 'solved' ? 'flash-good' : status === 'over' ? 'flash-bad' : ''}`}
      >
        <Board state={state} held={held} onPeg={peg} />
      </div>

      <div style={{ minHeight: 30 }}>
        {status === 'solved' && (
          <span className="chip sage pop">
            <Icon name="check" size={16} />
            {t('tower.solved')}
          </span>
        )}
        {status === 'over' && <span className="chip coral pop">{t('tower.over')}</span>}
      </div>
    </div>
  );
}
