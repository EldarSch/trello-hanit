import { useEffect, useMemo, useRef, useState } from 'react';
import {
  closestCenter,
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { arrayMove, horizontalListSortingStrategy, SortableContext, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { useAuth } from '../auth';
import { createCard, createList, posBetween, updateBoard, updateCard, updateList, useBoard, useCards, useLists, useUsers } from '../data';
import { useI18n } from '../i18n';
import { go } from '../router';
import type { Card } from '../types';
import ListColumn from '../components/ListColumn';
import InlineAdd from '../components/InlineAdd';
import { CardFace } from '../components/CardTile';
import CardModal from '../components/CardModal';
import BoardSettings from '../components/BoardSettings';
import Avatar from '../components/Avatar';

const strip = (id: string) => id.split(':')[1];

export default function BoardPage({ boardId, openCardId }: { boardId: string; openCardId?: string }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const board = useBoard(boardId);
  const lists = useLists(boardId);
  const cards = useCards(boardId);
  const users = useUsers();
  const [settings, setSettings] = useState(false);
  const [onlyMine, setOnlyMine] = useState(false);
  const [search, setSearch] = useState('');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');

  // Local ordering used while dragging so the UI moves instantly.
  const [listOrder, setListOrder] = useState<string[]>([]);
  const [columns, setColumns] = useState<Record<string, string[]>>({});
  const [active, setActive] = useState<string | null>(null);

  // Start at the first list once lists load (otherwise the scroll can stick to the "add list" end).
  const canvasRef = useRef<HTMLDivElement>(null);
  const hasLists = listOrder.length > 0;
  useEffect(() => {
    if (hasLists) canvasRef.current?.scrollTo({ left: 0 });
  }, [hasLists]);

  const cardMap = useMemo(() => Object.fromEntries(cards.map((c) => [c.id, c])), [cards]);

  useEffect(() => {
    if (active) return;
    setListOrder(lists.map((l) => l.id));
    const cols: Record<string, string[]> = {};
    lists.forEach((l) => (cols[l.id] = []));
    cards.forEach((c) => cols[c.listId]?.push(c.id));
    setColumns(cols);
  }, [lists, cards, active]);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const collision: CollisionDetection = (args) => {
    if (String(args.active.id).startsWith('list:')) {
      return closestCenter({
        ...args,
        droppableContainers: args.droppableContainers.filter((c) => String(c.id).startsWith('list:')),
      });
    }
    return closestCorners(args);
  };

  const findList = (id: string) => {
    if (id.startsWith('list:')) return strip(id);
    const cid = strip(id);
    return Object.keys(columns).find((l) => columns[l].includes(cid));
  };

  const onDragStart = (e: DragStartEvent) => setActive(String(e.active.id));

  const onDragOver = ({ active: a, over }: DragOverEvent) => {
    if (!over || String(a.id).startsWith('list:')) return;
    const from = findList(String(a.id));
    const to = findList(String(over.id));
    if (!from || !to || from === to) return;
    setColumns((cols) => {
      const cid = strip(String(a.id));
      const target = [...cols[to]];
      const overIdx = String(over.id).startsWith('card:') ? target.indexOf(strip(String(over.id))) : target.length;
      target.splice(overIdx < 0 ? target.length : overIdx, 0, cid);
      return { ...cols, [from]: cols[from].filter((x) => x !== cid), [to]: target };
    });
  };

  const onDragEnd = ({ active: a, over }: DragEndEvent) => {
    const aid = String(a.id);
    setActive(null);
    if (!over) return;
    const oid = String(over.id);

    if (aid.startsWith('list:')) {
      const oldIdx = listOrder.indexOf(strip(aid));
      const newIdx = listOrder.indexOf(strip(oid));
      if (oldIdx < 0 || newIdx < 0 || oldIdx === newIdx) return;
      const next = arrayMove(listOrder, oldIdx, newIdx);
      setListOrder(next);
      const posOf = (id?: string) => lists.find((l) => l.id === id)?.pos;
      updateList(boardId, strip(aid), { pos: posBetween(posOf(next[newIdx - 1]), posOf(next[newIdx + 1])) });
      return;
    }

    const cid = strip(aid);
    const listId = findList(aid);
    if (!listId) return;
    let col = columns[listId];
    if (oid.startsWith('card:') && findList(oid) === listId) {
      col = arrayMove(col, col.indexOf(cid), col.indexOf(strip(oid)));
      setColumns((c) => ({ ...c, [listId]: col }));
    }
    const card = cardMap[cid];
    if (!card) return;
    const original = cards.filter((c) => c.listId === listId).map((c) => c.id);
    if (card.listId === listId && original.join() === col.join()) return; // nothing moved
    const idx = col.indexOf(cid);
    const before = cardMap[col[idx - 1]]?.pos;
    const after = cardMap[col[idx + 1]]?.pos;
    updateCard(boardId, cid, { listId, pos: posBetween(before, after) });
  };

  if (board === undefined) return <div className="center-msg">{t.loading}</div>;
  if (board === null) {
    return (
      <div className="center-msg">
        <p>{t.notFound}</p>
        <button className="btn" onClick={() => go('/')}>
          {t.back}
        </button>
      </div>
    );
  }

  const q = search.trim().toLowerCase();
  const visible = (c: Card) =>
    (!onlyMine || c.memberIds?.includes(user!.uid)) && (!q || c.title.toLowerCase().includes(q) || c.description?.toLowerCase().includes(q));
  const listById = Object.fromEntries(lists.map((l) => [l.id, l]));
  const activeCard = active?.startsWith('card:') ? cardMap[strip(active)] : null;
  const activeList = active?.startsWith('list:') ? listById[strip(active)] : null;
  const openCard = openCardId ? cardMap[openCardId] : undefined;

  const addCard = (listId: string, title: string) => {
    const col = columns[listId] || [];
    const last = cardMap[col[col.length - 1]]?.pos;
    createCard(boardId, listId, title, posBetween(last, undefined), user!.uid);
  };

  const addList = (title: string) => {
    const last = lists[lists.length - 1]?.pos;
    createList(boardId, title, posBetween(last, undefined));
  };

  const saveTitle = () => {
    setEditingTitle(false);
    if (titleDraft.trim() && titleDraft.trim() !== board.title) updateBoard(boardId, { title: titleDraft.trim() });
  };

  return (
    <div className="board-page" style={{ ['--board-color' as string]: board.color }}>
      <div className="board-bar">
        <button className="icon-btn light" onClick={() => go('/')} aria-label={t.back}>
          <span className="flip">→</span>
        </button>
        {editingTitle ? (
          <input
            autoFocus
            className="board-title-input"
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={saveTitle}
            onKeyDown={(e) => e.key === 'Enter' && saveTitle()}
          />
        ) : (
          <h1
            className="board-title"
            onClick={() => {
              setTitleDraft(board.title);
              setEditingTitle(true);
            }}
          >
            {board.title}
          </h1>
        )}
        <div className="board-members">
          {board.memberIds.slice(0, 5).map((id) => (
            <Avatar key={id} user={users[id]} size={28} />
          ))}
          {board.memberIds.length > 5 && <span className="more">+{board.memberIds.length - 5}</span>}
        </div>
        <div className="spacer" />
        <input className="search" placeholder={t.search} value={search} onChange={(e) => setSearch(e.target.value)} />
        <button className={'btn light' + (onlyMine ? ' on' : '')} onClick={() => setOnlyMine((v) => !v)}>
          {t.filterMine}
        </button>
        <button className="icon-btn light" onClick={() => setSettings(true)} aria-label={t.boardSettings}>
          ⚙
        </button>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={collision}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={() => setActive(null)}
      >
        <div className="board-canvas" ref={canvasRef}>
          <SortableContext items={listOrder.map((id) => `list:${id}`)} strategy={horizontalListSortingStrategy}>
            {listOrder
              .map((id) => listById[id])
              .filter(Boolean)
              .map((list) => (
                <ListColumn
                  key={list.id}
                  list={list}
                  board={board}
                  users={users}
                  allCards={cards}
                  cards={(columns[list.id] || []).map((id) => cardMap[id]).filter((c) => c && visible(c))}
                  onAddCard={addCard}
                  onOpenCard={(cid) => go(`/b/${boardId}/c/${cid}`)}
                />
              ))}
          </SortableContext>
          <div className="list add-list">
            <InlineAdd label={t.addList} placeholder={t.listTitle} onAdd={addList} />
          </div>
        </div>
        <DragOverlay>
          {activeCard && (
            <div className="card overlay">
              <CardFace card={activeCard} board={board} users={users} />
            </div>
          )}
          {activeList && (
            <section className="list overlay">
              <header className="list-header">
                <h3>{activeList.title}</h3>
              </header>
            </section>
          )}
        </DragOverlay>
      </DndContext>

      {openCard && (
        <CardModal card={openCard} board={board} lists={lists} users={users} onClose={() => go(`/b/${boardId}`)} />
      )}
      {settings && <BoardSettings board={board} users={users} onClose={() => setSettings(false)} />}
    </div>
  );
}
