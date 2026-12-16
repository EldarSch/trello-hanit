import { useState } from 'react';
import { useAuth } from '../auth';
import { useI18n } from '../i18n';
import { setMainBoard, useMainBoard, useWs } from '../hooks';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';
import ImportTrello from '../components/ImportTrello';

export default function Settings() {
  const { t, lang, toggle } = useI18n();
  const { user, logout } = useAuth();
  const { boards } = useWs();
  const main = useMainBoard(boards);
  const [importing, setImporting] = useState(false);

  return (
    <main className="page">
      <div className="page-bar">
        <h2 className="page-title">{t.navSettings}</h2>
      </div>
      <section className="panel settings">
        <h3>{t.settingsAccount}</h3>
        <div className="row">
          <Avatar user={user ? { displayName: user.displayName ?? '', photoURL: user.photoURL } : null} size={48} />
          <div className="grow">
            <b>{user?.displayName}</b>
            <div className="muted small">{user?.email}</div>
          </div>
          <button className="btn" onClick={logout}>
            <Icon name="logout" size={18} /> {t.signOut}
          </button>
        </div>
      </section>
      <section className="panel settings">
        <h3>{t.settingsLanguage}</h3>
        <div className="seg">
          <button className={lang === 'he' ? 'on' : ''} onClick={() => lang !== 'he' && toggle()}>
            עברית
          </button>
          <button className={lang === 'en' ? 'on' : ''} onClick={() => lang !== 'en' && toggle()}>
            English
          </button>
        </div>
      </section>
      <section className="panel settings">
        <h3>{t.mainBoard}</h3>
        <select className="full" value={main?.id ?? ''} onChange={(e) => setMainBoard(e.target.value)}>
          {(boards ?? []).map((b) => (
            <option key={b.id} value={b.id}>
              {b.title}
            </option>
          ))}
        </select>
      </section>
      <section className="panel settings">
        <h3>{t.settingsData}</h3>
        <button className="btn" onClick={() => setImporting(true)}>
          <Icon name="upload" size={18} /> {t.importTrello}
        </button>
      </section>
      <section className="panel settings">
        <h3>
          <Icon name="phone" size={18} /> {t.settingsApp}
        </h3>
        <p className="muted">{t.installHint}</p>
      </section>
      {importing && <ImportTrello onClose={() => setImporting(false)} />}
    </main>
  );
}
