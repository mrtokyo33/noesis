import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useT } from '@/lib/i18n';
import { addFriend, errText, refreshMe, removeFriend, type Relation } from '@/lib/social';
import { sparkle } from '@/lib/juice';
import { useAuth } from '@/store/useAuth';
import { Icon } from './Icon';
import { Spinner } from './forms';

interface Props {
  userId: string;
  name: string;
  relation: Relation;
  onChange?: (r: Relation) => void;
  onError?: (msg: string) => void;
  size?: 'sm' | 'md';
}

/** Add / cancel / accept / unfriend, depending on the current relation. */
export function FriendButton({ userId, name, relation, onChange, onError, size = 'md' }: Props) {
  const t = useT();
  const navigate = useNavigate();
  const signedIn = useAuth((s) => Boolean(s.token));
  const [busy, setBusy] = useState(false);
  const cls = `btn ${size === 'sm' ? 'sm' : ''}`;

  if (relation === 'self') return null;
  if (!signedIn)
    return (
      <button
        type="button"
        className={`${cls} primary`}
        onClick={() => navigate('/login', { state: { from: window.location.pathname } })}
      >
        <Icon name="userPlus" size={16} />
        {t('friend.loginToAdd')}
      </button>
    );

  async function run(fn: () => Promise<{ relation: Relation }>, el?: Element | null) {
    setBusy(true);
    try {
      const r = await fn();
      if (r.relation === 'friends' || r.relation === 'outgoing')
        sparkle(el, r.relation === 'friends' ? 34 : 16);
      onChange?.(r.relation);
      void refreshMe().catch(() => undefined);
    } catch (e) {
      onError?.(errText(t, e));
    } finally {
      setBusy(false);
    }
  }
  const add = (e: React.MouseEvent<HTMLButtonElement>) =>
    run(() => addFriend(userId), e.currentTarget);
  const remove = () => run(() => removeFriend(userId));

  if (relation === 'incoming')
    return (
      <div className="row" style={{ '--gap': '6px' } as React.CSSProperties}>
        <button type="button" className={`${cls} primary`} disabled={busy} onClick={add}>
          {busy ? <Spinner /> : <Icon name="check" size={16} />}
          {t('friend.accept')}
        </button>
        <button type="button" className={`${cls} ghost`} disabled={busy} onClick={remove}>
          {t('friend.decline')}
        </button>
      </div>
    );
  if (relation === 'outgoing')
    return (
      <button
        type="button"
        className={cls}
        disabled={busy}
        onClick={remove}
        title={t('friend.cancel')}
      >
        {busy ? <Spinner /> : <Icon name="clock" size={16} />}
        {t('friend.sent')}
      </button>
    );
  if (relation === 'friends')
    return (
      <button
        type="button"
        className={cls}
        disabled={busy}
        title={t('friend.remove')}
        onClick={() => window.confirm(t('friend.removeConfirm', { n: name })) && remove()}
      >
        {busy ? <Spinner /> : <Icon name="userCheck" size={16} />}
        {t('friend.friends')}
      </button>
    );
  return (
    <button type="button" className={`${cls} primary`} disabled={busy} onClick={add}>
      {busy ? <Spinner /> : <Icon name="userPlus" size={16} />}
      {t('friend.add')}
    </button>
  );
}
