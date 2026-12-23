import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { dueGroup, useWs } from '../hooks';
import type { BoardCard } from '../types';
import TaskRow from '../components/TaskRow';
import PageFrame, { Empty, Num, Tabs } from '../components/PageFrame';
import PersonAdmin from '../components/PersonAdmin';

export type Bucket = 'late' | 'today' | 'next' | 'done';
type Filter = '' | 'open' | 'late' | 'done';

const startOfDay = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Late / today / later / done, by calendar day (the design's groups). */
export function bucketOf(c: BoardCard, listTitle?: string): Bucket {
  if (dueGroup(c, listTitle) === 'done') return 'done';
  if (!c.dueDate) return 'next';
  // we keep times: a task whose time has passed is late, even earlier today
  if (c.dueDate < Date.now()) return 'late';
  if (c.dueDate < startOfDay() + 864e5) return 'today';
  return 'next';
}

let wantedFilter: Filter = '';
/** Open "My tasks" on a given tab (from the profile numbers). */
export const showMyTasks = (f: Filter) => (wantedFilter = f);

export default function MyTasks({ uid }: { uid?: string }) {
  const { t } = useI18n();
  const { cards, lists, user, users } = useWs();
  const who = uid && uid !== user?.uid ? uid : undefined;
  const [filter, setFilter] = useState<Filter>(() => {
    const f = wantedFilter;
    wantedFilter = '';
    return f;
  });
  useEffect(() => setFilter(''), [who]);
  const person = who ? users[who] : undefined;
  const mine = cards
    .filter((c) => c.memberIds?.includes(who ?? user?.uid ?? '-'))
    .sort((a, b) => (a.dueDate ?? Infinity) - (b.dueDate ?? Infinity));
  const names: Record<Bucket, string> = { late: t.groupOverdue, today: t.today, next: t.later, done: t.groupDone };
  const groups = (['late', 'today', 'next', 'done'] as Bucket[]).map((b) => ({
    id: b,
    cards: mine.filter((c) => bucketOf(c, lists[c.listId]?.title) === b),
  }));
  const shown = groups.filter(
    (g) =>
      g.cards.length > 0 &&
      !(filter === 'done' && g.id !== 'done') &&
      !(filter === 'open' && g.id === 'done') &&
      !(filter === 'late' && g.id !== 'late'),
  );

  return (
    <PageFrame name="my" back={!!who} title={who ? t.tasksOf.replace('{name}', person?.displayName ?? '') : t.navMy}>
      {who && <PersonAdmin uid={who} />}
      <Tabs
        value={filter}
        onChange={setFilter}
        items={[
          ['', t.all],
          ['open', t.openTab],
          ['late', t.groupOverdue],
          ['done', t.groupDone],
        ]}
      />
      {!who && mine.length > 0 && <p className="swipe-tip">{t.swipeTip}</p>}
      {shown.map((g) => (
        <section key={g.id} className={'group ' + g.id}>
          <h2>
            {names[g.id]} <Num n={g.cards.length} />
          </h2>
          <div className="tiles">
            {g.cards.map((c) => (
              <TaskRow key={c.boardId + c.id} card={c} swipe={!who} />
            ))}
          </div>
        </section>
      ))}
      {shown.length === 0 && <Empty icon="tasks" title={t.noTasksToShow} />}
    </PageFrame>
  );
}
