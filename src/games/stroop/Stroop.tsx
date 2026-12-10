import { useEffect, useMemo, useRef, useState } from 'react';
import { generateStroop, scoreStroop, type StroopColor, type StroopResponse } from './logic';
import { eventTime, fmtMs, fmtPct, stampOnset, useKeyDown, useTimers } from '../common';
import type { GameProps } from '../types';
import { useT } from '@/lib/i18n';
import { sfx, haptic } from '@/lib/audio';
import { useNoesis } from '@/store/useNoesis';
import { Icon } from '@/components/Icon';
import { Kbd, Segments } from '@/components/ui';
import './stroop.css';

const INKS = ['var(--ink-red)', 'var(--ink-green)', 'var(--ink-blue)'] as const;
const KEYS: Record<string, StroopColor> = {
  arrowleft: 0,
  '1': 0,
  arrowdown: 1,
  '2': 1,
  arrowright: 2,
  '3': 2,
};
const ITI_MS = 420;

export default function Stroop({ rng, variant, onComplete }: GameProps) {
  const t = useT();
  const haptics = useNoesis((s) => s.settings.haptics);
  const windowMs = variant === 'fast' ? 1875 : 2500;
  const trials = useMemo(() => generateStroop(rng, 30), [rng]);
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<'iti' | 'stim'>('iti');
  const [flash, setFlash] = useState<'good' | 'bad' | 'slow' | null>(null);
  const [combo, setCombo] = useState(0);
  const responses = useRef<StroopResponse[]>([]);
  const onset = useRef(0);
  const deadline = useRef<number | null>(null);
  const answered = useRef(false);
  const later = useTimers();

  // Trial lifecycle: ITI fixation → stimulus (until response or timeout).
  useEffect(() => {
    if (i >= trials.length) return;
    answered.current = false;
    setPhase('iti');
    const id = later(() => {
      setPhase('stim');
      stampOnset((ts) => (onset.current = ts));
      deadline.current = later(() => answer(null, performance.now()), windowMs);
    }, ITI_MS);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);

  function answer(choice: StroopColor | null, ts: number) {
    if (phase !== 'stim' && choice !== null) return;
    if (answered.current) return;
    answered.current = true;
    if (deadline.current) clearTimeout(deadline.current);
    const tr = trials[i];
    if (!tr) return;
    const rt = choice === null ? null : ts - onset.current;
    responses.current[i] = { choice, rt };
    const ok = choice === tr.answer;
    if (ok) {
      setCombo((c) => {
        const n = c + 1;
        if (n >= 3) sfx.combo(n);
        else sfx.tap();
        return n;
      });
    } else {
      setCombo(0);
      sfx.bad();
      if (haptics) haptic(30);
    }
    setFlash(choice === null ? 'slow' : ok ? 'good' : 'bad');
    later(() => setFlash(null), 160);
    if (i + 1 >= trials.length) later(finish, 200);
    else setI(i + 1);
  }

  function finish() {
    const s = scoreStroop(trials, responses.current);
    onComplete({
      raw: {
        reactionTimesMs: s.rts,
        accuracyRatio: s.accuracy,
        actionSequence: responses.current.map((r) =>
          r?.choice === null || !r ? '-' : String(r.choice),
        ),
        falseAlarms: s.anticipations,
      },
      items: [],
      // RT-based evidence only counts when responding is above chance-ish accuracy:
      // fast guessing must never be rewarded (speed–accuracy trade-off).
      measures: {
        'stroop.accuracy': s.accuracy,
        ...(s.accuracy >= 0.6 && Number.isFinite(s.switchCost)
          ? { 'stroop.switchCost': s.switchCost }
          : {}),
        ...(s.accuracy >= 0.6 && Number.isFinite(s.medianRt)
          ? { 'stroop.ies': s.medianRt / s.accuracy }
          : {}),
      },
      highlights: [
        { label: 'hl.switchCost', value: fmtMs(s.switchCost) },
        { label: 'hl.interference', value: fmtMs(s.interference) },
        { label: 'hl.accuracy', value: fmtPct(s.accuracy) },
        { label: 'hl.bestCombo', value: `×${s.bestCombo}` },
      ],
    });
  }

  useKeyDown((e) => {
    const c = KEYS[e.key.toLowerCase()];
    if (c !== undefined) {
      e.preventDefault();
      answer(c, eventTime(e));
    }
  });

  const tr = trials[Math.min(i, trials.length - 1)];
  if (!tr) return null;
  const isInk = tr.rule === 'ink';

  return (
    <div className="game-body">
      <div className="game-hud">
        <span
          className={`chip ${combo >= 3 ? 'sage' : ''}`}
          style={{ opacity: combo >= 3 ? 1 : 0.5 }}
        >
          {t('stroop.combo', { n: combo })}
        </span>
        <div style={{ width: 160 }}>
          <Segments total={10} done={Math.floor((i / trials.length) * 10)} />
        </div>
        <span className="chip num">
          {i + 1}/{trials.length}
        </span>
      </div>

      <div
        className={`st-card ${phase === 'stim' ? (isInk ? 'rule-ink' : 'rule-word') : ''} ${flash === 'good' ? 'flash-good' : flash ? 'flash-bad' : ''}`}
      >
        {phase === 'stim' ? (
          <>
            <span className={`st-cue ${isInk ? 'ink' : 'word'}`}>
              <Icon name={isInk ? 'eye' : 'keyboard'} size={16} />
              {isInk ? t('stroop.ink') : t('stroop.word')}
            </span>
            <span className="st-word" style={{ color: INKS[tr.ink] }}>
              {t(`stroop.c${tr.word}`)}
            </span>
          </>
        ) : (
          <span className="st-fix">+</span>
        )}
        {flash === 'slow' && <span className="st-slow">{t('stroop.slow')}</span>}
      </div>

      <div className="answer-row">
        {([0, 1, 2] as StroopColor[]).map((c) => (
          <button
            key={c}
            type="button"
            className="answer-btn"
            onPointerDown={(e) => answer(c, eventTime(e))}
          >
            <span className="st-swatch" style={{ background: INKS[c] }} />
            <span className="small">{t(`stroop.c${c}`)}</span>
            <Kbd>{['←', '↓', '→'][c]}</Kbd>
          </button>
        ))}
      </div>
    </div>
  );
}
