import { useEffect, useState } from 'react';
import { Facts, K, Tutorial, type Step, type TutorialProps } from './Tutorial';
import { useLang } from './hooks';
import { Polycube } from '../rotation/Rotation';
import { axisAngle, matMul, mirror, type M3, type V3 } from '../rotation/logic';
import { useKeyDown, useTimers } from '../common';
import { Icon } from '@/components/Icon';
import { Kbd } from '@/components/ui';
import { motionLevel } from '@/lib/juice';
import { sfx } from '@/lib/audio';
import '../rotation/rotation.css';

const SHAPE: V3[] = [
  [0, 0, 0],
  [1, 0, 0],
  [2, 0, 0],
  [2, 1, 0],
  [2, 2, 0],
  [2, 2, 1],
  [0, 0, 1],
  [0, 0, 2],
];
const BASE: M3 = matMul(axisAngle([0, 1, 0], 40), axisAngle([1, 0, 0], 25));
const AXIS: V3 = [0.3, 1, 0.25];
const ANGLE = 100;

const TESTS: { axis: V3; angle: number; mirrored: boolean }[] = [
  { axis: [1, 0.35, 0.1], angle: 90, mirrored: true },
  { axis: [0.2, 1, 0.5], angle: 80, mirrored: false },
  { axis: [0.6, 0.4, 1], angle: 120, mirrored: true },
];

const TXT = {
  pt: {
    original: 'Original',
    rotated: 'Girada',
    turning: 'girando a original…',
    fits: 'Encaixa: é IGUAL',
    never: 'Nunca encaixa: é ESPELHO',
    same: 'IGUAL',
    mirror: 'ESPELHO',
    s1t: 'É a mesma peça?',
    s1: (
      <>
        <p>
          Aparecem duas peças feitas de cubinhos. A da direita foi <K>girada</K> no espaço.
        </p>
        <p>
          Sua tarefa: dizer se ela é <K tone="sage">a mesma peça</K> só que girada, ou o{' '}
          <K tone="coral">reflexo no espelho</K> dela.
        </p>
      </>
    ),
    s2t: 'IGUAL: dá para girar até encaixar',
    s2: (
      <>
        <p>
          Imagine pegar a original e girar na mão. Se ela consegue ficar <K>idêntica</K> à da
          direita, aperte <K>IGUAL</K> (<Kbd>F</Kbd>).
        </p>
      </>
    ),
    s3t: 'ESPELHO: nunca encaixa',
    s3: (
      <>
        <p>
          Como a sua mão esquerda e a direita: parecem iguais, mas <K>nenhum giro</K> transforma uma
          na outra. Nesse caso, aperte <K>ESPELHO</K> (<Kbd>J</Kbd>).
        </p>
      </>
    ),
    s4t: 'Teste rápido',
    s4: (
      <>
        <p>
          Dica: escolha uma <K>ponta</K> da peça e veja para que lado o braço dela dobra. No
          espelho, ele dobra para o lado contrário.
        </p>
      </>
    ),
    pair: (i: number, n: number) => `Par ${i} de ${n}`,
    right: 'Certo!',
    wrongSame: 'Era IGUAL: girando a original, ela encaixa.',
    wrongMirror: 'Era ESPELHO: o braço dobra para o lado oposto.',
    done: (k: number, n: number) => `Você acertou ${k} de ${n}.`,
    again: 'De novo',
    s5t: 'Pense, não chute',
    s5: (
      <>
        <p>
          Responder em menos de <K>0,4 s</K> conta como erro (não dá tempo de girar na cabeça). Cada
          erro trava a tela por <K>1,6 s</K>.
        </p>
        <p>Peças mais giradas demoram mais, e isso é normal.</p>
      </>
    ),
    facts: [
      ['8', 'pares'],
      ['45–135°', 'de giro'],
      ['1,6 s', 'de pausa por erro'],
      ['F · J', 'IGUAL · ESPELHO'],
    ],
  },
  en: {
    original: 'Original',
    rotated: 'Rotated',
    turning: 'turning the original…',
    fits: 'It fits: SAME',
    never: 'Never fits: MIRROR',
    same: 'SAME',
    mirror: 'MIRROR',
    s1t: 'Is it the same piece?',
    s1: (
      <>
        <p>
          Two pieces made of little cubes appear. The right one has been <K>turned</K> in space.
        </p>
        <p>
          Your job: say whether it is <K tone="sage">the same piece</K>, just turned, or its{' '}
          <K tone="coral">mirror image</K>.
        </p>
      </>
    ),
    s2t: 'SAME: it can be turned to fit',
    s2: (
      <>
        <p>
          Imagine picking up the original and turning it in your hand. If it can end up{' '}
          <K>identical</K> to the right one, press <K>SAME</K> (<Kbd>F</Kbd>).
        </p>
      </>
    ),
    s3t: 'MIRROR: it never fits',
    s3: (
      <>
        <p>
          Like your left and right hands: they look alike, but <K>no turn</K> makes one into the
          other. Then press <K>MIRROR</K> (<Kbd>J</Kbd>).
        </p>
      </>
    ),
    s4t: 'Quick test',
    s4: (
      <>
        <p>
          Tip: pick one <K>end</K> of the piece and see which way its arm bends. In the mirror, it
          bends the opposite way.
        </p>
      </>
    ),
    pair: (i: number, n: number) => `Pair ${i} of ${n}`,
    right: 'Right!',
    wrongSame: 'It was SAME: turning the original, it fits.',
    wrongMirror: 'It was MIRROR: the arm bends the opposite way.',
    done: (k: number, n: number) => `You got ${k} of ${n} right.`,
    again: 'Again',
    s5t: 'Think, do not guess',
    s5: (
      <>
        <p>
          Answering in under <K>0.4 s</K> counts as wrong (there is no time to turn it in your
          head). Each mistake locks the screen for <K>1.6 s</K>.
        </p>
        <p>Pieces turned further take longer, and that is normal.</p>
      </>
    ),
    facts: [
      ['8', 'pairs'],
      ['45–135°', 'of rotation'],
      ['1.6 s', 'pause per mistake'],
      ['F · J', 'SAME · MIRROR'],
    ],
  },
};
type Tx = (typeof TXT)['pt'];

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** Rotates the original towards the right-hand view, looping. */
function useTurn(angle: number): number {
  const [p, setP] = useState(motionLevel() === 'off' ? 1 : 0);
  useEffect(() => {
    if (motionLevel() === 'off') return;
    let raf = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      const t = (now - t0) % 4600;
      setP(t < 700 ? 0 : t < 2700 ? ease((t - 700) / 2000) : 1);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [angle]);
  return p;
}

function Pair({
  left,
  right,
  tx,
  badge,
  flash,
}: {
  left: { cubes: V3[]; transform: M3 };
  right: { cubes: V3[]; transform: M3 };
  tx: Tx;
  badge?: { text: string; tone: 'good' | 'bad' | 'dim' } | null;
  flash?: 'good' | 'bad' | null;
}) {
  return (
    <div className={`rt-stage tut-rt ${flash ? `flash-${flash}` : ''}`}>
      <div className="rt-fig">
        <Polycube {...left} px={140} />
        <span className="demo-label">{tx.original}</span>
      </div>
      <div className="rt-sep" />
      <div className="rt-fig">
        <Polycube {...right} px={140} />
        <span className="demo-label">{tx.rotated}</span>
      </div>
      {badge && <span className={`rt-badge ${badge.tone}`}>{badge.text}</span>}
    </div>
  );
}

function StaticPair({ tx }: { tx: Tx }) {
  return (
    <Pair
      tx={tx}
      left={{ cubes: SHAPE, transform: BASE }}
      right={{ cubes: SHAPE, transform: matMul(axisAngle(AXIS, ANGLE), BASE) }}
    />
  );
}

function TurnDemo({ tx, mirrored }: { tx: Tx; mirrored: boolean }) {
  const p = useTurn(ANGLE);
  const done = p >= 1;
  return (
    <Pair
      tx={tx}
      left={{ cubes: SHAPE, transform: matMul(axisAngle(AXIS, ANGLE * p), BASE) }}
      right={{
        cubes: mirrored ? mirror(SHAPE) : SHAPE,
        transform: matMul(axisAngle(AXIS, ANGLE), BASE),
      }}
      badge={
        done
          ? { text: mirrored ? tx.never : tx.fits, tone: mirrored ? 'bad' : 'good' }
          : { text: tx.turning, tone: 'dim' }
      }
    />
  );
}

function TestDemo({ tx }: { tx: Tx }) {
  const later = useTimers();
  const [k, setK] = useState(0);
  const [fb, setFb] = useState<{ ok: boolean; said: boolean } | null>(null);
  const [score, setScore] = useState(0);
  const test = TESTS[k];

  function answer(saysMirror: boolean) {
    if (!test || fb) return;
    const ok = saysMirror === test.mirrored;
    if (ok) {
      sfx.good();
      setScore((s) => s + 1);
    } else sfx.bad();
    setFb({ ok, said: saysMirror });
    later(
      () => {
        setFb(null);
        setK((x) => x + 1);
      },
      ok ? 900 : 2200,
    );
  }

  useKeyDown((e) => {
    const key = e.key.toLowerCase();
    if (key === 'f' || key === 'arrowleft') answer(false);
    if (key === 'j' || key === 'arrowright') answer(true);
  });

  if (!test) {
    return (
      <div className="demo-col pop" style={{ gap: 12 }}>
        <div className="intro-icon" style={{ width: 60, height: 60 }}>
          <Icon name={score === TESTS.length ? 'check' : 'refresh'} size={28} />
        </div>
        <strong>{tx.done(score, TESTS.length)}</strong>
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

  const msg = fb ? (fb.ok ? tx.right : test.mirrored ? tx.wrongMirror : tx.wrongSame) : '';
  const cls = (saysMirror: boolean) =>
    fb && fb.said === saysMirror ? (fb.ok ? 'good' : 'bad') : '';
  return (
    <div className="demo-col" style={{ gap: 10, width: '100%' }}>
      <span className="chip num">{tx.pair(k + 1, TESTS.length)}</span>
      <Pair
        key={k}
        tx={tx}
        left={{ cubes: SHAPE, transform: BASE }}
        right={{
          cubes: test.mirrored ? mirror(SHAPE) : SHAPE,
          transform: matMul(axisAngle(test.axis, test.angle), BASE),
        }}
        flash={fb ? (fb.ok ? 'good' : 'bad') : null}
      />
      <div className={`demo-feedback ${fb ? (fb.ok ? 'good' : 'bad') : ''}`}>{msg}</div>
      <div className="demo-row">
        <button type="button" className={`demo-btn ${cls(false)}`} onClick={() => answer(false)}>
          {tx.same} <Kbd>F</Kbd>
        </button>
        <button type="button" className={`demo-btn ${cls(true)}`} onClick={() => answer(true)}>
          {tx.mirror} <Kbd>J</Kbd>
        </button>
      </div>
    </div>
  );
}

export default function RotationTutorial({ onStart }: TutorialProps) {
  const lang = useLang();
  const tx = TXT[lang];
  const steps: Step[] = [
    { title: tx.s1t, body: tx.s1, visual: <StaticPair tx={tx} /> },
    { title: tx.s2t, body: tx.s2, visual: <TurnDemo tx={tx} mirrored={false} /> },
    { title: tx.s3t, body: tx.s3, visual: <TurnDemo tx={tx} mirrored /> },
    { title: tx.s4t, body: tx.s4, visual: <TestDemo tx={tx} />, interactive: true },
    { title: tx.s5t, body: tx.s5, visual: <Facts items={tx.facts} /> },
  ];
  return <Tutorial steps={steps} onStart={onStart} />;
}
