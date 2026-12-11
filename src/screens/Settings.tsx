import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { useNoesis } from '@/store/useNoesis';
import { useT } from '@/lib/i18n';
import { cloudAvailable, syncNow } from '@/lib/sync';
import { downloadBlob } from '@/lib/share';
import { useAuth } from '@/store/useAuth';
import { Icon } from '@/components/Icon';
import { Avatar } from '@/components/Avatar';
import { SegControl, Toggle, useToast } from '@/components/ui';
import './screens.css';

export default function Settings() {
  const t = useT();
  const s = useNoesis((x) => x.settings);
  const setSettings = useNoesis((x) => x.setSettings);
  const deviceId = useNoesis((x) => x.deviceId);
  const records = useNoesis((x) => x.records);
  const lastSync = useNoesis((x) => x.cloud.lastSync);
  const exportData = useNoesis((x) => x.exportData);
  const importData = useNoesis((x) => x.importData);
  const resetAll = useNoesis((x) => x.resetAll);
  const me = useAuth((x) => x.me);
  const fileRef = useRef<HTMLInputElement>(null);
  const [syncing, setSyncing] = useState(false);
  const [toast, show] = useToast();
  const cloud = cloudAvailable();

  async function sync() {
    setSyncing(true);
    try {
      const res = await syncNow();
      show(t('settings.synced', { n: res.records.length }));
    } catch {
      show(t('settings.syncError'));
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="stack stagger" style={{ '--gap': '16px' } as React.CSSProperties}>
      <section className="hero">
        <h1>{t('settings.title')}</h1>
      </section>

      <section className="card settings-list">
        <Row icon="globe" label={t('settings.language')}>
          <SegControl
            value={s.lang}
            options={[
              { value: 'pt', label: 'Português' },
              { value: 'en', label: 'English' },
            ]}
            onChange={(lang) => setSettings({ lang })}
          />
        </Row>
        <Row icon={s.sound ? 'sound' : 'mute'} label={t('settings.sound')}>
          <Toggle
            checked={s.sound}
            onChange={(sound) => setSettings({ sound })}
            label={t('settings.sound')}
          />
        </Row>
        <Row icon="G1" label={t('settings.voice')}>
          <SegControl
            value={s.audioMode}
            options={[
              { value: 'voice', label: t('settings.voice.voice') },
              { value: 'tone', label: t('settings.voice.tone') },
            ]}
            onChange={(audioMode) => setSettings({ audioMode })}
          />
        </Row>
        <Row icon="synapse" label={t('settings.haptics')}>
          <Toggle
            checked={s.haptics}
            onChange={(haptics) => setSettings({ haptics })}
            label={t('settings.haptics')}
          />
        </Row>
        <Row icon="eye" label={t('settings.motion')}>
          <SegControl
            value={s.motion ?? 'full'}
            options={[
              { value: 'full', label: t('settings.motion.full') },
              { value: 'calm', label: t('settings.motion.calm') },
              { value: 'off', label: t('settings.motion.off') },
            ]}
            onChange={(motion) => setSettings({ motion })}
          />
        </Row>
      </section>

      <section className="card stack" style={{ '--gap': '12px' } as React.CSSProperties}>
        <div className="row" style={{ '--gap': '10px' } as React.CSSProperties}>
          <Icon name="cloud" size={20} />
          <h3>{t('settings.cloud')}</h3>
        </div>
        {!cloud ? (
          <p className="small muted">{t('settings.cloudOff')}</p>
        ) : me ? (
          <Link
            to={`/u/${me.username}`}
            className="surface-2 row"
            style={{ '--gap': '12px', padding: 12 } as React.CSSProperties}
          >
            <Avatar user={me} size={40} />
            <div className="grow">
              <div style={{ fontWeight: 600 }}>{me.displayName}</div>
              <div className="tiny muted">{t('settings.signedIn')}</div>
            </div>
            <Icon name="arrowRight" size={16} className="muted" />
          </Link>
        ) : (
          <>
            <p className="small muted">{t('settings.guestCloud')}</p>
            <Link
              to="/login"
              state={{ from: '/settings' }}
              className="btn sm"
              style={{ alignSelf: 'flex-start' }}
            >
              <Icon name="user" size={16} />
              {t('settings.signIn')}
            </Link>
          </>
        )}
        {cloud && (
          <div className="row wrap" style={{ '--gap': '10px' } as React.CSSProperties}>
            <button type="button" className="btn sm" onClick={sync} disabled={syncing}>
              <Icon name="refresh" size={16} />
              {t('settings.sync')}
            </button>
            {lastSync && (
              <span className="tiny dim">
                {t('settings.lastSync', {
                  when: new Date(lastSync).toLocaleString(s.lang === 'pt' ? 'pt-BR' : 'en-US', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  }),
                })}
              </span>
            )}
          </div>
        )}
        <div className="tiny dim mono">
          {t('settings.device')}: {deviceId}
        </div>
      </section>

      <section className="card stack" style={{ '--gap': '12px' } as React.CSSProperties}>
        <div className="row" style={{ '--gap': '10px' } as React.CSSProperties}>
          <Icon name="key" size={20} />
          <h3>{t('settings.data')}</h3>
        </div>
        <p className="small muted">
          {t('settings.dataHint')} {t('settings.records', { n: records.length })}.
        </p>
        <div className="row wrap" style={{ '--gap': '8px' } as React.CSSProperties}>
          <button
            type="button"
            className="btn sm"
            onClick={() =>
              downloadBlob(
                new Blob([exportData()], { type: 'application/json' }),
                `noesis-${new Date().toISOString().slice(0, 10)}.json`,
              )
            }
          >
            <Icon name="download" size={16} />
            {t('settings.export')}
          </button>
          <button type="button" className="btn sm" onClick={() => fileRef.current?.click()}>
            <Icon name="share" size={16} />
            {t('settings.import')}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f && importData(await f.text())) show(t('settings.imported'));
              e.target.value = '';
            }}
          />
          <button
            type="button"
            className="btn sm danger"
            onClick={() => window.confirm(t('settings.resetConfirm')) && resetAll()}
          >
            <Icon name="x" size={16} />
            {t('settings.reset')}
          </button>
        </div>
      </section>

      <Link
        to="/science"
        className="card interactive row"
        style={{ '--gap': '12px' } as React.CSSProperties}
      >
        <Icon name="info" size={20} />
        <span className="grow" style={{ fontWeight: 550 }}>
          {t('nav.science')}
        </span>
        <Icon name="arrowRight" size={16} className="muted" />
      </Link>
      <p className="tiny dim legal-links" style={{ textAlign: 'center' }}>
        Noesis v0.1.0 · <Link to="/privacy">{t('legal.privacy')}</Link> ·{' '}
        <Link to="/terms">{t('legal.terms')}</Link>
      </p>
      {toast}
    </div>
  );
}

function Row({
  icon,
  label,
  children,
}: {
  icon: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="settings-row">
      <Icon name={icon} size={20} className="muted" />
      <span className="grow">{label}</span>
      {children}
    </div>
  );
}
