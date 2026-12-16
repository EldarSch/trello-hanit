import { useEffect } from 'react';
import { formatDate, useI18n } from '../i18n';
import { useWs } from '../hooks';
import { markNotificationsRead } from '../data';
import { go } from '../router';
import TaskRow from '../components/TaskRow';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';

export default function Notifications() {
  const { t, lang } = useI18n();
  const { user, notifications, reminders } = useWs();
  const unread = notifications.filter((n) => !n.read);

  // Opening the page counts as reading; keep them highlighted for this visit.
  const unreadIds = unread.map((n) => n.id).join(',');
  useEffect(() => {
    if (!user || !unreadIds) return;
    const h = setTimeout(() => markNotificationsRead(user.uid, unreadIds.split(',')), 1500);
    return () => clearTimeout(h);
  }, [user, unreadIds]);

  return (
    <main className="page">
      <div className="page-bar">
        <h2 className="page-title">{t.navNotifications}</h2>
      </div>

      {reminders.length > 0 && (
        <section className="panel">
          <div className="panel-head">
            <span className="count-badge overdue">{reminders.length}</span>
            <h3>{t.reminders}</h3>
          </div>
          <div className="task-list">
            {reminders.map((c) => (
              <TaskRow key={c.id} card={c} />
            ))}
          </div>
        </section>
      )}

      <section className="panel">
        <div className="panel-head">
          <span className="count-badge">{unread.length}</span>
          <h3>{t.navNotifications}</h3>
        </div>
        {notifications.length === 0 && <p className="muted">{t.noNotifications}</p>}
        <div className="notif-list">
          {notifications.map((n) => (
            <button
              key={n.id}
              className={'notif' + (n.read ? '' : ' unread')}
              onClick={() => go(`/b/${n.boardId}/c/${n.cardId}`)}
            >
              <Avatar user={{ displayName: n.fromName }} size={36} />
              <span className="notif-main">
                <span>
                  <b dir="auto">{n.fromName}</b> {n.type === 'assigned' ? t.notifAssigned : t.notifComment}{' '}
                  <b dir="auto">{n.cardTitle}</b>
                </span>
                {n.text && (
                  <span className="notif-text" dir="auto">
                    “{n.text}”
                  </span>
                )}
                <span className="muted small">
                  {n.boardTitle} · {formatDate(n.createdAt, lang, true)}
                </span>
              </span>
              <Icon name={n.type === 'assigned' ? 'user' : 'comment'} size={18} />
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}
