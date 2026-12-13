import { useState } from 'react';
import { Facts, K, Tutorial, type Step, type TutorialProps } from './Tutorial';
import { useLang } from './hooks';
import { useTimers } from '../common';
import { NumCard } from '../compare/Compare';
import type { NumVal } from '../compare/logic';
import { sfx } from '@/lib/audio';
import '../compare/compare.css';

const f = (num: number, den: number): NumVal => ({ kind: 'frac', value: num / den, num, den });
const n = (value: number): NumVal => ({ kind: 'int', value });
const d = (value: number): NumVal => ({ kind: 'dec', value, text: String(value) });

const DEMO: { l: NumVal; r: NumVal; ask: 'max' | 'min' }[] = [
  { l: n(47), r: n(52), ask: 'max' },
  { l: f(1, 3), r: f(1, 5), ask: 'max' },
  { l: d(0.5), r: d(0.45), ask: 'max' },
  { l: n(81), r: n(18), ask: 'min' },
];

const TXT = {
  pt: {
    s1t: 'Toque no maior',
    s1: (
      <p>
        Aparecem dois números. Toque no <K tone="sage">maior</K> o mais rápido que puder. Às vezes
        são frações ou decimais. Cuidado: <K>0,5 é maior que 0,45</K>.
      </p>
    ),
    s2t: 'Às vezes, o menor',
    s2: (
      <p>
        Nos níveis mais altos o aviso pode pedir o <K tone="amber">menor</K>. Leia o aviso antes de
        tocar.
      </p>
    ),
    s3t: 'Como conta ponto',
    s3: (
      <p>
        Vale a <K>velocidade</K> junto com os <K tone="sage">acertos</K>: chutar rápido não
        compensa.
      </p>
    ),
    max: 'Toque no maior',
    min: 'Toque no menor',
    done: 'Boa! Pegou o jeito.',
    facts: [
      ['30', 'comparações'],
      ['5 s', 'por par'],
      ['← →', 'ou toque'],
    ],
  },
  en: {
    s1t: 'Tap the larger',
    s1: (
      <p>
        Two numbers appear. Tap the <K tone="sage">larger</K> as fast as you can. Sometimes they are
        fractions or decimals. Careful: <K>0.5 is larger than 0.45</K>.
      </p>
    ),
    s2t: 'Sometimes, the smaller',
    s2: (
      <p>
        On higher levels the cue may ask for the <K tone="amber">smaller</K>. Read the cue before
        you tap.
      </p>
    ),
    s3t: 'How scoring works',
    s3: (
      <p>
        <K>Speed</K> counts together with <K tone="sage">accuracy</K>: fast guessing does not pay.
      </p>
    ),
    max: 'Tap the larger',
    min: 'Tap the smaller',
    done: 'Nice! You got it.',
    facts: [
      ['30', 'comparisons'],
      ['5 s', 'per pair'],
      ['← →', 'or tap'],
    ],
  },
};

function TryDemo({ tx, lang, from }: { tx: (typeof TXT)['pt']; lang: string; from: number }) {
  const [i, setI] = useState(from);
  const [mark, setMark] = useState<{ side: 0 | 1; ok: boolean } | null>(null);
  const later = useTimers();
  const p = DEMO[i];
  function tap(side: 0 | 1) {
    if (!p || mark) return;
    const lv = p.l.value;
    const rv = p.r.value;
    const want = p.ask === 'max' ? (lv > rv ? 0 : 1) : lv < rv ? 0 : 1;
    const ok = side === want;
    setMark({ side, ok });
    if (ok) sfx.good();
    else sfx.bad();
    later(() => {
      setMark(null);
      if (ok) setI(i + 1);
    }, 450);
  }
  if (!p || (from === 0 && i >= 3))
    return (
      <div className="demo-col">
        <strong className="pop">{tx.done}</strong>
      </div>
    );
  return (
    <div className="demo-col" style={{ gap: 12, width: '100%' }}>
      <div className={`cp-cue ${p.ask}`} key={i}>
        {p.ask === 'max' ? tx.max : tx.min}
      </div>
      <div className="cp-pair" style={{ maxWidth: 300 }}>
        {([0, 1] as const).map((side) => (
          <button
            key={side}
            type="button"
            className={`cp-card on ${mark?.side === side ? (mark.ok ? 'good' : 'bad') : ''}`}
            onClick={() => tap(side)}
          >
            <NumCard v={side === 0 ? p.l : p.r} lang={lang} />
          </button>
        ))}
      </div>
    </div>
  );
}

export default function CompareTutorial({ onStart }: TutorialProps) {
  const lang = useLang();
  const tx = TXT[lang];
  const steps: Step[] = [
    { title: tx.s1t, body: tx.s1, visual: <TryDemo tx={tx} lang={lang} from={0} /> },
    { title: tx.s2t, body: tx.s2, visual: <TryDemo tx={tx} lang={lang} from={3} /> },
    { title: tx.s3t, body: tx.s3, visual: <Facts items={tx.facts} /> },
  ];
  return <Tutorial steps={steps} onStart={onStart} />;
}
