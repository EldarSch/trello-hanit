import { useEffect, useRef, useState } from 'react';
import { formatDate, useI18n } from '../i18n';
import { dueGroup, useWs } from '../hooks';
import { openCard } from '../router';
import { updateCard } from '../data';
import { offerUndo } from '../undo';
import { logActivity } from '../activity';
import type { BoardCard } from '../types';
import Icon from './Icon';
import { DoneCircle } from './CardTile';

/** One card in a cross-board list (My tasks, team, reminders), with the round "done" button. */
export default function TaskRow({ card }: { card: BoardCard }) {
  const { lang, t } = useI18n();
  const { boardById, lists, cards } = useWs();
  const board = boardById[card.boardId];
  const list = lists[card.listId];
  const g = dueGroup(card, list?.title);
  const items = card.checklists?.flatMap((c) => c.items) ?? [];
  const [checking, setChecking] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const checked = checking || !!card.completed;

  const toggle = () => {
    if (checking) return;
    if (card.completed) {
      updateCard(card.boardId, card.id, { completed: false, completedAt: 0 });
      logActivity('uncompleted', card);
      return;
    }
    navigator.vibrate?.(12);
    setChecking(true);
    const prevPos = card.pos;
    timer.current = window.setTimeout(() => {
      // like on the board: a finished card goes to the bottom of its list
      const sameList = cards.filter((c) => c.boardId === card.boardId && c.listId === card.listId);
      const bottom = Math.max(card.pos, ...sameList.map((c) => c.pos)) + (sameList.some((c) => c.pos > card.pos) ? 1024 : 0);
      updateCard(card.boardId, card.id, { completed: true, completedAt: Date.now(), pos: bottom });
      logActivity('completed', card);
      offerUndo(t.cardDone, () => updateCard(card.boardId, card.id, { completed: false, completedAt: 0, pos: prevPos }));
      setChecking(false);
    }, 800);
  };

  return (
    <div className={'task-row' + (checked ? ' is-completed' : '') + (checking ? ' checking' : '')}>
      <DoneCircle checked={checked} onToggle={toggle} label={checked ? t.markNotDone : t.markDone} />
      <button className="task-open" onClick={() => openCard(card.boardId, card.id)}>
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
    </div>
  );
}
