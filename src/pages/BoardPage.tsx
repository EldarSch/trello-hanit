import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  closestCenter,
  closestCorners,
  DndContext,
  DragOverlay,
  pointerWithin,
  useDroppable,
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
import { createCard, createList, posBetween, updateCard, updateList, useBoard, useCards, useLists } from '../data';
import { useI18n } from '../i18n';
import { go, closeCard } from '../router';
import type { Card } from '../types';
import ListColumn from '../components/ListColumn';
import InlineAdd from '../components/InlineAdd';
import { CardFace } from '../components/CardTile';
import CardModal from '../components/CardModal';
import BoardSettings from '../components/BoardSettings';
import BoardHero from '../components/BoardHero';
import NewCardSheet from '../components/NewCardSheet';
import Icon from '../components/Icon';
import { useWs } from '../hooks';
import { brand } from '../brand';
import { offerUndo } from '../undo';
import { logActivity } from '../activity';

const strip = (id: string) => id.split(':')[1];

export default function BoardPage({ boardId, openCardId }: { boardId: string; openCardId?: string }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const board = useBoard(boardId);
  const lists = useLists(boardId);
  const cards = useCards(boardId);
  const ws = useWs();
  const users = ws.users;
  const [dept, setDept] = useState('');
  const [settings, setSettings] = useState(false);
  const [onlyMine, setOnlyMine] = useState(false);
  const [search, setSearch] = useState('');
  const [searching, setSearching] = useState(false);
  const [copied, setCopied] = useState(false);
  const [newCard, setNewCard] = useState(false);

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
    // Finger (or mouse) over the archive bar at the top wins
    const archive = args.droppableContainers.filter((c) => c.id === ARCHIVE_ID);
    if (archive.length && args.pointerCoordinates) {
      const hit = pointerWithin({ ...args, droppableContainers: archive });
      if (hit.length) return hit;
    }
    return closestCorners({ ...args, droppableContainers: args.droppableContainers.filter((c) => c.id !== ARCHIVE_ID) });
  };

  const findList = (id: string) => {
    if (id.startsWith('list:')) return strip(id);
    const cid = strip(id);
    return Object.keys(columns).find((l) => columns[l].includes(cid));
  };

  // Our own sideways auto-scroll while dragging: the built-in one does not work in RTL
  // (Hebrew) and fights with the phone's snap scrolling.
  const clientX = (ev: Event | null) => {
    if (!ev) return null;
    if ('touches' in ev) {
      const te = ev as TouchEvent;
      const t0 = te.touches[0] || te.changedTouches[0];
      return t0 ? t0.clientX : null;
    }
    return (ev as MouseEvent).clientX ?? null;
  };

  const pointerX = useRef<number | null>(null);
  const scrollRaf = useRef(0);
  const trackPointer = (ev: Event) => {
    const x = clientX(ev);
    if (x !== null) pointerX.current = x;
  };
  const touchTarget = useRef<EventTarget | null>(null);
  const startEdgeScroll = (target: EventTarget | null) => {
    cancelAnimationFrame(scrollRaf.current);
    // Touch events keep going to the element the finger first touched, even after the card
    // is re-rendered in another list and that element leaves the page. So listen on it too,
    // or we lose track of the finger and the board keeps scrolling.
    touchTarget.current = target;
    target?.addEventListener('touchmove', trackPointer, { passive: true });
    window.addEventListener('touchmove', trackPointer, { passive: true, capture: true });
    window.addEventListener('mousemove', trackPointer, { passive: true, capture: true });
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    let enteredAt = 0;
    let lastJump = 0;
    const step = (now: number) => {
      const el = canvasRef.current;
      const x = pointerX.current;
      if (el && x !== null) {
        const r = el.getBoundingClientRect();
        if (coarse) {
          // Phones: hold the card at the edge and the board moves ONE list at a time,
          // with a pause between jumps, so it is easy to stop on the list you want.
          const edge = Math.min(48, r.width * 0.12);
          const dir = x < r.left + edge ? -1 : x > r.right - edge ? 1 : 0;
          if (!dir) enteredAt = 0;
          else {
            if (!enteredAt) enteredAt = now;
            if (now - enteredAt > 280 && now - lastJump > 750) {
              const col = el.querySelector('.list') as HTMLElement | null;
              const gap = parseFloat(getComputedStyle(el).columnGap || '0') || 10;
              const w = col ? col.getBoundingClientRect().width + gap : r.width * 0.8;
              el.scrollBy({ left: dir * w, behavior: 'smooth' });
              lastJump = now;
              navigator.vibrate?.(8);
            }
          }
        } else {
          const edge = Math.min(90, r.width * 0.18);
          let v = 0;
          if (x < r.left + edge) v = -Math.ceil(((r.left + edge - x) / edge) * 10);
          else if (x > r.right - edge) v = Math.ceil(((x - (r.right - edge)) / edge) * 10);
          if (v) el.scrollLeft += Math.max(-10, Math.min(10, v));
        }
      }
      scrollRaf.current = requestAnimationFrame(step);
    };
    scrollRaf.current = requestAnimationFrame(step);
  };
  const stopEdgeScroll = () => {
    cancelAnimationFrame(scrollRaf.current);
    touchTarget.current?.removeEventListener('touchmove', trackPointer);
    touchTarget.current = null;
    window.removeEventListener('touchmove', trackPointer, { capture: true });
    window.removeEventListener('mousemove', trackPointer, { capture: true });
    pointerX.current = null;
  };
  useEffect(() => () => cancelAnimationFrame(scrollRaf.current), []);

  const onDragStart = (e: DragStartEvent) => {
    setActive(String(e.active.id));
    pointerX.current = clientX(e.activatorEvent);
    startEdgeScroll(e.activatorEvent?.target ?? null);
    navigator.vibrate?.(15);
  };

  const onDragOver = ({ active: a, over }: DragOverEvent) => {
    if (!over || String(a.id).startsWith('list:') || over.id === ARCHIVE_ID) return;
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
    stopEdgeScroll();
    setActive(null);
    if (!over) return;
    const oid = String(over.id);

    if (oid === ARCHIVE_ID && aid.startsWith('card:')) {
      const cid = strip(aid);
      updateCard(boardId, cid, { archived: true, archivedAt: Date.now() });
      if (cardMap[cid]) logActivity('archived', { boardId, ...cardMap[cid] });
      navigator.vibrate?.(20);
      offerUndo(t.cardArchived, () => updateCard(boardId, cid, { archived: false }));
      return;
    }

    if (aid.startsWith('list:')) {
      const oldIdx = listOrder.indexOf(strip(aid));
      const newIdx = listOrder.indexOf(strip(oid));
      if (oldIdx < 0 || newIdx < 0 || oldIdx === newIdx) return;
      const next = arrayMove(listOrder, oldIdx, newIdx);
      setListOrder(next);
      const posOf = (id?: string) => lists.find((l) => l.id === id)?.pos;
      const lid = strip(aid);
      const oldPos = posOf(lid);
      updateList(boardId, lid, { pos: posBetween(posOf(next[newIdx - 1]), posOf(next[newIdx + 1])) });
      if (oldPos !== undefined) offerUndo(t.listMoved, () => updateList(boardId, lid, { pos: oldPos }));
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
    const prev = { listId: card.listId, pos: card.pos };
    const toName = lists.find((l) => l.id === listId)?.title ?? '';
    if (card.listId !== listId)
      logActivity('moved', { boardId, ...card }, { fromList: lists.find((l) => l.id === card.listId)?.title, toList: toName });
    offerUndo(card.listId === listId ? t.cardMoved : `${t.cardMovedTo} "${toName}"`, () => updateCard(boardId, cid, prev));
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
    (!dept || (dept === 'none' ? !c.departmentId || !ws.deptById[c.departmentId] : c.departmentId === dept)) &&
    (!onlyMine || c.memberIds?.includes(user!.uid)) && (!q || c.title.toLowerCase().includes(q) || c.description?.toLowerCase().includes(q));
  const listById = Object.fromEntries(lists.map((l) => [l.id, l]));
  const activeCard = active?.startsWith('card:') ? cardMap[strip(active)] : null;
  const activeList = active?.startsWith('list:') ? listById[strip(active)] : null;
  const openCard = openCardId ? cardMap[openCardId] : undefined;

  const addCard = (listId: string, title: string) => {
    const col = columns[listId] || [];
    const last = cardMap[col[col.length - 1]]?.pos;
    Promise.resolve(createCard(boardId, listId, title, posBetween(last, undefined), user!.uid)).then((r) =>
      logActivity('created', { boardId, id: (r as { id?: string } | undefined)?.id ?? '', title }, { toList: lists.find((l) => l.id === listId)?.title }),
    );
  };

  const addList = (title: string) => {
    const last = lists[lists.length - 1]?.pos;
    createList(boardId, title, posBetween(last, undefined));
  };

  const share = async () => {
    const url = `${location.origin}${location.pathname}#/b/${boardId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked */
    }
  };

  const scrollLists = (dir: 1 | -1) => {
    const el = canvasRef.current;
    if (!el) return;
    const col = el.querySelector('.list') as HTMLElement | null;
    const w = col ? col.getBoundingClientRect().width + 16 : el.clientWidth * 0.8;
    // RTL: the next list is to the left
    const rtl = getComputedStyle(el).direction === 'rtl';
    el.scrollBy({ left: dir * w * (rtl ? -1 : 1), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  return (
    <div className="board-page" style={{ ['--board-color' as string]: board.color || '#0b1a33' }}>
      <BoardHero board={board} copied={copied} onShare={share} onSettings={() => setSettings(true)} />
      <div className="row toolbar desktop">
        <button type="button" className="board-config" onClick={() => setSettings(true)}>
          <Icon name="boardPeople" />
          <span>{t.boardSettings}</span>
        </button>
        <button type="button" className={'board-config filter-mine' + (onlyMine ? ' select' : '')} onClick={() => setOnlyMine((v) => !v)} aria-pressed={onlyMine}>
          <Icon name="user" />
          <span>{t.filterMine}</span>
        </button>
        {brand.features.departments && (
          <select
            className={'dept-filter' + (dept ? ' on' : '')}
            value={dept}
            onChange={(e) => setDept(e.target.value)}
            aria-label={t.department}
          >
            <option value="">{t.allDepartments}</option>
            {ws.team.departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
            <option value="none">{t.noDepartment}</option>
          </select>
        )}
        <button type="button" className="square desktop" onClick={() => scrollLists(-1)} aria-label={t.prevList} title={t.prevList}>
          <Icon name="right" />
        </button>
        <button type="button" className="square desktop" onClick={() => scrollLists(1)} aria-label={t.nextList} title={t.nextList}>
          <Icon name="left" />
        </button>
        <span className="spacer" />
        {searching || search ? (
          <input
            autoFocus
            className="board-search"
            type="search"
            placeholder={t.filterCards}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onBlur={() => setSearching(false)}
          />
        ) : (
          <button type="button" className="searchbar desktop" onClick={() => window.dispatchEvent(new Event('hanit-search'))}>
            <Icon name="search" size={18} />
            <span>{t.searchCards}</span>
            <kbd>/</kbd>
          </button>
        )}
        <button type="button" className="square mobile filter-btn" onClick={() => setSearching(true)} aria-label={t.filterCards} title={t.filterCards}>
          <Icon name="filter" />
        </button>
        <button type="button" className="primary desktop" onClick={() => setNewCard(true)}>
          <Icon name="plus" />
          <span>{t.newCard}</span>
        </button>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={collision}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={() => {
          stopEdgeScroll();
          setActive(null);
        }}
        autoScroll={{ threshold: { x: 0, y: 0.15 }, acceleration: 8, canScroll: (el) => !el.classList.contains('board-canvas') }}
      >
        <div className="board-scene">
        <div id="board" className={'board-canvas' + (active ? ' is-dragging' : '')} ref={canvasRef}>
          <SortableContext items={listOrder.map((id) => `list:${id}`)} strategy={horizontalListSortingStrategy}>
            {listOrder
              .map((id) => listById[id])
              .filter(Boolean)
              .map((list, i) => (
                <ListColumn
                  key={list.id}
                  index={i}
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
          <div className="newlist">
            <InlineAdd label={t.addList} placeholder={t.listTitle} onAdd={addList} />
          </div>
        </div>
        </div>
        {activeCard && createPortal(<ArchiveZone label={t.dropToArchive} />, document.body)}
        {createPortal(
        <DragOverlay zIndex={1000}>
          {activeCard && (
            <div
              className={'card overlay' + (activeCard.completed ? ' done' : '') + (activeCard.departmentId && ws.deptById[activeCard.departmentId] ? ' has-dept' : '')}
              style={activeCard.departmentId && ws.deptById[activeCard.departmentId] ? { ['--dept' as string]: ws.deptById[activeCard.departmentId].color } : undefined}
            >
              <CardFace card={activeCard} board={board} users={users} />
            </div>
          )}
          {activeList && (
            <section className="list overlay">
              <div className="row head">
                <i className="mark" />
                <h3>{activeList.title}</h3>
              </div>
            </section>
          )}
        </DragOverlay>,
          document.body,
        )}
      </DndContext>

      {openCard && (
        <CardModal card={openCard} board={board} lists={lists} users={users} onClose={() => closeCard(boardId)} />
      )}
      {settings && <BoardSettings board={board} users={users} onClose={() => setSettings(false)} />}
      {newCard && (
        <NewCardSheet
          lists={listOrder.map((id) => listById[id]).filter(Boolean)}
          onClose={() => setNewCard(false)}
          onAdd={(listId, title) => {
            addCard(listId, title);
            setNewCard(false);
          }}
        />
      )}
    </div>
  );
}

const ARCHIVE_ID = 'archive';

/** Bar at the top of the screen while a card is dragged: drop it there to archive (like Trello). */
function ArchiveZone({ label }: { label: string }) {
  const { setNodeRef, isOver } = useDroppable({ id: ARCHIVE_ID });
  return (
    <div ref={setNodeRef} className={'archive-zone' + (isOver ? ' over' : '')}>
      <Icon name="archive" size={22} />
      <span>{label}</span>
    </div>
  );
}
