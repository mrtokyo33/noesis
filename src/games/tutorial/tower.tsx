import { useState } from 'react';
import { Facts, K, Tutorial, type Step, type TutorialProps } from './Tutorial';
import { useLang } from './hooks';
import { Board } from '../tower/Tower';
import { applyMove, CAPACITY, stateKey, type TowerState } from '../tower/logic';
import { Icon } from '@/components/Icon';
import { useT } from '@/lib/i18n';
import { sfx } from '@/lib/audio';
import '../tower/tower.css';

const START: TowerState = [[0, 1], [2], []];
const GOAL: TowerState = [[0, 2], [], [1]];
const OPTIMAL = 2;

const TXT = {
  pt: {
    s1t: 'Copie o alvo',
    s1: (
      <>
        <p>
          Em cima fica o <K>alvo</K>. Embaixo, as suas bolas. Mova as bolas até as suas ficarem{' '}
          <K>iguais ao alvo</K>.
        </p>
        <p>
          As hastes têm tamanhos diferentes: cabem <K>3, 2 e 1</K> bolas.
        </p>
      </>
    ),
    s2t: 'Como mover',
    s2: (
      <>
        <p>
          Toque numa haste para <K>pegar</K> a bola de cima. Depois toque em outra haste para{' '}
          <K>soltar</K>. Só a bola de cima sai.
        </p>
        <p>Tente: este dá para fazer em 2 movimentos.</p>
      </>
    ),
    moves: (m: number, o: number) => `Movimentos: ${m} · mínimo ${o}`,
    perfect: 'Perfeito! No número mínimo de movimentos.',
    extra: (x: number) => `Resolvido, com ${x} a mais que o mínimo. Tente de novo?`,
    full: 'Essa haste está cheia.',
    reset: 'Reiniciar',
    you: 'Você',
    s3t: 'Planeje antes de mexer',
    s3: (
      <>
        <p>
          Cada desafio tem um <K>número mínimo</K> de movimentos. Fazer nesse número vale a nota
          cheia; cada movimento a mais tira um pouco.
        </p>
        <p>
          Pense na sequência inteira antes do primeiro toque: esse tempo de planejar também conta.
        </p>
      </>
    ),
    facts: [
      ['3', 'desafios'],
      ['3 · 2 · 1', 'bolas por haste'],
      ['mínimo', '= nota cheia'],
    ],
  },
  en: {
    s1t: 'Copy the goal',
    s1: (
      <>
        <p>
          The <K>goal</K> is on top. Below are your balls. Move them until yours look{' '}
          <K>exactly like the goal</K>.
        </p>
        <p>
          The pegs have different sizes: they hold <K>3, 2 and 1</K> balls.
        </p>
      </>
    ),
    s2t: 'How to move',
    s2: (
      <>
        <p>
          Tap a peg to <K>pick up</K> its top ball. Then tap another peg to <K>drop</K> it. Only the
          top ball can move.
        </p>
        <p>Try it: this one takes 2 moves.</p>
      </>
    ),
    moves: (m: number, o: number) => `Moves: ${m} · minimum ${o}`,
    perfect: 'Perfect! In the minimum number of moves.',
    extra: (x: number) => `Solved, ${x} over the minimum. Try again?`,
    full: 'That peg is full.',
    reset: 'Reset',
    you: 'You',
    s3t: 'Plan before you move',
    s3: (
      <>
        <p>
          Each challenge has a <K>minimum number</K> of moves. Hitting it gives full marks; each
          extra move costs a little.
        </p>
        <p>Think through the whole sequence before the first tap: that planning time counts too.</p>
      </>
    ),
    facts: [
      ['3', 'challenges'],
      ['3 · 2 · 1', 'balls per peg'],
      ['minimum', '= full marks'],
    ],
  },
};
type Tx = (typeof TXT)['pt'];

function Boards({
  state,
  held,
  onPeg,
  tx,
}: {
  state: TowerState;
  held?: { peg: number } | null;
  onPeg?: (p: number) => void;
  tx: Tx;
}) {
  const t = useT();
  return (
    <div className="demo-col" style={{ gap: 6 }}>
      <span className="demo-label hot">{t('tower.goal')}</span>
      <Board state={GOAL} small />
      <span className="demo-label">{tx.you}</span>
      <div style={{ width: 260 }}>
        <Board state={state} held={held} onPeg={onPeg} />
      </div>
    </div>
  );
}

function TryDemo({ tx }: { tx: Tx }) {
  const [state, setState] = useState<TowerState>(START);
  const [held, setHeld] = useState<{ peg: number } | null>(null);
  const [moves, setMoves] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const solved = stateKey(state) === stateKey(GOAL);

  function peg(p: number) {
    if (solved) return;
    if (!held) {
      if (!(state[p] as number[]).length) return;
      setHeld({ peg: p });
      setMsg(null);
      sfx.tap();
      return;
    }
    if (held.peg === p) {
      setHeld(null);
      return;
    }
    if ((state[p] as number[]).length >= (CAPACITY[p] as number)) {
      setMsg(tx.full);
      sfx.bad();
      return;
    }
    const ns = applyMove(state, held.peg, p);
    setState(ns);
    setHeld(null);
    setMoves(moves + 1);
    if (stateKey(ns) === stateKey(GOAL)) {
      if (moves + 1 === OPTIMAL) sfx.complete();
      else sfx.good();
    } else sfx.tap();
  }

  function reset() {
    setState(START);
    setHeld(null);
    setMoves(0);
    setMsg(null);
  }

  return (
    <div className="demo-col" style={{ gap: 8 }}>
      <span className="chip num">{tx.moves(moves, OPTIMAL)}</span>
      <Boards state={state} held={held} onPeg={peg} tx={tx} />
      <div className={`demo-feedback ${solved ? 'good' : msg ? 'bad' : ''}`}>
        {solved ? (moves === OPTIMAL ? tx.perfect : tx.extra(moves - OPTIMAL)) : msg}
      </div>
      {moves > 0 && (
        <button type="button" className="btn sm ghost" onClick={reset}>
          <Icon name="refresh" size={14} />
          {tx.reset}
        </button>
      )}
    </div>
  );
}

export default function TowerTutorial({ onStart }: TutorialProps) {
  const lang = useLang();
  const tx = TXT[lang];
  const steps: Step[] = [
    { title: tx.s1t, body: tx.s1, visual: <Boards state={START} tx={tx} /> },
    { title: tx.s2t, body: tx.s2, visual: <TryDemo tx={tx} /> },
    { title: tx.s3t, body: tx.s3, visual: <Facts items={tx.facts} /> },
  ];
  return <Tutorial steps={steps} onStart={onStart} />;
}
