import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { useT } from '@/lib/i18n';
import { cloudAvailable } from '@/lib/api';
import {
  checkUsername,
  errText,
  getProviders,
  login,
  signup,
  startOAuth,
  type OAuthProvider,
} from '@/lib/social';
import { useAuth } from '@/store/useAuth';
import { Logo, LogoMark } from '@/components/Logo';
import { Icon } from '@/components/Icon';
import { Field, FormError, PasswordField, Spinner } from '@/components/forms';
import './screens.css';
import './social.css';

type Mode = 'login' | 'signup';

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"
      />
      <path
        fill="#FF3D00"
        d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2A12 12 0 0 1 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.1H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"
      />
    </svg>
  );
}

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

/** Sign-in / sign-up page: social buttons, then email + username + password. */
export default function Auth({ mode }: { mode: Mode }) {
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const token = useAuth((s) => s.token);
  const from = (location.state as { from?: string } | null)?.from;
  const errorFromCallback = (location.state as { error?: string } | null)?.error;

  const [providers, setProviders] = useState<{ google: boolean; github: boolean } | null>(null);
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState<string | null>(errorFromCallback ?? null);
  const [nameState, setNameState] = useState<'idle' | 'checking' | 'ok' | 'taken' | 'invalid'>(
    'idle',
  );
  const nameSeq = useRef(0);
  // The username rules only show when someone actually breaks them.
  const [nameNudge, setNameNudge] = useState(false);
  const [nameTouched, setNameTouched] = useState(false);

  // Also wakes a sleeping free-tier server while the person types.
  useEffect(() => {
    if (!cloudAvailable()) return;
    getProviders()
      .then((p) => setProviders({ google: p.google, github: p.github }))
      .catch(() => setProviders({ google: false, github: false }));
  }, []);

  useEffect(() => {
    setError(errorFromCallback ?? null);
  }, [mode, errorFromCallback]);

  // Live username availability (debounced).
  useEffect(() => {
    if (mode !== 'signup' || !username) {
      setNameState('idle');
      return;
    }
    if (!USERNAME_RE.test(username)) {
      setNameState('invalid');
      return;
    }
    setNameState('checking');
    const seq = ++nameSeq.current;
    const id = setTimeout(() => {
      checkUsername(username)
        .then((r) => seq === nameSeq.current && setNameState(r.available ? 'ok' : 'taken'))
        .catch(() => seq === nameSeq.current && setNameState('idle'));
    }, 350);
    return () => clearTimeout(id);
  }, [username, mode]);

  if (token) return <Navigate to={from ?? '/profile'} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const slowTimer = setTimeout(() => setSlow(true), 3500);
    try {
      if (mode === 'login') {
        await login(identifier.trim(), password);
        navigate(from ?? '/', { replace: true });
      } else {
        await signup({
          email: email.trim(),
          username,
          password,
          displayName: displayName.trim() || username,
        });
        navigate('/profile/edit?welcome=1', { replace: true });
      }
    } catch (err) {
      setError(errText(t, err));
    } finally {
      clearTimeout(slowTimer);
      setSlow(false);
      setBusy(false);
    }
  }

  const social = (p: OAuthProvider) => {
    const name = p === 'google' ? 'Google' : 'GitHub';
    return (
      <button
        type="button"
        className="btn social block"
        disabled={!cloudAvailable() || busy}
        onClick={() => {
          // Say clearly why instead of greying the button out.
          if (providers && !providers[p]) {
            setError(t('auth.providerOff', { p: name }));
            return;
          }
          startOAuth(p, from);
        }}
      >
        {p === 'google' ? <GoogleMark /> : <Icon name="github" size={19} />}
        {t(mode === 'signup' ? 'auth.signupWith' : 'auth.loginWith', { p: name })}
      </button>
    );
  };

  const nameError =
    nameState === 'taken'
      ? t('auth.usernameTaken', { u: username })
      : nameNudge || (nameTouched && nameState === 'invalid')
        ? t('auth.usernameRules')
        : null;
  const canSubmit =
    !busy &&
    (mode === 'login'
      ? identifier.trim() && password
      : email.trim() && password.length >= 8 && nameState !== 'invalid' && nameState !== 'taken');

  return (
    <div className="auth-page">
      <div className="auth-glow" />
      <header className="container auth-top">
        <Link to="/" aria-label="Noesis">
          <Logo />
        </Link>
        <Link to="/" className="btn ghost sm">
          {t('auth.guest')}
          <Icon name="arrowRight" size={16} />
        </Link>
      </header>

      <div className="auth-shell">
        <aside className="auth-aside stagger">
          <h2>
            {t('auth.asideTitle')}
            <br />
            <em>{t('auth.asideAccent')}</em>
          </h2>
          {(
            [
              ['trophy', 'rank'],
              ['users', 'friends'],
              ['cloud', 'sync'],
            ] as const
          ).map(([icon, k]) => (
            <div key={k} className="auth-feature">
              <div className="game-card-icon">
                <Icon name={icon} size={20} />
              </div>
              <div>
                <div style={{ fontWeight: 600 }}>{t(`auth.feat.${k}.t`)}</div>
                <p className="small muted">{t(`auth.feat.${k}.b`)}</p>
              </div>
            </div>
          ))}
        </aside>

        <div className="auth-col">
          <div className="auth-card pop">
            <div className="auth-head">
              <LogoMark size={40} />
              <h1>{t(mode === 'login' ? 'auth.welcomeBack' : 'auth.createTitle')}</h1>
              <p className="small muted" style={{ maxWidth: 320 }}>
                {t(mode === 'login' ? 'auth.loginSub' : 'auth.signupSub')}
              </p>
            </div>

            <nav className="auth-tabs" aria-label="auth">
              <Link to="/login" state={location.state} className={mode === 'login' ? 'on' : ''}>
                {t('auth.tabLogin')}
              </Link>
              <Link to="/signup" state={location.state} className={mode === 'signup' ? 'on' : ''}>
                {t('auth.tabSignup')}
              </Link>
            </nav>

            {!cloudAvailable() ? (
              <div className="form-note">
                <Icon name="cloud" size={18} />
                {t('auth.offline')}
              </div>
            ) : (
              <>
                <div className="stack" style={{ '--gap': '8px' } as React.CSSProperties}>
                  {social('google')}
                  {social('github')}
                </div>
                <div className="auth-or">{t('auth.or')}</div>

                <form className="form" onSubmit={submit} noValidate>
                  {mode === 'login' ? (
                    <>
                      <Field
                        label={t('auth.identifier')}
                        icon="user"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        autoComplete="username"
                        autoCapitalize="none"
                        spellCheck={false}
                        required
                      />
                      <PasswordField
                        label={t('auth.password')}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="current-password"
                        showLabel={t('auth.show')}
                        hideLabel={t('auth.hide')}
                        required
                      />
                    </>
                  ) : (
                    <>
                      <Field
                        label={t('auth.displayName')}
                        icon="user"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        autoComplete="name"
                        maxLength={40}
                      />
                      <Field
                        label={t('auth.username')}
                        icon="at"
                        value={username}
                        onChange={(e) => {
                          const raw = e.target.value.toLowerCase();
                          const clean = raw.replace(/[^a-z0-9_]/g, '');
                          setNameNudge(clean !== raw);
                          setUsername(clean);
                        }}
                        onBlur={() => setNameTouched(true)}
                        autoComplete="username"
                        autoCapitalize="none"
                        spellCheck={false}
                        maxLength={20}
                        hint={nameError}
                        hintTone={nameError ? 'bad' : null}
                        required
                      />
                      <Field
                        label={t('auth.email')}
                        icon="mail"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="email"
                        autoCapitalize="none"
                        spellCheck={false}
                        required
                      />
                      <PasswordField
                        label={t('auth.password')}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="new-password"
                        showLabel={t('auth.show')}
                        hideLabel={t('auth.hide')}
                        hint={t('auth.passwordHint')}
                        strengthLabels={[0, 1, 2, 3].map((i) => t(`auth.strength.${i}`))}
                        required
                      />
                    </>
                  )}

                  <FormError>{error}</FormError>
                  {slow && (
                    <div className="form-note">
                      <Spinner />
                      {t('auth.waking')}
                    </div>
                  )}

                  <button type="submit" className="btn primary lg block" disabled={!canSubmit}>
                    {busy && <Spinner />}
                    {t(mode === 'login' ? 'auth.submitLogin' : 'auth.submitSignup')}
                  </button>
                </form>
              </>
            )}
            <p className="tiny dim legal-links" style={{ textAlign: 'center' }}>
              {t('auth.privacy')} {t('legal.agree')} <Link to="/terms">{t('legal.terms')}</Link> ·{' '}
              <Link to="/privacy">{t('legal.privacy')}</Link>
            </p>
          </div>

          <p className="auth-switch">
            {t(mode === 'login' ? 'auth.noAccount' : 'auth.haveAccount')}
            <Link to={mode === 'login' ? '/signup' : '/login'} state={location.state}>
              {t(mode === 'login' ? 'auth.tabSignup' : 'auth.tabLogin')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
