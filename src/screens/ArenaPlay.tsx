import { useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { useNoesis } from '@/store/useNoesis';
import { useT } from '@/lib/i18n';
import { Rng } from '@/lib/prng';
import { gameBySlug, UNLOCKS } from '@/games/registry';
import { GameShell } from '@/components/GameShell';
import { Icon } from '@/components/Icon';

/** Practice: fresh random seed each run; never feeds θ, XP or Synapse points. */
export default function ArenaPlay() {
  const t = useT();
  const nav = useNavigate();
  const { slug = '' } = useParams();
  const [params] = useSearchParams();
  const meta = gameBySlug(slug);
  const unlocks = useNoesis((s) => s.unlocks);
  const nbackLevel = useNoesis((s) => s.nbackLevel);
  const scorePractice = useNoesis((s) => s.scorePractice);
  const [round, setRound] = useState(0);
  const rng = useMemo(() => new Rng(`practice:${Date.now()}:${round}`), [round]);

  if (!meta) return <Navigate to="/arena" replace />;
  const requested = params.get('v');
  const allowed =
    requested &&
    unlocks.includes(
      UNLOCKS.find((u) => u.gameId === meta.id && u.variant === requested)?.id ?? '-',
    );
  const variant = allowed ? requested : null;

  return (
    <GameShell
      key={round}
      gameId={meta.id}
      mode="practice"
      variant={variant}
      rng={rng}
      nbackLevel={nbackLevel}
      autoStart={round > 0}
      onOutcome={(o) => ({ psych: scorePractice(o), highlights: o.highlights })}
      onQuit={() => nav('/arena')}
      resultActions={() => (
        <>
          <button type="button" className="btn primary lg" onClick={() => setRound((r) => r + 1)}>
            <Icon name="refresh" size={16} />
            {t('shell.again')}
          </button>
          <button type="button" className="btn lg" onClick={() => nav('/arena')}>
            {t('shell.toArena')}
          </button>
        </>
      )}
    />
  );
}
