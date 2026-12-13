import { useEffect, useRef, useState } from 'react';
import { Facts, K, Tutorial, type Step, type TutorialProps } from './Tutorial';
import { useLang } from './hooks';
import { useTimers } from '../common';
import { CorsiBoard } from '../corsi/Corsi';
import { sfx } from '@/lib/audio';
import { Icon } from '@/components/Icon';
import '../corsi/corsi.css';

const DEMO = [4, 0, 7];

const TXT = {
  pt: {
    s1t: 'Observe os blocos',
    s1: (
      <p>
        Alguns blocos <K tone="slate">acendem</K>, um de cada vez. Guarde a ordem e o lugar.
      </p>
    ),
    s2t: 'Repita a ordem',
    s2: (
      <p>
        Depois, toque nos <K>mesmos blocos na mesma ordem</K>. Acertou? A próxima sequência tem um
        bloco a mais.
      </p>
    ),
    s3t: 'Até onde vai sua memória',
    s3: (
      <p>
        Cada tamanho tem duas tentativas. Errou as duas, acabou. Nos níveis difíceis, toque{' '}
        <K tone="amber">de trás para frente</K>.
      </p>
    ),
    watch: 'Observe…',
    turn: 'Sua vez',
    right: 'Isso!',
    wrong: 'Ops, de novo',
    again: 'Ver de novo',
    facts: [
      ['9', 'blocos'],
      ['+1', 'bloco a cada acerto'],
      ['2', 'chances por tamanho'],
    ],
  },
  en: {
    s1t: 'Watch the blocks',
    s1: (
      <p>
        Some blocks <K tone="slate">light up</K>, one at a time. Remember the order and the places.
      </p>
    ),
    s2t: 'Repeat the order',
    s2: (
      <p>
        Then tap the <K>same blocks in the same order</K>. Right? The next sequence has one more
        block.
      </p>
    ),
    s3t: 'How far your memory goes',
    s3: (
      <p>
        Each length has two tries. Miss both and it is over. On hard levels, tap them{' '}
        <K tone="amber">in reverse</K>.
      </p>
    ),
    watch: 'Watch…',
    turn: 'Your turn',
    right: 'Yes!',
    wrong: 'Oops, again',
    again: 'Watch again',
    facts: [
      ['9', 'blocks'],
      ['+1', 'block per success'],
      ['2', 'tries per length'],
    ],
  },
};
type Tx = (typeof TXT)['pt'];

function Demo({ tx, interactive }: { tx: Tx; interactive: boolean }) {
  const [lit, setLit] = useState<number | null>(null);
  const [phase, setPhase] = useState<'show' | 'input' | 'right' | 'wrong'>('show');
  const [run, setRun] = useState(0);
  const [tapped, setTapped] = useState<number | null>(null);
  const taps = useRef<number[]>([]);
  const later = useTimers();

  useEffect(() => {
    taps.current = [];
    setPhase('show');
    DEMO.forEach((b, j) => {
      later(() => setLit(b), 500 + j * 900);
      later(() => setLit(null), 500 + j * 900 + 650);
    });
    later(
      () => (interactive ? setPhase('input') : setRun((r) => r + 1)),
      500 + DEMO.length * 900 + 600,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);

  function tap(b: number) {
    if (phase !== 'input') return;
    setTapped(b);
    later(() => setTapped(null), 200);
    const want = DEMO[taps.current.length];
    taps.current.push(b);
    if (b !== want) {
      sfx.bad();
      setPhase('wrong');
      return;
    }
    sfx.tap();
    if (taps.current.length === DEMO.length) {
      sfx.good();
      setPhase('right');
    }
  }

  return (
    <div className="demo-col" style={{ gap: 10, width: '100%' }}>
      <span className="small" style={{ fontWeight: 600 }}>
        {phase === 'show'
          ? tx.watch
          : phase === 'input'
            ? tx.turn
            : phase === 'right'
              ? tx.right
              : tx.wrong}
      </span>
      <div style={{ width: '100%', maxWidth: 300 }}>
        <CorsiBoard lit={lit} tapped={tapped} onTap={tap} disabled={phase !== 'input'} />
      </div>
      {interactive && (phase === 'right' || phase === 'wrong') && (
        <button type="button" className="btn sm pop" onClick={() => setRun((r) => r + 1)}>
          <Icon name="refresh" size={14} />
          {tx.again}
        </button>
      )}
    </div>
  );
}

export default function CorsiTutorial({ onStart }: TutorialProps) {
  const tx = TXT[useLang()];
  const steps: Step[] = [
    { title: tx.s1t, body: tx.s1, visual: <Demo tx={tx} interactive={false} /> },
    { title: tx.s2t, body: tx.s2, visual: <Demo tx={tx} interactive /> },
    { title: tx.s3t, body: tx.s3, visual: <Facts items={tx.facts} /> },
  ];
  return <Tutorial steps={steps} onStart={onStart} />;
}
