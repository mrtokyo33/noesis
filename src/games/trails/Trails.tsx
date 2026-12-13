import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BOARD_H,
  BOARD_W,
  DOT_R,
  endlessTrail,
  layoutTrail,
  trailItem,
  TRAILS_LEVEL,
  type Dot,
  type Part,
} from './logic';
import { fmtS, stampOnset, useTimers } from '../common';
import type { GameProps } from '../types';
import { useEndless } from '../endless';
import { EndlessHud, TimeBar } from '../EndlessHud';
import { useT } from '@/lib/i18n';
import { sfx, haptic } from '@/lib/audio';
import { useNoesis } from '@/store/useNoesis';
import './trails.css';

/** The board: circles, the trail drawn so far, the wrong tap flashing. */
export function TrailBoard({
  dots,
  next,
  wrong,
  onTap,
}: {
  dots: Dot[];
  next: number;
  wrong: number | null;
  onTap: (i: number, ts: number) => void;
}) {
  const path = dots
    .slice(0, next)
    .map((d) => `${d.x},${d.y}`)
    .join(' ');
  return (
    <svg className="tr-board" viewBox={`0 0 ${BOARD_W} ${BOARD_H}`} role="group">
      <polyline points={path} className="tr-line" />
      {dots.map((d, i) => (
        <g
          key={`${d.label}-${i}`}
          className={`tr-dot ${i < next ? 'done' : ''} ${i === wrong ? 'wrong' : ''} ${i === 0 && next === 0 ? 'first' : ''}`}
          onPointerDown={(e) => {
            e.preventDefault();
            onTap(i, e.timeStamp);
          }}
        >
          <circle cx={d.x} cy={d.y} r={DOT_R + 2.2} className="tr-hit" />
          <circle cx={d.x} cy={d.y} r={DOT_R} />
          <text x={d.x} y={d.y} dy="0.35em">
            {d.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

interface Trail {
  part: Part;
  dots: Dot[];
  limitMs: number | null;
}

/**
 * Normal run: part A, a short pause, part B; scored by both completion times (wrong taps
 * cost the time to find the right circle, as in the paper test). Endless: trails one after
 * another, longer and faster; a wrong tap or a timeout costs a life.
 */
export default function Trails({ rng, level, endless, onComplete }: GameProps) {
  const t = useT();
  const haptics = useNoesis((s) => s.settings.haptics);
  const spec = TRAILS_LEVEL[level];
  const e = useEndless(1);
  const plan = useMemo<Trail[]>(
    () =>
      endless
        ? []
        : [
            { part: 'A', dots: layoutTrail(rng.fork('trail-a'), 'A', spec.a), limitMs: null },
            { part: 'B', dots: layoutTrail(rng.fork('trail-b'), 'B', spec.b), limitMs: null },
          ],
    [rng, spec, endless],
  );
  const endlessOne = (k: number, lv: number): Trail => {
    const s = endlessTrail(lv);
    return {
      part: s.part,
      dots: layoutTrail(rng.fork(`trail-e${k}`), s.part, s.n),
      limitMs: s.limitMs,
    };
  };
  const [k, setK] = useState(0);
  const [cur, setCur] = useState<Trail>(() => (endless ? endlessOne(0, 0) : (plan[0] as Trail)));
  const [next, setNext] = useState(0);
  const [wrong, setWrong] = useState<number | null>(null);
  const [between, setBetween] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const times = useRef<{ A: number; B: number }>({ A: NaN, B: NaN });
  const errors = useRef<{ A: number; B: number }>({ A: 0, B: 0 });
  const start = useRef(0);
  const actions = useRef<string[]>([]);
  const rts = useRef<number[]>([]);
  const last = useRef(0);
  const timer = useRef<number | null>(null);
  const done = useRef(false);
  const later = useTimers();

  useEffect(() => {
    setNext(0);
    stampOnset((ts) => {
      start.current = ts;
      last.current = ts;
    });
    if (cur.limitMs) timer.current = later(timeout, cur.limitMs);
    const id = window.setInterval(() => setElapsed(performance.now() - start.current), 100);
    return () => {
      clearInterval(id);
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k]);

  function finish() {
    if (done.current) return;
    done.current = true;
    if (endless) {
      onComplete(
        e.outcome([{ label: 'hl.errors', value: String(errors.current.A + errors.current.B) }]),
      );
      return;
    }
    const { A, B } = times.current;
    onComplete({
      raw: {
        reactionTimesMs: rts.current,
        accuracyRatio: (spec.a + spec.b) / (spec.a + spec.b + errors.current.A + errors.current.B),
        actionSequence: actions.current,
        falseAlarms: errors.current.A + errors.current.B,
      },
      items: [],
      measures: { 'trails.a': A, 'trails.b': B },
      highlights: [
        { label: 'hl.partA', value: fmtS(A) },
        { label: 'hl.partB', value: fmtS(B) },
        { label: 'hl.ratioBA', value: Number.isFinite(B / A) ? `${(B / A).toFixed(2)}×` : '—' },
        { label: 'hl.errors', value: String(errors.current.A + errors.current.B) },
      ],
    });
  }

  function advance(nextTrail: Trail) {
    setCur(nextTrail);
    setK(k + 1);
  }

  function timeout() {
    if (done.current) return;
    sfx.bad();
    if (haptics) haptic([20, 40, 20]);
    const lv = e.now().level;
    const over = e.miss(trailItem(lv), undefined, 'timeout');
    if (over) return later(finish, 500);
    advance(endlessOne(k + 1, lv));
  }

  function tap(i: number, ts: number) {
    if (between || done.current || i < next) return;
    const now = performance.now();
    actions.current.push(`${cur.part}:${cur.dots[i]?.label}`);
    if (i !== next) {
      errors.current[cur.part]++;
      setWrong(i);
      sfx.bad();
      if (haptics) haptic(25);
      later(() => setWrong((w) => (w === i ? null : w)), 260);
      if (endless && e.miss(trailItem(e.now().level), undefined, 'wrong')) {
        if (timer.current) clearTimeout(timer.current);
        later(finish, 500);
      }
      return;
    }
    rts.current.push(Math.round(now - last.current));
    last.current = now;
    sfx.tap();
    const n = next + 1;
    setNext(n);
    if (n < cur.dots.length) return;
    // Trail complete.
    if (timer.current) clearTimeout(timer.current);
    const secs = (ts > 0 && ts < 1e12 ? ts : now) - start.current;
    if (endless) {
      e.hit(trailItem(e.now().level), secs, `${cur.part}${cur.dots.length}`);
      sfx.levelUp();
      setBetween(true);
      later(() => {
        setBetween(false);
        advance(endlessOne(k + 1, e.now().level));
      }, 700);
      return;
    }
    times.current[cur.part] = secs / 1000;
    sfx.complete();
    if (cur.part === 'A') {
      setBetween(true);
      later(() => {
        setBetween(false);
        advance(plan[1] as Trail);
      }, 1600);
    } else later(finish, 400);
  }

  const target = cur.dots[next]?.label ?? '';

  return (
    <div className="game-body">
      {endless ? (
        <EndlessHud e={e} />
      ) : (
        <div className="game-hud">
          <span className={`chip ${cur.part === 'B' ? 'amber' : ''}`}>
            {t(cur.part === 'A' ? 'trails.partA' : 'trails.partB')}
          </span>
          <span className="chip num">{(elapsed / 1000).toFixed(1)} s</span>
          <span className="chip num">
            {next}/{cur.dots.length}
          </span>
        </div>
      )}
      {endless && cur.limitMs && !between && <TimeBar key={`tb${k}`} ms={cur.limitMs} />}
      {between ? (
        <div className="tr-between pop">
          <strong>{endless ? t('trails.nextTrail') : t('trails.nowB')}</strong>
          {!endless && <span className="small muted">{t('trails.nowBHint')}</span>}
        </div>
      ) : (
        <span className="small muted tr-next">
          {t('trails.find')}{' '}
          <strong className="num pop" key={target}>
            {target}
          </strong>
        </span>
      )}
      <TrailBoard dots={cur.dots} next={next} wrong={wrong} onTap={tap} />
    </div>
  );
}
