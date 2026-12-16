import { formatDate, useI18n } from '../i18n';
import { dueGroup, useWs } from '../hooks';
import { go } from '../router';
import type { BoardCard } from '../types';
import Icon from './Icon';

/** One card in a cross-board list (My tasks, team, reminders). */
export default function TaskRow({ card }: { card: BoardCard }) {
  const { lang } = useI18n();
  const { boardById, lists } = useWs();
  const board = boardById[card.boardId];
  const list = lists[card.listId];
  const g = dueGroup(card, list?.title);
  const items = card.checklists?.flatMap((c) => c.items) ?? [];
  return (
    <button className="task-row" onClick={() => go(`/b/${card.boardId}/c/${card.id}`)}>
      <span className={'task-dot ' + g} aria-hidden />
      <span className="task-main">
        <span className="task-title" dir="auto">
          {card.title}
        </span>
        <span className="task-meta">
          {board?.title} · {list?.title}
        </span>
      </span>
      <span className="task-badges">
        {items.length > 0 && (
          <span className="badge">
            <Icon name="checkbox" size={15} /> {items.filter((i) => i.done).length}/{items.length}
          </span>
        )}
        {card.dueDate && (
          <span className={`badge due-${g === 'done' ? 'done' : g === 'overdue' ? 'overdue' : g === 'soon' ? 'soon' : 'normal'}`}>
            <Icon name="clock" size={15} /> {formatDate(card.dueDate, lang)}
          </span>
        )}
      </span>
    </button>
  );
}
