import { useMemo, useState } from 'react';
import { useAuth } from '../auth';
import { brand } from '../brand';
import { chooseName } from '../data';
import { useI18n } from '../i18n';
import { unclaimedNames } from '../team';
import type { AppUser } from '../types';
import Avatar from '../components/Avatar';

/**
 * First sign-in: everyone writes their own name before entering (Eldar's ask).
 * Only people who signed in and wrote a name are in the team.
 * (If unclaimed Trello names exist, they can still be picked from a list.)
 */
export default function ChooseName({ users }: { users: Record<string, AppUser> }) {
  const { t, lang, toggle } = useI18n();
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const [typing, setTyping] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const names = useMemo(() => unclaimedNames(users), [users]);
  const shown = names.filter((u) => !q.trim() || u.displayName.toLowerCase().includes(q.trim().toLowerCase()));

  const pick = async (n: string, placeholderId?: string) => {
    if (!n.trim() || busy) return;
    setBusy(true);
    setErr('');
    try {
      await chooseName(user!.uid, n, placeholderId);
    } catch (e) {
      setErr(String((e as Error)?.message || e));
      setBusy(false);
    }
  };

  return (
    <div className="choose-screen">
      <button type="button" className="lang-corner glass" onClick={toggle}>
        {lang === 'he' ? 'English' : 'עברית'}
      </button>
      <div className="choose-card panel">
        <img src={brand.logo} alt="" />
        <h1 className="choose-title">{t.chooseTitle}</h1>
        <p className="choose-hint">{t.chooseHint}</p>
        {!typing && names.length > 0 && (
          <>
            <label className="local-search">
              <input placeholder={t.searchName} value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
            <div className="panel feed choose-list">
              {shown.map((u) => (
                <button type="button" key={u.uid} className="feed-item choose-row" disabled={busy} onClick={() => pick(u.displayName, u.uid)}>
                  <Avatar user={u} size={34} />
                  <span className="who literal">{u.displayName}</span>
                  <small className="choose-me">{t.thisIsMe}</small>
                </button>
              ))}
            </div>
            <button type="button" className="link-btn" onClick={() => setTyping(true)}>
              {t.notOnList}
            </button>
          </>
        )}
        {(typing || names.length === 0) && (
          <form
            className="choose-form content-form"
            onSubmit={(e) => {
              e.preventDefault();
              pick(name);
            }}
          >
            <label>
              {t.yourName}
              <input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
            </label>
            <button className="primary" disabled={!name.trim() || busy}>
              {t.continueBtn}
            </button>
            {names.length > 0 && (
              <button type="button" className="link-btn" onClick={() => setTyping(false)}>
                {t.back}
              </button>
            )}
          </form>
        )}
        {err && <p className="error">{err}</p>}
      </div>
    </div>
  );
}
