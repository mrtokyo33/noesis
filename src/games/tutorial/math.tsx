import { useState } from 'react';
import { Facts, K, Tutorial, type Step, type TutorialProps } from './Tutorial';
import { useLang } from './hooks';
import { useTimers } from '../common';
import { NumPad } from '../NumPad';
import { sfx } from '@/lib/audio';
import '../math/math.css';

const DEMO = [
  { text: '3 + 4', answer: 7 },
  { text: '12 − 5', answer: 7 },
  { text: '6 × 3', answer: 18 },
];

const TXT = {
  pt: {
    s1t: 'Resolva de cabeça',
    s1: (
      <p>
        Aparece uma conta. Digite o resultado: ele confere <K>sozinho</K> quando você termina de
        digitar. Tente estas três.
      </p>
    ),
    s2t: 'Quantas der em 60 s',
    s2: (
      <p>
        Vale quantas você <K tone="sage">acerta por minuto</K>. Errar não trava: só gasta tempo.
        Velocidade e atenção juntas.
      </p>
    ),
    done: 'Pronto! É assim.',
    facts: [
      ['60 s', 'de contas'],
      ['/min', 'acertos por minuto'],
      ['0–9', 'teclado ou toque'],
    ],
  },
  en: {
    s1t: 'Solve it in your head',
    s1: (
      <p>
        A problem appears. Type the result: it checks <K>by itself</K> once you have typed it. Try
        these three.
      </p>
    ),
    s2t: 'As many as you can in 60 s',
    s2: (
      <p>
        What counts is how many you <K tone="sage">get right per minute</K>. Mistakes do not lock
        you out: they just cost time.
      </p>
    ),
    done: 'Done! That is it.',
    facts: [
      ['60 s', 'of problems'],
      ['/min', 'correct per minute'],
      ['0–9', 'keyboard or tap'],
    ],
  },
};

function TryDemo({ doneText }: { doneText: string }) {
  const [i, setI] = useState(0);
  const [typed, setTyped] = useState('');
  const [mark, setMark] = useState<'good' | 'bad' | null>(null);
  const later = useTimers();
  const p = DEMO[i];
  function digit(d: number) {
    if (!p || mark) return;
    const next = typed + String(d);
    setTyped(next);
    if (next.length < String(p.answer).length) return sfx.tap();
    const ok = Number(next) === p.answer;
    setMark(ok ? 'good' : 'bad');
    if (ok) sfx.good();
    else sfx.bad();
    later(() => {
      setMark(null);
      setTyped('');
      if (ok) setI(i + 1);
    }, 500);
  }
  return (
    <div className="demo-col" style={{ gap: 14 }}>
      {p ? (
        <div className="mt-problem num" key={i} style={{ fontSize: 34 }}>
          <span>{p.text}</span>
          <span className="mt-eq">=</span>
          <span className={`typed ${typed ? 'filled' : ''} ${mark ?? ''}`}>{typed || '?'}</span>
        </div>
      ) : (
        <strong className="pop">{doneText}</strong>
      )}
      <div style={{ transform: 'scale(0.82)', transformOrigin: 'top center', width: '100%' }}>
        <NumPad onDigit={digit} onBack={() => setTyped((x) => x.slice(0, -1))} disabled={!p} />
      </div>
    </div>
  );
}

export default function MathTutorial({ onStart }: TutorialProps) {
  const tx = TXT[useLang()];
  const steps: Step[] = [
    { title: tx.s1t, body: tx.s1, visual: <TryDemo doneText={tx.done} />, interactive: true },
    { title: tx.s2t, body: tx.s2, visual: <Facts items={tx.facts} /> },
  ];
  return <Tutorial steps={steps} onStart={onStart} />;
}
