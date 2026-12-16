import { useState } from 'react';
import { useI18n } from '../i18n';
import { dueGroup, useWs, type DueGroup } from '../hooks';
import TaskRow from '../components/TaskRow';

const ORDER: DueGroup[] = ['overdue', 'soon', 'later', 'none', 'done'];

export default function MyTasks() {
  const { t } = useI18n();
  const { myCards, lists } = useWs();
  const [showDone, setShowDone] = useState(false);
  const label: Record<DueGroup, string> = {
    overdue: t.groupOverdue,
    soon: t.groupSoon,
    later: t.groupLater,
    none: t.groupNoDate,
    done: t.groupDone,
  };
  const groups = Object.fromEntries(ORDER.map((g) => [g, [] as typeof myCards]));
  myCards.forEach((c) => groups[dueGroup(c, lists[c.listId]?.title)].push(c));
  ORDER.forEach((g) => groups[g].sort((a, b) => (a.dueDate ?? Infinity) - (b.dueDate ?? Infinity)));

  return (
    <main className="page">
      <div className="page-bar">
        <h2 className="page-title">{t.navMy}</h2>
        <span className="pill">{myCards.length - groups.done.length} {t.openTasks}</span>
      </div>
      {myCards.length === 0 && <div className="panel empty">{t.noTasks}</div>}
      {ORDER.map((g) =>
        groups[g].length === 0 ? null : (
          <section key={g} className={'panel group-' + g}>
            <button className="panel-head" onClick={() => g === 'done' && setShowDone((v) => !v)}>
              <span className={'count-badge ' + g}>{groups[g].length}</span>
              <h3>{label[g]}</h3>
            </button>
            {(g !== 'done' || showDone) && (
              <div className="task-list">
                {groups[g].map((c) => (
                  <TaskRow key={c.id} card={c} />
                ))}
              </div>
            )}
          </section>
        ),
      )}
    </main>
  );
}
