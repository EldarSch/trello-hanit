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

/** The design's list colors (the small bar before each list name) */
const LIST_TONES = ['#50e0c9', '#72bfff', '#adadff', '#ffbe74', '#ff98be', '#b7e084'];

interface Props {
  index: number;
  list: List;
  cards: Card[];
  allCards: Card[];
  board: Board;
  users: Record<string, AppUser>;
  onAddCard: (listId: string, title: string) => void;
  onOpenCard: (cardId: string) => void;
}

export default function ListColumn({ index, list, cards, allCards, board, users, onAddCard, onOpenCard }: Props) {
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
      <div className="row head" {...attributes} {...(editing ? {} : listeners)}>
        <i className="mark" style={{ ['--tone' as string]: done ? '#50e0c9' : LIST_TONES[index % LIST_TONES.length] }} />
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
          <h3 onClick={() => setEditing(true)} dir="auto" title={list.title}>
            {list.title}
          </h3>
        )}
        <span className="num">{cards.length}</span>
        <div className="menu-wrap">
          <button type="button" className="square" onClick={() => setMenu((m) => !m)} aria-label={t.listMenu} title={t.listMenu}>
            <Icon name="more" />
          </button>
          {menu && (
            <>
              <div className="backdrop-clear" onClick={() => setMenu(false)} />
              <div className="popover end">
                <button
                  type="button"
                  className="entry"
                  onClick={() => {
                    setMenu(false);
                    setEditing(true);
                  }}
                >
                  <Icon name="pen" /> {t.renameList}
                </button>
                <button
                  type="button"
                  className="entry danger"
                  onClick={() => {
                    setMenu(false);
                    if (ask(t.confirmDeleteList)) deleteList(board.id, list.id, allCards);
                  }}
                >
                  <Icon name="trash" /> {t.deleteList}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      <SortableContext items={cards.map((c) => `card:${c.id}`)} strategy={verticalListSortingStrategy}>
        <div className="deck list-cards">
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
      <InlineAdd label={t.addCard} placeholder={t.cardTitle} multiline className="add" onAdd={(text) => onAddCard(list.id, text)} />
    </section>
  );
}
