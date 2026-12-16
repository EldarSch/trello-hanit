import { brand } from '../brand';
import { useEffect, useState } from 'react';
import { disablePush, enablePush, pushConfigured, pushState, testPush, type PushState } from '../push';
import { saveDepartments, uid as newId } from '../data';
import type { Department } from '../types';
import { useAuth } from '../auth';
import { useI18n } from '../i18n';
import { setMainBoard, useMainBoard, useWs } from '../hooks';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';
import ImportTrello from '../components/ImportTrello';

export default function Settings() {
  const { t, lang, toggle } = useI18n();
  const { user, logout } = useAuth();
  const { boards, myName, isAdmin, team } = useWs();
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
          <Avatar user={user ? { displayName: myName, photoURL: user.photoURL } : null} size={48} />
          <div className="grow">
            <b>{myName}</b>
            <div className="muted small">{user?.email}</div>
          </div>
          <button className="btn" onClick={logout}>
            <Icon name="logout" size={18} /> {t.signOut}
          </button>
        </div>
      </section>
      {pushConfigured && <PushSettings />}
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
      {isAdmin && brand.features.departments && <DepartmentsEditor departments={team.departments} />}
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

/** Admins: rename departments, change their colors, add or remove one. */
function DepartmentsEditor({ departments }: { departments: Department[] }) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<Department[] | null>(null);
  const rows = draft ?? departments;
  const edit = (i: number, d: Partial<Department>) => setDraft(rows.map((r, j) => (j === i ? { ...r, ...d } : r)));
  const save = (next = rows) => {
    saveDepartments(next.filter((d) => d.name.trim()));
    setDraft(null);
  };
  return (
    <section className="panel settings">
      <h3>{t.departments}</h3>
      <p className="muted small">{t.adminHint}</p>
      <div className="dept-rows">
        {rows.map((d, i) => (
          <div key={d.id} className="dept-row">
            <input type="color" value={d.color} onChange={(e) => edit(i, { color: e.target.value })} onBlur={() => save()} aria-label="color" />
            <input value={d.name} placeholder={t.departmentName} onChange={(e) => edit(i, { name: e.target.value })} onBlur={() => save()} />
            <button className="icon-btn" aria-label={t.delete} onClick={() => save(rows.filter((_, j) => j !== i))}>
              <Icon name="trash" size={18} />
            </button>
          </div>
        ))}
      </div>
      <button
        className="btn"
        onClick={() => setDraft([...rows, { id: newId(), name: '', color: '#64748b' }])}
      >
        + {t.addDepartment}
      </button>
    </section>
  );
}

/** Turn phone push notifications on or off for this device. */
function PushSettings() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');
  const [dismissed, setDismissed] = useState(false);
  const [testMsg, setTestMsg] = useState('');
  useEffect(() => {
    pushState().then(setState);
  }, []);
  if (!state || !user) return null;
  const run = async (fn: () => Promise<PushState | 'dismissed'>) => {
    setBusy(true);
    setFailed('');
    setDismissed(false);
    try {
      const r = await fn();
      if (r === 'dismissed') setDismissed(true);
      else setState(r);
    } catch (e) {
      console.warn('push', e);
      setFailed(String((e as Error)?.message || e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="panel settings">
      <h3>
        <Icon name="bell" size={20} /> {t.pushTitle}
      </h3>
      <p className="muted small">{t.pushHint}</p>
      {state === 'off' && (
        <button className="btn primary" disabled={busy} onClick={() => run(() => enablePush())}>
          {t.pushEnable}
        </button>
      )}
      {state === 'on' && (
        <div className="row wrap">
          <span className="push-on">✓ {t.pushOn}</span>
          <button className="btn" disabled={busy} onClick={() => run(() => disablePush())}>
            {t.pushDisable}
          </button>
        </div>
      )}
      {state !== 'unsupported' && state !== 'needs-install' && (
        <div className="row wrap push-test">
          <button
            className="btn"
            disabled={busy}
            onClick={async () => {
              setTestMsg('…');
              try {
                const r = await testPush();
                setTestMsg(r ? t.pushTestResult.replace('{sent}', String(r.sent)).replace('{devices}', String(r.devices)) : t.pushFailed);
              } catch {
                setTestMsg(t.pushFailed);
              }
            }}
          >
            {t.pushTest}
          </button>
          {testMsg && <span className="small">{testMsg}</span>}
        </div>
      )}
      {state === 'denied' && <p className="small">{t.pushDenied}</p>}
      {state === 'needs-install' && <p className="small">{t.pushNeedsInstall}</p>}
      {state === 'unsupported' && <p className="small muted">{t.pushUnsupported}</p>}
      {dismissed && state === 'off' && <p className="small">{t.pushDismissed}</p>}
      {failed && (
        <p className="small error-text">
          {t.pushFailed} <span dir="ltr">({failed})</span>
        </p>
      )}
    </section>
  );
}
