import { useEffect, useMemo, useRef, useState } from 'react';
import {
  endlessRotationPair,
  endlessRotationSpec,
  generateRotation,
  matMul,
  mirror,
  renderFaces,
  type M3,
  type RotationPair,
  type V3,
} from './logic';
import { useEndless } from '../endless';
import { EndlessHud, TimeBar } from '../EndlessHud';
import { eventTime, fmtMs, stampOnset, useKeyDown, useTimers } from '../common';
import type { GameProps } from '../types';
import { ROTATION } from '../difficulty';
import type { ItemResponse } from '@/lib/psychometrics/irt';
import { useT } from '@/lib/i18n';
import { sfx, haptic } from '@/lib/audio';
import { useNoesis } from '@/store/useNoesis';
import { Kbd, Segments } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { mean, slope } from '@/lib/psychometrics/normal';
import './rotation.css';

const MIN_DELIBERATE_MS = 400; // faster than this cannot include a mental rotation
const PENALTY_MS = 1600;

export function Polycube({
  cubes,
  transform,
  px = 180,
}: {
  cubes: V3[];
  transform: M3;
  px?: number;
}) {
  const faces = useMemo(() => renderFaces(cubes, transform, 20), [cubes, transform]);
  const xs = faces.flatMap((f) => f.points.map((p) => p[0]));
  const ys = faces.flatMap((f) => f.points.map((p) => p[1]));
  const pad = 8;
  const minX = Math.min(...xs) - pad,
    maxX = Math.max(...xs) + pad;
  const minY = Math.min(...ys) - pad,
    maxY = Math.max(...ys) + pad;
  const span = Math.max(maxX - minX, maxY - minY);
  const cx = (minX + maxX) / 2,
    cy = (minY + maxY) / 2;
  return (
    <svg
      viewBox={`${cx - span / 2} ${cy - span / 2} ${span} ${span}`}
      width={px}
      height={px}
      aria-hidden="true"
    >
      {faces.map((f, i) => {
        const s = f.shade;
        const fill = `rgb(${Math.round(30 + 120 * s)}, ${Math.round(34 + 138 * s)}, ${Math.round(40 + 158 * s)})`;
        return (
          <polygon
            key={i}
            points={f.points.map((p) => p.join(',')).join(' ')}
            fill={fill}
            stroke="rgba(18,19,22,0.85)"
            strokeWidth={1.1}
            strokeLinejoin="round"
          />
        );
      })}
    </svg>
  );
}

type Timed = RotationPair & { limitMs: number | null };
const endlessPair = (rng: GameProps['rng'], i: number, level: number): Timed => ({
  ...endlessRotationPair(rng, i, level),
  limitMs: endlessRotationSpec(level).limitMs,
});

export default function Rotation({ rng, level, endless, onComplete }: GameProps) {
  const t = useT();
  const haptics = useNoesis((s) => s.settings.haptics);
  const spec = ROTATION[level];
  const e = useEndless(2);
  const fixed = useMemo<Timed[]>(
    () =>
      endless
        ? []
        : generateRotation(rng, spec.pairs, spec.cubes ?? undefined, spec.angles ?? undefined).map(
            (p) => ({ ...p, limitMs: null }),
          ),
    [rng, spec, endless],
  );
  // Endless pairs are drawn one at a time, at the level reached so far.
  const [chain, setChain] = useState<Timed[]>(() => (endless ? [endlessPair(rng, 0, 0)] : []));
  const pairs = endless ? chain : fixed;
  const [timedOut, setTimedOut] = useState(false);
  const [i, setI] = useState(0);
  const [locked, setLocked] = useState(false);
  const [flash, setFlash] = useState<'good' | 'bad' | null>(null);
  const [tooFast, setTooFast] = useState(false);
  const onset = useRef(0);
  const items = useRef<ItemResponse[]>([]);
  const rts = useRef<{ rt: number; angle: number; ok: boolean }[]>([]);
  const actions = useRef<string[]>([]);
  const busy = useRef(false);
  const later = useTimers();
  const p = pairs[i];

  const views = useMemo(() => {
    if (!p) return null;
    return {
      left: { cubes: p.shape, transform: p.baseView },
      right: {
        cubes: p.mirrored ? mirror(p.shape) : p.shape,
        transform: matMul(p.rotation, p.baseView),
      },
    };
  }, [p]);

  const timer = useRef<number | null>(null);
  useEffect(() => {
    busy.current = false;
    stampOnset((ts) => (onset.current = ts));
    const limit = pairs[i]?.limitMs;
    if (limit) timer.current = later(() => respond(null, performance.now()), limit);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);

  /** `saysMirror` null: the time ran out (endless). */
  function respond(saysMirror: boolean | null, ts: number) {
    if (!p || busy.current || locked) return;
    busy.current = true;
    if (timer.current) clearTimeout(timer.current);
    const rt = ts - onset.current;
    const correct = saysMirror === p.mirrored;
    const deliberate = rt >= MIN_DELIBERATE_MS;
    const ok = correct && deliberate;
    const act = `${i}:${saysMirror === null ? '-' : saysMirror ? 'M' : 'S'}:${Math.round(rt)}`;
    items.current.push({ item: p.item, score: ok ? 1 : 0 });
    rts.current.push({ rt, angle: p.angle, ok });
    actions.current.push(act);
    let over = false;
    if (endless) {
      if (ok) {
        if (e.hit(p.item, rt, act)) sfx.levelUp();
      } else over = e.miss(p.item, rt, act);
    }
    setFlash(ok ? 'good' : 'bad');
    setTooFast(correct && !deliberate);
    setTimedOut(saysMirror === null);
    const next = () => {
      setFlash(null);
      setLocked(false);
      if (over) finish();
      else if (endless) {
        setChain((c) => [...c, endlessPair(rng, i + 1, e.now().level)]);
        setI(i + 1);
      } else if (i + 1 < pairs.length) setI(i + 1);
      else finish();
    };
    if (ok) {
      sfx.good();
      later(next, 320);
    } else {
      sfx.bad();
      if (haptics) haptic([20, 40, 20]);
      setLocked(true); // severe time penalty for trial-and-error clicking
      later(next, endless ? 1100 : PENALTY_MS);
    }
  }

  function finish() {
    if (endless) {
      const good = rts.current.filter((r) => r.ok);
      onComplete(e.outcome([{ label: 'hl.meanRt', value: fmtMs(mean(good.map((r) => r.rt))) }]));
      return;
    }
    const good = rts.current.filter((r) => r.ok);
    const accuracy = good.length / pairs.length;
    const rate =
      good.length >= 3
        ? slope(
            good.map((r) => r.angle),
            good.map((r) => r.rt),
          )
        : NaN;
    onComplete({
      raw: {
        reactionTimesMs: rts.current.map((r) => r.rt),
        accuracyRatio: accuracy,
        actionSequence: actions.current,
        falseAlarms: rts.current.filter((r) => r.rt < MIN_DELIBERATE_MS).length,
      },
      items: items.current,
      // Speed only counts once accuracy is clearly above the 50 % guessing floor.
      measures: accuracy >= 0.75 ? { 'rotation.rt': mean(good.map((r) => r.rt)) } : {},
      highlights: [
        { label: 'hl.accuracy', value: `${good.length}/${pairs.length}` },
        { label: 'hl.meanRt', value: fmtMs(mean(good.map((r) => r.rt))) },
        {
          label: 'hl.slope',
          value: Number.isFinite(rate) && rate > 0 ? `${rate.toFixed(1)} ms/°` : '—',
        },
      ],
    });
  }

  useKeyDown((e) => {
    const k = e.key.toLowerCase();
    if (k === 'f' || k === 'arrowleft') respond(false, eventTime(e));
    if (k === 'j' || k === 'arrowright') respond(true, eventTime(e));
  });

  if (!p || !views) return null;

  return (
    <div className="game-body">
      {endless ? (
        <EndlessHud e={e} />
      ) : (
        <div className="game-hud">
          <span className="chip num">{t('rot.pair', { i: i + 1, n: pairs.length })}</span>
          <div style={{ width: 160 }}>
            <Segments total={pairs.length} done={i} current={i} />
          </div>
          <span className="chip num">{p.angle}°</span>
        </div>
      )}
      {endless && p.limitMs && !locked && <TimeBar key={`tb${i}`} ms={p.limitMs} />}

      <div
        className={`rt-stage ${flash === 'good' ? 'flash-good' : flash === 'bad' ? 'flash-bad' : ''}`}
        key={i}
      >
        <div className="rt-fig pop">
          <Polycube {...views.left} />
          <span className="rt-label">{t('rot.original')}</span>
        </div>
        <div className="rt-sep" />
        <div className="rt-fig pop" style={{ animationDelay: '40ms' }}>
          <Polycube {...views.right} />
          <span className="rt-label">{t('rot.rotated')}</span>
        </div>
        {flash === 'good' && (
          <span className="rt-ok pop">
            <Icon name="check" size={18} />
          </span>
        )}
        {locked && (
          <div className="rt-penalty">
            <Icon name="x" size={22} />
            <span>
              {t(
                timedOut
                  ? 'rot.timeout'
                  : tooFast
                    ? 'rot.tooFast'
                    : p.mirrored
                      ? 'rot.wasMirror'
                      : 'rot.wasSame',
              )}
            </span>
            {!endless && (
              <span className="tiny" style={{ opacity: 0.8 }}>
                {t('rot.penalty')}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="answer-row">
        <button
          type="button"
          className="answer-btn"
          disabled={locked}
          onPointerDown={(e) => respond(false, eventTime(e))}
        >
          <span>{t('rot.same')}</span>
          <Kbd>F</Kbd>
        </button>
        <button
          type="button"
          className="answer-btn"
          disabled={locked}
          onPointerDown={(e) => respond(true, eventTime(e))}
        >
          <span>{t('rot.mirror')}</span>
          <Kbd>J</Kbd>
        </button>
      </div>
    </div>
  );
}
