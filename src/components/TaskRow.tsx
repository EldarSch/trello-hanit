import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { dueGroup, useWs } from '../hooks';
import { openCard } from '../router';
import { archiveCard, completeCard, uncompleteCard } from '../cardActions';
import { ask } from '../dialogs';
import type { BoardCard } from '../types';
import Icon from './Icon';
import { CardFace, dueClass } from './CardTile';
import MoveSheet from './MoveSheet';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * One card in a cross-board list (My tasks, a teammate's tasks), drawn like a board card.
 * With `swipe`: slide right to mark done, slide left for "move" and "archive" (the design's gestures).
 */
export default function TaskRow({ card, swipe = false }: { card: BoardCard; swipe?: boolean }) {
  const { t } = useI18n();
  const { boardById, lists, cards, users } = useWs();
  const board = boardById[card.boardId];
  const list = lists[card.listId];
  const inDoneList = dueGroup(card, list?.title) === 'done' && !card.completed;
  const [checking, setChecking] = useState(false);
  const [open, setOpen] = useState(false);
  const [moving, setMoving] = useState(false);
  const rowRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const suppress = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const toggle = () => {
    if (checking) return;
    if (card.completed) return uncompleteCard(card);
    if (!reduced()) navigator.vibrate?.(12);
    setChecking(true);
    timer.current = window.setTimeout(() => {
      completeCard(card, cards, t);
      setChecking(false);
    }, 700);
  };

  // Swipe gesture (pointer events, so it works with touch and mouse)
  useEffect(() => {
    if (!swipe) return;
    const row = rowRef.current!;
    const el = cardRef.current!;
    let g: { id: number; x: number; y: number; dx: number; opened: boolean; locked: boolean } | null = null;
    const down = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
      g = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, opened: row.classList.contains('revealed'), locked: false };
    };
    const move = (e: PointerEvent) => {
      if (!g || e.pointerId !== g.id) return;
      const dx = e.clientX - g.x;
      const dy = e.clientY - g.y;
      if (!g.locked) {
        if (Math.abs(dy) > 9 && Math.abs(dy) > Math.abs(dx)) return void (g = null);
        if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
        g.locked = true;
        el.setPointerCapture(g.id);
        el.classList.add('sliding');
      }
      g.dx = dx;
      const x = Math.min(112, Math.max(-162, dx - (g.opened ? 152 : 0)));
      el.style.transform = `translateX(${x}px)`;
      row.classList.toggle('checking', x > 0);
      row.classList.toggle('check-ready', x >= 74);
    };
    const finish = (e: PointerEvent) => {
      const s = g;
      if (!s || s.id !== e.pointerId) return;
      g = null;
      if (!s.locked) return;
      el.classList.remove('sliding');
      el.style.transform = '';
      row.classList.remove('checking', 'check-ready');
      if (e.type === 'pointercancel') return;
      suppress.current = performance.now() + 300;
      if (!s.opened && s.dx >= 74) toggle();
      else setOpen(s.opened ? s.dx < 45 : s.dx < -46);
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', finish);
    el.addEventListener('pointercancel', finish);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', finish);
      el.removeEventListener('pointercancel', finish);
    };
  });

  // Close the revealed buttons when touching anywhere else
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!rowRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  if (!board) return null;
  const checked = checking || !!card.completed;
  const face = (
    <div
      ref={cardRef}
      role="button"
      tabIndex={0}
      aria-label={card.title}
      className={
        'card' +
        (checked || inDoneList ? ' done is-completed' : '') +
        (checking ? ' checking' : '') +
        (!card.labelIds?.some((id) => board.labels.some((l) => l.id === id)) ? ' no-labels' : '')
      }
      onClick={() => {
        if (performance.now() < suppress.current) return;
        if (open) return setOpen(false);
        openCard(card.boardId, card.id);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openCard(card.boardId, card.id);
        }
      }}
    >
      <CardFace
        card={card}
        board={board}
        users={users}
        done={inDoneList}
        checked={checked}
        onToggleDone={toggle}
        listName={list ? `${board.title} · ${list.title}` : board.title}
      />
    </div>
  );
  if (!swipe) return face;
  return (
    <div ref={rowRef} className={'swipe-row' + (open ? ' revealed' : '')} data-due={dueClass(card)}>
      <div className="swipe-tools" ref={(el) => el?.toggleAttribute('inert', !open)}>
        <button type="button" onClick={() => (setOpen(false), setMoving(true))}>
          <Icon name="board" />
          <span>{t.move}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            if (card.repeat && !ask(t.archiveStopsRepeat)) return;
            archiveCard(card, t);
          }}
        >
          <Icon name="archive" />
          <span>{t.archiveShort}</span>
        </button>
      </div>
      <div className="check-under">
        <Icon name={card.completed ? 'undo' : 'check'} size={24} />
      </div>
      {face}
      {moving && <MoveSheet card={card} onClose={() => setMoving(false)} />}
    </div>
  );
}
