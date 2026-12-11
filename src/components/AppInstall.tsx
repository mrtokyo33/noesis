import { useState } from 'react';
import { useT } from '@/lib/i18n';
import { applyUpdate, dismissUpdate, promptInstall, usePwa } from '@/lib/pwa';
import { Icon } from './Icon';
import './app-install.css';

/** Settings card: install button where the browser offers one, steps on iPhone/iPad. */
export function AppInstall() {
  const t = useT();
  const { standalone, canInstall, ios } = usePwa();
  const [done, setDone] = useState(false);

  if (standalone) return null;

  const [before, after] = t('app.ios1').split('{icon}');

  return (
    <section className="card stack" style={{ '--gap': '12px' } as React.CSSProperties}>
      <div className="row" style={{ '--gap': '10px' } as React.CSSProperties}>
        <Icon name="download" size={20} />
        <h3>{t('app.title')}</h3>
      </div>
      <p className="small muted">{t('app.hint')}</p>
      {done ? (
        <p className="small app-installed">
          <Icon name="check" size={16} /> {t('app.installed')}
        </p>
      ) : canInstall ? (
        <button
          type="button"
          className="btn sm primary"
          style={{ alignSelf: 'flex-start' }}
          onClick={async () => setDone(await promptInstall())}
        >
          <Icon name="download" size={16} />
          {t('app.install')}
        </button>
      ) : ios ? (
        <ol className="app-steps small">
          <li>
            {before}
            <Icon name="share" size={15} className="app-step-icon" />
            {after}
          </li>
          <li>{t('app.ios2')}</li>
          <li>{t('app.ios3')}</li>
        </ol>
      ) : (
        <p className="small muted">{t('app.other')}</p>
      )}
    </section>
  );
}

/** Bottom bar when a new version is ready. Hidden during a game, so nothing is interrupted. */
export function AppUpdate({ hidden }: { hidden: boolean }) {
  const t = useT();
  const needRefresh = usePwa((s) => s.needRefresh);
  if (!needRefresh || hidden) return null;
  return (
    <div className="app-update" role="status">
      <span className="grow">{t('app.update')}</span>
      <button type="button" className="btn sm ghost" onClick={dismissUpdate}>
        {t('app.later')}
      </button>
      <button type="button" className="btn sm primary" onClick={applyUpdate}>
        {t('app.updateNow')}
      </button>
    </div>
  );
}
