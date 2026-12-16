import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { AppUser, Board, Card } from '../types';
import { formatDate, useI18n } from '../i18n';
import Avatar from './Avatar';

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
  onOpen?: () => void;
  overlay?: boolean;
}

export function CardFace({ card, board, users }: Omit<Props, 'onOpen' | 'overlay'>) {
  const { lang } = useI18n();
  const labels = board.labels.filter((l) => card.labelIds?.includes(l.id));
  const items = card.checklists?.flatMap((c) => c.items) ?? [];
  const doneItems = items.filter((i) => i.done).length;
  const due = dueState(card);
  return (
    <>
      {card.coverColor && <div className="card-cover" style={{ background: card.coverColor }} />}
      {labels.length > 0 && (
        <div className="card-labels">
          {labels.map((l) => (
            <span key={l.id} className="label-chip" style={{ background: l.color }} title={l.name}>
              {l.name}
            </span>
          ))}
        </div>
      )}
      <div className="card-title" dir="auto">{card.title}</div>
      <div className="badges">
        {card.dueDate && (
          <span className={`badge due-${due}`}>
            🕒 {formatDate(card.dueDate, lang)}
          </span>
        )}
        {card.description && <span className="badge" title="description">≡</span>}
        {card.commentCount > 0 && <span className="badge">💬 {card.commentCount}</span>}
        {card.attachments?.length > 0 && <span className="badge">📎 {card.attachments.length}</span>}
        {items.length > 0 && (
          <span className={'badge' + (doneItems === items.length ? ' due-done' : '')}>
            ☑ {doneItems}/{items.length}
          </span>
        )}
        <span className="spacer" />
        <span className="card-members">
          {card.memberIds?.map((id) => <Avatar key={id} user={users[id]} size={24} />)}
        </span>
      </div>
    </>
  );
}

export default function CardTile(props: Props) {
  const { card, onOpen } = props;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `card:${card.id}`,
    data: { type: 'card', listId: card.listId },
  });
  return (
    <div
      ref={setNodeRef}
      className={'card' + (isDragging ? ' dragging' : '')}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      onClick={onOpen}
      {...attributes}
      {...listeners}
    >
      <CardFace {...props} />
    </div>
  );
}
