import { useEffect, useMemo, useRef, useState } from 'react';
import { Facts, K, Tutorial, type Step, type TutorialProps } from './Tutorial';
import { useLang, useTicker } from './hooks';
import { useTimers } from '../common';
import { Icon } from '@/components/Icon';
import { sfx } from '@/lib/audio';
import '../schulte/schulte.css';

const DEMO = [7, 2, 9, 4, 1, 6, 3, 8, 5];

const TXT = {
  pt: {
    s1t: 'Ache os números em ordem',
    s1: (max: number) => (
      <>
        <p>
          A grade tem os números de <K>1 a {max}</K> embaralhados. Toque no 1, depois no 2, no 3…
          até o {max}, o mais rápido que conseguir.
        </p>
      </>
    ),
    s2t: 'Olhos no centro',
    s2: (
      <>
        <p>
          Tente manter o olhar no <K tone="slate">círculo do meio</K> e achar os números com o{' '}
          <K>canto do olho</K>. É isso que treina a visão periférica.
        </p>
        <p>No começo é difícil. Com a prática, fica natural.</p>
      </>
    ),
    s3t: 'Tente com 9 números',
    s3: (
      <>
        <p>Toque de 1 a 9 em ordem. Errar não trava, mas custa tempo no jogo de verdade.</p>
      </>
    ),
    find: 'Ache',
    done: (s: string, e: number) => `${s} s · ${e} ${e === 1 ? 'erro' : 'erros'}`,
    again: 'De novo',
    s4t: 'Como conta ponto',
    s4: (
      <>
        <p>
          Vale o tempo total. Cada toque errado soma <K>1,5 s</K>. É uma tentativa só, então respire
          antes de começar.
        </p>
      </>
    ),
    facts: (max: number) => [
      [`1–${max}`, 'em ordem'],
      ['+1,5 s', 'por toque errado'],
      ['1', 'tentativa'],
    ],
  },
  en: {
    s1t: 'Find the numbers in order',
    s1: (max: number) => (
      <>
        <p>
          The grid has the numbers <K>1 to {max}</K> shuffled. Tap 1, then 2, then 3… up to {max},
          as fast as you can.
        </p>
      </>
    ),
    s2t: 'Eyes on the center',
    s2: (
      <>
        <p>
          Try to keep your gaze on the <K tone="slate">center circle</K> and find the numbers out of
          the <K>corner of your eye</K>. That is what trains peripheral vision.
        </p>
        <p>It is hard at first. With practice, it becomes natural.</p>
      </>
    ),
    s3t: 'Try it with 9 numbers',
    s3: (
      <>
        <p>
          Tap 1 to 9 in order. Mistakes do not lock you out, but they cost time in the real game.
        </p>
      </>
    ),
    find: 'Find',
    done: (s: string, e: number) => `${s} s · ${e} ${e === 1 ? 'mistake' : 'mistakes'}`,
    again: 'Again',
    s4t: 'How scoring works',
    s4: (
      <>
        <p>
          Your total time counts. Each wrong tap adds <K>1.5 s</K>. There is only one try, so take a
          breath before you start.
        </p>
      </>
    ),
    facts: (max: number) => [
      [`1–${max}`, 'in order'],
      ['+1.5 s', 'per wrong tap'],
      ['1', 'try'],
    ],
  },
};
type Tx = (typeof TXT)['pt'];

function MiniGrid({
  cells,
  next,
  wrong,
  onTap,
  anchor,
  pointer,
}: {
  cells: number[];
  next: number;
  wrong?: number | null;
  onTap?: (v: number) => void;
  anchor?: boolean;
  pointer?: number | null;
}) {
  return (
    <div className="sc-grid tut-sc" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
      {cells.map((v) => (
        <button
          key={v}
          type="button"
          tabIndex={onTap ? 0 : -1}
          className={`sc-cell ${v < next ? 'found' : ''} ${wrong === v ? 'bad shake' : ''} ${pointer === v ? 'pointer' : ''}`}
          onPointerDown={() => onTap?.(v)}
          style={onTap ? undefined : { cursor: 'default' }}
        >
          <span>{v}</span>
        </button>
      ))}
      {anchor && (
        <span
          className="sc-anchor"
          aria-hidden="true"
          style={{ width: 'calc((100% - 12px) / 3 * 0.86)' }}
        />
      )}
    </div>
  );
}

function OrderDemo() {
  const k = useTicker(700, 11);
  const next = Math.min(k + 1, 10);
  return <MiniGrid cells={DEMO} next={next} pointer={k < 9 ? k + 1 : null} />;
}

function CenterDemo() {
  return <MiniGrid cells={DEMO} next={1} anchor />;
}

function shuffled(): number[] {
  const a = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j] as number, a[i] as number];
  }
  return a;
}

function TryDemo({ tx }: { tx: Tx }) {
  const later = useTimers();
  const [round, setRound] = useState(0);
  const cells = useMemo(() => shuffled(), [round]); // eslint-disable-line react-hooks/exhaustive-deps
  const [next, setNext] = useState(1);
  const [wrong, setWrong] = useState<number | null>(null);
  const [errors, setErrors] = useState(0);
  const [time, setTime] = useState<number | null>(null);
  const start = useRef<number | null>(null);

  useEffect(() => {
    setNext(1);
    setErrors(0);
    setTime(null);
    start.current = null;
  }, [round]);

  function tap(v: number) {
    if (time !== null) return;
    if (start.current === null) start.current = performance.now();
    if (v !== next) {
      setErrors((e) => e + 1);
      setWrong(v);
      sfx.bad();
      later(() => setWrong(null), 220);
      return;
    }
    sfx.tap();
    if (v === 9) {
      setTime((performance.now() - start.current) / 1000);
      sfx.complete();
    }
    setNext(v + 1);
  }

  return (
    <div className="demo-col" style={{ gap: 10 }}>
      <span className="chip">
        {time === null ? (
          <>
            <span className="muted">{tx.find}</span>
            <strong key={next} className="num pop" style={{ fontSize: 15 }}>
              {next}
            </strong>
          </>
        ) : (
          <strong className="num">{tx.done(time.toFixed(1), errors)}</strong>
        )}
      </span>
      <MiniGrid cells={cells} next={next} wrong={wrong} onTap={tap} anchor />
      {time !== null && (
        <button type="button" className="btn sm pop" onClick={() => setRound(round + 1)}>
          <Icon name="refresh" size={14} />
          {tx.again}
        </button>
      )}
    </div>
  );
}

export default function SchulteTutorial({ max, onStart }: TutorialProps) {
  const lang = useLang();
  const tx = TXT[lang];
  const steps: Step[] = [
    { title: tx.s1t, body: tx.s1(max), visual: <OrderDemo /> },
    { title: tx.s2t, body: tx.s2, visual: <CenterDemo /> },
    { title: tx.s3t, body: tx.s3, visual: <TryDemo tx={tx} /> },
    { title: tx.s4t, body: tx.s4, visual: <Facts items={tx.facts(max)} /> },
  ];
  return <Tutorial steps={steps} onStart={onStart} />;
}
