import { useMemo, useState } from 'react';
import { useI18n } from '../i18n';
import { isDoneList, useWs } from '../hooks';
import { teamList } from '../team';
import { go } from '../router';
import type { BoardCard } from '../types';
import Avatar, { personColor } from '../components/Avatar';
import TaskRow from '../components/TaskRow';
import PageFrame, { Empty } from '../components/PageFrame';

const DAY = 864e5;
const startOfDay = (ms = Date.now()) => {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

/** Week numbers used by the overview and the morning greeting (week starts on Sunday). */
export function weekStats(cards: BoardCard[], doneOf: (c: BoardCard) => boolean) {
  const today = startOfDay();
  const weekStart = today - new Date(today).getDay() * DAY;
  const weekEnd = weekStart + 7 * DAY;
  const due = cards.filter((c) => c.dueDate && c.dueDate >= weekStart && c.dueDate < weekEnd);
  const late = cards.filter((c) => !doneOf(c) && c.dueDate && c.dueDate < Date.now());
  const todayOpen = cards.filter((c) => !doneOf(c) && c.dueDate && c.dueDate >= Date.now() && c.dueDate < today + DAY);
  const remaining = due.filter((c) => !doneOf(c) && c.dueDate! >= Date.now());
  const finished = due.filter(doneOf).length;
  return { due, late, today: todayOpen, remaining, finished };
}

type Key = '' | 'late' | 'today' | 'week';

/** "Overview": progress of all the boards, what is late / today / this week, done per day, and who carries what. */
export default function OverviewPage() {
  const { t, lang } = useI18n();
  const { cards, lists, users } = useWs();
  const [sel, setSel] = useState<Key>('');
  const doneOf = (c: BoardCard) => !!c.completed || isDoneList(lists[c.listId]?.title);
  const stats = weekStats(cards, doneOf);
  const done = cards.filter(doneOf).length;
  const pct = cards.length ? Math.round((done * 100) / cards.length) : 0;
  const groups: [Key, string, BoardCard[]][] = [
    ['late', t.groupOverdue, stats.late],
    ['today', t.forToday, stats.today],
    ['week', t.untilWeekEnd, stats.remaining],
  ];
  const selected = groups.find(([k]) => k === sel);
  const days = Array.from({ length: 7 }, (_, j) => startOfDay() - (6 - j) * DAY);
  const counts = days.map((d) => cards.filter((c) => doneOf(c) && c.completedAt && c.completedAt >= d && c.completedAt < d + DAY).length);
  const undated = cards.some((c) => doneOf(c) && !c.completedAt);
  const total = counts.reduce((a, b) => a + b, 0);
  const top = Math.max(1, ...counts);
  const load = useMemo(
    () =>
      teamList(users)
        .map((u) => ({ u, n: cards.filter((c) => c.memberIds?.includes(u.uid) && !doneOf(c)).length }))
        .filter((x) => x.n > 0)
        .sort((a, b) => b.n - a.n),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cards, lists, users],
  );
  const peak = Math.max(1, ...load.map((x) => x.n));
  const dayLabel = (d: number, i: number) =>
    i === 6 ? t.today : new Date(d).toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'numeric' });

  return (
    <PageFrame name="overview" back title={t.overview}>
      <div className="status-strip panel">
        <div className="status-ring" style={{ ['--ratio' as string]: pct + '%' }}>
          <strong>{pct}%</strong>
        </div>
        <div>
          <h2>{t.boardProgress}</h2>
          <p>{t.doneOfTotal.replace('{done}', String(done)).replace('{total}', String(cards.length))}</p>
        </div>
        <div className="status-counts">
          {groups.map(([k, title, list]) => (
            <button type="button" key={k} aria-pressed={sel === k} onClick={() => setSel(sel === k ? '' : k)}>
              <strong>{list.length}</strong>
              {title}
            </button>
          ))}
        </div>
      </div>
      {selected && (
        <div className="group">
          <h2>{selected[1]}</h2>
          <div className="tiles">
            {selected[2].length ? selected[2].map((c) => <TaskRow key={c.boardId + c.id} card={c} />) : <Empty icon="check" title={t.noTasksToShow} />}
          </div>
        </div>
      )}
      <div className="report-grid">
        <section className="panel chart">
          <h2>{t.completedTasks}</h2>
          <p>{t.lastSevenDays.replace('{n}', String(total))}</p>
          <div className="columns">
            {days.map((d, i) => (
              <div className="bar-day" key={d}>
                <div>
                  <strong>{counts[i]}</strong>
                  <i style={{ height: Math.max(2, (counts[i] * 80) / top) + '%' }} />
                </div>
                <small>{dayLabel(d, i)}</small>
              </div>
            ))}
          </div>
          {undated && <p className="chart-note">{t.chartNote}</p>}
        </section>
        <section className="panel workload">
          <h2>{t.teamWorkload}</h2>
          <p>{t.openPerMember}</p>
          {load.map(({ u, n }) => (
            <button type="button" key={u.uid} onClick={() => go('/my/' + u.uid)}>
              <Avatar user={u} size={32} />
              <span className="literal">{u.displayName}</span>
              <span className="rail">
                <i style={{ width: (n * 100) / peak + '%', background: personColor(u.uid) }} />
              </span>
              <strong>{n}</strong>
            </button>
          ))}
          {!load.length && <p>{t.noTasksToShow}</p>}
        </section>
      </div>
    </PageFrame>
  );
}
