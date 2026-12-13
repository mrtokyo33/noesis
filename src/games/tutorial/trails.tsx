import { useMemo, useState } from 'react';
import { Facts, K, Tutorial, type Step, type TutorialProps } from './Tutorial';
import { useLang } from './hooks';
import { useTimers } from '../common';
import { TrailBoard } from '../trails/Trails';
import { layoutTrail, type Part } from '../trails/logic';
import { Rng } from '@/lib/prng';
import { Icon } from '@/components/Icon';
import { sfx } from '@/lib/audio';
import '../trails/trails.css';

const TXT = {
  pt: {
    s1t: 'Parte A: 1, 2, 3…',
    s1: (
      <p>
        Toque nos círculos <K>em ordem</K>: 1, 2, 3… A linha vai se formando. Errou? O círculo pisca
        e você procura o certo.
      </p>
    ),
    s2t: 'Parte B: 1, A, 2, B…',
    s2: (
      <p>
        Agora <K tone="amber">alterne</K> número e letra: 1, A, 2, B, 3, C… É aqui que o cérebro
        precisa trocar de regra.
      </p>
    ),
    s3t: 'Como conta ponto',
    s3: (
      <p>
        Vale o <K>tempo</K> de cada parte. Erros não somam pontos, mas custam o tempo de achar o
        certo.
      </p>
    ),
    done: 'Pronto!',
    again: 'De novo',
    facts: [
      ['A', '1 → 25'],
      ['B', '1 → A → 2 → B…'],
      ['s', 'vale o tempo'],
    ],
  },
  en: {
    s1t: 'Part A: 1, 2, 3…',
    s1: (
      <p>
        Tap the circles <K>in order</K>: 1, 2, 3… The line builds up. Wrong one? It flashes and you
        keep looking.
      </p>
    ),
    s2t: 'Part B: 1, A, 2, B…',
    s2: (
      <p>
        Now <K tone="amber">alternate</K> number and letter: 1, A, 2, B, 3, C… This is where the
        brain has to switch rules.
      </p>
    ),
    s3t: 'How scoring works',
    s3: (
      <p>
        The <K>time</K> of each part counts. Mistakes cost the time it takes to find the right one.
      </p>
    ),
    done: 'Done!',
    again: 'Again',
    facts: [
      ['A', '1 → 25'],
      ['B', '1 → A → 2 → B…'],
      ['s', 'time counts'],
    ],
  },
};

function Try({ part, tx }: { part: Part; tx: (typeof TXT)['pt'] }) {
  const [round, setRound] = useState(0);
  const dots = useMemo(() => layoutTrail(new Rng(`tut-${part}-${round}`), part, 8), [part, round]);
  const [next, setNext] = useState(0);
  const [wrong, setWrong] = useState<number | null>(null);
  const later = useTimers();
  function tap(i: number) {
    if (next >= dots.length || i < next) return;
    if (i !== next) {
      setWrong(i);
      sfx.bad();
      later(() => setWrong(null), 250);
      return;
    }
    sfx.tap();
    if (i + 1 === dots.length) sfx.good();
    setNext(i + 1);
  }
  return (
    <div className="demo-col" style={{ gap: 8, width: '100%' }}>
      <div style={{ width: '100%', maxWidth: 230 }}>
        <TrailBoard dots={dots} next={next} wrong={wrong} onTap={tap} />
      </div>
      {next >= dots.length && (
        <button
          type="button"
          className="btn sm pop"
          onClick={() => {
            setNext(0);
            setRound(round + 1);
          }}
        >
          <Icon name="refresh" size={14} />
          {tx.again}
        </button>
      )}
    </div>
  );
}

export default function TrailsTutorial({ onStart }: TutorialProps) {
  const tx = TXT[useLang()];
  const steps: Step[] = [
    { title: tx.s1t, body: tx.s1, visual: <Try part="A" tx={tx} /> },
    { title: tx.s2t, body: tx.s2, visual: <Try part="B" tx={tx} /> },
    { title: tx.s3t, body: tx.s3, visual: <Facts items={tx.facts} /> },
  ];
  return <Tutorial steps={steps} onStart={onStart} />;
}
