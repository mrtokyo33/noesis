import { useEffect, useRef, useState } from 'react';
import {
  endlessLimitMs,
  endlessTier,
  levelProblem,
  makeProblem,
  MATH_ENDLESS,
  MATH_SECONDS,
  mathItem,
  type MathProblem,
} from './logic';
import { fmtS, stampOnset, useTimers } from '../common';
import type { GameProps } from '../types';
import { useEndless } from '../endless';
import { EndlessHud, TimeBar } from '../EndlessHud';
import { NumPad } from '../NumPad';
import { useT } from '@/lib/i18n';
import { sfx, haptic } from '@/lib/audio';
import { useNoesis } from '@/store/useNoesis';
import { median } from '@/lib/psychometrics/normal';
import './math.css';

/**
 * Normal run: as many problems as possible in 60 s; the score is correct answers per
 * minute (a wrong answer just costs its time). Endless: each problem has a shrinking time
 * limit and the problems get harder; a wrong answer or a timeout costs a life.
 */
export default function MathGame({ rng, level, endless, onComplete }: GameProps) {
  const t = useT();
  const haptics = useNoesis((s) => s.settings.haptics);
  const e = useEndless(MATH_ENDLESS.perLevel);
  const draw = (k: number, lv: number): MathProblem => {
    const r = rng.fork(`math-${k}`);
    return endless ? makeProblem(r, endlessTier(lv)) : levelProblem(r, level);
  };
  const [k, setK] = useState(0);
  const [prob, setProb] = useState<MathProblem>(() => draw(0, 0));
  const [limit, setLimit] = useState<number | null>(endless ? endlessLimitMs(0) : null);
  const [typed, setTyped] = useState('');
  const [mark, setMark] = useState<'good' | 'bad' | null>(null);
  const [left, setLeft] = useState(MATH_SECONDS);
  const [combo, setCombo] = useState(0);
  const correct = useRef(0);
  const wrong = useRef(0);
  const rts = useRef<number[]>([]);
  const actions = useRef<string[]>([]);
  const onset = useRef(0);
  const startAt = useRef(0);
  const busy = useRef(false);
  const done = useRef(false);
  const timer = useRef<number | null>(null);
  const later = useTimers();

  // Normal run: the 60-second clock.
  useEffect(() => {
    if (endless) return;
    stampOnset((ts) => (startAt.current = ts));
    const id = window.setInterval(() => {
      const secs = MATH_SECONDS - (performance.now() - startAt.current) / 1000;
      setLeft(Math.max(0, secs));
      if (secs <= 0) {
        clearInterval(id);
        finish();
      }
    }, 100);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Each problem: stamp its onset, and in endless start its time limit.
  useEffect(() => {
    busy.current = false;
    stampOnset((ts) => (onset.current = ts));
    if (endless && limit) timer.current = later(() => submit('', performance.now()), limit);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k]);

  function finish() {
    if (done.current) return;
    done.current = true;
    if (endless) {
      onComplete(e.outcome([{ label: 'hl.medianTime', value: fmtS(median(rts.current) / 1000) }]));
      return;
    }
    const n = correct.current + wrong.current;
    const perMin = correct.current / (MATH_SECONDS / 60);
    onComplete({
      raw: {
        reactionTimesMs: rts.current,
        accuracyRatio: n ? correct.current / n : 0,
        actionSequence: actions.current,
        falseAlarms: wrong.current,
      },
      items: [],
      measures: { 'math.rate': Math.max(0.5, perMin) },
      highlights: [
        { label: 'hl.perMinute', value: perMin.toFixed(1) },
        { label: 'hl.correct', value: String(correct.current) },
        { label: 'hl.errors', value: String(wrong.current) },
        { label: 'hl.medianTime', value: fmtS(median(rts.current) / 1000) },
      ],
    });
  }

  function submit(entry: string, ts: number) {
    if (busy.current || done.current) return;
    busy.current = true;
    if (timer.current) clearTimeout(timer.current);
    const rt = ts - onset.current;
    const ok = entry !== '' && Number(entry) === prob.answer;
    actions.current.push(`${prob.text}=${entry || '-'}`);
    rts.current.push(Math.round(rt));
    setMark(ok ? 'good' : 'bad');
    let over = false;
    if (ok) {
      correct.current++;
      setCombo((c) => {
        if (c + 1 >= 3) sfx.combo(c + 1);
        else sfx.good();
        return c + 1;
      });
    } else {
      wrong.current++;
      setCombo(0);
      sfx.bad();
      if (haptics) haptic(30);
    }
    if (endless) {
      const item = mathItem(prob.tier, limit ?? undefined);
      if (ok) {
        if (e.hit(item, rt, entry)) sfx.levelUp();
      } else over = e.miss(item, rt, entry || '-');
    }
    later(
      () => {
        if (over) return finish();
        if (done.current) return;
        const lv = e.now().level;
        setTyped('');
        setMark(null);
        setProb(draw(k + 1, lv));
        if (endless) setLimit(endlessLimitMs(lv));
        setK(k + 1);
      },
      ok ? 180 : 650,
    );
  }

  function digit(d: number, ts: number) {
    if (busy.current || done.current) return;
    const next = (typed + String(d)).slice(0, 4);
    setTyped(next);
    sfx.tap();
    // The answer is checked as soon as it has as many digits as the right one.
    if (next.length >= String(prob.answer).length) submit(next, ts);
  }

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
          <span className={`chip num ${left < 10 ? 'amber' : ''}`}>{Math.ceil(left)} s</span>
          <span className="chip num">{t('math.solved', { n: correct.current })}</span>
        </div>
      )}
      {endless && limit && mark === null && <TimeBar key={`tb${k}`} ms={limit} />}

      <div className="mt-problem num" key={k}>
        <span className="mt-expr">{prob.text}</span>
        <span className="mt-eq">=</span>
        <span className={`typed ${typed ? 'filled' : ''} ${mark ?? ''}`}>
          {mark === 'bad' ? prob.answer : typed || '?'}
        </span>
      </div>

      <NumPad
        onDigit={digit}
        onBack={() => setTyped((x) => x.slice(0, -1))}
        disabled={mark !== null}
      />
    </div>
  );
}
