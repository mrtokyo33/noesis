import { useEffect, useMemo, useRef, useState } from 'react';
import { generateSchulte } from './logic';
import { eventTime, fmtMs, fmtS, stampOnset, useTimers } from '../common';
import type { GameProps } from '../types';
import { useT } from '@/lib/i18n';
import { sfx, haptic } from '@/lib/audio';
import { useNoesis } from '@/store/useNoesis';
import { mean } from '@/lib/psychometrics/normal';
import './schulte.css';

export default function Schulte({ rng, variant, onComplete }: GameProps) {
  const t = useT();
  const haptics = useNoesis((s) => s.settings.haptics);
  const size = variant === '6x6' ? 6 : 5;
  const total = size * size;
  const cells = useMemo(() => generateSchulte(rng, size), [rng, size]);
  const [next, setNext] = useState(1);
  const [wrong, setWrong] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const start = useRef(0);
  const last = useRef(0);
  const intervals = useRef<number[]>([]);
  const errors = useRef(0);
  const seq = useRef<string[]>([]);
  const later = useTimers();

  useEffect(() => {
    stampOnset((ts) => {
      start.current = ts;
      last.current = ts;
    });
    const id = setInterval(() => setElapsed(performance.now() - start.current), 100);
    return () => clearInterval(id);
  }, []);

  function tap(value: number, ts: number) {
    if (next > total) return;
    seq.current.push(String(value));
    if (value !== next) {
      errors.current++;
      setWrong(value);
      sfx.bad();
      if (haptics) haptic(25);
      later(() => setWrong(null), 200);
      return;
    }
    intervals.current.push(ts - last.current);
    last.current = ts;
    sfx.tap();
    if (value === total) {
      const secs = (ts - start.current) / 1000;
      const effective = secs + 1.5 * errors.current; // error penalty
      setNext(total + 1);
      onComplete({
        raw: {
          reactionTimesMs: intervals.current,
          accuracyRatio: total / (total + errors.current),
          actionSequence: seq.current,
          falseAlarms: errors.current,
        },
        items: [],
        measures: { [size === 6 ? 'schulte.time.6' : 'schulte.time']: effective },
        highlights: [
          { label: 'hl.time', value: fmtS(secs) },
          { label: 'hl.errors', value: String(errors.current) },
          { label: 'hl.scan', value: fmtMs(mean(intervals.current)) },
        ],
      });
    } else setNext(value + 1);
  }

  return (
    <div className="game-body">
      <div className="game-hud">
        <span className="chip">
          <span className="muted">{t('schulte.find')}</span>
          <strong key={next} className="num pop" style={{ fontSize: 15 }}>
            {Math.min(next, total)}
          </strong>
        </span>
        <span className="tiny dim">{t('schulte.center')}</span>
        <span className="chip num">{(elapsed / 1000).toFixed(1)} s</span>
      </div>

      <div className="sc-grid" style={{ gridTemplateColumns: `repeat(${size}, 1fr)` }}>
        {cells.map((c) => (
          <button
            key={c.value}
            type="button"
            className={`sc-cell ${c.value < next ? 'found' : ''} ${wrong === c.value ? 'bad shake' : ''}`}
            onPointerDown={(e) => tap(c.value, eventTime(e))}
          >
            <span style={{ transform: `rotate(${c.rot}deg) scale(${c.scale})` }}>{c.value}</span>
          </button>
        ))}
        <span
          className="sc-anchor"
          aria-hidden="true"
          style={{ width: `calc((100% - 12px) / ${size} * 0.86)` }}
        />
      </div>
    </div>
  );
}
