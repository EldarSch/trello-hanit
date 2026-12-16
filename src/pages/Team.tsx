import { brand } from '../brand';
import { useMemo, useState } from 'react';
import { useI18n } from '../i18n';
import { dueGroup, useWs } from '../hooks';
import { removeMember, restoreMember, setAdmin, setUserDepartment, useRemoved } from '../data';
import { ask } from '../dialogs';
import { teamList } from '../team';
import Avatar from '../components/Avatar';
import TaskRow from '../components/TaskRow';

export default function Team() {
  const { t } = useI18n();
  const { cards, lists, users, team, isAdmin, deptById, user, boards } = useWs();
  const removed = useRemoved(isAdmin);
  const [open, setOpen] = useState<string | null>(null);

  const people = useMemo(
    () =>
      teamList(users).map((u) => {
        const mine = cards.filter((c) => c.memberIds?.includes(u.uid));
        const active = mine.filter((c) => dueGroup(c, lists[c.listId]?.title) !== 'done');
        return {
          id: u.uid,
          user: u,
          active,
          overdue: active.filter((c) => dueGroup(c, lists[c.listId]?.title) === 'overdue').length,
        };
      }),
    [cards, lists, users],
  );

  // One section per department, then everybody without one
  const groups = [
    ...(brand.features.departments ? team.departments : []).map((d) => ({ id: d.id, name: d.name, color: d.color })),
    { id: '', name: brand.features.departments ? t.noDepartment : '', color: '' },
  ]
    .map((g) => ({
      ...g,
      people: people
        .filter((p) => (g.id ? p.user.departmentId === g.id : !p.user.departmentId || !deptById[p.user.departmentId]))
        .sort((a, b) => b.active.length - a.active.length || a.user.displayName.localeCompare(b.user.displayName, 'he')),
    }))
    .filter((g) => g.people.length > 0);

  return (
    <main className="page">
      <div className="page-bar">
        <h2 className="page-title">{t.navTeam}</h2>
        <span className="pill">{people.length}</span>
      </div>
      {isAdmin && brand.features.departments && <p className="muted small admin-hint">{t.adminHint}</p>}
      {groups.map((g) => (
        <section key={g.id || 'none'} className="team-group">
          {g.name && (
          <h3 className="team-group-title">
            {g.color && <span className="dept-dot" style={{ background: g.color }} />}
            {g.name}
            <span className="pill">{g.people.length}</span>
          </h3>
          )}
          <div className="team-grid">
            {g.people.map((p) => (
              <section
                key={p.id}
                className={'panel person' + (open === p.id ? ' open' : '') + (g.color ? ' has-dept' : '')}
                style={g.color ? { ['--dept' as string]: g.color } : undefined}
              >
                <button className="person-head" onClick={() => setOpen(open === p.id ? null : p.id)}>
                  <Avatar user={p.user} size={44} />
                  <span className="person-main">
                    <b>
                      {p.user.displayName}
                      {team.admins.includes(p.id) && <span className="admin-tag">{t.admin}</span>}
                    </b>
                    {p.user.placeholder && <span className="muted small">{t.notSignedInYet}</span>}
                  </span>
                  <span className="person-stats">
                    <span className="count-badge">{p.active.length}</span>
                    {p.overdue > 0 && <span className="count-badge overdue">{p.overdue}</span>}
                  </span>
                </button>
                {open === p.id && (
                  <>
                    {isAdmin && (
                      <div className="person-admin">
                        {brand.features.departments && (
                        <select
                          value={p.user.departmentId ?? ''}
                          onChange={(e) => setUserDepartment(p.id, e.target.value || null)}
                          aria-label={t.department}
                        >
                          <option value="">{t.noDepartment}</option>
                          {team.departments.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                        )}
                        {!p.user.placeholder && (
                          <label className="row">
                            <input
                              type="checkbox"
                              checked={team.admins.includes(p.id)}
                              disabled={p.id === user?.uid}
                              onChange={(e) => setAdmin(p.id, e.target.checked)}
                            />
                            {t.admin}
                          </label>
                        )}
                        {p.id !== user?.uid && (
                          <button
                            className="btn danger small"
                            onClick={() =>
                              ask(t.confirmRemoveMember.replace('{name}', p.user.displayName)) &&
                              removeMember(p.id, p.user.displayName, (boards ?? []).map((b) => b.id))
                            }
                          >
                            {t.removeMember}
                          </button>
                        )}
                      </div>
                    )}
                    <div className="task-list">
                      {p.active.length === 0 ? <p className="muted small">—</p> : p.active.map((c) => <TaskRow key={c.id} card={c} />)}
                    </div>
                  </>
                )}
              </section>
            ))}
          </div>
        </section>
      ))}
      {isAdmin && removed.ids.length > 0 && (
        <section className="team-group removed-group">
          <h3 className="team-group-title">
            {t.removedPeople}
            <span className="pill">{removed.ids.length}</span>
          </h3>
          <p className="muted small">{t.removedHint}</p>
          <div className="team-grid">
            {removed.ids.map((id) => (
              <div key={id} className="panel person removed-row">
                <span className="grow">{removed.names[id] || id.slice(0, 6)}</span>
                <button className="btn small" onClick={() => restoreMember(id)}>
                  {t.restoreMember}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
