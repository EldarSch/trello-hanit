/** Demo build replacement for src/data.ts: same API, backed by the in-memory store. */
import { useEffect, useState } from 'react';
import type { AppNotification, AppUser, Attachment, Board, BoardCard, Card, Comment, Department, List, TeamConfig } from '../types';
import { DEFAULT_DEPARTMENTS, emptyTeam, resolveUsers } from '../team';
import { brand } from '../brand';
import type { ImportedBoard } from '../trelloImport';
import type { DB } from './store';
import { ME } from './seed';
import { commit, db, init, revive, setImporter, subscribe, ts } from './store';
import { advance, copyFor, today } from '../repeat';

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
        .filter(() => !!userId)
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

export const useArchivedCards = (boardId: string, _on = true) =>
  useLive<Card[]>(
    () =>
      Object.values(db.cards)
        .filter((c) => c.boardId === boardId && c.archived)
        .sort((a, b) => (b.archivedAt ?? 0) - (a.archivedAt ?? 0))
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

export const useUsers = () => useLive<Record<string, AppUser>>(() => resolveUsers({ ...db.users }), []);

/* ---------------- team: admins, departments, names ---------------- */

export const useTeamConfig = () => useLive<TeamConfig>(() => (db.config ? { ...db.config } : emptyTeam()), []);

export async function ensureTeamConfig(uid: string) {
  if (!db.config) {
    db.config = { admins: [uid], departments: DEFAULT_DEPARTMENTS };
    commit();
  }
}

export async function saveDepartments(departments: Department[]) {
  db.config = { ...(db.config ?? emptyTeam()), departments, missing: false };
  commit();
}

export async function setAdmin(uid: string, on: boolean) {
  const c = db.config ?? emptyTeam();
  db.config = { ...c, missing: false, admins: on ? [...new Set([...c.admins, uid])] : c.admins.filter((x) => x !== uid) };
  commit();
}

export const useRemoved = (_signedIn: boolean) =>
  useLive<{ ids: string[]; names: Record<string, string> }>(() => {
    const cfg = db.config as unknown as { removed?: string[]; removedNames?: Record<string, string> } | undefined;
    return { ids: [...(cfg?.removed ?? [])], names: { ...(cfg?.removedNames ?? {}) } };
  }, []);

export async function removeMember(uid: string, name: string, _boardIds: string[]) {
  const cfg = db.config as unknown as { removed?: string[]; removedNames?: Record<string, string>; admins: string[] };
  cfg.removed = [...(cfg.removed ?? []), uid];
  cfg.removedNames = { ...(cfg.removedNames ?? {}), [uid]: name };
  cfg.admins = cfg.admins.filter((a) => a !== uid);
  Object.values(db.cards).forEach((c) => (c.memberIds = (c.memberIds ?? []).filter((m) => m !== uid)));
  delete db.users[uid];
  commit();
}

export async function restoreMember(uid: string) {
  const cfg = db.config as unknown as { removed?: string[] };
  cfg.removed = (cfg.removed ?? []).filter((x) => x !== uid);
  commit();
}

export async function renameUser(uid: string, displayName: string) {
  db.users[uid] = { ...db.users[uid], displayName: displayName.trim().slice(0, 60) };
  commit();
}

export async function setUserDepartment(uid: string, departmentId: string | null) {
  db.users[uid] = { ...db.users[uid], departmentId };
  commit();
}

export async function chooseName(me: string, name: string, placeholderId?: string) {
  let departmentId: string | null | undefined;
  if (placeholderId && db.users[placeholderId]) {
    departmentId = db.users[placeholderId].departmentId;
    db.users[placeholderId] = { ...db.users[placeholderId], claimedBy: me };
    const swap = (ids: string[]) => [...new Set(ids.map((x) => (x === placeholderId ? me : x)))];
    Object.values(db.cards).forEach((c) => c.memberIds?.includes(placeholderId) && (c.memberIds = swap(c.memberIds)));
    Object.values(db.boards).forEach((b) => b.memberIds.includes(placeholderId) && (b.memberIds = swap(b.memberIds)));
  }
  db.users[me] = { ...db.users[me], displayName: name.trim(), nameChosen: true, ...(departmentId ? { departmentId } : {}) };
  commit();
}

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
  return { id };
}

export async function updateCard(_boardId: string, cardId: string, data: Partial<Omit<Card, 'id'>>) {
  Object.assign(db.cards[cardId], data);
  commit();
}

export async function rollRepeat(boardId: string, cardId: string) {
  const cur = db.cards[cardId];
  const rule = cur?.repeat;
  const now = today();
  if (!cur || !rule?.next || cur.archived || rule.next > now) return;
  let day = rule.next;
  while (advance(day, rule) <= now) day = advance(day, rule);
  const copy = copyFor(cur as Card, day, rule);
  if (!db.cards[copy.id]) db.cards[copy.id] = { id: copy.id, boardId, ...copy.data, createdAt: ts(Date.now()) } as never;
  cur.repeat = null;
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

/* ---------------- Trello import (demo: Trello members become sample users) ---------------- */

export function importIntoDb(target: DB, board: ImportedBoard, ownerId: string) {
  const memberMap: Record<string, string> = {};
  for (const m of board.members) {
    // The demo's signed-in user stands in for Eldar.
    const isMe = /^eldar/i.test(m.fullName) || /^eldar/i.test(m.username);
    const id = isMe ? ME : 't-' + m.id;
    memberMap[m.id] = id;
    if (!isMe) target.users[id] = { uid: id, displayName: m.fullName, email: '', photoURL: null, placeholder: true };
  }
  const id = uid();
  target.boards[id] = {
    id, title: board.title, color: board.color, ownerId,
    memberIds: [ownerId, ...Object.values(memberMap).filter((x) => x !== ownerId)],
    labels: board.labels, createdAt: { ms: Date.now() } as never,
  };
  const listIdMap: Record<string, string> = {};
  for (const l of board.lists) {
    const lid = uid();
    listIdMap[l.id] = lid;
    target.lists[lid] = { id: lid, boardId: id, title: l.title, pos: l.pos, archived: false };
  }
  for (const c of board.cards) {
    const cid = uid();
    const comments = board.comments.filter((cm) => cm.cardTrelloId === c.trelloId);
    target.cards[cid] = {
      id: cid, boardId: id, listId: listIdMap[c.listId], title: c.title, description: c.description, pos: c.pos,
      labelIds: c.labelIds, memberIds: c.trelloMemberIds.map((m) => memberMap[m]).filter(Boolean),
      dueDate: c.dueDate, dueComplete: c.dueComplete, checklists: c.checklists, attachments: [],
      commentCount: comments.length, coverColor: c.coverColor, archived: false, createdBy: ownerId,
      createdAt: { ms: Date.now() } as never,
    };
    for (const cm of comments) {
      const mid = uid();
      const author = board.members.find((m) => m.fullName === cm.authorName);
      target.comments[mid] = {
        id: mid, cardId: cid, text: cm.text, authorId: author ? memberMap[author.id] : 'trello',
        authorName: cm.authorName, authorPhoto: null, createdAt: { ms: cm.createdAt } as never,
      };
    }
  }
  return id;
}

export async function importTrelloBoard(board: ImportedBoard, ownerId: string, _users: Record<string, AppUser>) {
  const id = importIntoDb(db, board, ownerId);
  commit();
  return id;
}

/* ---------------- cross-board + notifications ---------------- */

export const useAllCards = (boardIds: string[]) =>
  useLive<BoardCard[]>(
    () => Object.values(db.cards).filter((c) => boardIds.includes(c.boardId) && !c.archived).map((c) => ({ ...c })),
    [boardIds.join(',')],
  );

export const useAllLists = (boardIds: string[]) =>
  useLive<Record<string, List & { boardId: string }>>(
    () => Object.fromEntries(Object.values(db.lists).filter((l) => boardIds.includes(l.boardId)).map((l) => [l.id, { ...l }])),
    [boardIds.join(',')],
  );

export const useNotifications = (userId: string | undefined) =>
  useLive<AppNotification[]>(
    () =>
      Object.values(db.notifications ?? {})
        .filter((n) => n.toUid === userId)
        .map((n) => strip(n, 'toUid') as AppNotification)
        .sort((a, b) => b.createdAt - a.createdAt),
    [userId],
  );

export async function sendNotification(toUid: string, n: Omit<AppNotification, 'id' | 'read' | 'createdAt'>) {
  const id = uid();
  db.notifications = { ...(db.notifications ?? {}), [id]: { ...n, id, toUid, read: false, createdAt: Date.now() } };
  commit();
}

export async function ensureReminder(userId: string, card: { boardId: string; id: string; title: string; dueDate: number | null }, boardTitle: string) {
  if (!card.dueDate) return;
  const id = `rem_${card.boardId}_${card.id}_${card.dueDate}`;
  if (db.notifications?.[id]) return;
  db.notifications = {
    ...(db.notifications ?? {}),
    [id]: { id, toUid: userId, type: 'reminder', boardId: card.boardId, cardId: card.id, cardTitle: card.title, boardTitle, fromName: '', dueDate: card.dueDate, read: false, createdAt: Date.now() },
  };
  commit();
}

export async function markNotificationsRead(_userId: string, ids: string[], read = true) {
  ids.forEach((id) => db.notifications?.[id] && (db.notifications[id].read = read));
  commit();
}

setImporter((d, b, owner) => void importIntoDb(d, b, owner));
init();
