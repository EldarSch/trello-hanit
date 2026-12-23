import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { AppUser, Board, Card } from '../types';
import { dueText, useI18n } from '../i18n';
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

/** The round "done" button on a card (fills in with a tick, like the design) */
export function DoneCircle({ checked, onToggle, label, className = '' }: { checked: boolean; onToggle?: () => void; label: string; className?: string }) {
  return (
    <button
      type="button"
      className={'complete done-circle' + (checked ? ' checked' : '') + (className ? ' ' + className : '')}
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
      <svg viewBox="0 0 24 24" width="23" height="23" aria-hidden>
        <circle className="dc-ring" cx="12" cy="12" r="10" />
        <path className="dc-check" d="M7 12.5l3.3 3.3L17 9" />
      </svg>
    </button>
  );
}

export const dueClass = (card: Card) => {
  const s = dueState(card);
  return card.completed || s === 'done' ? 'success' : s === 'overdue' ? 'urgent' : s === 'soon' ? 'soon' : '';
};

/** Avatars of the people on a card (up to 3, then +n) */
export function AvatarStack({ ids, users, size = 28 }: { ids: string[]; users: Record<string, AppUser>; size?: number }) {
  if (!ids.length) return null;
  return (
    <span className="stack">
      {ids.slice(0, 3).map((id) => (
        <Avatar key={id} user={users[id] ?? { displayName: '?' }} uid={id} size={size} />
      ))}
      {ids.length > 3 && (
        <span className="avatar more" style={{ width: size, height: size }}>
          +{ids.length - 3}
        </span>
      )}
    </span>
  );
}

export function CardFace({
  card,
  board,
  users,
  done,
  checked,
  onToggleDone,
  listName,
}: Omit<Props, 'onOpen' | 'bottomPos'> & { checked?: boolean; onToggleDone?: () => void; listName?: string }) {
  const { lang, t } = useI18n();
  const isChecked = done || (checked ?? !!card.completed);
  const labels = board.labels.filter((l) => card.labelIds?.includes(l.id));
  const items = card.checklists?.flatMap((c) => c.items) ?? [];
  const doneItems = items.filter((i) => i.done).length;
  const members = card.memberIds ?? [];
  const deptById = useWs()?.deptById;
  const dept = card.departmentId ? deptById?.[card.departmentId] : undefined;
  const showLabels = labels.length > 0 || !!dept || !!listName;
  return (
    <>
      {card.coverColor && <div className="cover" style={{ background: card.coverColor }} />}
      {showLabels && (
        <div className="labels">
          {dept && (
            <span className="chip dept-chip" style={{ ['--tone' as string]: dept.color }}>
              {dept.name}
            </span>
          )}
          {labels.map((l) => (
            <span key={l.id} className={'chip' + (l.name ? '' : ' bare')} style={{ ['--tone' as string]: chipTone(l.color) }} title={l.name}>
              {l.name}
            </span>
          ))}
          {!labels.length && !dept && listName && <span className="muted">{listName}</span>}
        </div>
      )}
      <DoneCircle
        checked={isChecked}
        onToggle={done ? undefined : onToggleDone}
        label={isChecked ? t.markNotDone : t.markDone}
        className={done ? 'locked' : ''}
      />
      <h3 dir="auto">{card.title}</h3>
      {items.length > 0 && (
        <div className="row progress">
          <Icon name="tasks" size={17} />
          <span dir="ltr">
            {doneItems}/{items.length}
          </span>
          <div className="bar">
            <i style={{ width: `${(doneItems / items.length) * 100}%` }} />
          </div>
        </div>
      )}
      <div className="meta">
        {card.repeat && (
          <span className="stat aqua" title={t.repeatNames[card.repeat.rate]}>
            <Icon name="recur" size={16} />
            {t.repeatNames[card.repeat.rate]}
          </span>
        )}
        {card.dueDate && (
          <span className={'stat ' + (done ? 'success' : dueClass(card))}>
            <Icon name="cal" size={16} />
            {dueText(card.dueDate, lang)}
          </span>
        )}
        {card.commentCount > 0 && (
          <span className="stat">
            <Icon name="chat" size={16} />
            {card.commentCount}
          </span>
        )}
        {card.attachments?.length > 0 && (
          <span className="stat">
            <Icon name="clip" size={16} />
            {card.attachments.length}
          </span>
        )}
        <AvatarStack ids={members} users={users} />
      </div>
    </>
  );
}

/** Trello's strong label colors are toned to the design's soft chip colors. */
const TONES: Record<string, string> = {
  '#22a06b': '#72e0a6', '#4bce97': '#72e0a6', '#61bd4f': '#72e0a6', '#1f845a': '#72e0a6',
  '#e2b203': '#ffd47c', '#f5cd47': '#ffd47c', '#f2d600': '#ffd47c',
  '#f97316': '#ffbe74', '#fea362': '#ffbe74', '#ff9f1a': '#ffbe74', '#c25100': '#ffbe74',
  '#e5484d': '#ff907e', '#f87168': '#ff907e', '#eb5a46': '#ff907e', '#c9372c': '#ff907e',
  '#8e4ec6': '#c3a8ff', '#9f8fef': '#c3a8ff', '#c377e0': '#c3a8ff', '#6e5dc6': '#adadff',
  '#1f6feb': '#72bfff', '#579dff': '#72bfff', '#0079bf': '#72bfff', '#0c66e4': '#72bfff',
  '#06b6d4': '#50e0c9', '#6cc3e0': '#50e0c9', '#00c2e0': '#50e0c9', '#227d9b': '#50e0c9',
  '#64748b': '#a9bdd0', '#8590a2': '#a9bdd0', '#b3bac5': '#a9bdd0',
  '#94c748': '#b7e084', '#51e898': '#b7e084', '#e774bb': '#ff98be', '#ff78cb': '#ff98be', '#ae4787': '#ff98be',
};
export const chipTone = (c: string) => TONES[(c || '').toLowerCase()] ?? c;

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
  const labelCount = (card.labelIds ?? []).filter((id) => board.labels.some((l) => l.id === id)).length + (dept ? 1 : 0);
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
        (props.done || card.completed ? ' done' : '') +
        (!labelCount ? ' no-labels' : '') +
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
