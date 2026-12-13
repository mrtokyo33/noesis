import { useT } from '@/lib/i18n';
import { Icon } from '@/components/Icon';
import { LIVES, type Endless } from './endless';

/** Shrinking bar of a timed endless item (restart it with a new `key`). */
export function TimeBar({ ms }: { ms: number }) {
  return <span className="time-bar" style={{ '--dur': `${ms}ms` } as React.CSSProperties} />;
}

/** Hearts, level and score for the top of an endless run. */
export function EndlessHud({ e }: { e: Endless }) {
  const t = useT();
  return (
    <div className="game-hud endless-hud">
      <span className="lives" key={`l${e.lostKey}`} aria-label={t('endless.lives', { n: e.lives })}>
        {Array.from({ length: LIVES }, (_, i) => (
          <Icon
            key={i}
            name="heart"
            size={18}
            className={i < e.lives ? 'on' : i === e.lives ? 'off lost' : 'off'}
          />
        ))}
      </span>
      <span className={`chip num ${e.upKey ? 'pop' : ''}`} key={`u${e.upKey}`}>
        {t('endless.level', { n: e.level + 1 })}
      </span>
      <span className="chip num endless-score pop" key={`s${e.score}`}>
        {e.score}
      </span>
    </div>
  );
}
