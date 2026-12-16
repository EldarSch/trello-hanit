import { useMemo, useState } from 'react';
import { useI18n } from '../i18n';
import { dueGroup, useWs } from '../hooks';
import { useUsers } from '../data';
import Avatar from '../components/Avatar';
import TaskRow from '../components/TaskRow';

export default function Team() {
  const { t } = useI18n();
  const { boards, cards, lists } = useWs();
  const users = useUsers();
  const [open, setOpen] = useState<string | null>(null);

  const people = useMemo(() => {
    const ids = new Set((boards ?? []).flatMap((b) => b.memberIds));
    return [...ids]
      .map((id) => {
        const mine = cards.filter((c) => c.memberIds?.includes(id));
        const active = mine.filter((c) => dueGroup(c, lists[c.listId]?.title) !== 'done');
        return {
          id,
          user: users[id],
          active,
          overdue: active.filter((c) => dueGroup(c, lists[c.listId]?.title) === 'overdue').length,
        };
      })
      .filter((p) => p.user)
      .sort((a, b) => b.active.length - a.active.length || a.user.displayName.localeCompare(b.user.displayName));
  }, [boards, cards, lists, users]);

  return (
    <main className="page">
      <div className="page-bar">
        <h2 className="page-title">{t.navTeam}</h2>
        <span className="pill">{people.length}</span>
      </div>
      <div className="team-grid">
        {people.map((p) => (
          <section key={p.id} className={'panel person' + (open === p.id ? ' open' : '')}>
            <button className="person-head" onClick={() => setOpen(open === p.id ? null : p.id)}>
              <Avatar user={p.user} size={44} />
              <span className="person-main">
                <b>{p.user.displayName}</b>
                <span className="muted small">{p.user.email}</span>
              </span>
              <span className="person-stats">
                <span className="count-badge">{p.active.length}</span>
                {p.overdue > 0 && <span className="count-badge overdue">{p.overdue}</span>}
              </span>
            </button>
            {open === p.id && (
              <div className="task-list">
                {p.active.length === 0 ? (
                  <p className="muted small">—</p>
                ) : (
                  p.active.map((c) => <TaskRow key={c.id} card={c} />)
                )}
              </div>
            )}
          </section>
        ))}
      </div>
    </main>
  );
}
