import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useT } from '@/lib/i18n';
import { ApiError } from '@/lib/api';
import {
  checkUsername,
  deleteAccount,
  errText,
  logout,
  removeAvatar,
  toAvatarDataUrl,
  updateMe,
  uploadAvatar,
} from '@/lib/social';
import { useAuth } from '@/store/useAuth';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { Field, FormError, Spinner } from '@/components/forms';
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
  const fileRef = useRef<HTMLInputElement>(null);
  const [toast, show] = useToast();
  const saveRef = useRef<HTMLButtonElement>(null);

  const [displayName, setDisplayName] = useState(me?.displayName ?? '');
  const [username, setUsername] = useState(me?.username ?? '');
  const [bio, setBio] = useState(me?.bio ?? '');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nameState, setNameState] = useState<'idle' | 'ok' | 'taken' | 'invalid'>('idle');

  // Fill the form once the profile arrives (e.g. straight after OAuth).
  const loadedFor = useRef<string | null>(null);
  useEffect(() => {
    if (me && loadedFor.current !== me.id) {
      loadedFor.current = me.id;
      setDisplayName(me.displayName);
      setUsername(me.username);
      setBio(me.bio);
    }
  }, [me]);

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

  if (!token) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!me)
    return (
      <div className="row center muted" style={{ paddingTop: 60 }}>
        <Spinner />
        {t('common.loadingShort')}
      </div>
    );

  const dirty =
    displayName.trim() !== me.displayName || username !== me.username || bio.trim() !== me.bio;

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!me) return;
    setError(null);
    setSaving(true);
    try {
      const patch: { displayName?: string; username?: string; bio?: string } = {};
      if (displayName.trim() !== me.displayName) patch.displayName = displayName.trim();
      if (username !== me.username) patch.username = username;
      if (bio.trim() !== me.bio) patch.bio = bio.trim();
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

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const dataUrl = await toAvatarDataUrl(file);
      setPreview(dataUrl);
      await uploadAvatar(dataUrl);
      show(t('edit.photoSaved'));
    } catch (err) {
      // A file the browser cannot decode never reaches the server.
      setError(errText(t, err instanceof ApiError ? err : new ApiError(0, 'invalid_image')));
    } finally {
      setPreview(null);
      setUploading(false);
    }
  }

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

      <form className="card form" onSubmit={save} style={{ gap: 18 }}>
        <div className="row wrap" style={{ '--gap': '18px' } as React.CSSProperties}>
          <button
            type="button"
            className="avatar-edit"
            onClick={() => fileRef.current?.click()}
            aria-label={t('edit.photo')}
            disabled={uploading}
          >
            <Avatar user={me} size={92} src={preview} />
            <span className="cam">
              <Icon name="camera" size={16} />
            </span>
            {uploading && (
              <span className="uploading">
                <Spinner size={22} />
              </span>
            )}
          </button>
          <div className="stack" style={{ '--gap': '8px' } as React.CSSProperties}>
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
              void pickPhoto(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>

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
            <span className="dim num">{bio.length}/160</span>
          </span>
          <span className="field-box">
            <textarea
              value={bio}
              maxLength={160}
              rows={3}
              placeholder={t('edit.bioPh')}
              onChange={(e) => setBio(e.target.value)}
            />
          </span>
        </label>

        <FormError>{error}</FormError>
        <button
          ref={saveRef}
          type="submit"
          className="btn primary block"
          disabled={!dirty || saving || nameState === 'taken' || nameState === 'invalid'}
        >
          {saving && <Spinner />}
          {t('edit.save')}
        </button>
      </form>

      <section className="card stack" style={{ '--gap': '14px' } as React.CSSProperties}>
        <h3>{t('edit.account')}</h3>
        <div className="stack small muted" style={{ '--gap': '6px' } as React.CSSProperties}>
          {me.email && (
            <span className="row" style={{ '--gap': '8px' } as React.CSSProperties}>
              <Icon name="mail" size={16} />
              {me.email}
            </span>
          )}
          {me.providers.length > 0 && (
            <span className="row" style={{ '--gap': '8px' } as React.CSSProperties}>
              <Icon name="key" size={16} />
              {t('edit.signedInWith', {
                p: me.providers.map((p) => PROVIDER_LABEL[p] ?? p).join(', '),
              })}
            </span>
          )}
        </div>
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
      {toast}
    </div>
  );
}
