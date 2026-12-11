import { DIFFICULTIES, type Difficulty } from '@/games/types';
import { useT } from '@/lib/i18n';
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

/** Easy · Medium · Hard · Extra hard. */
export function DifficultyPicker({
  value,
  onChange,
}: {
  value: Difficulty;
  onChange: (d: Difficulty) => void;
}) {
  const t = useT();
  return (
    <div className="diff-picker" role="radiogroup" aria-label={t('diff.label')}>
      {DIFFICULTIES.map((d) => (
        <button
          key={d}
          type="button"
          role="radio"
          aria-checked={value === d}
          className={`d-${d} ${value === d ? 'on' : ''}`}
          onClick={() => onChange(d)}
        >
          <DiffDots level={d} />
          <span>{t(`diff.${d}`)}</span>
        </button>
      ))}
    </div>
  );
}
