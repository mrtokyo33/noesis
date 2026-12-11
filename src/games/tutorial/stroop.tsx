import { useState } from 'react';
import { Facts, K, Tutorial, type Step, type TutorialProps } from './Tutorial';
import { useLang } from './hooks';
import type { Rule, StroopColor } from '../stroop/logic';
import { useKeyDown, useTimers } from '../common';
import { Icon } from '@/components/Icon';
import { Kbd } from '@/components/ui';
import { useT } from '@/lib/i18n';
import { sfx } from '@/lib/audio';
import '../stroop/stroop.css';

const INKS = ['var(--ink-red)', 'var(--ink-green)', 'var(--ink-blue)'] as const;
const KEYS: Record<string, StroopColor> = {
  arrowleft: 0,
  '1': 0,
  arrowdown: 1,
  '2': 1,
  arrowright: 2,
  '3': 2,
};

interface Card {
  word: StroopColor;
  ink: StroopColor;
  rule: Rule;
}

const INK_CARDS: Card[] = [
  { word: 1, ink: 2, rule: 'ink' },
  { word: 0, ink: 1, rule: 'ink' },
];
const WORD_CARDS: Card[] = [
  { word: 0, ink: 1, rule: 'word' },
  { word: 2, ink: 0, rule: 'word' },
];
const MIXED: Card[] = [
  { word: 2, ink: 0, rule: 'ink' },
  { word: 1, ink: 1, rule: 'ink' },
  { word: 0, ink: 2, rule: 'word' },
  { word: 1, ink: 0, rule: 'ink' },
  { word: 2, ink: 1, rule: 'word' },
  { word: 0, ink: 2, rule: 'word' },
];

const TXT = {
  pt: {
    s1t: 'Palavra e tinta brigam',
    s1: (
      <>
        <p>
          Vai aparecer o <K>nome de uma cor</K> pintado com uma <K>tinta</K>. Muitas vezes eles não
          combinam: a palavra AZUL pode estar pintada de vermelho.
        </p>
        <p>
          O que você responde depende só da <K>moldura</K> da carta. Não tem nenhum aviso escrito:
          olhe a borda.
        </p>
      </>
    ),
    wordIs: 'está escrito',
    inkIs: 'a tinta é',
    frameInk: 'cor da tinta',
    frameWord: 'a palavra',
    s2t: 'Moldura grossa: cor da tinta',
    s2: (
      <>
        <p>
          Borda <K>branca, grossa e contínua</K>: responda <K>a cor da tinta</K>. Ignore o que está
          escrito.
        </p>
        <p>
          Tente: use <Kbd>←</Kbd> <Kbd>↓</Kbd> <Kbd>→</Kbd> ou toque nos botões.
        </p>
      </>
    ),
    s3t: 'Moldura tracejada: a palavra',
    s3: (
      <>
        <p>
          Borda <K>tracejada</K>: responda <K>o que está escrito</K>. Ignore a cor da tinta.
        </p>
        <p>Tente estas duas.</p>
      </>
    ),
    s4t: 'A regra troca sem avisar',
    s4: (
      <>
        <p>
          A moldura muda a cada <K>1 a 3 cartas</K>, sem nenhum aviso. Por isso, antes de cada
          palavra, confira a borda.
        </p>
        <p>Dica: a moldura já aparece um instante antes da palavra.</p>
      </>
    ),
    s5t: 'O ritmo do jogo',
    s5: (
      <>
        <p>
          A barra embaixo da carta mostra o tempo que falta. Seja rápido, mas <K>acerte</K>: chutar
          não ajuda, a velocidade só conta quando a resposta está certa.
        </p>
        <p>Acertos seguidos fazem combo.</p>
      </>
    ),
    facts: [
      ['30', 'cartas'],
      ['2,5 s', 'para cada resposta'],
      ['← ↓ →', 'ou toque'],
      ['×3+', 'acertos seguidos = combo'],
    ],
    okInk: (c: string) => `Certo! Moldura grossa: a tinta é ${c}.`,
    okWord: (c: string) => `Certo! Moldura tracejada: está escrito ${c}.`,
    badInk: (c: string) =>
      `A moldura era grossa, então valia a TINTA: ela é ${c}, não importa o que está escrito.`,
    badWord: (c: string) =>
      `A moldura era tracejada, então valia a PALAVRA: está escrito ${c}, não importa a tinta.`,
    done: (k: number, n: number) => `Pronto: ${k} de ${n} certas.`,
    again: 'De novo',
  },
  en: {
    s1t: 'Word and ink disagree',
    s1: (
      <>
        <p>
          You will see the <K>name of a color</K> painted in an <K>ink</K>. Often they do not match:
          the word BLUE may be painted red.
        </p>
        <p>
          What you answer depends only on the card’s <K>frame</K>. There is no written hint: look at
          the border.
        </p>
      </>
    ),
    wordIs: 'it says',
    inkIs: 'the ink is',
    frameInk: 'ink color',
    frameWord: 'the word',
    s2t: 'Thick frame: ink color',
    s2: (
      <>
        <p>
          <K>Thick, solid white</K> border: answer <K>the ink color</K>. Ignore what is written.
        </p>
        <p>
          Try it: use <Kbd>←</Kbd> <Kbd>↓</Kbd> <Kbd>→</Kbd> or tap the buttons.
        </p>
      </>
    ),
    s3t: 'Dashed frame: the word',
    s3: (
      <>
        <p>
          <K>Dashed</K> border: answer <K>what is written</K>. Ignore the ink color.
        </p>
        <p>Try these two.</p>
      </>
    ),
    s4t: 'The rule switches without warning',
    s4: (
      <>
        <p>
          The frame changes every <K>1 to 3 cards</K>, with no warning. So check the border before
          every word.
        </p>
        <p>Tip: the frame shows up a moment before the word.</p>
      </>
    ),
    s5t: 'The pace of the game',
    s5: (
      <>
        <p>
          The bar under the card shows the time left. Be quick, but <K>be right</K>: guessing does
          not help, speed only counts when the answer is correct.
        </p>
        <p>Right answers in a row build a combo.</p>
      </>
    ),
    facts: [
      ['30', 'cards'],
      ['2.5 s', 'per answer'],
      ['← ↓ →', 'or tap'],
      ['×3+', 'in a row = combo'],
    ],
    okInk: (c: string) => `Right! Thick frame: the ink is ${c}.`,
    okWord: (c: string) => `Right! Dashed frame: it says ${c}.`,
    badInk: (c: string) =>
      `The frame was thick, so the INK counted: it is ${c}, whatever is written.`,
    badWord: (c: string) =>
      `The frame was dashed, so the WORD counted: it says ${c}, whatever the ink.`,
    done: (k: number, n: number) => `Done: ${k} of ${n} right.`,
    again: 'Again',
  },
};
type Tx = (typeof TXT)['pt'];

function Example({ tx }: { tx: Tx }) {
  const t = useT();
  return (
    <div className="demo-col" style={{ gap: 12 }}>
      <div className="demo-row">
        <span className="chip">
          {tx.wordIs}: <strong>{t('stroop.c2')}</strong>
        </span>
        <span className="chip">
          {tx.inkIs}:{' '}
          <span className="st-swatch" style={{ '--ink': INKS[0] } as React.CSSProperties} />
          <strong>{t('stroop.c0').toLowerCase()}</strong>
        </span>
      </div>
      <div className="demo-row" style={{ gap: 14 }}>
        {(['ink', 'word'] as Rule[]).map((r) => (
          <div key={r} className="demo-col" style={{ gap: 6 }}>
            <div className={`st-card tut-st-mini ${r === 'ink' ? 'rule-ink' : 'rule-word'}`}>
              <span className="st-word" style={{ color: INKS[0] }}>
                {t('stroop.c2')}
              </span>
            </div>
            <span className="demo-label hot">
              →{' '}
              {r === 'ink'
                ? `${tx.frameInk}: ${t('stroop.c0')}`
                : `${tx.frameWord}: ${t('stroop.c2')}`}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Self-paced mini version of the game, with an explanation after each card. */
function MiniStroop({ cards, tx }: { cards: Card[]; tx: Tx }) {
  const t = useT();
  const later = useTimers();
  const [k, setK] = useState(0);
  const [fb, setFb] = useState<{ choice: StroopColor; ok: boolean } | null>(null);
  const [score, setScore] = useState(0);
  const card = cards[k];
  const name = (c: StroopColor) => t(`stroop.c${c}`).toLowerCase();

  function answer(c: StroopColor) {
    if (!card || fb) return;
    const right = card.rule === 'ink' ? card.ink : card.word;
    const ok = c === right;
    if (ok) {
      sfx.good();
      setScore((s) => s + 1);
    } else sfx.bad();
    setFb({ choice: c, ok });
    later(
      () => {
        setFb(null);
        setK((x) => x + 1);
      },
      ok ? 900 : 2200,
    );
  }

  useKeyDown((e) => {
    const c = KEYS[e.key.toLowerCase()];
    if (c !== undefined) {
      e.preventDefault();
      answer(c);
    }
  });

  if (!card) {
    return (
      <div className="demo-col pop" style={{ gap: 12 }}>
        <div className="intro-icon" style={{ width: 60, height: 60 }}>
          <Icon name={score === cards.length ? 'check' : 'refresh'} size={28} />
        </div>
        <strong>{tx.done(score, cards.length)}</strong>
        <button
          type="button"
          className="btn sm"
          onClick={() => {
            setK(0);
            setScore(0);
          }}
        >
          <Icon name="refresh" size={14} />
          {tx.again}
        </button>
      </div>
    );
  }

  const right = card.rule === 'ink' ? card.ink : card.word;
  const msg = fb
    ? card.rule === 'ink'
      ? fb.ok
        ? tx.okInk(name(card.ink))
        : tx.badInk(name(card.ink))
      : fb.ok
        ? tx.okWord(name(card.word))
        : tx.badWord(name(card.word))
    : '';

  return (
    <div className="demo-col" style={{ gap: 10, width: '100%' }}>
      <div
        className={`st-card on tut-st-card ${card.rule === 'ink' ? 'rule-ink' : 'rule-word'} ${fb ? (fb.ok ? 'flash-good' : 'flash-bad') : ''}`}
      >
        <span key={k} className="st-word" style={{ color: INKS[card.ink] }}>
          {t(`stroop.c${card.word}`)}
        </span>
      </div>
      <div className={`demo-feedback ${fb ? (fb.ok ? 'good' : 'bad') : ''}`}>{msg}</div>
      <div className="answer-row" style={{ maxWidth: 420 }}>
        {([0, 1, 2] as StroopColor[]).map((c) => (
          <button
            key={c}
            type="button"
            className={`answer-btn st-answer ${fb?.choice === c ? (fb.ok ? 'good' : 'bad') : ''} ${fb && !fb.ok && c === right ? 'st-reveal' : ''}`}
            style={{ '--ink': INKS[c], height: 56 } as React.CSSProperties}
            onClick={() => answer(c)}
          >
            <span className="st-swatch" />
            <span className="small">{t(`stroop.c${c}`)}</span>
            <Kbd>{['←', '↓', '→'][c]}</Kbd>
          </button>
        ))}
      </div>
    </div>
  );
}

export default function StroopTutorial({ onStart }: TutorialProps) {
  const lang = useLang();
  const tx = TXT[lang];
  const steps: Step[] = [
    { title: tx.s1t, body: tx.s1, visual: <Example tx={tx} /> },
    {
      title: tx.s2t,
      body: tx.s2,
      visual: <MiniStroop cards={INK_CARDS} tx={tx} />,
      interactive: true,
    },
    {
      title: tx.s3t,
      body: tx.s3,
      visual: <MiniStroop cards={WORD_CARDS} tx={tx} />,
      interactive: true,
    },
    { title: tx.s4t, body: tx.s4, visual: <MiniStroop cards={MIXED} tx={tx} />, interactive: true },
    { title: tx.s5t, body: tx.s5, visual: <Facts items={tx.facts} /> },
  ];
  return <Tutorial steps={steps} onStart={onStart} />;
}
