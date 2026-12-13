import type { AxisId } from '@/games/types';
import { useT } from '@/lib/i18n';
import { AXIS_HUE } from '@/lib/game/strengths';
import { Icon } from './Icon';
import './strengths.css';

/**
 * A skill as a small pill: its icon in the skill's hue, "Strongest" / "To train" over the
 * name, and the T-score. Clickable when `onClick` is given (selects it in the graph).
 */
export function StrengthPill({
  kind,
  axis,
  t: score,
  onClick,
  active,
}: {
  kind: 'best' | 'worst';
  axis: AxisId;
  t: number;
  onClick?: () => void;
  active?: boolean;
}) {
  const t = useT();
  const body = (
    <>
      <span className="sp-icon">
        <Icon name={axis} size={16} />
        <span className="sp-dir" aria-hidden="true">
          <svg viewBox="0 0 10 10" width="10" height="10">
            <path
              d={kind === 'best' ? 'M2 6.5 5 3.5l3 3' : 'M2 3.5 5 6.5l3-3'}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </span>
      <span className="sp-text">
        <span className="sp-label">{t(kind === 'best' ? 'strength.best' : 'strength.worst')}</span>
        <strong>{t(`axis.${axis}`)}</strong>
      </span>
      <span className="sp-t num">{Math.round(score)}</span>
    </>
  );
  const cls = `strength-pill sp-${kind} ${active ? 'on' : ''}`;
  const style = { '--hue': AXIS_HUE[axis] } as React.CSSProperties;
  return onClick ? (
    <button type="button" className={cls} style={style} onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className={cls} style={style}>
      {body}
    </div>
  );
}
