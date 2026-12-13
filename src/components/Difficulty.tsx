import { DIFFICULTIES, type Difficulty, type PlayLevel } from '@/games/types';
import { useT } from '@/lib/i18n';
import { Icon } from './Icon';
import './difficulty.css';

/** Four little bars, filled up to the level (easy = 1 … extreme = 4). */
export function DiffDots({ level }: { level: Difficulty }) {
  const k = DIFFICULTIES.indexOf(level);
  return (
    <span className={`diff-dots d-${level}`} aria-hidden="true">
      {DIFFICULTIES.map((d, i) => (
        <i key={d} className={i <= k ? 'on' : ''} />
      ))}
    </span>
  );
}

/** The level's mark: bars for a difficulty, the infinity sign for endless. */
export function LevelMark({ level }: { level: PlayLevel }) {
  return level === 'endless' ? (
    <Icon name="infinity" size={16} className="diff-inf" />
  ) : (
    <DiffDots level={level} />
  );
}

/** Easy · Medium · Hard · Extra hard (· Endless, for games that offer it). */
export function DifficultyPicker<L extends PlayLevel = Difficulty>({
  value,
  onChange,
  endless,
}: {
  value: L;
  onChange: (d: L) => void;
  endless?: boolean;
}) {
  const t = useT();
  const levels = (endless ? [...DIFFICULTIES, 'endless'] : DIFFICULTIES) as L[];
  return (
    <div
      className={`diff-picker ${endless ? 'five' : ''}`}
      role="radiogroup"
      aria-label={t('diff.label')}
    >
      {levels.map((d) => (
        <button
          key={d}
          type="button"
          role="radio"
          aria-checked={value === d}
          className={`d-${d} ${value === d ? 'on' : ''}`}
          onClick={() => onChange(d)}
        >
          <LevelMark level={d} />
          <span>{t(`diff.${d}`)}</span>
        </button>
      ))}
    </div>
  );
}
