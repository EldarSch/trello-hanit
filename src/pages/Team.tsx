import { useMemo, useState } from 'react';
import { brand } from '../brand';
import { useI18n } from '../i18n';
import { isDoneList, useWs } from '../hooks';
import { removeMember, restoreMember, setAdmin, useRemoved } from '../data';
import { ask } from '../dialogs';
import RenameSheet from '../components/RenameSheet';
import { teamList } from '../team';
import { go } from '../router';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';
import PageFrame, { Empty, LocalSearch, Num } from '../components/PageFrame';

/** The team: search, one tile per person (tap for their tasks). Admins also see people who were removed. */
export default function Team() {
  const { t } = useI18n();
  const { cards, lists, users, team, isAdmin, deptById, user, boards } = useWs();
  const [manage, setManage] = useState(false);
  const [renaming, setRenaming] = useState<{ uid: string; name: string } | null>(null);
  const [why, setWhy] = useState<{ uid: string; text: string } | null>(null);
  const removed = useRemoved(isAdmin);
  const [q, setQ] = useState('');

  const people = useMemo(
    () =>
      teamList(users)
        .map((u) => {
          const mine = cards.filter((c) => c.memberIds?.includes(u.uid));
          const open = mine.filter((c) => !c.completed && !isDoneList(lists[c.listId]?.title));
          const late = open.filter((c) => c.dueDate && c.dueDate < Date.now()).length;
          return { u, open: open.length, late };
        })
        .sort((a, b) => b.open - a.open || a.u.displayName.localeCompare(b.u.displayName, 'he')),
    [cards, lists, users],
  );
  const shown = people.filter((p) => p.u.displayName.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <PageFrame
      name="team"
      actions={
        isAdmin && (
          <button type="button" className={'glass' + (manage ? ' select' : '')} aria-pressed={manage} onClick={() => setManage((m) => !m)}>
            <Icon name={manage ? 'check' : 'boardPeople'} />
            <span>{manage ? t.doneManaging : t.manageTeam}</span>
          </button>
        )
      }
      title={
        <>
          {t.navTeam} <Num n={people.length} />
        </>
      }
    >
      <LocalSearch value={q} onChange={setQ} label={t.searchTeam} />
      {manage && shown.length > 0 && (
        <>
          <p className="note">{t.manageHint}</p>
          <div className="panel feed manage-list">
            {shown.map(({ u }) => {
              const admin = team.admins.includes(u.uid);
              const me = u.uid === user?.uid;
              return (
                <div key={u.uid} className="feed-item person-edit">
                  <Avatar user={u} size={40} />
                  <span className="who">
                    <span className="literal">{u.displayName}</span>
                    {me ? (
                      <small>{t.thisIsYou}</small>
                    ) : u.placeholder ? (
                      <small>{t.notSignedInYet}</small>
                    ) : null}
                  </span>
                  <button
                    type="button"
                    className="option admin-switch"
                    role="switch"
                    aria-checked={admin}
                    aria-disabled={me || !!u.placeholder}
                    title={me ? t.cantRemoveOwnAdmin : u.placeholder ? t.adminNeedsSignIn : t.admin}
                    onClick={() => {
                      if (me || u.placeholder) {
                        setWhy({ uid: u.uid, text: me ? t.cantRemoveOwnAdmin : t.adminNeedsSignIn });
                        return;
                      }
                      setWhy(null);
                      setAdmin(u.uid, !admin).catch(() => setWhy({ uid: u.uid, text: t.adminFailed }));
                    }}
                  >
                    <span>{t.admin}</span>
                    <i className="switch" />
                  </button>
                  <button type="button" className="square" aria-label={t.renameMember} title={t.renameMember} onClick={() => setRenaming({ uid: u.uid, name: u.displayName })}>
                    <Icon name="pen" />
                  </button>
                  {!me && (
                    <button
                      type="button"
                      className="square danger"
                      aria-label={t.removeMember}
                      title={t.removeMember}
                      onClick={() =>
                        ask(t.confirmRemoveMember.replace('{name}', u.displayName)) &&
                        removeMember(u.uid, u.displayName, (boards ?? []).map((b) => b.id))
                      }
                    >
                      <Icon name="close" />
                    </button>
                  )}
                  {why?.uid === u.uid && <small className="why" role="status">{why.text}</small>}
                </div>
              );
            })}
          </div>
        </>
      )}
      {manage ? null : shown.length ? (
        <div className="grid-team">
          {shown.map(({ u, open, late }) => {
            const dept = brand.features.departments && u.departmentId ? deptById[u.departmentId] : undefined;
            return (
              <button type="button" key={u.uid} className="person panel" onClick={() => go('/my/' + u.uid)}>
                <Avatar user={u} size={44} />
                <span className="who">
                  <span className="literal">
                    {u.displayName}
                    {team.admins.includes(u.uid) && <span className="admin-tag">{t.admin}</span>}
                  </span>
                  <small>
                    {open} {t.openShort}
                    {late > 0 && <span className="late-count"> · {late} {t.lateShort}</span>}
                    {dept && <span> · {dept.name}</span>}
                    {u.placeholder && <span> · {t.notSignedInYet}</span>}
                  </small>
                </span>
                <Icon name="left" size={17} />
              </button>
            );
          })}
        </div>
      ) : (
        <Empty icon="team" title={t.noResults} />
      )}
      {renaming && <RenameSheet uid={renaming.uid} name={renaming.name} onClose={() => setRenaming(null)} />}
      {isAdmin && removed.ids.length > 0 && (
        <section className="group section-gap">
          <h2>
            {t.removedPeople} <Num n={removed.ids.length} />
          </h2>
          <p className="note">{t.removedHint}</p>
          <div className="panel feed">
            {removed.ids.map((id) => (
              <div key={id} className="feed-item">
                <Avatar user={{ displayName: removed.names[id] || '?' }} uid={id} size={40} />
                <span className="who literal">{removed.names[id] || id.slice(0, 6)}</span>
                <button type="button" className="sub" onClick={() => restoreMember(id)}>
                  <Icon name="undo" />
                  <span>{t.restoreMember}</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </PageFrame>
  );
}
