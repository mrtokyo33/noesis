import { useEffect, useMemo, useRef, useState } from 'react';
import {
  endlessWindow,
  generateStroop,
  scoreStroop,
  STROOP_ENDLESS,
  type StroopColor,
  type StroopResponse,
} from './logic';
import { eventTime, fmtMs, fmtPct, stampOnset, useKeyDown, useTimers } from '../common';
import type { GameProps } from '../types';
import { STROOP_WINDOW_MS } from '../difficulty';
import { useT } from '@/lib/i18n';
import { sfx, haptic } from '@/lib/audio';
import { useNoesis } from '@/store/useNoesis';
import { Kbd, Segments } from '@/components/ui';
import { stairItem, useEndless } from '../endless';
import { EndlessHud } from '../EndlessHud';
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
/** Fixation between cards; the next card's rule is already shown (pre-cue). */
const ITI_MS = 500;

export default function Stroop({ rng, level, endless, onComplete }: GameProps) {
  const t = useT();
  const haptics = useNoesis((s) => s.settings.haptics);
  const e = useEndless(STROOP_ENDLESS.perLevel);
  const windowMs = endless ? endlessWindow(e.level) : STROOP_WINDOW_MS[level];
  const trials = useMemo(() => generateStroop(rng, endless ? 800 : 30), [rng, endless]);
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<'iti' | 'stim'>('iti');
  const [flash, setFlash] = useState<'good' | 'bad' | 'slow' | null>(null);
  const [combo, setCombo] = useState(0);
  const [press, setPress] = useState<{ c: StroopColor; ok: boolean } | null>(null);
  const [reveal, setReveal] = useState<StroopColor | null>(null);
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
    let over = false;
    if (endless) {
      const item = stairItem(e.level, STROOP_ENDLESS);
      const act = choice === null ? '-' : String(choice);
      if (ok) {
        if (e.hit(item, rt ?? undefined, act)) sfx.levelUp();
      } else over = e.miss(item, rt ?? undefined, act);
    }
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
    setPress(choice === null ? null : { c: choice, ok });
    // After a mistake, briefly outline the right answer during the pause.
    setReveal(ok ? null : tr.answer);
    later(() => setFlash(null), 160);
    later(() => {
      setPress(null);
      setReveal(null);
    }, ITI_MS - 60);
    if (over || i + 1 >= trials.length) later(finish, over ? 450 : 200);
    else {
      setPhase('iti');
      setI(i + 1);
    }
  }

  function finish() {
    if (endless) {
      const done = trials.slice(0, responses.current.length);
      const s = scoreStroop(done, responses.current);
      onComplete(
        e.outcome([
          { label: 'hl.switchCost', value: fmtMs(s.switchCost) },
          { label: 'hl.bestCombo', value: `×${s.bestCombo}` },
        ]),
      );
      return;
    }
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
  const stim = phase === 'stim';

  return (
    <div className="game-body">
      {endless ? (
        <EndlessHud e={e} />
      ) : (
        <div className="game-hud">
          <span
            key={combo >= 3 ? combo : 'c'}
            className={`chip ${combo >= 3 ? 'sage pop' : ''}`}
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
      )}

      <div
        className={`st-card ${isInk ? 'rule-ink' : 'rule-word'} ${stim ? 'on' : ''} ${flash === 'good' ? 'flash-good' : flash ? 'flash-bad' : ''}`}
      >
        {stim ? (
          <span className="st-word" style={{ color: INKS[tr.ink] }}>
            {t(`stroop.c${tr.word}`)}
          </span>
        ) : (
          <span className="st-fix">+</span>
        )}
        {stim && (
          <span
            key={i}
            className="st-timer"
            style={{ '--dur': `${windowMs}ms` } as React.CSSProperties}
          />
        )}
        {flash === 'slow' && <span className="st-slow">{t('stroop.slow')}</span>}
      </div>

      <div className="answer-row">
        {([0, 1, 2] as StroopColor[]).map((c) => (
          <button
            key={c}
            type="button"
            className={`answer-btn st-answer ${press?.c === c ? (press.ok ? 'good' : 'bad') : ''} ${reveal === c ? 'st-reveal' : ''}`}
            style={{ '--ink': INKS[c] } as React.CSSProperties}
            onPointerDown={(e) => answer(c, eventTime(e))}
          >
            <span className="st-swatch" />
            <span className="small">{t(`stroop.c${c}`)}</span>
            <Kbd>{['←', '↓', '→'][c]}</Kbd>
          </button>
        ))}
      </div>
    </div>
  );
}
