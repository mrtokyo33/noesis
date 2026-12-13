import { useEffect, useRef, useState } from 'react';
import {
  CORSI_BLOCKS,
  CORSI_LEVEL,
  corsiItem,
  corsiNext,
  corsiSpan,
  endlessCorsiLength,
  makeSequence,
} from './logic';
import { useTimers } from '../common';
import type { GameProps } from '../types';
import type { ItemResponse } from '@/lib/psychometrics/irt';
import { useEndless } from '../endless';
import { EndlessHud } from '../EndlessHud';
import { useT } from '@/lib/i18n';
import { sfx, haptic } from '@/lib/audio';
import { useNoesis } from '@/store/useNoesis';
import './corsi.css';

type Phase = 'wait' | 'show' | 'input' | 'good' | 'bad';

/** The nine-block board; `lit` glows, `marks` show the taps so far. */
export function CorsiBoard({
  lit,
  tapped,
  wrong,
  onTap,
  disabled,
}: {
  lit: number | null;
  tapped?: number | null;
  wrong?: number | null;
  onTap?: (b: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className={`cs-board ${disabled ? 'locked' : ''}`}>
      {CORSI_BLOCKS.map(([x, y], b) => (
        <button
          key={b}
          type="button"
          className={`cs-block ${lit === b ? 'lit' : ''} ${tapped === b ? 'tap' : ''} ${wrong === b ? 'wrong' : ''}`}
          style={{ left: `${x}%`, top: `${(y / 80) * 100}%` }}
          onPointerDown={(e) => {
            e.preventDefault();
            if (!disabled) onTap?.(b);
          }}
          aria-label={`${b + 1}`}
        />
      ))}
    </div>
  );
}

/**
 * Normal run: the standard procedure (two sequences per length, stop when both fail),
 * forward or backward by level. Endless: one sequence per level, one block longer each
 * time; a mistake costs a life and repeats the length.
 */
export default function Corsi({ rng, level, endless, onComplete }: GameProps) {
  const t = useT();
  const haptics = useNoesis((s) => s.settings.haptics);
  const spec = endless ? CORSI_LEVEL.medium : CORSI_LEVEL[level];
  const e = useEndless(1);
  const [k, setK] = useState(0);
  const [length, setLength] = useState(endless ? endlessCorsiLength(0) : spec.start);
  const [seq, setSeq] = useState<number[]>(() =>
    makeSequence(rng.fork('corsi-0'), endless ? endlessCorsiLength(0) : spec.start),
  );
  const [phase, setPhase] = useState<Phase>('wait');
  const [lit, setLit] = useState<number | null>(null);
  const [tapped, setTapped] = useState<number | null>(null);
  const [wrong, setWrong] = useState<number | null>(null);
  const [count, setCount] = useState(0);
  const taps = useRef<number[]>([]);
  const results = useRef<{ length: number; ok: boolean }[]>([]);
  const items = useRef<ItemResponse[]>([]);
  const rts = useRef<number[]>([]);
  const actions = useRef<string[]>([]);
  const lastTap = useRef(0);
  const done = useRef(false);
  const later = useTimers();

  // Show the sequence, then hand over.
  useEffect(() => {
    taps.current = [];
    setCount(0);
    setPhase('wait');
    const step = spec.onMs + spec.gapMs;
    later(() => {
      setPhase('show');
      seq.forEach((b, j) => {
        later(() => {
          setLit(b);
          sfx.tick();
        }, j * step);
        later(() => setLit(null), j * step + spec.onMs);
      });
      later(() => {
        setPhase('input');
        lastTap.current = performance.now();
      }, seq.length * step);
    }, 650);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k]);

  function finish() {
    if (done.current) return;
    done.current = true;
    if (endless) {
      const best = results.current.filter((x) => x.ok).reduce((m, x) => Math.max(m, x.length), 0);
      onComplete(e.outcome([{ label: 'hl.span', value: String(best) }]));
      return;
    }
    const { span, total } = corsiSpan(results.current);
    const right = results.current.filter((x) => x.ok).length;
    onComplete({
      raw: {
        reactionTimesMs: rts.current,
        accuracyRatio: right / Math.max(1, results.current.length),
        actionSequence: actions.current,
        falseAlarms: results.current.length - right,
      },
      items: items.current,
      measures: {},
      highlights: [
        { label: 'hl.span', value: String(span) },
        { label: 'hl.corsiTotal', value: String(total) },
        { label: 'hl.sequences', value: `${right}/${results.current.length}` },
      ],
    });
  }

  function settle(ok: boolean) {
    results.current.push({ length, ok });
    actions.current.push(`${seq.join('')}:${taps.current.join('')}`);
    const item = corsiItem(length, spec.shift);
    items.current.push({ item, score: ok ? 1 : 0 });
    let over = false;
    if (endless) {
      if (ok) e.hit(item, undefined, String(length));
      else over = e.miss(item, undefined, String(length));
    }
    if (ok) sfx.levelUp();
    else {
      sfx.bad();
      if (haptics) haptic([20, 40, 20]);
    }
    setPhase(ok ? 'good' : 'bad');
    later(
      () => {
        setWrong(null);
        setTapped(null);
        if (over) return finish();
        const next = endless
          ? { length: endlessCorsiLength(e.now().level) }
          : corsiNext(results.current, spec.start);
        if (!next) return finish();
        setLength(next.length);
        setSeq(makeSequence(rng.fork(`corsi-${k + 1}`), next.length));
        setK(k + 1);
      },
      ok ? 700 : 1100,
    );
  }

  function tap(b: number) {
    if (phase !== 'input') return;
    const now = performance.now();
    rts.current.push(Math.round(now - lastTap.current));
    lastTap.current = now;
    const at = taps.current.length;
    const want = spec.backward ? seq[seq.length - 1 - at] : seq[at];
    taps.current.push(b);
    setCount(taps.current.length);
    setTapped(b);
    later(() => setTapped((x) => (x === b ? null : x)), 220);
    if (b !== want) {
      setWrong(b);
      return settle(false);
    }
    sfx.tap();
    if (taps.current.length === seq.length) settle(true);
  }

  const label =
    phase === 'wait' || phase === 'show'
      ? t('corsi.watch')
      : phase === 'input'
        ? t(spec.backward ? 'corsi.yourTurnBack' : 'corsi.yourTurn')
        : phase === 'good'
          ? t('corsi.right')
          : t('corsi.wrong');

  return (
    <div className="game-body">
      {endless ? (
        <EndlessHud e={e} />
      ) : (
        <div className="game-hud">
          <span className="chip num">{t('corsi.length', { n: length })}</span>
          {spec.backward && <span className="chip amber">{t('corsi.backward')}</span>}
          <span className="chip num">
            {count}/{seq.length}
          </span>
        </div>
      )}
      <span className={`cs-label ${phase}`} key={`${k}-${phase}`}>
        {label}
      </span>
      <CorsiBoard
        lit={lit}
        tapped={tapped}
        wrong={wrong}
        onTap={tap}
        disabled={phase !== 'input'}
      />
      <div className="cs-dots" aria-hidden="true">
        {seq.map((_, j) => (
          <i key={j} className={j < count ? 'on' : ''} />
        ))}
      </div>
    </div>
  );
}
