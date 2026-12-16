import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { AppUser, Board, Card } from '../types';
import { formatDate, useI18n } from '../i18n';
import Avatar from './Avatar';
import Icon from './Icon';
import { useWs } from '../hooks';
import { updateCard } from '../data';
import { offerUndo } from '../undo';
import { logActivity } from '../activity';

export function dueState(card: Card): 'done' | 'overdue' | 'soon' | 'normal' {
  if (!card.dueDate) return 'normal';
  if (card.dueComplete) return 'done';
  const diff = card.dueDate - Date.now();
  if (diff < 0) return 'overdue';
  if (diff < 24 * 3600 * 1000) return 'soon';
  return 'normal';
}

interface Props {
  card: Card;
  board: Board;
  users: Record<string, AppUser>;
  done?: boolean;
  onOpen?: () => void;
  /** Position just under the last card of the list (completed cards go there) */
  bottomPos?: number;
}

const stop = (e: SyntheticEvent) => e.stopPropagation();

/** The round "done" button at the start of a card title */
export function DoneCircle({ checked, onToggle, label }: { checked: boolean; onToggle?: () => void; label: string }) {
  return (
    <button
      type="button"
      className={'done-circle' + (checked ? ' checked' : '')}
      aria-pressed={checked}
      aria-label={label}
      title={label}
      onPointerDown={stop}
      onMouseDown={stop}
      onTouchStart={stop}
      onKeyDown={stop}
      onClick={(e) => {
        e.stopPropagation();
        onToggle?.();
      }}
    >
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
        <circle className="dc-ring" cx="12" cy="12" r="10" />
        <path className="dc-check" d="M7 12.5l3.3 3.3L17 9" />
      </svg>
    </button>
  );
}

export function CardFace({
  card,
  board,
  users,
  done,
  checked,
  onToggleDone,
}: Omit<Props, 'onOpen' | 'bottomPos'> & { checked?: boolean; onToggleDone?: () => void }) {
  const { lang, t } = useI18n();
  const isChecked = checked ?? !!card.completed;
  const labels = board.labels.filter((l) => card.labelIds?.includes(l.id));
  const items = card.checklists?.flatMap((c) => c.items) ?? [];
  const doneItems = items.filter((i) => i.done).length;
  const due = dueState(card);
  const members = card.memberIds ?? [];
  const deptById = useWs()?.deptById;
  const dept = card.departmentId ? deptById?.[card.departmentId] : undefined;
  return (
    <>
      {card.coverColor && <div className="card-cover" style={{ background: card.coverColor }} />}
      <div className="card-top">
        {!done && <DoneCircle checked={isChecked} onToggle={onToggleDone} label={isChecked ? t.markNotDone : t.markDone} />}
        <div className="card-title" dir="auto">
          {card.title}
        </div>
        {done ? (
          <span className="done-check" aria-label="done">
            <Icon name="check" size={22} stroke={3} />
          </span>
        ) : (
          <span className="card-dots" aria-hidden>
            <Icon name="dots" size={20} stroke={3} />
          </span>
        )}
      </div>
      {(labels.length > 0 || dept) && (
        <div className="card-labels">
          {dept && (
            <span className="label-chip dept-chip" style={{ background: dept.color }}>
              {dept.name}
            </span>
          )}
          {labels.map((l) => (
            <span key={l.id} className={'label-chip' + (l.name ? '' : ' bare')} style={{ background: l.color }} title={l.name}>
              {l.name}
            </span>
          ))}
        </div>
      )}
      <div className="badges">
        {members.length > 0 && (
          <span className="card-members">
            {members.slice(0, 3).map((id) => (
              <Avatar key={id} user={users[id]} size={28} />
            ))}
            {members.length > 3 && <span className="more">+{members.length - 3}</span>}
          </span>
        )}
        {items.length > 0 && (
          <span className={'badge' + (doneItems === items.length ? ' due-done' : '')}>
            <Icon name="checkbox" size={16} /> {doneItems}/{items.length}
          </span>
        )}
        {card.commentCount > 0 && (
          <span className="badge">
            <Icon name="comment" size={16} /> {card.commentCount}
          </span>
        )}
        {card.attachments?.length > 0 && (
          <span className="badge">
            <Icon name="clip" size={16} /> {card.attachments.length}
          </span>
        )}
        {card.description && (
          <span className="badge" title="description">
            <Icon name="desc" size={16} />
          </span>
        )}
        {card.dueDate && !done && (
          <span className={`badge due-${due}`}>
            <Icon name="clock" size={15} /> {formatDate(card.dueDate, lang)}
          </span>
        )}
      </div>
    </>
  );
}

export default function CardTile(props: Props) {
  const { card, onOpen, board, bottomPos } = props;
  const { t } = useI18n();
  // done animation: tick the circle, fold the card away, then it lands at the bottom
  const [phase, setPhase] = useState<'idle' | 'checking' | 'leaving'>('idle');
  const [landed, setLanded] = useState(false);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const wasCompleted = useRef(!!card.completed);
  useEffect(() => {
    if (card.completed && !wasCompleted.current && card.completedAt && Date.now() - card.completedAt < 3000) {
      setLanded(true);
      timers.current.push(window.setTimeout(() => setLanded(false), 1100));
    }
    wasCompleted.current = !!card.completed;
  }, [card.completed, card.completedAt]);
  const toggleDone = () => {
    if (phase !== 'idle') return;
    if (card.completed) {
      updateCard(board.id, card.id, { completed: false, completedAt: 0 });
      logActivity('uncompleted', { boardId: board.id, ...card });
      return;
    }
    navigator.vibrate?.(12);
    setPhase('checking');
    const prevPos = card.pos;
    timers.current.push(window.setTimeout(() => setPhase('leaving'), 650));
    timers.current.push(
      window.setTimeout(() => {
        const pos = bottomPos !== undefined && bottomPos > card.pos ? bottomPos : card.pos;
        updateCard(board.id, card.id, { completed: true, completedAt: Date.now(), pos });
        logActivity('completed', { boardId: board.id, ...card });
        offerUndo(t.cardDone, () => updateCard(board.id, card.id, { completed: false, completedAt: 0, pos: prevPos }));
        setPhase('idle');
      }, 950),
    );
  };
  const deptById = useWs()?.deptById;
  const dept = card.departmentId ? deptById?.[card.departmentId] : undefined;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `card:${card.id}`,
    data: { type: 'card', listId: card.listId },
  });
  return (
    <div
      ref={setNodeRef}
      className={
        'card' +
        (isDragging ? ' dragging' : '') +
        (props.done ? ' is-done' : '') +
        (dept ? ' has-dept' : '') +
        (card.completed || phase !== 'idle' ? ' is-completed' : '') +
        (phase === 'checking' ? ' checking' : '') +
        (phase === 'leaving' ? ' leaving' : '') +
        (landed ? ' landed' : '')
      }
      style={{ transform: CSS.Translate.toString(transform), transition, ...(dept ? { ['--dept' as string]: dept.color } : {}) }}
      onClick={onOpen}
      {...attributes}
      {...listeners}
    >
      <CardFace
        card={card}
        board={board}
        users={props.users}
        done={props.done}
        checked={!!card.completed || phase !== 'idle'}
        onToggleDone={toggleDone}
      />
    </div>
  );
}
