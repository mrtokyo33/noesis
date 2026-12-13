import { useEffect, useRef, useState } from 'react';
import { useT } from '@/lib/i18n';
import { ARENA_TIERS, expected, placed, tierIndex, type ArenaStat } from '@/lib/game/arena';
import type { GameId } from '@/games/types';
import { TierGem } from './TierBadge';
import './elo-journey.css';

/**
 * Share of players who can hold a rating: playing steadily at percentile p settles the
 * rating where expected() = p, so the floor of a rank is held by the top 1 − p.
 */
const topShare = (min: number) => (min > 0 ? Math.round((1 - expected(min)) * 100) : 100);

/**
 * The six Arena ranks as a climb: Bronze at the foot, Master at the summit. Each stop shows
 * its emblem big, the points it starts at and how few players hold it; the stops light up
 * one by one when the card scrolls into view, and "You" marks the highest rank reached.
 */
export function EloJourney({ arena }: { arena: Partial<Record<GameId, ArenaStat>> }) {
  const t = useT();
  const ref = useRef<HTMLOListElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const counts = ARENA_TIERS.map(() => 0);
  for (const s of Object.values(arena)) if (s && placed(s)) counts[tierIndex(s.rating)]! += 1;
  const best = counts.reduce((b, n, k) => (n > 0 ? k : b), -1);
  const last = ARENA_TIERS.length - 1;
  // The rail lights up to the highest rank reached (all of it when nothing is placed yet).
  const fill = best < 0 ? 1 : best / last;

  return (
    <ol
      ref={ref}
      className={`ej ${inView ? 'in' : ''}`}
      style={{ '--fill': fill } as React.CSSProperties}
    >
      <span className="ej-rail" aria-hidden="true">
        <i />
        <b />
      </span>
      {ARENA_TIERS.map((tier, k) => ({ tier, k }))
        .reverse()
        .map(({ tier, k }) => {
          const share = topShare(tier.min);
          const n = counts[k] ?? 0;
          return (
            <li
              key={tier.id}
              className={`ej-stop tg-${tier.id} ${k === best ? 'current' : ''} ${k <= best ? 'reached' : ''}`}
              style={{ '--k': k, '--share': share / 100 } as React.CSSProperties}
            >
              <span className="ej-node">
                <span className="ej-halo" aria-hidden="true" />
                <TierGem tier={tier.id} size={k >= 4 ? 66 : 58} shine />
              </span>
              <span className="ej-info">
                <span className="ej-head">
                  <strong className="ej-name">{t(`atier.${tier.id}`)}</strong>
                  {k === best && <span className="ej-you">{t('arena.youHere')}</span>}
                  {n > 0 && (
                    <span className="ej-count num">
                      {n === 1 ? t('arena.gamesOne') : t('arena.gamesN', { n })}
                    </span>
                  )}
                </span>
                <span className="ej-pts num">
                  {tier.min ? t('arena.fromPts', { n: tier.min }) : t('arena.startAll')}
                </span>
                <span className="ej-rarity" aria-hidden="true">
                  <i />
                </span>
                <span className="ej-share num">
                  {tier.min ? t('arena.topShare', { n: share }) : t('arena.everyone')}
                </span>
              </span>
            </li>
          );
        })}
    </ol>
  );
}
