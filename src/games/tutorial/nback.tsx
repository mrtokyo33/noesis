import { useEffect, useMemo, useState } from 'react';
import { Facts, K, Tutorial, type Step, type TutorialProps } from './Tutorial';
import { useLang, useTicker } from './hooks';
import { LETTERS, POSITIONS } from '../nback/logic';
import { useKeyDown } from '../common';
import { Kbd } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useNoesis } from '@/store/useNoesis';
import { playLetterTone, sfx, speakLetter } from '@/lib/audio';
import type { Lang } from '@/lib/i18n';

interface Card {
  pos: number;
  letter: number;
}
type Kind = 'none' | 'pos' | 'letter' | 'both';
type Slot = Card | 'hidden' | null;

/** Small seeded generator so demos are stable and practice is fresh each time. */
function buildSeq(n: number, kinds: Kind[], seed: number): Card[] {
  let s = seed >>> 0;
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = (pool: readonly number[], except: (number | undefined)[]) => {
    const opts = pool.filter((p) => !except.includes(p));
    return opts[Math.floor(rnd() * opts.length)] as number;
  };
  const out: Card[] = [];
  const all: Kind[] = [...Array<Kind>(n).fill('none'), ...kinds];
  all.forEach((k, i) => {
    const back = out[i - n];
    const prev = out[i - 1];
    const samePos = (k === 'pos' || k === 'both') && back;
    const sameLetter = (k === 'letter' || k === 'both') && back;
    out.push({
      pos: samePos ? back.pos : pick(POSITIONS, [back?.pos, prev?.pos]),
      letter: sameLetter
        ? back.letter
        : pick([0, 1, 2, 3, 4, 5, 6, 7], [back?.letter, prev?.letter]),
    });
  });
  return out;
}

const TXT = {
  pt: {
    back: (k: number) => `${k} atrás`,
    now: 'agora',
    see: 'você vê',
    hear: 'você ouve',
    position: 'POSIÇÃO',
    sound: 'SOM',
    compare: 'compare só estas duas',
    verdict: {
      none: 'Nada igual → não aperte nada',
      pos: 'Mesmo lugar → aperte POSIÇÃO',
      letter: 'Mesma letra → aperte SOM',
      both: 'Os dois iguais → aperte os dois',
    } as Record<Kind, string>,
    s1t: 'O que aparece na tela',
    s1: (
      <>
        <p>
          A cada 3 segundos acontecem <K>duas coisas juntas</K>: um{' '}
          <K tone="slate">quadrado acende</K> em algum lugar da grade e uma{' '}
          <K tone="amber">letra é falada</K>.
        </p>
        <p>Você vai acompanhar as duas ao mesmo tempo.</p>
      </>
    ),
    s2t: (n: number) => `A pergunta: é igual a ${n} atrás?`,
    s2: (n: number) => (
      <>
        <p>
          Em cada rodada, compare a de <K>agora</K> com a de <K>{n} rodadas atrás</K>.
          {n > 1 && ' As do meio não importam.'}
        </p>
        <p>A cada rodada a fila anda, e a comparação anda junto.</p>
      </>
    ),
    s3t: 'Mesmo lugar → POSIÇÃO',
    s3: (n: number) => (
      <>
        <p>
          Se o quadrado acendeu <K tone="sage">no mesmo lugar</K> de {n} rodadas atrás, aperte{' '}
          <K>POSIÇÃO</K> (tecla <Kbd>A</Kbd>).
        </p>
        <p>A letra não importa para esse botão.</p>
      </>
    ),
    s4t: 'Mesma letra → SOM',
    s4: (n: number) => (
      <>
        <p>
          Se a letra falada é <K tone="sage">a mesma</K> de {n} rodadas atrás, aperte <K>SOM</K>{' '}
          (tecla <Kbd>L</Kbd>).
        </p>
        <p>O lugar do quadrado não importa para esse botão.</p>
      </>
    ),
    s5t: 'Os dois, um ou nenhum',
    s5: (
      <>
        <p>
          Os botões são independentes. Na maioria das rodadas <K>nada é igual</K>, e aí você não
          aperta nada.
        </p>
        <p>
          Apertar quando não era igual conta como <K tone="coral">erro</K>. Deixar passar um igual
          também.
        </p>
      </>
    ),
    cases: [
      ['Lugar e letra iguais', 'both'],
      ['Só o lugar igual', 'pos'],
      ['Só a letra igual', 'letter'],
      ['Nada igual (o mais comum)', 'none'],
    ] as [string, Kind][],
    nothing: 'não aperte',
    s6t: 'Como é o jogo de verdade',
    s6: (
      <>
        <p>
          O quadrado aparece <K>só por meio segundo</K> e não fica histórico na tela: você guarda de
          cabeça.
        </p>
        <p>Se for bem, o N sobe no próximo dia. Se for mal, ele desce.</p>
      </>
    ),
    facts: (n: number) => [
      ['3 s', 'por rodada'],
      [`${n}`, `primeiras: só memorize`],
      [`${20 + n}`, 'rodadas no total'],
      ['A · L', 'POSIÇÃO · SOM'],
    ],
    s7t: 'Treino rápido',
    s7: (
      <>
        <p>
          Sem pressa: marque os botões e confira. No começo as rodadas anteriores ficam visíveis;
          depois elas somem para você lembrar de cabeça.
        </p>
      </>
    ),
    round: (i: number, n: number) => `Rodada ${i} de ${n}`,
    hits: (k: number, n: number) => `${k}/${n} certas`,
    memorize: (n: number) => `Só memorize: ainda não existem ${n} rodadas atrás.`,
    noHelp: 'Agora sem cola: lembre de cabeça.',
    pick: 'Marque o que for igual (ou nada) e confira.',
    check: 'Conferir',
    next: 'Próxima',
    space: 'Espaço',
    right: 'Certo!',
    fb: {
      posHit: 'O lugar era igual.',
      posMiss: 'O lugar era igual: faltou POSIÇÃO.',
      posFa: 'O lugar não era igual: não era POSIÇÃO.',
      letHit: 'A letra era igual.',
      letMiss: 'A letra era igual: faltou SOM.',
      letFa: 'A letra não era igual: não era SOM.',
      none: 'Nada era igual, e você não apertou nada.',
    },
    done: (k: number, n: number) => `Você acertou ${k} de ${n} rodadas.`,
    doneGood: 'Mandou bem! Você já pegou o jeito.',
    doneMeh: 'É normal errar no começo. Quer treinar de novo?',
    again: 'Repetir treino',
  },
  en: {
    back: (k: number) => `${k} back`,
    now: 'now',
    see: 'you see',
    hear: 'you hear',
    position: 'POSITION',
    sound: 'SOUND',
    compare: 'compare only these two',
    verdict: {
      none: 'Nothing matches → press nothing',
      pos: 'Same place → press POSITION',
      letter: 'Same letter → press SOUND',
      both: 'Both match → press both',
    } as Record<Kind, string>,
    s1t: 'What you will see',
    s1: (
      <>
        <p>
          Every 3 seconds <K>two things happen together</K>: a <K tone="slate">square lights up</K>{' '}
          somewhere on the grid and a <K tone="amber">letter is spoken</K>.
        </p>
        <p>You follow both at the same time.</p>
      </>
    ),
    s2t: (n: number) => `The question: same as ${n} back?`,
    s2: (n: number) => (
      <>
        <p>
          On every round, compare <K>now</K> with <K>{n} rounds back</K>.
          {n > 1 && ' The ones in between do not matter.'}
        </p>
        <p>Each round the line moves on, and so does the comparison.</p>
      </>
    ),
    s3t: 'Same place → POSITION',
    s3: (n: number) => (
      <>
        <p>
          If the square lit up <K tone="sage">in the same place</K> as {n} rounds back, press{' '}
          <K>POSITION</K> (key <Kbd>A</Kbd>).
        </p>
        <p>The letter does not matter for this button.</p>
      </>
    ),
    s4t: 'Same letter → SOUND',
    s4: (n: number) => (
      <>
        <p>
          If the spoken letter is <K tone="sage">the same</K> as {n} rounds back, press <K>SOUND</K>{' '}
          (key <Kbd>L</Kbd>).
        </p>
        <p>Where the square is does not matter for this button.</p>
      </>
    ),
    s5t: 'Both, one or none',
    s5: (
      <>
        <p>
          The buttons are independent. On most rounds <K>nothing matches</K>, so you press nothing.
        </p>
        <p>
          Pressing when it did not match counts as an <K tone="coral">error</K>. So does letting a
          match go by.
        </p>
      </>
    ),
    cases: [
      ['Place and letter match', 'both'],
      ['Only the place matches', 'pos'],
      ['Only the letter matches', 'letter'],
      ['Nothing matches (most common)', 'none'],
    ] as [string, Kind][],
    nothing: 'press nothing',
    s6t: 'What the real game is like',
    s6: (
      <>
        <p>
          The square shows for <K>only half a second</K> and there is no history on screen: you keep
          it in your head.
        </p>
        <p>Do well and N goes up the next day. Do poorly and it goes down.</p>
      </>
    ),
    facts: (n: number) => [
      ['3 s', 'per round'],
      [`${n}`, 'first ones: just memorise'],
      [`${20 + n}`, 'rounds in total'],
      ['A · L', 'POSITION · SOUND'],
    ],
    s7t: 'Quick practice',
    s7: (
      <>
        <p>
          No rush: mark the buttons and check. At first the earlier rounds stay visible; then they
          disappear so you remember on your own.
        </p>
      </>
    ),
    round: (i: number, n: number) => `Round ${i} of ${n}`,
    hits: (k: number, n: number) => `${k}/${n} right`,
    memorize: (n: number) => `Just memorise: there are no ${n} rounds back yet.`,
    noHelp: 'No help now: remember it yourself.',
    pick: 'Mark what matches (or nothing) and check.',
    check: 'Check',
    next: 'Next',
    space: 'Space',
    right: 'Right!',
    fb: {
      posHit: 'The place matched.',
      posMiss: 'The place matched: POSITION was missing.',
      posFa: 'The place did not match: not POSITION.',
      letHit: 'The letter matched.',
      letMiss: 'The letter matched: SOUND was missing.',
      letFa: 'The letter did not match: not SOUND.',
      none: 'Nothing matched, and you pressed nothing.',
    },
    done: (k: number, n: number) => `You got ${k} of ${n} rounds right.`,
    doneGood: 'Nice! You have got the hang of it.',
    doneMeh: 'Mistakes are normal at first. Practise again?',
    again: 'Practise again',
  },
};
type Tx = (typeof TXT)['pt'];

function MiniGrid({ pos, size, hit }: { pos: number | null; size: number; hit?: boolean }) {
  return (
    <div className="mini-grid" style={{ width: size, height: size }}>
      {Array.from({ length: 9 }, (_, c) => (
        <i key={c} className={c === 4 ? 'ctr' : c === pos ? (hit ? 'hit' : 'on') : ''} />
      ))}
    </div>
  );
}

function LetterChip({ letter, hit }: { letter: number | null; hit?: boolean }) {
  return (
    <span className={`letter-chip ${hit ? 'hit' : ''}`}>
      <Icon name="sound" size={13} />
      {letter === null ? '?' : LETTERS[letter]}
    </span>
  );
}

/** The last n+1 rounds side by side: n-back on the left, now on the right. */
function Tape({
  slots,
  n,
  tx,
  hitPos,
  hitLetter,
}: {
  slots: Slot[];
  n: number;
  tx: Tx;
  hitPos?: boolean;
  hitLetter?: boolean;
}) {
  const size = n >= 4 ? 44 : n === 3 ? 52 : 62;
  return (
    <div className="demo-col">
      <div className="nb-tape">
        {slots.map((c, k) => {
          const isBack = k === 0;
          const isNow = k === slots.length - 1;
          const label = isNow ? tx.now : tx.back(slots.length - 1 - k);
          const cls = isNow ? 'now' : isBack ? 'back' : 'faded';
          return (
            <div key={k} className={`nb-card ${cls}`}>
              <span className={`demo-label ${isNow || isBack ? 'hot' : ''}`}>{label}</span>
              {c === null ? (
                <div className="mini-grid empty" style={{ width: size, height: size }}>
                  —
                </div>
              ) : c === 'hidden' ? (
                <div className="mini-grid empty" style={{ width: size, height: size }}>
                  ?
                </div>
              ) : (
                <MiniGrid pos={c.pos} size={size} hit={(isBack || isNow) && hitPos} />
              )}
              {c === null ? (
                <span className="letter-chip" style={{ opacity: 0.4 }}>
                  —
                </span>
              ) : (
                <LetterChip
                  letter={c === 'hidden' ? null : c.letter}
                  hit={c !== 'hidden' && (isBack || isNow) && hitLetter}
                />
              )}
            </div>
          );
        })}
      </div>
      <span className="tiny dim">⟵ {tx.compare} ⟶</span>
    </div>
  );
}

function kindOf(seq: Card[], i: number, n: number): Kind {
  const a = seq[i - n];
  const b = seq[i];
  if (!a || !b) return 'none';
  const p = a.pos === b.pos;
  const l = a.letter === b.letter;
  return p && l ? 'both' : p ? 'pos' : l ? 'letter' : 'none';
}

function ShowDemo({ tx }: { tx: Tx }) {
  const seq = [
    { pos: 0, letter: 2 },
    { pos: 5, letter: 5 },
    { pos: 7, letter: 7 },
    { pos: 2, letter: 1 },
  ];
  const k = useTicker(750, seq.length * 2);
  const c = seq[Math.floor(k / 2)] as Card;
  const lit = k % 2 === 0;
  return (
    <div className="demo-row" style={{ gap: 28 }}>
      <div className="demo-col">
        <MiniGrid pos={lit ? c.pos : null} size={136} />
        <span className="demo-label">{tx.see}</span>
      </div>
      <div className="demo-col">
        <span className={`letter-chip big ${lit ? '' : 'dim'}`}>
          <Icon name="sound" size={18} />
          {LETTERS[c.letter]}
        </span>
        <span className="demo-label">{tx.hear}</span>
      </div>
    </div>
  );
}

function SlidingDemo({ n, tx }: { n: number; tx: Tx }) {
  const seq = useMemo(() => buildSeq(n, ['none', 'pos', 'none', 'letter', 'none', 'both'], 7), [n]);
  const k = useTicker(2600, seq.length - n);
  const i = n + k;
  const kind = kindOf(seq, i, n);
  return (
    <div className="demo-col">
      <Tape
        slots={seq.slice(i - n, i + 1)}
        n={n}
        tx={tx}
        hitPos={kind === 'pos' || kind === 'both'}
        hitLetter={kind === 'letter' || kind === 'both'}
      />
      <div key={i} className={`demo-feedback ${kind === 'none' ? '' : 'good'} rise`}>
        {tx.verdict[kind]}
      </div>
    </div>
  );
}

function AnswerButtons({ tx, glow }: { tx: Tx; glow: 'pos' | 'letter' }) {
  return (
    <div className="demo-row">
      <span className={`demo-btn ${glow === 'pos' ? 'glow' : ''}`}>
        {tx.position} <Kbd>A</Kbd>
      </span>
      <span className={`demo-btn ${glow === 'letter' ? 'glow' : ''}`}>
        {tx.sound} <Kbd>L</Kbd>
      </span>
    </div>
  );
}

function MatchDemo({ n, tx, kind }: { n: number; tx: Tx; kind: 'pos' | 'letter' }) {
  const seq = useMemo(() => buildSeq(n, [kind], kind === 'pos' ? 11 : 12), [n, kind]);
  return (
    <div className="demo-col" style={{ gap: 14 }}>
      <Tape slots={seq} n={n} tx={tx} hitPos={kind === 'pos'} hitLetter={kind === 'letter'} />
      <AnswerButtons tx={tx} glow={kind} />
    </div>
  );
}

function Cases({ tx }: { tx: Tx }) {
  return (
    <div className="cases">
      {tx.cases.map(([label, kind]) => (
        <div key={kind} className={`case ${kind === 'none' ? 'main' : ''}`}>
          <span>{label}</span>
          <span className="case-ans">
            {kind === 'both' && (
              <>
                <Kbd>A</Kbd>+<Kbd>L</Kbd>
              </>
            )}
            {kind === 'pos' && <Kbd>A</Kbd>}
            {kind === 'letter' && <Kbd>L</Kbd>}
            {kind === 'none' && <span className="muted">{tx.nothing}</span>}
          </span>
        </div>
      ))}
    </div>
  );
}

const PRACTICE: Kind[] = [
  'none',
  'pos',
  'none',
  'letter',
  'both',
  'none',
  'pos',
  'none',
  'letter',
  'none',
];
const WITH_HELP = 6;

function Practice({ n, tx, lang }: { n: number; tx: Tx; lang: Lang }) {
  const audioMode = useNoesis((s) => s.settings.audioMode);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const seq = useMemo(() => buildSeq(n, PRACTICE, seed), [n, seed]);
  const [i, setI] = useState(0);
  const [marks, setMarks] = useState({ pos: false, letter: false });
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState(0);
  const cur = seq[i];
  const buffer = i < n;
  const kind = kindOf(seq, i, n);
  const target = {
    pos: kind === 'pos' || kind === 'both',
    letter: kind === 'letter' || kind === 'both',
  };
  const help = buffer || i - n < WITH_HELP || checked;

  useEffect(() => {
    if (!cur) return;
    const L = LETTERS[cur.letter] as string;
    if (audioMode !== 'voice' || !speakLetter(L, lang)) playLetterTone(cur.letter);
  }, [cur, audioMode, lang]);

  function toggle(k: 'pos' | 'letter') {
    if (buffer || checked || !cur) return;
    setMarks((m) => ({ ...m, [k]: !m[k] }));
    sfx.tap();
  }

  function advance() {
    if (!cur) return;
    if (buffer || checked) {
      setI(i + 1);
      setMarks({ pos: false, letter: false });
      setChecked(false);
      return;
    }
    const ok = marks.pos === target.pos && marks.letter === target.letter;
    if (ok) {
      setScore(score + 1);
      sfx.good();
    } else sfx.bad();
    setChecked(true);
  }

  function restart() {
    setSeed(Math.floor(Math.random() * 1e9));
    setI(0);
    setScore(0);
    setMarks({ pos: false, letter: false });
    setChecked(false);
  }

  useKeyDown((e) => {
    const k = e.key.toLowerCase();
    if (k === 'a') toggle('pos');
    if (k === 'l') toggle('letter');
    if (k === ' ' || k === 'enter') {
      // A practice button focused with Tab activates natively; anything else
      // focused (e.g. the tutorial's own buttons) must not receive the key.
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('.nb-practice button')) return;
      e.preventDefault();
      advance();
    }
  });

  if (!cur) {
    const good = score >= 8;
    return (
      <div className="demo-col pop" style={{ gap: 12, textAlign: 'center' }}>
        <div className="intro-icon" style={{ width: 64, height: 64 }}>
          <Icon name={good ? 'medal' : 'refresh'} size={30} />
        </div>
        <strong style={{ fontSize: 18 }}>{tx.done(score, PRACTICE.length)}</strong>
        <span className="muted small">{good ? tx.doneGood : tx.doneMeh}</span>
        <button type="button" className="btn sm" onClick={restart}>
          <Icon name="refresh" size={14} />
          {tx.again}
        </button>
      </div>
    );
  }

  const slots: Slot[] = Array.from({ length: n + 1 }, (_, k) => {
    const idx = i - n + k;
    if (idx < 0) return null;
    if (idx === i) return cur;
    return help ? (seq[idx] as Card) : 'hidden';
  });

  const lines: string[] = [];
  if (checked) {
    if (target.pos) lines.push(marks.pos ? tx.fb.posHit : tx.fb.posMiss);
    else if (marks.pos) lines.push(tx.fb.posFa);
    if (target.letter) lines.push(marks.letter ? tx.fb.letHit : tx.fb.letMiss);
    else if (marks.letter) lines.push(tx.fb.letFa);
    if (!lines.length) lines.push(tx.fb.none);
  }
  const ok = checked && marks.pos === target.pos && marks.letter === target.letter;
  const btnCls = (k: 'pos' | 'letter') => {
    if (!checked) return marks[k] ? 'pressed' : '';
    if (target[k]) return marks[k] ? 'good' : 'miss';
    return marks[k] ? 'bad' : '';
  };
  const message = buffer
    ? tx.memorize(n)
    : checked
      ? `${ok ? tx.right + ' ' : ''}${lines.join(' ')}`
      : help
        ? tx.pick
        : tx.noHelp;

  return (
    <div className="demo-col nb-practice" style={{ gap: 10, width: '100%' }}>
      <div className="demo-row" style={{ justifyContent: 'space-between', width: '100%' }}>
        <span className="chip num">{tx.round(i + 1, seq.length)}</span>
        <span className="chip sage num">{tx.hits(score, PRACTICE.length)}</span>
      </div>
      <Tape
        slots={slots}
        n={n}
        tx={tx}
        hitPos={checked && target.pos}
        hitLetter={checked && target.letter}
      />
      <div
        className={`demo-feedback ${checked ? (ok ? 'good' : 'bad') : ''}`}
        style={{ fontWeight: checked ? 600 : 500, color: checked ? undefined : 'var(--text-2)' }}
      >
        {message}
      </div>
      <div className="demo-row">
        <button
          type="button"
          className={`demo-btn ${btnCls('pos')}`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => toggle('pos')}
          disabled={buffer}
        >
          {tx.position} <Kbd>A</Kbd>
        </button>
        <button
          type="button"
          className={`demo-btn ${btnCls('letter')}`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => toggle('letter')}
          disabled={buffer}
        >
          {tx.sound} <Kbd>L</Kbd>
        </button>
      </div>
      <button
        type="button"
        className="btn sm"
        onMouseDown={(e) => e.preventDefault()}
        onClick={advance}
      >
        {buffer || checked ? tx.next : tx.check}
        <Kbd>{tx.space}</Kbd>
      </button>
    </div>
  );
}

export default function NBackTutorial({ n, onStart }: TutorialProps) {
  const lang = useLang();
  const tx = TXT[lang];
  const steps: Step[] = [
    { title: tx.s1t, body: tx.s1, visual: <ShowDemo tx={tx} /> },
    { title: tx.s2t(n), body: tx.s2(n), visual: <SlidingDemo n={n} tx={tx} /> },
    { title: tx.s3t, body: tx.s3(n), visual: <MatchDemo n={n} tx={tx} kind="pos" /> },
    { title: tx.s4t, body: tx.s4(n), visual: <MatchDemo n={n} tx={tx} kind="letter" /> },
    { title: tx.s5t, body: tx.s5, visual: <Cases tx={tx} /> },
    { title: tx.s6t, body: tx.s6, visual: <Facts items={tx.facts(n)} /> },
    { title: tx.s7t, body: tx.s7, visual: <Practice n={n} tx={tx} lang={lang} /> },
  ];
  return <Tutorial steps={steps} onStart={onStart} />;
}
