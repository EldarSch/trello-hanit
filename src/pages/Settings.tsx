import { brand } from '../brand';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { disablePush, enablePush, pushConfigured, pushState, testPush, type PushState } from '../push';
import { saveDepartments, uid as newId } from '../data';
import type { Department } from '../types';
import { useAuth } from '../auth';
import { useI18n } from '../i18n';
import { isDoneList, setMainBoard, useMainBoard, useWs } from '../hooks';
import { go } from '../router';
import { activeLight, lightMode, onLightChange, setLightMode } from '../scene/light';
import { attachSeascape } from '../scene/seascape';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';
import ImportTrello from '../components/ImportTrello';
import BoardSettings from '../components/BoardSettings';
import PageFrame, { Group, Num, Option } from '../components/PageFrame';
import { showMyTasks } from './MyTasks';
import { playBoardOpening } from '../scene/opening';
import { demoRegularEntry } from '../scene/openingPolicy';

const DEMO = import.meta.env.VITE_DEMO === 'true';

/** "Profile" and "Settings" share one page with two tabs, like the design. */
export default function Settings({ tab }: { tab: 'profile' | 'settings' }) {
  const { t, lang, toggle } = useI18n();
  const { user, logout } = useAuth();
  const { boards, myName, isAdmin, team, myCards, lists, notifications, users } = useWs();
  const main = useMainBoard(boards);
  const [importing, setImporting] = useState(false);
  const [boardSettings, setBoardSettings] = useState(false);
  const unread = notifications.filter((n) => !n.read).length;

  const tabs = (
    <div className="tabs personal">
      <button type="button" aria-pressed={tab === 'profile'} onClick={() => go('/profile')}>
        {t.myProfile}
      </button>
      <button type="button" aria-pressed={tab === 'settings'} onClick={() => go('/settings')}>
        {t.navSettings}
      </button>
    </div>
  );

  if (tab === 'profile') {
    const done = myCards.filter((c) => c.completed || isDoneList(lists[c.listId]?.title));
    const open = myCards.length - done.length;
    const late = myCards.filter((c) => !done.includes(c) && c.dueDate && c.dueDate < Date.now()).length;
    const numbers: [string, number, string][] = [
      ['open', open, t.openTab],
      ['late', late, t.groupOverdue],
      ['done', done.length, t.groupDone],
    ];
    return (
      <PageFrame name="profile" back title={t.myProfile}>
        {tabs}
        <div className="personal-grid">
          <div className="identity panel">
            <div className="portrait">
              <Avatar user={{ displayName: myName }} uid={user?.uid} size={92} />
            </div>
            <h2 className="literal">{myName}</h2>
            <p className="muted">{user?.email}</p>
            <div className="numbers">
              {numbers.map(([id, n, title]) => (
                <button
                  type="button"
                  key={id}
                  onClick={() => {
                    showMyTasks(id as 'open' | 'late' | 'done');
                    go('/my');
                  }}
                >
                  <strong>{n}</strong>
                  <span>{title}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="panel">
            <Option icon="tasks" text={t.navMy} onClick={() => go('/my')} />
            <Option icon="bell" text={t.navNotifications} info={unread ? <Num n={unread} /> : ''} onClick={() => go('/notifications')} />
            {main && <Option icon="archive" text={t.archiveTitle} onClick={() => go('/archive/' + main.id)} />}
            <Option icon="team" text={t.navTeam} onClick={() => go('/team')} />
            <Option icon="logout" text={t.signOut} danger onClick={logout} />
          </div>
        </div>
      </PageFrame>
    );
  }

  return (
    <PageFrame name="settings" back title={t.navSettings}>
      {tabs}
      <LightControls />
      <div className="settings-grid">
        <div>
          {pushConfigured && <PushSettings />}
          <Group title={t.myBoard}>
            {main && <Option icon="boardPeople" text={t.boardSettings} info={main.title} onClick={() => setBoardSettings(true)} />}
            <label className="option select-option">
              <Icon name="star" />
              <span>{t.mainBoard}</span>
              <select value={main?.id ?? ''} onChange={(e) => setMainBoard(e.target.value)}>
                {(boards ?? []).map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                  </option>
                ))}
              </select>
            </label>
            <Option icon="board" text={t.myBoards} onClick={() => go('/boards')} />
            {main && <Option icon="archive" text={t.archiveTitle} onClick={() => go('/archive/' + main.id)} />}
          </Group>
          <Group title={t.display}>
            <Option icon="language" text={t.settingsLanguage} info={lang === 'he' ? 'English' : 'עברית'} onClick={toggle} />
          </Group>
          {isAdmin && brand.features.departments && <DepartmentsEditor departments={team.departments} />}
        </div>
        <div>
          {DEMO && (
            <Group title={t.openingsTitle}>
              <Option
                icon="replay"
                text={t.regularEntry}
                onClick={() => {
                  go('/');
                  demoRegularEntry();
                }}
              />
              <Option
                icon="replay"
                text={t.boardOpening}
                onClick={() => {
                  go('/');
                  setTimeout(playBoardOpening, 400);
                }}
              />
              {(['ship', 'emblem'] as const).map((kind) => (
                <Option
                  key={kind}
                  icon="replay"
                  text={kind === 'ship' ? t.loginShipOpening : t.loginOpening}
                  onClick={() => {
                    try {
                      sessionStorage.setItem('hanit-replay-login', kind);
                    } catch {
                      /* ignore */
                    }
                    logout();
                  }}
                />
              ))}
            </Group>
          )}
          <Group title={t.settingsData}>
            <Option icon="upload" text={t.importTrello} onClick={() => setImporting(true)} />
          </Group>
          <Group title={t.settingsApp}>
            <p className="note pad-note">
              <Icon name="phone" size={18} /> {t.installHint}
            </p>
          </Group>
        </div>
      </div>
      {importing && <ImportTrello onClose={() => setImporting(false)} />}
      {boardSettings && main && <BoardSettings board={main} users={users} onClose={() => setBoardSettings(false)} />}
    </PageFrame>
  );
}

/** Board background: follow daylight in Haifa, or a fixed sunrise / day / sunset / night. */
function LightControls() {
  const { t } = useI18n();
  const mode = useSyncExternalStore(
    (f) => {
      const off = onLightChange(f);
      const h = window.setInterval(f, 30000);
      return () => {
        off();
        clearInterval(h);
      };
    },
    () => `${lightMode()}:${activeLight()}`,
  );
  const auto = lightMode() === null;
  const active = activeLight();
  void mode;
  const names = [t.sunrise, t.day, t.sunset, t.night];
  const sky = useRef<HTMLDivElement>(null);
  useEffect(() => {
    attachSeascape(sky.current, false);
    return () => attachSeascape(null);
  }, []);
  return (
    <section className="panel lighting">
      <div className="sky-preview" ref={sky}>
        <div className="row">
          <span>{t.boardBackground}</span>
          <strong id="sky-label">{names[active]}</strong>
        </div>
      </div>
      <div className="light-panel">
        <button type="button" className="option" role="switch" aria-checked={auto} onClick={() => setLightMode(auto ? active : null)}>
          <Icon name="sun" />
          <span>{t.followDaylight}</span>
          <i className="switch" />
        </button>
        <div className="tabs light-tabs">
          {names.map((name, i) => (
            <button type="button" key={i} aria-pressed={i === active} onClick={() => setLightMode(i)}>
              {name}
            </button>
          ))}
        </div>
        <small>{auto ? t.fixedTurnsOffAuto : t.fixedUntilAuto}</small>
      </div>
    </section>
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
    <section className="group">
      <h2>{t.departments}</h2>
      <div className="panel settings-stack">
      <p className="muted small">{t.adminHint}</p>
      <div className="dept-rows">
        {rows.map((d, i) => (
          <div key={d.id} className="dept-row">
            <input type="color" value={d.color} onChange={(e) => edit(i, { color: e.target.value })} onBlur={() => save()} aria-label="color" />
            <input value={d.name} placeholder={t.departmentName} onChange={(e) => edit(i, { name: e.target.value })} onBlur={() => save()} />
            <button className="square danger" aria-label={t.delete} onClick={() => save(rows.filter((_, j) => j !== i))}>
              <Icon name="trash" size={18} />
            </button>
          </div>
        ))}
      </div>
      <button
        className="sub"
        onClick={() => setDraft([...rows, { id: newId(), name: '', color: '#64748b' }])}
      >
        + {t.addDepartment}
      </button>
      </div>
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
    <section className="group">
      <h2>{t.pushTitle}</h2>
      <div className="panel settings-stack">
      <p className="note">{t.pushHint}</p>
      {state === 'off' && (
        <button className="primary" disabled={busy} onClick={() => run(() => enablePush())}>
          {t.pushEnable}
        </button>
      )}
      {state === 'on' && (
        <div className="row">
          <span className="push-on">✓ {t.pushOn}</span>
          <button className="sub" disabled={busy} onClick={() => run(() => disablePush())}>
            {t.pushDisable}
          </button>
        </div>
      )}
      {state !== 'unsupported' && state !== 'needs-install' && (
        <div className="row push-test">
          <button
            className="sub"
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
      </div>
    </section>
  );
}
