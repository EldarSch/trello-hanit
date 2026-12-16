import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { AppUser, Board, Card } from '../types';
import { formatDate, useI18n } from '../i18n';
import Avatar from './Avatar';
import Icon from './Icon';
import { useWs } from '../hooks';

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
}

export function CardFace({ card, board, users, done }: Omit<Props, 'onOpen'>) {
  const { lang } = useI18n();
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
  const { card, onOpen } = props;
  const deptById = useWs()?.deptById;
  const dept = card.departmentId ? deptById?.[card.departmentId] : undefined;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `card:${card.id}`,
    data: { type: 'card', listId: card.listId },
  });
  return (
    <div
      ref={setNodeRef}
      className={'card' + (isDragging ? ' dragging' : '') + (props.done ? ' is-done' : '') + (dept ? ' has-dept' : '')}
      style={{ transform: CSS.Translate.toString(transform), transition, ...(dept ? { ['--dept' as string]: dept.color } : {}) }}
      onClick={onOpen}
      {...attributes}
      {...listeners}
    >
      <CardFace {...props} />
    </div>
  );
}
