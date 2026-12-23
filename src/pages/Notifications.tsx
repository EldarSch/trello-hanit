import { useState } from 'react';
import { formatDate, useI18n } from '../i18n';
import { useWs } from '../hooks';
import { markNotificationsRead } from '../data';
import { openCard } from '../router';
import { offerUndo } from '../undo';
import Icon from '../components/Icon';
import PageFrame, { BadgeIcon, Empty, Num, Tabs } from '../components/PageFrame';

type Filter = 'new' | 'seen' | '';

/**
 * Notifications, like the design: unread / read / all, mark each one, or all at once (with undo).
 * Reminders (my tasks that are late or due within a day) are notifications like the rest.
 */
export default function Notifications() {
  const { t, lang } = useI18n();
  const { user, notifications } = useWs();
  const [filter, setFilter] = useState<Filter>('new');
  const unread = notifications.filter((n) => !n.read);
  const shown = notifications.filter((n) => (filter === 'new' ? !n.read : filter === 'seen' ? n.read : true));
  const uid = user?.uid ?? '';

  const markAll = () => {
    const ids = unread.map((n) => n.id);
    if (!ids.length) return;
    markNotificationsRead(uid, ids, true);
    offerUndo(t.allMarkedRead, () => markNotificationsRead(uid, ids, false));
  };

  return (
    <PageFrame
      name="alerts notifications"
      title={t.navNotifications}
      actions={
        filter !== 'seen' &&
        unread.length > 0 && (
          <button type="button" className="glass" onClick={markAll}>
            <Icon name="double" />
            <span>{t.markAllRead}</span>
          </button>
        )
      }
    >
      <Tabs
        value={filter}
        onChange={setFilter}
        items={[
          [
            'new',
            <>
              {t.unreadTab} <Num n={unread.length} />
            </>,
          ],
          [
            'seen',
            <>
              {t.readTab} <Num n={notifications.length - unread.length} />
            </>,
          ],
          [
            '',
            <>
              {t.all} <Num n={notifications.length} />
            </>,
          ],
        ]}
      />

      {shown.length > 0 ? (
        <div className="alert-list">
          {shown.map((n) => (
            <article key={n.id} className={'panel alert-item ' + (n.read ? 'is-read' : 'is-new')}>
              <button
                type="button"
                className="alert-content"
                onClick={() => {
                  if (!n.read) markNotificationsRead(uid, [n.id], true);
                  openCard(n.boardId, n.cardId);
                }}
              >
                <BadgeIcon icon={n.type === 'reminder' ? 'clock' : n.type === 'assigned' ? 'tasks' : 'chat'} tone={n.type === 'reminder' ? 'coral' : 'aqua'} />
                <span className="who">
                  <span className="alert-state">
                    {n.read ? (
                      <>
                        <Icon name="double" size={16} />
                        {t.readOne}
                      </>
                    ) : (
                      <>
                        <i aria-hidden />
                        {t.unreadOne}
                      </>
                    )}
                  </span>
                  {n.type === 'reminder' ? (
                    <span className="literal">
                      {(n.dueDate ?? 0) < Date.now() ? t.reminderLate : t.reminderSoon} <b dir="auto">{n.cardTitle}</b>
                      {n.dueDate ? ` · ${formatDate(n.dueDate, lang, true)}` : ''}
                    </span>
                  ) : (
                    <span className="literal">
                      <b dir="auto">{n.fromName}</b> {n.type === 'assigned' ? t.notifAssigned : t.notifComment}{' '}
                      <b dir="auto">{n.cardTitle}</b>
                    </span>
                  )}
                  {n.text && (
                    <span className="literal notif-text" dir="auto">
                      “{n.text}”
                    </span>
                  )}
                </span>
                <Icon name="left" size={18} />
              </button>
              <div className="alert-footer">
                <small className="literal">
                  {n.boardTitle} · {formatDate(n.createdAt, lang, true)}
                </small>
                <button type="button" className="alert-mark" onClick={() => markNotificationsRead(uid, [n.id], !n.read)}>
                  <Icon name={n.read ? 'undo' : 'check'} />
                  <span>{n.read ? t.markUnread : t.markRead}</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <Empty icon="bell" title={t.noNotifications} />
      ) : (
        <div className="alert-empty">
          {filter === 'new' ? <Empty icon="double" title={t.allCaughtUp} /> : <Empty icon="bell" title={t.noReadYet} />}
          <button type="button" className="glass" onClick={() => setFilter('')}>
            {t.showAllNotifications}
          </button>
        </div>
      )}
    </PageFrame>
  );
}
