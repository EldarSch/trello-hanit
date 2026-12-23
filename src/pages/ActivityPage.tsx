import { useMemo, useState } from 'react';
import { useActivity, type Activity } from '../activity';
import { formatDate, useI18n } from '../i18n';
import { openCard } from '../router';
import { useWs } from '../hooks';
import Avatar from '../components/Avatar';
import Icon, { type IconName } from '../components/Icon';
import PageFrame, { Empty } from '../components/PageFrame';

const ICON: Record<Activity['type'], IconName> = {
  created: 'plus',
  completed: 'check',
  uncompleted: 'check',
  deleted: 'trash',
  moved: 'board',
  archived: 'archive',
  restored: 'archive',
  commented: 'comment',
  assigned: 'user',
  unassigned: 'user',
  due: 'clock',
};

const dayKey = (ms: number) => new Date(ms).toDateString();

/** Who did what in the team, newest first, grouped by day. */
export default function ActivityPage() {
  const { t, lang } = useI18n();
  const { users } = useWs();
  const items = useActivity(300);
  const [who, setWho] = useState('');

  const people = useMemo(() => {
    const m = new Map<string, string>();
    (items ?? []).forEach((a) => m.set(a.actorId, users[a.actorId]?.displayName || a.actorName));
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1], 'he'));
  }, [items, users]);

  const shown = (items ?? []).filter((a) => !who || a.actorId === who);
  const groups: { key: string; label: string; items: Activity[] }[] = [];
  const today = dayKey(Date.now());
  const yesterday = dayKey(Date.now() - 864e5);
  for (const a of shown) {
    const k = dayKey(a.createdAt);
    let g = groups[groups.length - 1];
    if (!g || g.key !== k) {
      g = { key: k, label: k === today ? t.today : k === yesterday ? t.yesterday : formatDate(a.createdAt, lang), items: [] };
      groups.push(g);
    }
    g.items.push(a);
  }

  const time = (ms: number) => new Date(ms).toLocaleTimeString(lang === 'he' ? 'he-IL' : 'en-GB', { hour: '2-digit', minute: '2-digit' });

  const describe = (a: Activity) => {
    const tpl = t[`act_${a.type}` as keyof typeof t] as string;
    return tpl;
  };
  const detail = (a: Activity) => {
    if (a.type === 'moved') return `${a.fromList ?? ''} ← ${a.toList ?? ''}`.trim();
    if (a.type === 'created' && a.toList) return `${t.inList} ${a.toList}`;
    if ((a.type === 'assigned' || a.type === 'unassigned') && a.targetName) return a.targetName;
    if (a.type === 'commented' && a.text) return `"${a.text}"`;
    if (a.type === 'due') return a.dueDate ? formatDate(a.dueDate, lang, true) : t.dueRemoved;
    return '';
  };

  return (
    <PageFrame
      name="activity"
      title={t.navActivity}
      actions={
        people.length > 1 && (
          <select className="glass dept-filter" value={who} onChange={(e) => setWho(e.target.value)} aria-label={t.filterByPerson}>
            <option value="">{t.everyone}</option>
            {people.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )
      }
    >
      {items === null ? (
        <p className="note">{t.loading}</p>
      ) : shown.length === 0 ? (
        <Empty icon="pulse" title={t.noActivity} />
      ) : (
        groups.map((g) => (
          <section key={g.key} className="group">
            <h2 className="day-title">{g.label}</h2>
            <div className="panel feed">
              {g.items.map((a) => {
                const clickable = a.type !== 'deleted' && !!a.cardId;
                const Tag = clickable ? 'button' : 'div';
                return (
                  <Tag
                    key={a.id}
                    type={clickable ? 'button' : undefined}
                    className={'feed-item type-' + a.type}
                    onClick={clickable ? () => openCard(a.boardId!, a.cardId!) : undefined}
                  >
                    <span className="type-badge">
                      <Avatar user={users[a.actorId] ?? { displayName: a.actorName }} uid={a.actorId} size={40} />
                      <span className="badge-icon">
                        <Icon name={ICON[a.type]} size={13} stroke={3} />
                      </span>
                    </span>
                    <span className="who">
                      <span className="literal">
                        <b>{users[a.actorId]?.displayName || a.actorName}</b> {describe(a)} <b dir="auto">{a.cardTitle}</b>
                      </span>
                      <small>
                        {detail(a) && <span dir="auto">{detail(a)} · </span>}
                        {time(a.createdAt)}
                      </small>
                    </span>
                    {clickable && <Icon name="left" size={17} />}
                  </Tag>
                );
              })}
            </div>
          </section>
        ))
      )}
    </PageFrame>
  );
}
