import { useState } from 'react';
import { Facts, K, Tutorial, type Step, type TutorialProps } from './Tutorial';
import { useLang } from './hooks';
import { useTimers } from '../common';
import { NumPad } from '../NumPad';
import { sfx } from '@/lib/audio';
import '../sequence/sequence.css';

const DEMO = [
  { terms: [2, 5, 8, 11], answer: 14 },
  { terms: [3, 6, 12, 24], answer: 48 },
  { terms: [1, 2, 4, 7, 11], answer: 16 },
];

const TXT = {
  pt: {
    s1t: 'Qual vem depois?',
    s1: (
      <p>
        Descubra a <K>regra</K> da sequência e digite o próximo número. Confirme no{' '}
        <K tone="sage">✓</K>. Tente estas três.
      </p>
    ),
    s2t: 'As regras complicam',
    s2: (
      <p>
        Começa com somas simples. Depois vêm multiplicações, <K>diferenças que crescem</K>, duas
        sequências misturadas… Errou? A resposta aparece e segue o jogo.
      </p>
    ),
    hint: ['+3 a cada passo', '×2 a cada passo', '+1, +2, +3, +4…'],
    done: 'Boa! Você achou as regras.',
    facts: [
      ['8', 'sequências'],
      ['1', 'resposta cada'],
      ['60 s', 'no máximo por sequência'],
    ],
  },
  en: {
    s1t: 'What comes next?',
    s1: (
      <p>
        Find the <K>rule</K> of the series and type the next number. Confirm with{' '}
        <K tone="sage">✓</K>. Try these three.
      </p>
    ),
    s2t: 'The rules get trickier',
    s2: (
      <p>
        It starts with simple sums. Then come products, <K>growing differences</K>, two series mixed
        together… Wrong? The answer shows and the game moves on.
      </p>
    ),
    hint: ['+3 each step', '×2 each step', '+1, +2, +3, +4…'],
    done: 'Nice! You found the rules.',
    facts: [
      ['8', 'series'],
      ['1', 'answer each'],
      ['60 s', 'at most per series'],
    ],
  },
};

function TryDemo({ tx }: { tx: (typeof TXT)['pt'] }) {
  const [i, setI] = useState(0);
  const [typed, setTyped] = useState('');
  const [mark, setMark] = useState<'good' | 'bad' | null>(null);
  const later = useTimers();
  const p = DEMO[i];
  function ok() {
    if (!p || !typed || mark) return;
    const good = Number(typed) === p.answer;
    setMark(good ? 'good' : 'bad');
    if (good) sfx.good();
    else sfx.bad();
    later(() => {
      setMark(null);
      setTyped('');
      if (good) setI(i + 1);
    }, 700);
  }
  return (
    <div className="demo-col" style={{ gap: 10 }}>
      {p ? (
        <>
          <div className="sq-row num" key={i}>
            {p.terms.map((x, k) => (
              <span key={k} className="sq-term" style={{ minWidth: 42, height: 42, fontSize: 18 }}>
                {x}
              </span>
            ))}
            <span
              className={`sq-term typed ${typed ? 'filled' : ''} ${mark ?? ''}`}
              style={{ minWidth: 48, height: 42, fontSize: 18 }}
            >
              {typed || '?'}
            </span>
          </div>
          {mark === 'bad' && <span className="tiny muted">{tx.hint[i]}</span>}
        </>
      ) : (
        <strong className="pop">{tx.done}</strong>
      )}
      <div style={{ transform: 'scale(0.8)', transformOrigin: 'top center', width: '100%' }}>
        <NumPad
          onDigit={(d) => setTyped((x) => (x + String(d)).slice(0, 4))}
          onBack={() => setTyped((x) => x.slice(0, -1))}
          onEnter={ok}
          disabled={!p}
        />
      </div>
    </div>
  );
}

export default function SequenceTutorial({ onStart }: TutorialProps) {
  const tx = TXT[useLang()];
  const steps: Step[] = [
    { title: tx.s1t, body: tx.s1, visual: <TryDemo tx={tx} />, interactive: true },
    { title: tx.s2t, body: tx.s2, visual: <Facts items={tx.facts} /> },
  ];
  return <Tutorial steps={steps} onStart={onStart} />;
}
