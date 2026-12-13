import { useId } from 'react';
import { useT } from '@/lib/i18n';
import { placed, tierId, type ArenaStat, type ArenaTierId } from '@/lib/game/arena';

const SHIELD = 'M16 3.2 25.6 6.9v7.9c0 6.3-4 10.9-9.6 13.9-5.6-3-9.6-7.6-9.6-13.9V6.9z';
const INNER = 'M16 6.4 22.6 9v5.8c0 4.4-2.6 7.8-6.6 10.2-4-2.4-6.6-5.8-6.6-10.2V9z';
const WING = 'M6.6 8.6 0.4 5.8l1.5 4.3L-.4 11.6l2.8 1.6-2 2.6 3.7.5-1.1 3 3.4-.9.4 2.6 1.9-2.1';
const STAR =
  'm16 10.4 1.45 2.95 3.25.47-2.35 2.3.55 3.23L16 17.8l-2.9 1.55.55-3.23-2.35-2.3 3.25-.47z';
const RANK: Record<ArenaTierId, number> = {
  bronze: 0,
  silver: 1,
  gold: 2,
  platinum: 3,
  diamond: 4,
  master: 5,
};

/**
 * Competitive rank emblem in the colour of an Arena tier. Each division adds to the
 * crest: one, two, three chevrons (bronze, silver, gold), then wings and a star
 * (platinum), a cut gem (diamond) and a crown (master).
 */
export function TierGem({
  tier,
  size = 18,
  shine = false,
}: {
  tier: ArenaTierId;
  size?: number;
  /** A band of light sweeps across the shield now and then. */
  shine?: boolean;
}) {
  const id = useId().replace(/:/g, '');
  const k = RANK[tier];
  const chevrons = Math.min(3, k + 1);
  return (
    <svg
      className={`tier-gem tg-${tier}`}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="tg-hi" />
          <stop offset="1" className="tg-lo" />
        </linearGradient>
        {shine && (
          <clipPath id={`${id}-c`}>
            <path d={SHIELD} />
          </clipPath>
        )}
      </defs>
      {k >= 3 && (
        <g className="tg-wing">
          <path d={WING} />
          <path d={WING} transform="matrix(-1 0 0 1 32 0)" />
        </g>
      )}
      {k >= 5 && (
        <path className="tg-crown" d="M10.6 5.3 9.8 1.4l3.2 2.1L16 .6l3 2.9 3.2-2.1-.8 3.9z" />
      )}
      <path className="tg-base" d={SHIELD} fill={`url(#${id}-f)`} />
      <path className="tg-inner" d={INNER} />
      {k < 3 &&
        Array.from({ length: chevrons }, (_, i) => {
          const y = 18.6 - (chevrons - 1) * 2.1 + i * 4.2;
          return (
            <path key={i} className="tg-mark" d={`M11.6 ${y - 2.4} 16 ${y} 20.4 ${y - 2.4}`} />
          );
        })}
      {k === 3 && <path className="tg-solid" d={STAR} />}
      {k === 4 && (
        <g>
          <path className="tg-solid" d="M16 10.2 20.2 14 16 21.4 11.8 14z" />
          <path className="tg-cut" d="M11.8 14h8.4M16 10.2l-1.6 3.8L16 21.4l1.6-7.4z" />
        </g>
      )}
      {k === 5 && <path className="tg-solid" d={STAR} transform="translate(0 1)" />}
      {shine && (
        <g clipPath={`url(#${id}-c)`}>
          <rect className="tg-shine" x="-14" y="-4" width="9" height="40" />
        </g>
      )}
    </svg>
  );
}

/** Tier name with its gem; nothing until the game has a tier. */
export function TierBadge({ stat, size = 16 }: { stat: ArenaStat | undefined; size?: number }) {
  const t = useT();
  if (!stat || !placed(stat)) return null;
  const id = tierId(stat.rating);
  return (
    <span className={`tier-badge tb-${id}${size > 24 ? ' big' : ''}`}>
      <TierGem tier={id} size={size} shine={size > 24} />
      {t(`atier.${id}`)}
    </span>
  );
}
