import { useState } from 'react';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { AppUser, Board, Card, List } from '../types';
import { useI18n } from '../i18n';
import { deleteList, updateList } from '../data';
import CardTile from './CardTile';
import InlineAdd from './InlineAdd';
import { ask } from '../dialogs';
import { isDoneList } from '../hooks';
import Icon from './Icon';

interface Props {
  list: List;
  cards: Card[];
  allCards: Card[];
  board: Board;
  users: Record<string, AppUser>;
  onAddCard: (listId: string, title: string) => void;
  onOpenCard: (cardId: string) => void;
}

export default function ListColumn({ list, cards, allCards, board, users, onAddCard, onOpenCard }: Props) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(list.title);
  const [menu, setMenu] = useState(false);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `list:${list.id}`,
    data: { type: 'list' },
  });

  const done = isDoneList(list.title);
  const bottomPos = cards.length ? Math.max(...cards.map((c) => c.pos)) + 1024 : undefined;
  const saveTitle = () => {
    setEditing(false);
    const v = title.trim();
    if (v && v !== list.title) updateList(board.id, list.id, { title: v });
    else setTitle(list.title);
  };

  return (
    <section
      ref={setNodeRef}
      className={'list' + (isDragging ? ' dragging' : '') + (done ? ' done' : '')}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <header className="list-header" {...attributes} {...(editing ? {} : listeners)}>
        <span className="count-badge">{cards.length}</span>
        {editing ? (
          <input
            autoFocus
            className="list-title-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={saveTitle}
            onKeyDown={(e) => e.key === 'Enter' && saveTitle()}
          />
        ) : (
          <h3 onClick={() => setEditing(true)}>
            <span className="list-title" dir="auto">
              {list.title}
            </span>
          </h3>
        )}
        <div className="menu-wrap">
          <button className="icon-btn" onClick={() => setMenu((m) => !m)} aria-label="list menu">
            <Icon name="dots" size={22} stroke={3} />
          </button>
          {menu && (
            <>
              <div className="backdrop-clear" onClick={() => setMenu(false)} />
              <div className="popover end">
                <button
                  className="btn block danger"
                  onClick={() => {
                    setMenu(false);
                    if (ask(t.confirmDeleteList)) deleteList(board.id, list.id, allCards);
                  }}
                >
                  {t.deleteList}
                </button>
              </div>
            </>
          )}
        </div>
      </header>
      <SortableContext items={cards.map((c) => `card:${c.id}`)} strategy={verticalListSortingStrategy}>
        <div className="list-cards">
          {cards.map((c) => (
            <CardTile
              key={c.id}
              card={c}
              board={board}
              users={users}
              done={done}
              bottomPos={bottomPos}
              onOpen={() => onOpenCard(c.id)}
            />
          ))}
        </div>
      </SortableContext>
      <InlineAdd
        label={t.addCard}
        placeholder={t.cardTitle}
        multiline
        onAdd={(text) => onAddCard(list.id, text)}
      />
    </section>
  );
}
