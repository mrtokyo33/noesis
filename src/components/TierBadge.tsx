import { useT } from '@/lib/i18n';
import { PLACEMENT_RUNS, placed, tierId, type ArenaStat, type ArenaTierId } from '@/lib/game/arena';
import { Icon } from './Icon';

/** Faceted gem in the colour of an Arena tier. */
export function TierGem({ tier, size = 18 }: { tier: ArenaTierId; size?: number }) {
  return (
    <svg
      className={`tier-gem tg-${tier}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path className="tg-base" d="M12 2.5 20.5 7.5v9L12 21.5 3.5 16.5v-9z" />
      <path className="tg-top" d="M12 2.5 20.5 7.5 12 12 3.5 7.5z" />
      <path className="tg-edge" d="M12 12v9.5M3.5 7.5 12 12l8.5-4.5" />
    </svg>
  );
}

/** Tier name with its gem, or the placement progress before the first tier. */
export function TierBadge({ stat, compact }: { stat: ArenaStat | undefined; compact?: boolean }) {
  const t = useT();
  if (!stat || !placed(stat))
    return (
      <span className="tier-badge unranked">
        <Icon name="target" size={14} />
        {compact
          ? `${stat?.n ?? 0}/${PLACEMENT_RUNS}`
          : t('arena.placement', { n: stat?.n ?? 0, m: PLACEMENT_RUNS })}
      </span>
    );
  const id = tierId(stat.rating);
  return (
    <span className={`tier-badge tb-${id}`}>
      <TierGem tier={id} size={16} />
      {t(`atier.${id}`)}
    </span>
  );
}
