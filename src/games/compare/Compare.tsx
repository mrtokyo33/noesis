import { useEffect, useMemo, useRef, useState } from 'react';
import {
  COMPARE_ENDLESS,
  COMPARE_WINDOW_MS,
  compareItem,
  endlessCompareTier,
  endlessCompareWindow,
  endlessMinShare,
  generateCompare,
  makeTrial,
  numText,
  scoreCompare,
  type CompareTrial,
  type NumVal,
} from './logic';
import { eventTime, fmtMs, fmtPct, stampOnset, useKeyDown, useTimers } from '../common';
import type { GameProps } from '../types';
import { useEndless } from '../endless';
import { EndlessHud, TimeBar } from '../EndlessHud';
import { useT } from '@/lib/i18n';
import { sfx, haptic } from '@/lib/audio';
import { useNoesis } from '@/store/useNoesis';
import { Kbd, Segments } from '@/components/ui';

function CueArrow({ up }: { up: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d={up ? 'M8 13V3M3.5 7.5 8 3l4.5 4.5' : 'M8 3v10M3.5 8.5 8 13l4.5-4.5'}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
import './compare.css';

const ITI_MS = 350;

export function NumCard({ v, lang }: { v: NumVal; lang: string }) {
  if (v.kind === 'frac')
    return (
      <span className="cp-frac num">
        <span>{v.num}</span>
        <i />
        <span>{v.den}</span>
      </span>
    );
  return <span className="cp-int num">{numText(v, lang)}</span>;
}

/** "0,37 < 0,4": the two numbers of the trial in increasing order. */
function orderLine(tr: CompareTrial, lang: string): string {
  const [lo, hi] = tr.left.value < tr.right.value ? [tr.left, tr.right] : [tr.right, tr.left];
  return `${numText(lo, lang)} < ${numText(hi, lang)}`;
}

/**
 * Normal run: 30 comparisons (5 s each), scored by inverse efficiency (median correct RT /
 * accuracy). Endless: the numbers get harder (close values, fractions, decimals), the
 * window shrinks and the cue may ask for the smaller one; a mistake or a timeout costs a life.
 */
export default function Compare({ rng, level, endless, onComplete }: GameProps) {
  const t = useT();
  const lang = useNoesis((s) => s.settings.lang);
  const haptics = useNoesis((s) => s.settings.haptics);
  const e = useEndless(COMPARE_ENDLESS.perLevel);
  const fixed = useMemo(() => (endless ? [] : generateCompare(rng, level)), [rng, level, endless]);
  const endlessTrial = (k: number, lv: number) =>
    makeTrial(rng.fork(`compare-e${k}`), endlessCompareTier(lv), endlessMinShare(lv));
  const [chain, setChain] = useState<CompareTrial[]>(() => (endless ? [endlessTrial(0, 0)] : []));
  const trials = endless ? chain : fixed;
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<'iti' | 'stim'>('iti');
  const [press, setPress] = useState<{ side: 0 | 1 | null; ok: boolean } | null>(null);
  const [windowMs, setWindowMs] = useState(endless ? endlessCompareWindow(0) : COMPARE_WINDOW_MS);
  const responses = useRef<{ ok: boolean; rt: number | null }[]>([]);
  const actions = useRef<string[]>([]);
  const onset = useRef(0);
  const deadline = useRef<number | null>(null);
  const answered = useRef(false);
  const done = useRef(false);
  const later = useTimers();
  const tr = trials[i];

  useEffect(() => {
    if (!trials[i]) return;
    setPhase('iti');
    const id = later(() => {
      // Answers open only once the numbers are on screen (never on the previous pair's frame).
      answered.current = false;
      setPhase('stim');
      stampOnset((ts) => (onset.current = ts));
      deadline.current = later(() => answer(null, performance.now()), windowMs);
    }, ITI_MS);
    return () => {
      clearTimeout(id);
      if (deadline.current) clearTimeout(deadline.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);

  function answer(side: 0 | 1 | null, ts: number) {
    if (!tr || answered.current || done.current) return;
    if (side !== null && phase !== 'stim') return;
    answered.current = true;
    if (deadline.current) clearTimeout(deadline.current);
    const rt = side === null ? null : ts - onset.current;
    const ok = side === tr.answer && rt !== null;
    responses.current.push({ ok, rt });
    actions.current.push(`${i}:${side ?? '-'}:${rt === null ? '' : Math.round(rt)}`);
    setPress({ side, ok });
    let over = false;
    if (ok) sfx.tap();
    else {
      sfx.bad();
      if (haptics) haptic(30);
    }
    if (endless) {
      const item = compareItem(tr.tier, windowMs);
      if (ok) {
        if (e.hit(item, rt ?? undefined, String(side))) sfx.levelUp();
      } else over = e.miss(item, rt ?? undefined, String(side ?? '-'));
    }
    later(
      () => {
        setPress(null);
        // Hide the numbers in the same render that moves to the next pair.
        setPhase('iti');
        if (over) return finish();
        if (endless) {
          const lv = e.now().level;
          setChain((c) => [...c, endlessTrial(i + 1, lv)]);
          setWindowMs(endlessCompareWindow(lv));
          setI(i + 1);
        } else if (i + 1 < trials.length) setI(i + 1);
        else finish();
      },
      // A mistake stays up long enough to read why.
      ok ? 160 : 1100,
    );
  }

  function finish() {
    if (done.current) return;
    done.current = true;
    const s = scoreCompare(responses.current, responses.current.length || 1);
    if (endless) {
      onComplete(e.outcome([{ label: 'hl.medianRt', value: fmtMs(s.medianRt) }]));
      return;
    }
    const fracs = trials
      .map((x, k) => ({ x, r: responses.current[k] }))
      .filter((p) => p.x.left.kind !== 'int');
    const fracAcc = fracs.length ? fracs.filter((p) => p.r?.ok).length / fracs.length : NaN;
    onComplete({
      raw: {
        reactionTimesMs: s.rts,
        accuracyRatio: s.accuracy,
        actionSequence: actions.current,
        falseAlarms: s.anticipations,
      },
      items: [],
      // RT only counts when answers are clearly above the 50 % guessing floor.
      measures: s.accuracy >= 0.65 && Number.isFinite(s.ies) ? { 'compare.ies': s.ies } : {},
      highlights: [
        { label: 'hl.accuracy', value: fmtPct(s.accuracy) },
        { label: 'hl.medianRt', value: fmtMs(s.medianRt) },
        ...(Number.isFinite(fracAcc) ? [{ label: 'hl.fractions', value: fmtPct(fracAcc) }] : []),
      ],
    });
  }

  useKeyDown((ev) => {
    const k = ev.key.toLowerCase();
    if (k === 'arrowleft' || k === 'f') answer(0, eventTime(ev));
    if (k === 'arrowright' || k === 'j') answer(1, eventTime(ev));
  });

  if (!tr) return null;
  const stim = phase === 'stim';
  // The cue changed from the previous pair: flash it so it is not missed.
  const switched = i > 0 && trials[i - 1]?.ask !== tr.ask;

  return (
    <div className="game-body">
      {endless ? (
        <EndlessHud e={e} />
      ) : (
        <div className="game-hud">
          <span className="chip num">
            {i + 1}/{trials.length}
          </span>
          <div style={{ width: 160 }}>
            <Segments total={10} done={Math.floor((i / trials.length) * 10)} />
          </div>
        </div>
      )}

      <div
        className={`cp-cue ${tr.ask} ${switched ? 'switched' : ''}`}
        key={`c${i}`}
        aria-live="polite"
      >
        <CueArrow up={tr.ask === 'max'} />
        {t(tr.ask === 'max' ? 'compare.tapMax' : 'compare.tapMin')}
      </div>

      <div className="cp-pair">
        {([0, 1] as const).map((side) => (
          <button
            key={side}
            type="button"
            className={`cp-card ${stim ? 'on' : ''} ${press?.side === side ? (press.ok ? 'good' : 'bad') : ''} ${press && !press.ok && tr.answer === side ? 'want' : ''}`}
            onPointerDown={(ev) => answer(side, eventTime(ev))}
          >
            {stim && <NumCard v={side === 0 ? tr.left : tr.right} lang={lang} />}
            <Kbd>{side === 0 ? '←' : '→'}</Kbd>
          </button>
        ))}
      </div>
      {stim && !press && <TimeBar key={`tb${i}`} ms={windowMs} />}
      {press && !press.ok && (
        <p className="cp-why" role="status">
          <strong className="num">{orderLine(tr, lang)}</strong>
          <span>
            {press.side === null
              ? t('compare.timeout')
              : t(tr.ask === 'max' ? 'compare.wantedMax' : 'compare.wantedMin')}
          </span>
        </p>
      )}
    </div>
  );
}
