import { Facts, K, Tutorial, type Step, type TutorialProps } from './Tutorial';
import { useLang } from './hooks';
import { Icon } from '@/components/Icon';
import '../mines/mines.css';

/** A static 3×3 corner: the 1s point at one mine. */
function Example({ flagged }: { flagged: boolean }) {
  const cells: (number | 'h' | 'm')[] = [1, 1, 'h', 1, 'h', 'h', 1, 'h', 'h'];
  return (
    <div className="mn-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', maxWidth: 150 }}>
      {cells.map((c, i) => (
        <span
          key={i}
          className={`mn-cell ${typeof c === 'number' ? `open n${c}` : ''} ${c === 'h' && i === 4 && flagged ? 'flag' : ''}`}
        >
          {typeof c === 'number' ? (
            c
          ) : c === 'h' && i === 4 && flagged ? (
            <Icon name="flag" size={16} />
          ) : null}
        </span>
      ))}
    </div>
  );
}

const TXT = {
  pt: {
    s1t: 'Os números contam minas',
    s1: (
      <p>
        Cada número diz quantas <K tone="coral">minas</K> encostam nele (dos lados e nas diagonais).
        O primeiro toque sempre abre uma área segura.
      </p>
    ),
    s2t: 'Deduza, não chute',
    s2: (
      <p>
        Aqui o 1 do canto só toca <K>um</K> quadrado escondido: a mina está ali. Marque com a{' '}
        <K tone="amber">bandeira</K> (segure o dedo ou use o botão). Todo tabuleiro tem solução{' '}
        <K tone="sage">sem chute</K>.
      </p>
    ),
    s3t: 'Como conta ponto',
    s3: (
      <p>
        Vale o tempo para limpar o tabuleiro. Pisou numa mina? <K>+20 s</K> e o jogo continua. Toque
        num número com as bandeiras certas para abrir os vizinhos.
      </p>
    ),
    facts: [
      ['9×9', '13 minas'],
      ['0', 'chutes necessários'],
      ['+20 s', 'por mina'],
    ],
  },
  en: {
    s1t: 'Numbers count mines',
    s1: (
      <p>
        Each number says how many <K tone="coral">mines</K> touch it (sides and diagonals). The
        first tap always opens a safe area.
      </p>
    ),
    s2t: 'Deduce, never guess',
    s2: (
      <p>
        Here the corner 1 touches only <K>one</K> hidden square: the mine is there. Mark it with a{' '}
        <K tone="amber">flag</K> (press and hold, or use the button). Every board can be solved{' '}
        <K tone="sage">without guessing</K>.
      </p>
    ),
    s3t: 'How scoring works',
    s3: (
      <p>
        Your time to clear the board counts. Hit a mine? <K>+20 s</K> and the game goes on. Tap a
        number with the right flags around it to open its neighbours.
      </p>
    ),
    facts: [
      ['9×9', '13 mines'],
      ['0', 'guesses needed'],
      ['+20 s', 'per mine'],
    ],
  },
};

export default function MinesTutorial({ onStart }: TutorialProps) {
  const tx = TXT[useLang()];
  const steps: Step[] = [
    { title: tx.s1t, body: tx.s1, visual: <Example flagged={false} /> },
    { title: tx.s2t, body: tx.s2, visual: <Example flagged /> },
    { title: tx.s3t, body: tx.s3, visual: <Facts items={tx.facts} /> },
  ];
  return <Tutorial steps={steps} onStart={onStart} />;
}
