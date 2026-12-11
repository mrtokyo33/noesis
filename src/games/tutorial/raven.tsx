import { useState } from 'react';
import { Facts, K, Tutorial, type Step, type TutorialProps } from './Tutorial';
import { useLang, useTicker } from './hooks';
import { FigureSvg } from '../raven/Raven';
import type { Figure } from '../raven/logic';
import { useKeyDown } from '../common';
import { Icon } from '@/components/Icon';
import { sfx } from '@/lib/audio';

const poly = (sides: number, rot: number, stroke = 1, fill = 0): Figure => ({
  kind: 'poly',
  sides,
  rot,
  stroke,
  fill,
  segs: 0,
});
const segs = (mask: number, stroke = 1): Figure => ({
  kind: 'segs',
  sides: 0,
  rot: 0,
  stroke,
  fill: 0,
  segs: mask,
});

const ROWS = [3, 4, 5];
const COLS = [0, 45, 90];
const CELLS: Figure[] = ROWS.flatMap((s) => COLS.map((r) => poly(s, r)));
const ANSWER = CELLS[8] as Figure;

type OptKind = 'right' | 'rot' | 'shape' | 'both';
const OPTIONS: { fig: Figure; kind: OptKind }[] = [
  { fig: poly(5, 45), kind: 'rot' },
  { fig: poly(4, 90), kind: 'shape' },
  { fig: ANSWER, kind: 'right' },
  { fig: poly(6, 0), kind: 'both' },
];

const TXT = {
  pt: {
    s1t: 'Complete o padrão',
    s1: (
      <>
        <p>
          As figuras da grade seguem <K>regras</K>. A última casa está vazia: escolha, entre as
          opções embaixo, a figura que <K>encaixa nas regras</K>.
        </p>
        <p>Não precisa adivinhar: dá para descobrir olhando com calma.</p>
      </>
    ),
    s2t: 'Primeiro, leia as linhas →',
    s2: (
      <>
        <p>
          Olhe uma linha de cada vez, da esquerda para a direita. O que <K>se repete</K>?
        </p>
        <p>
          Aqui, cada linha tem sempre a mesma forma: <K tone="slate">triângulo</K>,{' '}
          <K tone="slate">quadrado</K> e <K tone="slate">pentágono</K>.
        </p>
      </>
    ),
    rowLabels: ['triângulo', 'quadrado', 'pentágono'],
    s3t: 'Depois, leia as colunas ↓',
    s3: (
      <>
        <p>
          Agora compare as colunas. O que <K>muda</K> de uma para a próxima?
        </p>
        <p>
          A figura <K tone="slate">gira 45°</K> por coluna. Siga o tracinho com a bolinha: ele
          mostra para onde a figura aponta.
        </p>
      </>
    ),
    colLabels: ['0°', '+45°', '+90°'],
    s4t: 'Sua vez',
    s4: (
      <>
        <p>
          Junte as duas regras: a última linha é de <K>pentágonos</K>, e a última coluna está{' '}
          <K>girada 90°</K>. Qual opção é essa?
        </p>
      </>
    ),
    fb: {
      right: 'Isso! Pentágono (regra da linha) girado 90° (regra da coluna).',
      rot: 'A forma está certa, mas o giro não: na última coluna são 90°.',
      shape: 'O giro está certo, mas a última linha é sempre de pentágonos.',
      both: 'Forma e giro errados. Veja a linha e a coluna da casa vazia.',
    } as Record<OptKind, string>,
    tryIt: 'Clique numa opção (ou tecle 1 a 4).',
    s5t: 'Os tipos de regra',
    s5: (
      <>
        <p>
          Cada matriz mistura <K>2 ou 3 regras</K>. Resolva uma por vez: forma, giro, traço,
          preenchimento.
        </p>
        <p>
          A mais difícil é a <K tone="amber">sobreposição</K>: o 3º desenho fica só com os riscos
          que aparecem em <K>um</K> dos dois primeiros.
        </p>
      </>
    ),
    rules: ['Giro', 'Lados', 'Espessura do traço', 'Preenchimento', 'Sobreposição'],
    s6t: 'Como conta ponto',
    s6: (
      <>
        <p>
          Acertar de primeira vale tudo; na segunda tentativa vale metade. Se travar, use uma{' '}
          <K>dica</K>: ela mostra uma regra, mas custa um pouco de nota.
        </p>
      </>
    ),
    facts: [
      ['3', 'matrizes, da fácil à difícil'],
      ['2', 'tentativas por matriz'],
      ['−2,5 T', 'por dica usada'],
      ['1–8', 'teclas das opções'],
    ],
  },
  en: {
    s1t: 'Complete the pattern',
    s1: (
      <>
        <p>
          The figures in the grid follow <K>rules</K>. The last cell is empty: from the options
          below, pick the figure that <K>fits the rules</K>.
        </p>
        <p>No guessing needed: you can work it out by looking calmly.</p>
      </>
    ),
    s2t: 'First, read the rows →',
    s2: (
      <>
        <p>
          Look at one row at a time, left to right. What <K>stays the same</K>?
        </p>
        <p>
          Here each row always has the same shape: <K tone="slate">triangle</K>,{' '}
          <K tone="slate">square</K> and <K tone="slate">pentagon</K>.
        </p>
      </>
    ),
    rowLabels: ['triangle', 'square', 'pentagon'],
    s3t: 'Then, read the columns ↓',
    s3: (
      <>
        <p>
          Now compare the columns. What <K>changes</K> from one to the next?
        </p>
        <p>
          The figure <K tone="slate">turns 45°</K> per column. Follow the little line with the dot:
          it shows where the figure points.
        </p>
      </>
    ),
    colLabels: ['0°', '+45°', '+90°'],
    s4t: 'Your turn',
    s4: (
      <>
        <p>
          Put both rules together: the last row is <K>pentagons</K>, and the last column is{' '}
          <K>turned 90°</K>. Which option is that?
        </p>
      </>
    ),
    fb: {
      right: 'Yes! Pentagon (row rule) turned 90° (column rule).',
      rot: 'Right shape, wrong turn: the last column is 90°.',
      shape: 'Right turn, but the last row is always pentagons.',
      both: 'Shape and turn are both wrong. Check the empty cell’s row and column.',
    } as Record<OptKind, string>,
    tryIt: 'Click an option (or press 1 to 4).',
    s5t: 'Kinds of rules',
    s5: (
      <>
        <p>
          Each matrix mixes <K>2 or 3 rules</K>. Solve one at a time: shape, turn, stroke, fill.
        </p>
        <p>
          The hardest is the <K tone="amber">overlay</K>: the 3rd drawing keeps only the lines that
          appear in <K>one</K> of the first two.
        </p>
      </>
    ),
    rules: ['Turn', 'Sides', 'Stroke weight', 'Fill', 'Overlay'],
    s6t: 'How scoring works',
    s6: (
      <>
        <p>
          Right on the first try counts fully; on the second, half. If you get stuck, use a{' '}
          <K>hint</K>: it reveals one rule but costs a little score.
        </p>
      </>
    ),
    facts: [
      ['3', 'matrices, easy to hard'],
      ['2', 'tries per matrix'],
      ['−2.5 T', 'per hint used'],
      ['1–8', 'option keys'],
    ],
  },
};
type Tx = (typeof TXT)['pt'];

export function HatchDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        <pattern
          id="nz-hatch"
          patternUnits="userSpaceOnUse"
          width="6"
          height="6"
          patternTransform="rotate(45)"
        >
          <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(242,243,245,0.75)" strokeWidth="1.5" />
        </pattern>
      </defs>
    </svg>
  );
}

function Matrix({
  hl,
  filled,
  labels,
}: {
  hl?: (k: number) => boolean;
  filled?: Figure | null;
  labels?: { side?: string[]; top?: string[] };
}) {
  return (
    <div className="mx-wrap">
      {labels?.top && (
        <div className="mx-top">
          {labels.top.map((l, k) => (
            <span key={l} className={`demo-label ${hl?.(k) ? 'hot' : ''}`}>
              {l}
            </span>
          ))}
        </div>
      )}
      <div className="mx-body">
        <div className="mx" style={{ gridTemplateColumns: 'repeat(3, auto)' }}>
          {CELLS.map((f, k) =>
            k === 8 && !filled ? (
              <div key={k} className={`mx-cell q ${hl?.(k) ? 'hl' : ''}`}>
                ?
              </div>
            ) : (
              <div key={k} className={`mx-cell ${hl?.(k) ? 'hl' : ''} ${k === 8 ? 'pop' : ''}`}>
                <FigureSvg fig={k === 8 && filled ? filled : f} size={52} />
              </div>
            ),
          )}
        </div>
        {labels?.side && (
          <div className="mx-side">
            {labels.side.map((l, k) => (
              <span key={l} className={`demo-label ${hl?.(k * 3) ? 'hot' : ''}`}>
                {l}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function IntroDemo() {
  return (
    <div className="demo-col" style={{ gap: 12 }}>
      <Matrix />
      <div className="mx-opts" style={{ opacity: 0.55 }}>
        {OPTIONS.map((o, k) => (
          <span key={k} className="mx-opt" style={{ cursor: 'default' }}>
            <FigureSvg fig={o.fig} size={42} />
          </span>
        ))}
      </div>
    </div>
  );
}

function RowsDemo({ tx }: { tx: Tx }) {
  const r = useTicker(1300, 3);
  return <Matrix hl={(k) => Math.floor(k / 3) === r} labels={{ side: tx.rowLabels }} />;
}

function ColsDemo({ tx }: { tx: Tx }) {
  const c = useTicker(1300, 3);
  return <Matrix hl={(k) => k % 3 === c} labels={{ top: tx.colLabels }} />;
}

function TryDemo({ tx }: { tx: Tx }) {
  const [picked, setPicked] = useState<number[]>([]);
  const last = picked[picked.length - 1];
  const solved = last !== undefined && OPTIONS[last]?.kind === 'right';

  function choose(k: number) {
    if (solved || picked.includes(k)) return;
    setPicked([...picked, k]);
    if (OPTIONS[k]?.kind === 'right') sfx.good();
    else sfx.bad();
  }

  useKeyDown((e) => {
    const k = Number(e.key);
    if (k >= 1 && k <= OPTIONS.length) choose(k - 1);
  });

  const msg = last === undefined ? tx.tryIt : tx.fb[OPTIONS[last]?.kind ?? 'both'];
  return (
    <div className="demo-col" style={{ gap: 10 }}>
      <Matrix filled={solved ? ANSWER : null} hl={(k) => k === 8 && !solved} />
      <div className="mx-opts">
        {OPTIONS.map((o, k) => {
          const state = picked.includes(k) ? (o.kind === 'right' ? 'good' : 'bad') : '';
          return (
            <button
              key={k}
              type="button"
              className={`mx-opt ${state}`}
              onClick={() => choose(k)}
              aria-label={String(k + 1)}
            >
              <FigureSvg fig={o.fig} size={42} />
              <span className="mx-key">{k + 1}</span>
            </button>
          );
        })}
      </div>
      <div
        key={msg}
        className={`demo-feedback rise ${last === undefined ? '' : solved ? 'good' : 'bad'}`}
        style={last === undefined ? { color: 'var(--text-2)', fontWeight: 500 } : undefined}
      >
        {msg}
      </div>
    </div>
  );
}

const A = 0b00110101;
const B = 0b01010011;

function RulesDemo({ tx }: { tx: Tx }) {
  const rows: Figure[][] = [
    [poly(4, 0), poly(4, 45), poly(4, 90)],
    [poly(3, 0), poly(4, 0), poly(5, 0)],
    [poly(6, 0, 0), poly(6, 0, 1), poly(6, 0, 2)],
    [poly(4, 0, 1, 0), poly(4, 0, 1, 1), poly(4, 0, 1, 2)],
    [segs(A), segs(B), segs(A ^ B)],
  ];
  return (
    <div className="rule-cards">
      <HatchDefs />
      {rows.map((figs, k) => (
        <div key={k} className={`rule-card ${k === 4 ? 'wide' : ''}`}>
          <span className="demo-label">{tx.rules[k]}</span>
          <div className="demo-row">
            {figs.map((f, j) => (
              <span key={j} className="row" style={{ '--gap': '2px' } as React.CSSProperties}>
                {k === 4 && j === 2 && <span className="dim small">=</span>}
                <FigureSvg fig={f} size={38} />
                {k !== 4 && j < 2 && <Icon name="arrowRight" size={12} className="dim" />}
                {k === 4 && j === 0 && <span className="dim small">+</span>}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function RavenTutorial({ onStart }: TutorialProps) {
  const lang = useLang();
  const tx = TXT[lang];
  const steps: Step[] = [
    { title: tx.s1t, body: tx.s1, visual: <IntroDemo /> },
    { title: tx.s2t, body: tx.s2, visual: <RowsDemo tx={tx} /> },
    { title: tx.s3t, body: tx.s3, visual: <ColsDemo tx={tx} /> },
    { title: tx.s4t, body: tx.s4, visual: <TryDemo tx={tx} /> },
    { title: tx.s5t, body: tx.s5, visual: <RulesDemo tx={tx} /> },
    { title: tx.s6t, body: tx.s6, visual: <Facts items={tx.facts} /> },
  ];
  return <Tutorial steps={steps} onStart={onStart} />;
}
