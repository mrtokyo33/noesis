import { useEffect, useMemo, useRef, useState } from 'react';
import {
  generateNBack,
  scoreNBack,
  LETTERS,
  STIMULUS_MS,
  SOA_MS,
  type NBackResponse,
} from './logic';
import { eventTime, fmtPct, stampOnset, useKeyDown } from '../common';
import type { GameProps } from '../types';
import { NBACK_N } from '../difficulty';
import { useT } from '@/lib/i18n';
import { useNoesis } from '@/store/useNoesis';
import { playLetterTone, sfx, speakLetter } from '@/lib/audio';
import { Kbd, Segments } from '@/components/ui';
import type { MeasureId } from '@/lib/psychometrics/norms';
import './nback.css';

type Fb = 'good' | 'bad' | 'miss' | null;

export default function NBack({ rng, mode, level, nbackLevel, onComplete }: GameProps) {
  const t = useT();
  const lang = useNoesis((s) => s.settings.lang);
  const audioMode = useNoesis((s) => s.settings.audioMode);
  const n = mode === 'daily' ? nbackLevel : NBACK_N[level];
  const trials = useMemo(() => generateNBack(rng, n), [rng, n]);

  const [idx, setIdx] = useState(-1);
  const [visible, setVisible] = useState(false);
  const [fb, setFb] = useState<{ pos: Fb; letter: Fb }>({ pos: null, letter: null });
  const responses = useRef<NBackResponse[]>(
    trials.map(() => ({ pos: false, letter: false, posRt: null, letterRt: null })),
  );
  const onsets = useRef<number[]>([]);
  const actions = useRef<string[]>([]);
  const idxRef = useRef(-1);
  const done = useRef(false);

  // Drift-corrected trial scheduler: onset_i = t0 + i·SOA.
  useEffect(() => {
    const timers: number[] = [];
    const t0 = performance.now() + 400;
    const schedule = (i: number) => {
      if (i >= trials.length) {
        finish();
        return;
      }
      const delay = Math.max(0, t0 + i * SOA_MS - performance.now());
      timers.push(
        window.setTimeout(() => {
          // Evaluate the trial that just ended (misses → amber hint).
          const prev = trials[i - 1];
          const r = responses.current[i - 1];
          if (prev && r && i - 1 >= n) {
            setFb({
              pos: prev.posTarget && !r.pos ? 'miss' : null,
              letter: prev.letterTarget && !r.letter ? 'miss' : null,
            });
          } else setFb({ pos: null, letter: null });
          idxRef.current = i;
          setIdx(i);
          setVisible(true);
          stampOnset((ts) => (onsets.current[i] = ts));
          const tr = trials[i];
          if (tr) {
            const L = LETTERS[tr.letter] as string;
            if (audioMode !== 'voice' || !speakLetter(L, lang)) playLetterTone(tr.letter);
          }
          timers.push(window.setTimeout(() => setVisible(false), STIMULUS_MS));
          schedule(i + 1);
        }, delay),
      );
    };
    schedule(0);
    return () => {
      timers.forEach(clearTimeout);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window)
        window.speechSynthesis.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trials]);

  function finish() {
    if (done.current) return;
    done.current = true;
    const s = scoreNBack(trials, responses.current, n);
    const measure = `nback.dprime.n${Math.min(4, Math.max(1, n))}` as MeasureId;
    onComplete({
      raw: {
        reactionTimesMs: s.rts,
        accuracyRatio: s.accuracy,
        actionSequence: actions.current,
        falseAlarms: s.falseAlarms,
      },
      items: [],
      measures: { [measure]: s.dMean },
      highlights: [
        { label: 'hl.dprime', value: s.dMean.toFixed(2) },
        { label: 'hl.accuracy', value: fmtPct(s.accuracy) },
        { label: 'hl.falseAlarms', value: String(s.falseAlarms) },
        ...(mode === 'daily' ? [{ label: 'hl.nextN', value: `N = ${s.nextLevel}` }] : []),
      ],
      meta: mode === 'daily' ? { nextLevel: s.nextLevel } : {},
    });
  }

  function respond(kind: 'pos' | 'letter', ts: number) {
    const i = idxRef.current;
    const tr = trials[i];
    const r = responses.current[i];
    if (!tr || !r || r[kind]) return;
    r[kind] = true;
    const rt = ts - (onsets.current[i] ?? ts);
    if (kind === 'pos') r.posRt = rt;
    else r.letterRt = rt;
    actions.current.push(`${i}:${kind === 'pos' ? 'P' : 'L'}`);
    if (i < n) return; // buffer trials are not scored
    const hit = kind === 'pos' ? tr.posTarget : tr.letterTarget;
    setFb((f) => ({ ...f, [kind]: hit ? 'good' : 'bad' }));
    if (hit) sfx.tap();
    else sfx.bad();
  }

  useKeyDown((e) => {
    const k = e.key.toLowerCase();
    if (k === 'a') respond('pos', eventTime(e));
    if (k === 'l') respond('letter', eventTime(e));
  });

  const cur = trials[idx];
  const scoredDone = Math.max(0, idx - n + 1);

  return (
    <div className="game-body">
      <div className="game-hud">
        <span className="chip slate">{t('nback.level', { n })}</span>
        <div style={{ width: 160 }}>
          <Segments total={10} done={Math.floor((scoredDone / (trials.length - n)) * 10)} />
        </div>
        <span className="chip num">
          {t('nback.trial', { i: Math.max(0, idx + 1), n: trials.length })}
        </span>
      </div>

      <div className="nb-grid" aria-label="grid">
        {Array.from({ length: 9 }, (_, c) => (
          <div
            key={c}
            className={`nb-cell ${visible && cur?.pos === c ? 'on' : ''} ${c === 4 ? 'center' : ''}`}
          >
            {c === 4 && <span className="nb-fix" />}
          </div>
        ))}
      </div>

      <p key={idx < n ? 'mem' : 'cmp'} className={`small nb-hint ${idx >= n ? 'cmp' : ''} rise`}>
        {idx < 0
          ? t('nback.audioHint')
          : idx < n
            ? t('nback.memorize', { k: n - idx })
            : t('nback.compare', { n })}
      </p>

      <div className="answer-row">
        <button
          type="button"
          className={`answer-btn ${fb.pos ?? ''}`}
          onPointerDown={(e) => respond('pos', eventTime(e))}
        >
          <span>{t('nback.position')}</span>
          <span className="tiny muted">{t('nback.posSub')}</span>
          <Kbd>A</Kbd>
        </button>
        <button
          type="button"
          className={`answer-btn ${fb.letter ?? ''}`}
          onPointerDown={(e) => respond('letter', eventTime(e))}
        >
          <span>{t('nback.sound')}</span>
          <span className="tiny muted">{t('nback.soundSub')}</span>
          <Kbd>L</Kbd>
        </button>
      </div>
    </div>
  );
}
