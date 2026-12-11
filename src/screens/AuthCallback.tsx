import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { useT } from '@/lib/i18n';
import { errText, refreshMe } from '@/lib/social';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/store/useAuth';
import { LogoMark } from '@/components/Logo';
import { Spinner } from '@/components/forms';
import './social.css';

/** Landing page after Google / GitHub: reads #token=… (or #error=…) and finishes sign-in. */
export default function AuthCallback() {
  const t = useT();
  const navigate = useNavigate();
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const params = new URLSearchParams(window.location.hash.slice(1));
    // Keep the token out of history and the address bar.
    window.history.replaceState(null, '', window.location.pathname);
    const token = params.get('token');
    const after = sessionStorage.getItem('noesis:after-login');
    sessionStorage.removeItem('noesis:after-login');
    const fail = (code: string) =>
      navigate('/login', { replace: true, state: { error: errText(t, new ApiError(0, code)) } });

    // Linking a provider from Edit profile: the session stays the same.
    const linked = params.get('linked');
    if (linked || params.get('link')) {
      const error = params.get('error');
      void refreshMe()
        .catch(() => null)
        .then(() =>
          navigate(linked ? `/profile/edit?linked=${linked}` : '/profile/edit', {
            replace: true,
            state: error ? { error: errText(t, new ApiError(0, error)) } : null,
          }),
        );
      return;
    }

    if (!token) {
      void fail(params.get('error') ?? 'oauth_failed');
      return;
    }
    useAuth.getState().setSession(token, null);
    refreshMe()
      .then(() =>
        navigate(params.get('new') ? '/profile/edit?welcome=1' : (after ?? '/'), { replace: true }),
      )
      .catch(() => {
        useAuth.getState().clear();
        fail('oauth_failed');
      });
  }, [navigate, t]);

  return (
    <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }}>
      <div className="stack" style={{ alignItems: 'center', '--gap': '16px' } as React.CSSProperties}>
        <LogoMark size={48} />
        <div className="row muted">
          <Spinner />
          {t('auth.signingIn')}
        </div>
      </div>
    </div>
  );
}
