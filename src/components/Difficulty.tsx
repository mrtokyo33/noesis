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

/**
 * Easy · Medium · Hard · Extra hard (· Endless, for games that offer it). With `spec`, each
 * option also says what it changes in this game ("2 back", "5×5 table"); a game whose level
 * names say it all (Sudoku) passes none and keeps the compact bar.
 */
export function DifficultyPicker<L extends PlayLevel = Difficulty>({
  value,
  onChange,
  endless,
  spec,
}: {
  value: L;
  onChange: (d: L) => void;
  endless?: boolean;
  spec?: (d: L) => string | null;
}) {
  const t = useT();
  const levels = (endless ? [...DIFFICULTIES, 'endless'] : DIFFICULTIES) as L[];
  const specs = spec ? levels.map((d) => spec(d)) : [];
  const detailed = specs.some(Boolean);
  return (
    <div
      className={`diff-picker ${detailed ? 'specs' : endless ? 'five' : ''}`}
      role="radiogroup"
      aria-label={t('diff.label')}
    >
      {levels.map((d, i) => (
        <button
          key={d}
          type="button"
          role="radio"
          aria-checked={value === d}
          className={`d-${d} ${value === d ? 'on' : ''}`}
          onClick={() => onChange(d)}
        >
          {detailed ? (
            <>
              <span className="diff-name">
                <LevelMark level={d} />
                {t(`diff.${d}`)}
              </span>
              {specs[i] && <small className="diff-spec">{specs[i]}</small>}
            </>
          ) : (
            <>
              <LevelMark level={d} />
              <span>{t(`diff.${d}`)}</span>
            </>
          )}
        </button>
      ))}
    </div>
  );
}
