import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { isDoneList, useWs } from '../hooks';
import { go } from '../router';
import { weekStats } from '../pages/OverviewPage';
import Icon from './Icon';
import { BadgeIcon } from './PageFrame';

const KEY = 'hanit-welcome-day';

/** The morning greeting on the board: once a day, hides by itself after 8.5 seconds. */
export default function Welcome() {
  const { t } = useI18n();
  const { myCards, lists, myName } = useWs();
  const [show, setShow] = useState(false);

  useEffect(() => {
    let hideTimer = 0;
    const tryShow = () => {
      if (document.hidden || document.querySelector('dialog[open]')) return;
      const day = new Date().toDateString();
      try {
        if (localStorage.getItem(KEY) === day) return;
        localStorage.setItem(KEY, day);
      } catch {
        return;
      }
      setShow(true);
      clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => setShow(false), 8500);
    };
    const first = window.setTimeout(tryShow, 700);
    const onSheet = () => document.querySelector('dialog.sheet[open]') && setShow(false);
    document.addEventListener('hanit-intro', tryShow);
    document.addEventListener('visibilitychange', tryShow);
    document.addEventListener('hanit-sheet', onSheet);
    return () => {
      clearTimeout(first);
      clearTimeout(hideTimer);
      document.removeEventListener('hanit-intro', tryShow);
      document.removeEventListener('visibilitychange', tryShow);
      document.removeEventListener('hanit-sheet', onSheet);
    };
  }, []);

  if (!show) return null;
  const s = weekStats(myCards, (c) => !!c.completed || isDoneList(lists[c.listId]?.title));
  const h = new Date().getHours();
  const part = h < 5 ? 3 : h < 12 ? 0 : h < 17 ? 1 : h < 22 ? 2 : 3;
  const first = myName.trim().split(/\s+/)[0];
  const open = () => {
    setShow(false);
    go('/my');
  };
  return (
    <aside id="welcome" className="panel" aria-live="polite">
      <div className="row">
        <BadgeIcon icon={part === 3 ? 'moon' : 'sun'} tone="gold" />
        <h2>
          {t.greetings[part]}
          {first ? `, ${first}` : ''}
        </h2>
        <button type="button" className="square" aria-label={t.close} title={t.close} onClick={() => setShow(false)}>
          <Icon name="close" />
        </button>
      </div>
      <button type="button" onClick={open}>
        <span>
          <strong>{s.today.length}</strong>
          {t.forToday}
        </span>
        <span>
          <strong>{s.late.length}</strong>
          {t.groupOverdue}
        </span>
        <span>
          <strong>{s.due.length ? Math.round((s.finished * 100) / s.due.length) + '%' : '0'}</strong>
          {t.doneThisWeek}
        </span>
      </button>
      <button type="button" onClick={open}>
        {t.toMyTasks} <Icon name="left" size={16} />
      </button>
    </aside>
  );
}
