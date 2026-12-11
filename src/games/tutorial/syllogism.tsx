import { useState } from 'react';
import { Facts, K, Tutorial, type Step, type TutorialProps } from './Tutorial';
import { useLang } from './hooks';
import type { Mark } from '../syllogism/logic';
import { Icon } from '@/components/Icon';
import { useT } from '@/lib/i18n';
import { sfx } from '@/lib/audio';
import '../syllogism/syllogism.css';

const SOLUTION = [0, 1, 2]; // Ada → room 1, Bruno → room 2, Clara → room 3

const TXT = {
  pt: {
    clues: ['Ada está na Sala 1.', 'Bruno não está na Sala 3.'],
    s1t: 'Um mistério com pistas',
    s1: (
      <>
        <p>
          Cada pessoa está em <K>uma sala</K> e segura <K>um objeto</K>. As pistas (premissas) dão
          tudo o que você precisa para descobrir quem está onde.
        </p>
        <p>Nenhuma pista sobra e nenhuma falta.</p>
      </>
    ),
    s2t: 'Marque o que você descobre',
    s2: (
      <>
        <p>
          Toque numa casa para trocar: vazio → <K tone="coral">✕ (não é)</K> →{' '}
          <K tone="sage">✓ (é)</K>.
        </p>
        <p>Resolva este mini mistério usando as duas pistas.</p>
      </>
    ),
    rooms: 'Salas',
    contradiction: 'Contradição: dois ✓ na mesma linha ou coluna.',
    solved: 'Resolvido! Ada na 1, Bruno na 2, Clara na 3.',
    hint: 'Comece pela pista mais certeira: a da Ada.',
    reset: 'Limpar',
    s3t: 'Envie quando tiver certeza',
    s3: (
      <>
        <p>
          No jogo são <K>duas tabelas</K>: salas e objetos. Quando cada pessoa tiver um ✓ em cada
          uma, toque em Enviar.
        </p>
        <p>
          Acertar no primeiro envio vale mais. Marcar e desmarcar é livre: só conta como contradição
          se você <K tone="coral">enviar</K> com dois ✓ na mesma linha ou coluna. Aí as casas ficam
          vermelhas, o envio não é gasto e você corrige.
        </p>
      </>
    ),
    facts: [
      ['3', 'envios possíveis'],
      ['100 · 50 · 25%', 'do 1º ao 3º envio'],
      ['✕ · ✓', 'não é · é'],
    ],
  },
  en: {
    clues: ['Ada is in Room 1.', 'Bruno is not in Room 3.'],
    s1t: 'A mystery with clues',
    s1: (
      <>
        <p>
          Each person is in <K>one room</K> and holds <K>one object</K>. The clues (premises) give
          you everything you need to work out who is where.
        </p>
        <p>No clue is extra and none is missing.</p>
      </>
    ),
    s2t: 'Mark what you find out',
    s2: (
      <>
        <p>
          Tap a cell to cycle: empty → <K tone="coral">✕ (no)</K> → <K tone="sage">✓ (yes)</K>.
        </p>
        <p>Solve this mini mystery with the two clues.</p>
      </>
    ),
    rooms: 'Rooms',
    contradiction: 'Contradiction: two ✓ in the same row or column.',
    solved: 'Solved! Ada in 1, Bruno in 2, Clara in 3.',
    hint: 'Start with the surest clue: Ada’s.',
    reset: 'Clear',
    s3t: 'Submit when you are sure',
    s3: (
      <>
        <p>
          The game has <K>two tables</K>: rooms and objects. When each person has one ✓ in each, tap
          Submit.
        </p>
        <p>
          Getting it on the first submit is worth more. Marking and unmarking is free: it only
          counts as a contradiction if you <K tone="coral">submit</K> with two ✓ in one row or
          column. Those cells turn red, the submit is not used up, and you fix it.
        </p>
      </>
    ),
    facts: [
      ['3', 'submits allowed'],
      ['100 · 50 · 25%', '1st to 3rd submit'],
      ['✕ · ✓', 'no · yes'],
    ],
  },
};
type Tx = (typeof TXT)['pt'];

const empty = (): Mark[][] => [0, 1, 2].map(() => [0, 0, 0] as Mark[]);

function Clues({ tx }: { tx: Tx }) {
  return (
    <ol className="rules tut-clues">
      {tx.clues.map((c) => (
        <li key={c}>{c}</li>
      ))}
    </ol>
  );
}

function Grid({
  grid,
  onCell,
  tx,
  solved,
}: {
  grid: Mark[][];
  onCell?: (r: number, c: number) => void;
  tx: Tx;
  solved?: boolean;
}) {
  const t = useT();
  const people = [0, 1, 2].map((k) => t(`syl.e.${k}`));
  return (
    <div className="sy-table">
      <div className="eyebrow" style={{ marginBottom: 8 }}>
        {tx.rooms}
      </div>
      <div
        className="sy-grid"
        style={{ gridTemplateColumns: 'minmax(56px, auto) repeat(3, 44px)' }}
      >
        <span />
        {['1', '2', '3'].map((c) => (
          <span key={c} className="sy-head">
            {c}
          </span>
        ))}
        {people.map((person, r) => (
          <div key={person} style={{ display: 'contents' }}>
            <span className="sy-row">{person}</span>
            {[0, 1, 2].map((c) => {
              const m = grid[r]?.[c] ?? 0;
              return (
                <button
                  key={c}
                  type="button"
                  className={`sy-cell m${m} ${solved && m === 2 ? 'rev' : ''}`}
                  onClick={() => onCell?.(r, c)}
                  style={onCell ? undefined : { cursor: 'default' }}
                  aria-label={`${person} ${c + 1}`}
                >
                  {m === 1 && <Icon name="x" size={16} />}
                  {m === 2 && <Icon name="check" size={16} />}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function IntroDemo({ tx }: { tx: Tx }) {
  return (
    <div className="demo-col" style={{ gap: 12, width: '100%', maxWidth: 360 }}>
      <Clues tx={tx} />
      <Grid grid={empty()} tx={tx} />
    </div>
  );
}

function TryDemo({ tx }: { tx: Tx }) {
  const [grid, setGrid] = useState<Mark[][]>(empty);
  const checks = grid.map((row) => row.indexOf(2));
  const bad =
    grid.some((row) => row.filter((m) => m === 2).length > 1) ||
    [0, 1, 2].some((c) => grid.filter((row) => row[c] === 2).length > 1);
  const solved = !bad && checks.every((c, r) => c === SOLUTION[r]);
  const touched = grid.some((row) => row.some((m) => m !== 0));

  function cell(r: number, c: number) {
    if (solved) return;
    const g = grid.map((row) => row.slice());
    const m = (((g[r]?.[c] ?? 0) + 1) % 3) as Mark;
    (g[r] as Mark[])[c] = m;
    setGrid(g);
    const nowSolved = g.every(
      (row, rr) => row.indexOf(2) === SOLUTION[rr] && row.filter((x) => x === 2).length === 1,
    );
    if (nowSolved) sfx.complete();
    else sfx.tap();
  }

  return (
    <div className="demo-col" style={{ gap: 10, width: '100%', maxWidth: 360 }}>
      <Clues tx={tx} />
      <Grid grid={grid} onCell={cell} tx={tx} solved={solved} />
      <div className={`demo-feedback ${solved ? 'good' : bad ? 'bad' : ''}`}>
        {solved ? tx.solved : bad ? tx.contradiction : touched ? '' : tx.hint}
      </div>
      {touched && !solved && (
        <button type="button" className="btn sm ghost" onClick={() => setGrid(empty())}>
          <Icon name="refresh" size={14} />
          {tx.reset}
        </button>
      )}
    </div>
  );
}

export default function SyllogismTutorial({ onStart }: TutorialProps) {
  const lang = useLang();
  const tx = TXT[lang];
  const steps: Step[] = [
    { title: tx.s1t, body: tx.s1, visual: <IntroDemo tx={tx} /> },
    { title: tx.s2t, body: tx.s2, visual: <TryDemo tx={tx} /> },
    { title: tx.s3t, body: tx.s3, visual: <Facts items={tx.facts} /> },
  ];
  return <Tutorial steps={steps} onStart={onStart} />;
}
