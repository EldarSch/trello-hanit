/** Card actions shared by "My tasks", the team pages and the swipe gestures. */
import { updateCard } from './data';
import { logActivity } from './activity';
import { offerUndo } from './undo';
import type { BoardCard, List } from './types';

type Texts = { cardDone: string; cardArchived: string; cardMovedTo: string };

/** Mark done (it goes to the bottom of its list, like on the board), with undo. */
export function completeCard(card: BoardCard, cards: BoardCard[], t: Texts) {
  const sameList = cards.filter((c) => c.boardId === card.boardId && c.listId === card.listId);
  const bottom = Math.max(card.pos, ...sameList.map((c) => c.pos)) + (sameList.some((c) => c.pos > card.pos) ? 1024 : 0);
  const prevPos = card.pos;
  updateCard(card.boardId, card.id, { completed: true, completedAt: Date.now(), pos: bottom });
  logActivity('completed', card);
  offerUndo(t.cardDone, () => updateCard(card.boardId, card.id, { completed: false, completedAt: 0, pos: prevPos }));
}

export function uncompleteCard(card: BoardCard) {
  updateCard(card.boardId, card.id, { completed: false, completedAt: 0 });
  logActivity('uncompleted', card);
}

export function archiveCard(card: BoardCard, t: Texts) {
  updateCard(card.boardId, card.id, { archived: true, archivedAt: Date.now() });
  logActivity('archived', card);
  offerUndo(t.cardArchived, () => updateCard(card.boardId, card.id, { archived: false }));
}

export function moveCard(card: BoardCard, to: List, cards: BoardCard[], lists: Record<string, List>, t: Texts) {
  if (to.id === card.listId) return;
  const there = cards.filter((c) => c.boardId === card.boardId && c.listId === to.id);
  const pos = there.length ? Math.max(...there.map((c) => c.pos)) + 1024 : 1024;
  const prev = { listId: card.listId, pos: card.pos };
  updateCard(card.boardId, card.id, { listId: to.id, pos });
  logActivity('moved', card, { fromList: lists[card.listId]?.title, toList: to.title });
  offerUndo(`${t.cardMovedTo} "${to.title}"`, () => updateCard(card.boardId, card.id, prev));
}
