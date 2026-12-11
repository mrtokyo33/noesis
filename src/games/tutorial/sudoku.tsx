import { useState } from 'react';
import { Facts, K, Tutorial, type Step, type TutorialProps } from './Tutorial';
import { useLang, useTicker } from './hooks';
import { useTimers } from '../common';
import { Icon } from '@/components/Icon';
import { sfx } from '@/lib/audio';
import '../sudoku/sudoku.css';

/** A 4×4 sudoku (2×2 boxes, digits 1–4) to learn on. */
const SOLUTION = [1, 2, 3, 4, 3, 4, 1, 2, 2, 1, 4, 3, 4, 3, 2, 1];
/** Cells left empty in the pen demo; each one has a single answer. */
const PEN_BLANKS = [1, 6, 12];
/** Cells left empty in the pencil demo. */
const NOTE_BLANKS = [1, 2, 5, 6, 12];
/** The 4 boxes of a 4×4 grid, cell indices in reading order. */
const BOXES = [
  [0, 1, 4, 5],
  [2, 3, 6, 7],
  [8, 9, 12, 13],
  [10, 11, 14, 15],
];

const TXT = {
  pt: {
    s1t: 'Complete a grade',
    s1: (
      <>
        <p>
          Cada <K tone="slate">linha</K>, cada <K tone="slate">coluna</K> e cada{' '}
          <K tone="slate">bloco</K> precisa ter todos os números, <K>sem repetir</K>.
        </p>
        <p>Aqui é 4×4, com números de 1 a 4. No jogo é 9×9, com 1 a 9.</p>
      </>
    ),
    units: ['linha', 'coluna', 'bloco'],
    s2t: 'Caneta: escreva a resposta',
    s2: (
      <>
        <p>
          Toque numa casa vazia e depois no número. Com a <K>caneta</K>, o número fica azul se
          estiver certo e <K tone="coral">vermelho</K> se estiver errado.
        </p>
        <p>Complete as 3 casas vazias.</p>
      </>
    ),
    pick: 'Toque numa casa vazia',
    good: 'Certo!',
    bad: 'Errado: no jogo, isso soma 30 s',
    allDone: 'Muito bem! Grade completa.',
    s3t: 'Lápis: anote as possibilidades',
    s3: (
      <>
        <p>
          Em dúvida? Troque para o <K tone="slate">lápis</K> e anote os números que <K>podem</K> ir
          na casa. Notas nunca contam como erro.
        </p>
        <p>Toque numa casa e anote alguns números.</p>
      </>
    ),
    pen: 'Caneta',
    pencil: 'Lápis',
    s4t: 'Como conta ponto',
    s4: (
      <>
        <p>
          Vale o <K>tempo total</K>. Cada número errado com a caneta soma <K>30 s</K>.
        </p>
        <p>Se você sair no meio, o jogo fica salvo e continua de onde parou.</p>
      </>
    ),
    facts: [
      ['1–9', 'em cada linha, coluna e bloco'],
      ['+30 s', 'por número errado'],
      ['4', 'níveis de dificuldade'],
    ],
  },
  en: {
    s1t: 'Fill the grid',
    s1: (
      <>
        <p>
          Every <K tone="slate">row</K>, every <K tone="slate">column</K> and every{' '}
          <K tone="slate">box</K> must hold all the numbers, <K>with no repeats</K>.
        </p>
        <p>This one is 4×4, with numbers 1 to 4. The game is 9×9, with 1 to 9.</p>
      </>
    ),
    units: ['row', 'column', 'box'],
    s2t: 'Pen: write the answer',
    s2: (
      <>
        <p>
          Tap an empty cell, then a number. With the <K>pen</K>, the number turns blue when it is
          right and <K tone="coral">red</K> when it is wrong.
        </p>
        <p>Fill the 3 empty cells.</p>
      </>
    ),
    pick: 'Tap an empty cell',
    good: 'Right!',
    bad: 'Wrong: in the game this adds 30 s',
    allDone: 'Well done! Grid complete.',
    s3t: 'Pencil: note the options',
    s3: (
      <>
        <p>
          Not sure? Switch to the <K tone="slate">pencil</K> and note the numbers that <K>could</K>{' '}
          go in the cell. Notes never count as mistakes.
        </p>
        <p>Tap a cell and note a few numbers.</p>
      </>
    ),
    pen: 'Pen',
    pencil: 'Pencil',
    s4t: 'How scoring works',
    s4: (
      <>
        <p>
          Your <K>total time</K> counts. Each wrong number written with the pen adds <K>30 s</K>.
        </p>
        <p>If you leave halfway, the game is saved and picks up where you left off.</p>
      </>
    ),
    facts: [
      ['1–9', 'in every row, column and box'],
      ['+30 s', 'per wrong number'],
      ['4', 'difficulty levels'],
    ],
  },
};
type Tx = (typeof TXT)['pt'];

const row = (i: number) => Math.floor(i / 4);
const col = (i: number) => i % 4;

function MiniBoard({
  values,
  blanks = [],
  wrong = [],
  notes = {},
  sel = null,
  lit = [],
  onPick,
}: {
  values: number[];
  /** Cells the player fills (the others are givens). */
  blanks?: number[];
  wrong?: number[];
  notes?: Record<number, number[]>;
  sel?: number | null;
  lit?: number[];
  onPick?: (i: number) => void;
}) {
  return (
    <div className="sd-board sd-mini">
      {BOXES.map((box, b) => (
        <div key={b} className="sd-box">
          {box.map((i) => {
            const v = values[i] ?? 0;
            const cls = [
              'sd-cell',
              !v ? '' : !blanks.includes(i) ? 'given' : wrong.includes(i) ? 'wrong' : 'user',
              sel === i ? 'sel' : lit.includes(i) ? 'peer lit' : '',
            ].join(' ');
            return (
              <button
                key={i}
                type="button"
                tabIndex={onPick ? 0 : -1}
                className={cls}
                onClick={() => onPick?.(i)}
                style={onPick ? undefined : { cursor: 'default' }}
              >
                {v ? (
                  <span className="sd-digit">{v}</span>
                ) : notes[i]?.length ? (
                  <span className="sd-notes">
                    {[1, 2, 3, 4].map((d) => (
                      <i key={d}>{notes[i]?.includes(d) ? d : ''}</i>
                    ))}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** Row → column → box, highlighted in turn. */
function RulesDemo({ tx }: { tx: Tx }) {
  const k = useTicker(1400, 3);
  const lit = k === 0 ? [4, 5, 6, 7] : k === 1 ? [2, 6, 10, 14] : (BOXES[3] as number[]);
  return (
    <div className="demo-col">
      <MiniBoard values={SOLUTION} lit={lit} />
      <span key={k} className="chip slate pop">
        {tx.units[k]}: 1 2 3 4
      </span>
    </div>
  );
}

function PenDemo({ tx }: { tx: Tx }) {
  const later = useTimers();
  const [values, setValues] = useState(() =>
    SOLUTION.map((v, i) => (PEN_BLANKS.includes(i) ? 0 : v)),
  );
  const [sel, setSel] = useState<number | null>(null);
  const [fb, setFb] = useState<'good' | 'bad' | null>(null);
  const done = values.every((v, i) => v === SOLUTION[i]);

  function write(d: number) {
    if (sel === null || !PEN_BLANKS.includes(sel) || values[sel] === SOLUTION[sel]) return;
    const next = values.slice();
    next[sel] = d;
    setValues(next);
    const ok = SOLUTION[sel] === d;
    setFb(ok ? 'good' : 'bad');
    if (ok) {
      if (next.every((v, i) => v === SOLUTION[i])) sfx.complete();
      else sfx.good();
    } else sfx.bad();
    later(() => setFb(null), 1400);
  }

  const wrong = PEN_BLANKS.filter((i) => values[i] && values[i] !== SOLUTION[i]);
  return (
    <div className="demo-col" style={{ gap: 10 }}>
      <MiniBoard
        values={values}
        blanks={PEN_BLANKS}
        wrong={wrong}
        sel={sel}
        lit={
          sel === null
            ? []
            : SOLUTION.map((_, i) => i).filter(
                (i) => i !== sel && (row(i) === row(sel) || col(i) === col(sel)),
              )
        }
        onPick={(i) => setSel(PEN_BLANKS.includes(i) ? i : null)}
      />
      <MiniPad onDigit={write} disabled={sel === null || done} />
      <span
        className={`demo-feedback ${done || fb === 'good' ? 'good' : fb === 'bad' ? 'bad' : ''}`}
      >
        {done
          ? tx.allDone
          : fb === 'good'
            ? tx.good
            : fb === 'bad'
              ? tx.bad
              : sel === null
                ? tx.pick
                : ''}
      </span>
    </div>
  );
}

function PencilDemo({ tx }: { tx: Tx }) {
  const [sel, setSel] = useState<number | null>(1);
  const [notes, setNotes] = useState<Record<number, number[]>>({ 2: [3, 4] });
  const [tool, setTool] = useState<'pen' | 'pencil'>('pencil');
  const values = SOLUTION.map((v, i) => (NOTE_BLANKS.includes(i) ? 0 : v));

  function note(d: number) {
    if (sel === null) return;
    if (tool === 'pen') {
      setTool('pencil');
      return;
    }
    const cur = notes[sel] ?? [];
    setNotes({ ...notes, [sel]: cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d] });
    sfx.tap();
  }

  return (
    <div className="demo-col" style={{ gap: 10 }}>
      <MiniBoard
        values={values}
        blanks={NOTE_BLANKS}
        notes={notes}
        sel={sel}
        onPick={(i) => setSel(NOTE_BLANKS.includes(i) ? i : null)}
      />
      <div className="sd-mode sd-mini-mode" role="radiogroup">
        {(['pen', 'pencil'] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={tool === m}
            className={tool === m ? 'on' : ''}
            onClick={() => setTool(m)}
          >
            <Icon name={m} size={16} />
            <span>{tx[m]}</span>
          </button>
        ))}
      </div>
      <MiniPad onDigit={note} disabled={sel === null} pencil={tool === 'pencil'} />
    </div>
  );
}

function MiniPad({
  onDigit,
  disabled,
  pencil,
}: {
  onDigit: (d: number) => void;
  disabled?: boolean;
  pencil?: boolean;
}) {
  return (
    <div className={`sd-pad sd-mini-pad ${pencil ? 'pencil' : ''}`}>
      {[1, 2, 3, 4].map((d) => (
        <button key={d} type="button" disabled={disabled} onClick={() => onDigit(d)}>
          <span className="d">{d}</span>
        </button>
      ))}
    </div>
  );
}

export default function SudokuTutorial({ onStart }: TutorialProps) {
  const lang = useLang();
  const tx = TXT[lang];
  const steps: Step[] = [
    { title: tx.s1t, body: tx.s1, visual: <RulesDemo tx={tx} /> },
    { title: tx.s2t, body: tx.s2, visual: <PenDemo tx={tx} /> },
    { title: tx.s3t, body: tx.s3, visual: <PencilDemo tx={tx} /> },
    { title: tx.s4t, body: tx.s4, visual: <Facts items={tx.facts} /> },
  ];
  return <Tutorial steps={steps} onStart={onStart} />;
}
