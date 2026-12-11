import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { useT } from '@/lib/i18n';
import {
  errText,
  getFriends,
  searchUsers,
  type FriendLists,
  type Relation,
} from '@/lib/social';
import { useAuth, type PublicUser } from '@/store/useAuth';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { FriendButton } from '@/components/FriendButton';
import { FormError, Spinner } from '@/components/forms';
import { useToast } from '@/components/ui';
import './screens.css';
import './social.css';

function Person({
  user,
  relation,
  onChange,
  onError,
}: {
  user: PublicUser;
  relation: Relation;
  onChange: (r: Relation) => void;
  onError: (m: string) => void;
}) {
  return (
    <div className="person">
      <Link to={`/u/${user.username}`} className="person-main">
        <Avatar user={user} size={42} />
        <div style={{ minWidth: 0 }}>
          <div className="person-name">{user.displayName}</div>
          <div className="person-handle">
            @{user.username} · Lv {user.level}
          </div>
        </div>
      </Link>
      <div className="person-actions">
        <FriendButton
          userId={user.id}
          name={user.displayName}
          relation={relation}
          onChange={onChange}
          onError={onError}
          size="sm"
        />
      </div>
    </div>
  );
}

export default function Friends() {
  const t = useT();
  const location = useLocation();
  const token = useAuth((s) => s.token);
  const [lists, setLists] = useState<FriendLists | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<(PublicUser & { relation: Relation })[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [toast, show] = useToast();

  const load = useCallback(() => {
    getFriends()
      .then(setLists)
      .catch((e: unknown) => setError(errText(t, e)));
  }, [t]);

  useEffect(() => {
    if (token) load();
  }, [token, load]);

  useEffect(() => {
    const term = q.trim().replace(/^@/, '');
    if (term.length < 2) {
      setResults(null);
      return;
    }
    setSearching(true);
    const id = setTimeout(() => {
      searchUsers(term)
        .then((r) => setResults(r.users.filter((u) => u.relation !== 'self')))
        .catch((e: unknown) => show(errText(t, e)))
        .finally(() => setSearching(false));
    }, 300);
    return () => clearTimeout(id);
  }, [q, t, show]);

  if (!token) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  const changed = (id: string) => (r: Relation) => {
    setResults((rs) => rs?.map((u) => (u.id === id ? { ...u, relation: r } : u)) ?? rs);
    load();
  };

  return (
    <div className="stack stagger" style={{ '--gap': '16px' } as React.CSSProperties}>
      <section className="hero">
        <h1>{t('friends.title')}</h1>
        <p className="muted" style={{ marginTop: 8 }}>
          {t('friends.subtitle')}
        </p>
      </section>

      <section className="card stack">
        <label className="field-box">
          <Icon name="search" size={18} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('friends.search')}
            aria-label={t('friends.search')}
            autoCapitalize="none"
            spellCheck={false}
          />
          {searching && <Spinner />}
        </label>
        {results &&
          (results.length ? (
            <div className="people">
              {results.map((u) => (
                <Person
                  key={u.id}
                  user={u}
                  relation={u.relation}
                  onChange={changed(u.id)}
                  onError={show}
                />
              ))}
            </div>
          ) : (
            !searching && <p className="small muted">{t('friends.noResults')}</p>
          ))}
      </section>

      <FormError>{error}</FormError>
      {!lists && !error && <div className="skeleton" style={{ height: 140, borderRadius: 22 }} />}

      {lists && lists.incoming.length > 0 && (
        <section className="card">
          <div className="section-title">
            <h3>{t('friends.incoming')}</h3>
            <span className="count-pill">{lists.incoming.length}</span>
          </div>
          <div className="people">
            {lists.incoming.map((u) => (
              <Person key={u.id} user={u} relation="incoming" onChange={changed(u.id)} onError={show} />
            ))}
          </div>
        </section>
      )}

      {lists && (
        <section className="card">
          <div className="section-title">
            <h3>{t('friends.list', { n: lists.friends.length })}</h3>
          </div>
          {lists.friends.length ? (
            <div className="people">
              {lists.friends.map((u) => (
                <Person key={u.id} user={u} relation="friends" onChange={changed(u.id)} onError={show} />
              ))}
            </div>
          ) : (
            <div className="empty">
              <div className="game-card-icon">
                <Icon name="users" size={22} />
              </div>
              <p className="small">{t('friends.empty')}</p>
            </div>
          )}
        </section>
      )}

      {lists && lists.outgoing.length > 0 && (
        <section className="card">
          <div className="section-title">
            <h3>{t('friends.outgoing')}</h3>
          </div>
          <div className="people">
            {lists.outgoing.map((u) => (
              <Person key={u.id} user={u} relation="outgoing" onChange={changed(u.id)} onError={show} />
            ))}
          </div>
        </section>
      )}
      {toast}
    </div>
  );
}
