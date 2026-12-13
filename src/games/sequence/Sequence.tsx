import { useEffect, useMemo, useRef, useState } from 'react';
import {
  endlessSeqLimit,
  endlessSeqType,
  generateSequences,
  makeSeq,
  SEQ_LIMIT_MS,
  seqPressureB,
  type SeqItem,
} from './logic';
import { fmtS, stampOnset, useTimers } from '../common';
import type { GameProps } from '../types';
import type { ItemResponse } from '@/lib/psychometrics/irt';
import { useEndless } from '../endless';
import { EndlessHud, TimeBar } from '../EndlessHud';
import { NumPad } from '../NumPad';
import { useT } from '@/lib/i18n';
import { sfx, haptic } from '@/lib/audio';
import { useNoesis } from '@/store/useNoesis';
import { Segments } from '@/components/ui';
import { mean } from '@/lib/psychometrics/normal';
import './sequence.css';

type Timed = SeqItem & { limitMs: number | null };

/**
 * Normal run: eight series of growing complexity, one answer each (scored by IRT, with the
 * mean solving time as light extra evidence). Endless: the rules keep getting harder and,
 * from level 4, each series has a shrinking time limit; a wrong answer costs a life.
 */
export default function Sequence({ rng, level, endless, onComplete }: GameProps) {
  const t = useT();
  const haptics = useNoesis((s) => s.settings.haptics);
  const e = useEndless(1);
  const fixed = useMemo<Timed[]>(
    () =>
      endless ? [] : generateSequences(rng, level).map((s) => ({ ...s, limitMs: SEQ_LIMIT_MS })),
    [rng, level, endless],
  );
  const endlessSeq = (k: number, lv: number): Timed => {
    const r = rng.fork(`seq-e${k}`);
    const limitMs = endlessSeqLimit(lv);
    return { ...makeSeq(r, endlessSeqType(r, lv), seqPressureB(limitMs)), limitMs };
  };
  const [chain, setChain] = useState<Timed[]>(() => (endless ? [endlessSeq(0, 0)] : []));
  const list = endless ? chain : fixed;
  const [i, setI] = useState(0);
  const [typed, setTyped] = useState('');
  const [mark, setMark] = useState<'good' | 'bad' | null>(null);
  const items = useRef<ItemResponse[]>([]);
  const times = useRef<number[]>([]);
  const actions = useRef<string[]>([]);
  const onset = useRef(0);
  const timer = useRef<number | null>(null);
  const done = useRef(false);
  const later = useTimers();
  const s = list[i];

  useEffect(() => {
    stampOnset((ts) => (onset.current = ts));
    const limit = list[i]?.limitMs;
    if (limit) timer.current = later(() => submit(''), limit);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);

  function finish() {
    if (done.current) return;
    done.current = true;
    if (endless) {
      onComplete(e.outcome([{ label: 'hl.avgTime', value: fmtS(mean(times.current)) }]));
      return;
    }
    const solved = items.current.filter((x) => x.score > 0).length;
    onComplete({
      raw: {
        reactionTimesMs: times.current.map((x) => Math.round(x * 1000)),
        accuracyRatio: solved / list.length,
        actionSequence: actions.current,
        falseAlarms: list.length - solved,
      },
      items: items.current,
      measures: solved >= 3 ? { 'sequence.time': mean(times.current) } : {},
      highlights: [
        { label: 'hl.solved', value: `${solved}/${list.length}` },
        { label: 'hl.avgTime', value: fmtS(mean(times.current)) },
      ],
    });
  }

  function submit(entry: string) {
    if (!s || mark || done.current) return;
    if (timer.current) clearTimeout(timer.current);
    const ms = performance.now() - onset.current;
    const ok = entry !== '' && Number(entry) === s.answer;
    actions.current.push(`${i}:${entry || '-'}`);
    items.current.push({ item: s.item, score: ok ? 1 : 0 });
    if (ok) times.current.push(ms / 1000);
    setMark(ok ? 'good' : 'bad');
    let over = false;
    if (ok) sfx.good();
    else {
      sfx.bad();
      if (haptics) haptic(30);
    }
    if (endless) {
      if (ok) {
        if (e.hit(s.item, ms, entry)) sfx.levelUp();
      } else over = e.miss(s.item, ms, entry || '-');
    }
    later(
      () => {
        setMark(null);
        setTyped('');
        if (over) return finish();
        if (endless) {
          setChain((c) => [...c, endlessSeq(i + 1, e.now().level)]);
          setI(i + 1);
        } else if (i + 1 < list.length) setI(i + 1);
        else finish();
      },
      ok ? 550 : 1300,
    );
  }

  if (!s) return null;

  return (
    <div className="game-body">
      {endless ? (
        <EndlessHud e={e} />
      ) : (
        <div className="game-hud">
          <span className="chip num">{t('seq.item', { i: i + 1, n: list.length })}</span>
          <div style={{ width: 160 }}>
            <Segments total={list.length} done={i} current={i} />
          </div>
          <span className="chip">{t('seq.next')}</span>
        </div>
      )}
      {s.limitMs && mark === null && <TimeBar key={`tb${i}`} ms={s.limitMs} />}

      <div className="sq-row num" key={i}>
        {s.terms.map((x, k) => (
          <span key={k} className="sq-term" style={{ animationDelay: `${k * 45}ms` }}>
            {x}
          </span>
        ))}
        <span className={`sq-term typed ${typed ? 'filled' : ''} ${mark ?? ''}`}>
          {mark === 'bad' ? s.answer : typed || '?'}
        </span>
      </div>

      <NumPad
        onDigit={(d) => {
          if (mark) return;
          setTyped((x) => (x + String(d)).slice(0, 5));
          sfx.tap();
        }}
        onBack={() => setTyped((x) => x.slice(0, -1))}
        onEnter={() => typed && submit(typed)}
        disabled={mark !== null}
      />
    </div>
  );
}
