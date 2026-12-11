import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useT } from '@/lib/i18n';
import { ApiError } from '@/lib/api';
import {
  checkUsername,
  deleteAccount,
  errText,
  getProviders,
  linkOAuth,
  logout,
  removeAvatar,
  setPassword,
  unlinkOAuth,
  updateMe,
  uploadAvatar,
  type OAuthProvider,
} from '@/lib/social';
import { useAuth } from '@/store/useAuth';
import { useNoesis } from '@/store/useNoesis';
import { COSMETICS, canWear, cosmeticClass } from '@/lib/game/shop';
import {
  AGE_RANGES,
  BIO_MAX,
  GENDERS,
  OCCUPATIONS,
  chronotype,
  emptyAbout,
  nfcLevel,
  type About,
} from '@/lib/aboutMe';
import { ABOUT_COPY } from '@/content/about';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { Field, FormError, PasswordField, Spinner } from '@/components/forms';
import { GoogleMark } from '@/components/GoogleMark';
import { ImageCropper } from '@/components/ImageCropper';
import { useToast } from '@/components/ui';
import { sparkle } from '@/lib/juice';
import './screens.css';
import './social.css';

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const PROVIDER_LABEL: Record<string, string> = { google: 'Google', github: 'GitHub' };

export default function EditProfile() {
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const token = useAuth((s) => s.token);
  const me = useAuth((s) => s.me);
  const lang = useNoesis((s) => s.settings.lang);
  const cos = useNoesis((s) => s.cosmetics);
  const equip = useNoesis((s) => s.equip);
  const fileRef = useRef<HTMLInputElement>(null);
  const bioRef = useRef<HTMLTextAreaElement>(null);
  const [toast, show] = useToast();
  const saveRef = useRef<HTMLButtonElement>(null);

  const [displayName, setDisplayName] = useState(me?.displayName ?? '');
  const [username, setUsername] = useState(me?.username ?? '');
  const [bio, setBio] = useState(me?.bio ?? '');
  const [about, setAbout] = useState<About>(me?.about ?? emptyAbout());
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(
    (location.state as { error?: string } | null)?.error ?? null,
  );
  const [nameState, setNameState] = useState<'idle' | 'ok' | 'taken' | 'invalid'>('idle');

  // Fill the form once the profile arrives (e.g. straight after OAuth).
  const loadedFor = useRef<string | null>(null);
  useEffect(() => {
    if (me && loadedFor.current !== me.id) {
      loadedFor.current = me.id;
      setDisplayName(me.displayName);
      setUsername(me.username);
      setBio(me.bio);
      setAbout(me.about ?? emptyAbout());
    }
  }, [me]);

  const linked = params.get('linked');
  useEffect(() => {
    if (linked) show(t('login.linkedToast', { p: PROVIDER_LABEL[linked] ?? linked }));
  }, [linked, show, t]);

  useEffect(() => {
    if (!me || username === me.username) return setNameState('idle');
    if (!USERNAME_RE.test(username)) return setNameState('invalid');
    const id = setTimeout(() => {
      checkUsername(username)
        .then((r) => setNameState(r.available ? 'ok' : 'taken'))
        .catch(() => setNameState('idle'));
    }, 350);
    return () => clearTimeout(id);
  }, [username, me]);

  // The bio box grows with its text.
  useEffect(() => {
    const el = bioRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight + 2, 360)}px`;
  }, [bio]);

  if (!token) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!me)
    return (
      <div className="row center muted" style={{ paddingTop: 60 }}>
        <Spinner />
        {t('common.loadingShort')}
      </div>
    );

  const copy = ABOUT_COPY[lang];
  const saved = me.about ?? emptyAbout();
  const aboutPatch: Partial<About> = {};
  for (const k of ['gender', 'ageRange', 'occupation'] as const)
    if (about[k] !== saved[k]) Object.assign(aboutPatch, { [k]: about[k] });
  const dirty =
    displayName.trim() !== me.displayName ||
    username !== me.username ||
    bio.trim() !== me.bio ||
    Object.keys(aboutPatch).length > 0;

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!me) return;
    setError(null);
    setSaving(true);
    try {
      const patch: Parameters<typeof updateMe>[0] = {};
      if (displayName.trim() !== me.displayName) patch.displayName = displayName.trim();
      if (username !== me.username) patch.username = username;
      if (bio.trim() !== me.bio) patch.bio = bio.trim();
      if (Object.keys(aboutPatch).length) patch.about = aboutPatch;
      const next = await updateMe(patch);
      show(t('edit.saved'));
      sparkle(saveRef.current, 24);
      if (params.get('welcome')) navigate(`/u/${next.username}`, { replace: true });
    } catch (err) {
      setError(errText(t, err));
    } finally {
      setSaving(false);
    }
  }

  async function uploadCropped(dataUrl: string) {
    setError(null);
    setCropFile(null);
    setUploading(true);
    setPreview(dataUrl);
    try {
      await uploadAvatar(dataUrl);
      show(t('edit.photoSaved'));
    } catch (err) {
      setError(errText(t, err instanceof ApiError ? err : new ApiError(0, 'invalid_image')));
    } finally {
      setPreview(null);
      setUploading(false);
    }
  }

  const addPrompt = (p: string) => {
    const next = bio.trim() ? `${bio.trimEnd()}\n${p} ` : `${p} `;
    setBio(next.slice(0, BIO_MAX));
    requestAnimationFrame(() => {
      const el = bioRef.current;
      el?.focus();
      el?.setSelectionRange(el.value.length, el.value.length);
    });
  };

  const banner = cos?.banner ?? null;
  const bannerChoices = COSMETICS.filter(
    (c) => c.slot === 'banner' && canWear(c.id, cos?.owned ?? []),
  );

  const choice = <K extends 'gender' | 'ageRange' | 'occupation'>(
    key: K,
    values: readonly NonNullable<About[K]>[],
    labels: Record<string, string>,
  ) => (
    <div className="chip-picker" role="radiogroup" aria-label={t(`about.${key}`)}>
      {values.map((v) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={about[key] === v}
          className={about[key] === v ? 'on' : ''}
          onClick={() => setAbout((a) => ({ ...a, [key]: a[key] === v ? null : v }))}
        >
          {labels[v]}
        </button>
      ))}
      <button
        type="button"
        role="radio"
        aria-checked={about[key] === null}
        className={`quiet ${about[key] === null ? 'on' : ''}`}
        onClick={() => setAbout((a) => ({ ...a, [key]: null }))}
      >
        {t('about.skip')}
      </button>
    </div>
  );

  return (
    <div className="stack stagger" style={{ '--gap': '16px' } as React.CSSProperties}>
      <section className="hero row between wrap">
        <h1>{t('edit.title')}</h1>
        <Link to={`/u/${me.username}`} className="btn sm ghost">
          {t('edit.viewProfile')}
          <Icon name="arrowRight" size={16} />
        </Link>
      </section>

      {params.get('welcome') && (
        <div className="form-note">
          <Icon name="check" size={18} />
          {t('edit.welcome')}
        </div>
      )}

      {/* Look: live preview of banner + photo, then the banner colours. */}
      <section className="card profile-hero edit-look">
        <div className={`profile-banner bn-${cosmeticClass(banner)}`} />
        <div className="edit-look-body">
          <button
            type="button"
            className="avatar-edit"
            onClick={() => fileRef.current?.click()}
            aria-label={t('edit.photo')}
            disabled={uploading}
          >
            <Avatar user={me} size={92} src={preview} frame={cos?.frame ?? null} />
            <span className="cam">
              <Icon name="camera" size={16} />
            </span>
            {uploading && (
              <span className="uploading">
                <Spinner size={22} />
              </span>
            )}
          </button>
          <div className="row wrap" style={{ '--gap': '8px' } as React.CSSProperties}>
            <button
              type="button"
              className="btn sm"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
            >
              <Icon name="camera" size={16} />
              {t('edit.photo')}
            </button>
            {me.avatarUrl && (
              <button
                type="button"
                className="btn sm ghost danger"
                disabled={uploading}
                onClick={() =>
                  void removeAvatar().catch((err: unknown) => setError(errText(t, err)))
                }
              >
                {t('edit.removePhoto')}
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) setCropFile(f);
              e.target.value = '';
            }}
          />
        </div>
        <div className="edit-look-banners">
          <span className="field-label">{t('edit.bannerColor')}</span>
          <div className="banner-picker" role="radiogroup" aria-label={t('edit.bannerColor')}>
            <button
              type="button"
              role="radio"
              aria-checked={banner === null}
              className={`banner-dot ${banner === null ? 'on' : ''}`}
              title={t('cos.banner:default')}
              onClick={() => equip('banner', null)}
            >
              <span className="profile-banner bn-" />
            </button>
            {bannerChoices.map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={banner === c.id}
                className={`banner-dot ${banner === c.id ? 'on' : ''}`}
                title={t(`cos.${c.id}`)}
                onClick={() => equip('banner', c.id)}
              >
                <span className={`profile-banner bn-${cosmeticClass(c.id)}`} />
              </button>
            ))}
            <Link to="/shop" className="banner-dot more" title={t('nav.shop')}>
              <Icon name="shop" size={16} />
            </Link>
          </div>
          <p className="tiny dim">{t('edit.bannerHint')}</p>
        </div>
      </section>

      <form className="stack" onSubmit={save} style={{ '--gap': '16px' } as React.CSSProperties}>
        <section className="card form" style={{ gap: 18 }}>
          <h3>{t('edit.profileSection')}</h3>
          <Field
            label={t('auth.displayName')}
            icon="user"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={40}
          />
          <Field
            label={t('auth.username')}
            icon="at"
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
            maxLength={20}
            autoCapitalize="none"
            spellCheck={false}
            hint={
              nameState === 'taken'
                ? t('auth.usernameTaken', { u: username })
                : nameState === 'invalid'
                  ? t('auth.usernameRules')
                  : null
            }
            hintTone={nameState === 'taken' || nameState === 'invalid' ? 'bad' : null}
          />
          <label className="field">
            <span className="field-label row between">
              {t('edit.bio')}
              <span className={`num ${bio.length > BIO_MAX - 40 ? 'amber-text' : 'dim'}`}>
                {bio.length}/{BIO_MAX}
              </span>
            </span>
            <span className="field-box bio-box">
              <textarea
                ref={bioRef}
                value={bio}
                maxLength={BIO_MAX}
                rows={4}
                placeholder={t('edit.bioPh')}
                onChange={(e) => setBio(e.target.value)}
              />
            </span>
          </label>
          <div className="bio-prompts">
            <span className="tiny dim">{t('edit.bioPrompts')}</span>
            <div className="row wrap" style={{ '--gap': '6px' } as React.CSSProperties}>
              {[1, 2, 3, 4].map((i) => (
                <button
                  key={i}
                  type="button"
                  className="chip prompt-chip"
                  onClick={() => addPrompt(t(`edit.prompt.${i}`))}
                  disabled={bio.length > BIO_MAX - 40}
                >
                  <Icon name="edit" size={12} />
                  {t(`edit.prompt.${i}`)}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="card stack" style={{ '--gap': '16px' } as React.CSSProperties}>
          <div>
            <h3>{t('about.title')}</h3>
            <p className="small muted">{t('about.sub')}</p>
          </div>
          <div className="about-field">
            <span className="field-label">{t('about.gender')}</span>
            {choice('gender', GENDERS, copy.gender)}
          </div>
          <div className="about-field">
            <span className="field-label">{t('about.ageRange')}</span>
            {choice('ageRange', AGE_RANGES, copy.ageRange)}
            <span className="tiny dim">{t('about.ageWhy')}</span>
          </div>
          <div className="about-field">
            <span className="field-label">{t('about.occupation')}</span>
            {choice('occupation', OCCUPATIONS, copy.occupation)}
          </div>
        </section>

        <FormError>{error}</FormError>
        <div className={`save-bar ${dirty ? 'floating' : ''}`}>
          <button
            ref={saveRef}
            type="submit"
            className="btn primary block"
            disabled={!dirty || saving || nameState === 'taken' || nameState === 'invalid'}
          >
            {saving && <Spinner />}
            {t(dirty ? 'edit.save' : 'edit.upToDate')}
          </button>
        </div>
      </form>

      <CognitiveCard about={me.about ?? null} />

      <LoginMethods onToast={show} />

      <section className="card stack" style={{ '--gap': '14px' } as React.CSSProperties}>
        <h3>{t('edit.account')}</h3>
        {me.email && (
          <span className="row small muted" style={{ '--gap': '8px' } as React.CSSProperties}>
            <Icon name="mail" size={16} />
            {me.email}
          </span>
        )}
        <div className="row wrap" style={{ '--gap': '8px' } as React.CSSProperties}>
          <button
            type="button"
            className="btn sm"
            onClick={() => void logout().then(() => navigate('/', { replace: true }))}
          >
            <Icon name="logout" size={16} />
            {t('edit.logout')}
          </button>
          <button
            type="button"
            className="btn sm ghost danger"
            onClick={() =>
              window.confirm(t('edit.deleteConfirm')) &&
              void deleteAccount()
                .then(() => navigate('/', { replace: true }))
                .catch((err: unknown) => setError(errText(t, err)))
            }
          >
            <Icon name="x" size={16} />
            {t('edit.delete')}
          </button>
        </div>
      </section>
      {cropFile && (
        <ImageCropper file={cropFile} onCancel={() => setCropFile(null)} onDone={uploadCropped} />
      )}
      {toast}
    </div>
  );
}

/** Quiz result summary, or an invitation to take it. */
function CognitiveCard({ about }: { about: About | null }) {
  const t = useT();
  const lang = useNoesis((s) => s.settings.lang);
  const copy = ABOUT_COPY[lang];
  const c = about?.cognitive;
  return (
    <section className="card stack cog-card" style={{ '--gap': '12px' } as React.CSSProperties}>
      <div className="row between" style={{ alignItems: 'flex-start' }}>
        <div>
          <span className="eyebrow icon-eyebrow">
            <Icon name="brain" size={14} />
            {t('quiz.cardEyebrow')}
          </span>
          <h3>{t('quiz.cardTitle')}</h3>
        </div>
        {(c || about?.goal) && (
          <Link to="/profile/quiz" className="btn sm ghost">
            <Icon name="refresh" size={15} />
            {t('quiz.retake')}
          </Link>
        )}
      </div>
      {c || about?.goal ? (
        <div className="cog-summary">
          {about?.goal && (
            <span className="chip">
              <Icon name={about.goal === 'all' ? 'target' : about.goal} size={14} />
              {copy.goal[about.goal]}
            </span>
          )}
          {c?.chrono != null && (
            <span className="chip">
              <Icon name={chronotype(c.chrono) === 'evening' ? 'moon' : 'sun'} size={14} />
              {copy.chrono[chronotype(c.chrono)].name}
            </span>
          )}
          {c?.nfc != null && (
            <span className="chip">
              <Icon name="brain" size={14} />
              {copy.nfc[nfcLevel(c.nfc)].name}
            </span>
          )}
        </div>
      ) : (
        <>
          <p className="small muted">{t('quiz.cardBody')}</p>
          <Link to="/profile/quiz" className="btn primary sm" style={{ alignSelf: 'flex-start' }}>
            {t('quiz.start')}
            <Icon name="arrowRight" size={15} />
          </Link>
        </>
      )}
    </section>
  );
}

/** Ways to sign in to this account: link/unlink Google and GitHub, create or change a password. */
function LoginMethods({ onToast }: { onToast: (msg: string) => void }) {
  const t = useT();
  const me = useAuth((s) => s.me);
  const [avail, setAvail] = useState<{ google: boolean; github: boolean } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pwOpen, setPwOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');

  useEffect(() => {
    getProviders()
      .then((p) => setAvail({ google: p.google, github: p.github }))
      .catch(() => setAvail({ google: false, github: false }));
  }, []);

  if (!me) return null;
  const methods = me.providers.length + (me.hasPassword ? 1 : 0);

  async function run(key: string, job: () => Promise<unknown>, done?: string) {
    setError(null);
    setBusy(key);
    try {
      await job();
      if (done) onToast(done);
    } catch (err) {
      setError(errText(t, err));
    } finally {
      setBusy(null);
    }
  }

  const provider = (p: OAuthProvider) => {
    const name = PROVIDER_LABEL[p]!;
    const on = me.providers.includes(p);
    return (
      <div key={p} className="login-method">
        <span className="login-method-icon">
          {p === 'google' ? <GoogleMark /> : <Icon name="github" size={20} />}
        </span>
        <div className="login-method-text">
          <strong>{name}</strong>
          <span className="tiny muted">{t(on ? 'login.linked' : 'login.notLinked')}</span>
        </div>
        {on ? (
          <button
            type="button"
            className="btn sm ghost"
            disabled={busy !== null || methods <= 1}
            title={methods <= 1 ? t('login.lastHint') : undefined}
            onClick={() =>
              window.confirm(t('login.unlinkConfirm', { p: name })) &&
              void run(p, () => unlinkOAuth(p), t('login.unlinked', { p: name }))
            }
          >
            {t('login.unlink')}
          </button>
        ) : (
          <button
            type="button"
            className="btn sm"
            disabled={busy !== null}
            onClick={() => {
              if (avail && !avail[p]) return setError(t('auth.providerOff', { p: name }));
              void run(p, () => linkOAuth(p));
            }}
          >
            {busy === p && <Spinner />}
            {t('login.link')}
          </button>
        )}
      </div>
    );
  };

  async function savePassword(e: FormEvent) {
    e.preventDefault();
    await run(
      'pw',
      async () => {
        await setPassword(next, me?.hasPassword ? current : undefined);
        setPwOpen(false);
        setCurrent('');
        setNext('');
      },
      t(me?.hasPassword ? 'login.pwChanged' : 'login.pwCreated'),
    );
  }

  return (
    <section className="card stack" style={{ '--gap': '12px' } as React.CSSProperties}>
      <div>
        <h3>{t('login.title')}</h3>
        <p className="small muted">{t('login.sub')}</p>
      </div>
      {provider('google')}
      {provider('github')}
      <div className="login-method">
        <span className="login-method-icon">
          <Icon name="key" size={20} />
        </span>
        <div className="login-method-text">
          <strong>{t('login.password')}</strong>
          <span className="tiny muted">
            {me.hasPassword
              ? t(me.email ? 'login.pwOn' : 'login.pwOnNoEmail', { u: me.username })
              : t('login.pwOff')}
          </span>
        </div>
        {!pwOpen && (
          <button
            type="button"
            className={`btn sm ${me.hasPassword ? 'ghost' : ''}`}
            disabled={busy !== null}
            onClick={() => setPwOpen(true)}
          >
            {t(me.hasPassword ? 'login.pwChange' : 'login.pwCreate')}
          </button>
        )}
      </div>
      {pwOpen && (
        <form className="form login-pw" onSubmit={savePassword} noValidate>
          {!me.hasPassword && (
            <p className="small muted">{t('login.pwCreateHint', { u: me.username })}</p>
          )}
          {me.hasPassword && (
            <PasswordField
              label={t('login.pwCurrent')}
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              autoComplete="current-password"
              showLabel={t('auth.show')}
              hideLabel={t('auth.hide')}
            />
          )}
          <PasswordField
            label={t('login.pwNew')}
            value={next}
            onChange={(e) => setNext(e.target.value)}
            autoComplete="new-password"
            showLabel={t('auth.show')}
            hideLabel={t('auth.hide')}
            hint={t('auth.passwordHint')}
            strengthLabels={[0, 1, 2, 3].map((i) => t(`auth.strength.${i}`))}
          />
          <div className="row" style={{ '--gap': '8px' } as React.CSSProperties}>
            <button
              type="submit"
              className="btn primary sm"
              disabled={busy !== null || next.length < 8 || (me.hasPassword && !current)}
            >
              {busy === 'pw' && <Spinner />}
              {t('login.pwSave')}
            </button>
            <button type="button" className="btn sm ghost" onClick={() => setPwOpen(false)}>
              {t('login.cancel')}
            </button>
          </div>
        </form>
      )}
      <FormError>{error}</FormError>
    </section>
  );
}
