/** Demo build replacement for src/data.ts: same API, backed by the in-memory store. */
import { useEffect, useState } from 'react';
import type { AppUser, Attachment, Board, Card, Comment, List } from '../types';
import { brand } from '../brand';
import { commit, db, revive, subscribe, ts } from './store';

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export function posBetween(before?: number, after?: number) {
  if (before === undefined && after === undefined) return 65536;
  if (before === undefined) return after! / 2;
  if (after === undefined) return before + 65536;
  return (before + after) / 2;
}

function useLive<T>(read: () => T, deps: unknown[]) {
  const [val, setVal] = useState<T>(read);
  useEffect(() => {
    setVal(read());
    return subscribe(() => setVal(read()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return val;
}

const strip = <T extends object>(o: T, key: string) => {
  const { [key]: _omit, ...rest } = o as Record<string, unknown>;
  void _omit;
  return rest as unknown;
};

export const useBoards = (userId: string | undefined) =>
  useLive<Board[] | null>(
    () =>
      Object.values(db.boards)
        .filter((b) => userId && b.memberIds.includes(userId))
        .map((b) => revive(b))
        .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)),
    [userId],
  );

export const useBoard = (boardId: string) =>
  useLive<Board | null | undefined>(() => (db.boards[boardId] ? revive({ ...db.boards[boardId] }) : null), [boardId]);

export const useLists = (boardId: string) =>
  useLive<List[]>(
    () =>
      Object.values(db.lists)
        .filter((l) => l.boardId === boardId && !l.archived)
        .sort((a, b) => a.pos - b.pos)
        .map((l) => strip(l, 'boardId') as List),
    [boardId],
  );

export const useCards = (boardId: string) =>
  useLive<Card[]>(
    () =>
      Object.values(db.cards)
        .filter((c) => c.boardId === boardId && !c.archived)
        .sort((a, b) => a.pos - b.pos)
        .map((c) => ({ ...(strip(c, 'boardId') as Card) })),
    [boardId],
  );

export const useComments = (_boardId: string, cardId: string) =>
  useLive<Comment[]>(
    () =>
      Object.values(db.comments)
        .filter((c) => c.cardId === cardId)
        .map((c) => revive({ ...c }))
        .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)),
    [cardId],
  );

export const useUsers = () => useLive<Record<string, AppUser>>(() => ({ ...db.users }), []);

/* ---------------- boards ---------------- */

export async function createBoard(title: string, color: string, ownerId: string) {
  const id = uid();
  db.boards[id] = {
    id,
    title,
    color,
    ownerId,
    memberIds: [ownerId],
    labels: brand.labelColors.slice(0, 6).map((c) => ({ id: uid(), name: '', color: c })),
    createdAt: { ms: Date.now() } as never,
  };
  commit();
  return id;
}

export async function updateBoard(boardId: string, data: Partial<Omit<Board, 'id'>>) {
  Object.assign(db.boards[boardId], data);
  commit();
}

export async function addBoardMember(boardId: string, userId: string) {
  const b = db.boards[boardId];
  if (!b.memberIds.includes(userId)) b.memberIds = [...b.memberIds, userId];
  commit();
}

export async function removeBoardMember(boardId: string, userId: string) {
  db.boards[boardId].memberIds = db.boards[boardId].memberIds.filter((x) => x !== userId);
  commit();
}

export async function deleteBoard(boardId: string) {
  Object.values(db.cards).filter((c) => c.boardId === boardId).forEach((c) => delete db.cards[c.id]);
  Object.values(db.lists).filter((l) => l.boardId === boardId).forEach((l) => delete db.lists[l.id]);
  delete db.boards[boardId];
  commit();
}

/* ---------------- lists ---------------- */

export async function createList(boardId: string, title: string, pos: number) {
  const id = uid();
  db.lists[id] = { id, boardId, title, pos, archived: false };
  commit();
}

export async function updateList(_boardId: string, listId: string, data: Partial<Omit<List, 'id'>>) {
  Object.assign(db.lists[listId], data);
  commit();
}

export async function deleteList(_boardId: string, listId: string, _cards: Card[]) {
  Object.values(db.cards).filter((c) => c.listId === listId).forEach((c) => delete db.cards[c.id]);
  delete db.lists[listId];
  commit();
}

/* ---------------- cards ---------------- */

export async function createCard(boardId: string, listId: string, title: string, pos: number, createdBy: string) {
  const id = uid();
  db.cards[id] = {
    id, boardId, listId, title, description: '', pos, labelIds: [], memberIds: [], dueDate: null, dueComplete: false,
    checklists: [], attachments: [], commentCount: 0, coverColor: null, archived: false, createdBy,
    createdAt: ts(Date.now()),
  };
  commit();
}

export async function updateCard(_boardId: string, cardId: string, data: Partial<Omit<Card, 'id'>>) {
  Object.assign(db.cards[cardId], data);
  commit();
}

export async function toggleCardArray(_b: string, cardId: string, field: 'labelIds' | 'memberIds', id: string, on: boolean) {
  const c = db.cards[cardId];
  const arr = c[field] || [];
  c[field] = on ? (arr.includes(id) ? arr : [...arr, id]) : arr.filter((x) => x !== id);
  commit();
}

export async function deleteCard(_boardId: string, card: Card) {
  delete db.cards[card.id];
  commit();
}

/* ---------------- comments ---------------- */

export async function addComment(
  _boardId: string,
  cardId: string,
  text: string,
  author: { uid: string; displayName: string | null; photoURL: string | null },
) {
  const id = uid();
  db.comments[id] = {
    id, cardId, text, authorId: author.uid, authorName: author.displayName || '', authorPhoto: author.photoURL,
    createdAt: { ms: Date.now() } as never,
  };
  db.cards[cardId].commentCount = (db.cards[cardId].commentCount || 0) + 1;
  commit();
}

export async function deleteComment(_boardId: string, cardId: string, commentId: string) {
  delete db.comments[commentId];
  db.cards[cardId].commentCount = Math.max(0, (db.cards[cardId].commentCount || 1) - 1);
  commit();
}

/* ---------------- attachments (kept in this browser tab only) ---------------- */

export const MAX_UPLOAD_MB = 20;

export async function uploadAttachment(_boardId: string, card: Card, file: File, userId: string, onProgress: (pct: number) => void) {
  for (const p of [30, 70, 100]) {
    onProgress(p);
    await new Promise((r) => setTimeout(r, 150));
  }
  const att: Attachment = {
    id: uid(), name: file.name, url: URL.createObjectURL(file), path: '', contentType: file.type || 'application/octet-stream',
    size: file.size, uploadedBy: userId, uploadedAt: Date.now(),
  };
  db.cards[card.id].attachments = [...(db.cards[card.id].attachments || []), att];
  commit();
}

export async function removeAttachment(_boardId: string, card: Card, att: Attachment) {
  db.cards[card.id].attachments = db.cards[card.id].attachments.filter((a) => a.id !== att.id);
  commit();
}
