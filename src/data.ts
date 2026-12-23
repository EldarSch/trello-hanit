import { useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { db, storage } from './firebase';
import type { AppNotification, AppUser, Attachment, Board, BoardCard, Card, Comment, Department, Label, List, TeamConfig } from './types';
import { DEFAULT_DEPARTMENTS, emptyTeam, resolveUsers } from './team';
import { brand } from './brand';
import { pushToTeammate } from './push';
import type { ImportedBoard } from './trelloImport';
import { advance, copyFor, today } from './repeat';

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/** Position between two neighbours (fractional indexing). */
export function posBetween(before?: number, after?: number) {
  if (before === undefined && after === undefined) return 65536;
  if (before === undefined) return after! / 2;
  if (after === undefined) return before + 65536;
  return (before + after) / 2;
}

/* ---------------- live subscriptions ---------------- */

export function useBoards(userId: string | undefined) {
  const [boards, setBoards] = useState<Board[] | null>(null);
  useEffect(() => {
    if (!userId) return;
    // One team: everybody who may use the app sees every board.
    return onSnapshot(
      collection(db, 'boards'),
      (s) => {
        const list = s.docs.map((d) => ({ id: d.id, ...d.data() }) as Board);
        list.sort((a, b) => (b.createdAt?.toMillis() ?? Date.now()) - (a.createdAt?.toMillis() ?? Date.now()));
        setBoards(list);
      },
      (e) => {
        console.error(e);
        setBoards([]);
      },
    );
  }, [userId]);
  return boards;
}

export function useBoard(boardId: string) {
  const [board, setBoard] = useState<Board | null | undefined>(undefined);
  useEffect(
    () =>
      onSnapshot(
        doc(db, 'boards', boardId),
        (d) => setBoard(d.exists() ? ({ id: d.id, ...d.data() } as Board) : null),
        () => setBoard(null),
      ),
    [boardId],
  );
  return board;
}

export function useLists(boardId: string) {
  const [lists, setLists] = useState<List[]>([]);
  useEffect(
    () =>
      onSnapshot(query(collection(db, 'boards', boardId, 'lists'), orderBy('pos')), (s) =>
        setLists(s.docs.map((d) => ({ id: d.id, ...d.data() }) as List).filter((l) => !l.archived)),
        () => setLists([]),
      ),
    [boardId],
  );
  return lists;
}

export function useCards(boardId: string) {
  const [cards, setCards] = useState<Card[]>([]);
  useEffect(
    () =>
      onSnapshot(query(collection(db, 'boards', boardId, 'cards'), orderBy('pos')), (s) =>
        setCards(s.docs.map((d) => ({ id: d.id, ...d.data() }) as Card).filter((c) => !c.archived)),
        () => setCards([]),
      ),
    [boardId],
  );
  return cards;
}

/** Cards that were moved to the archive (newest first). */
export function useArchivedCards(boardId: string, on = true) {
  const [cards, setCards] = useState<Card[]>([]);
  useEffect(() => {
    if (!on) return;
    return onSnapshot(
      query(collection(db, 'boards', boardId, 'cards'), where('archived', '==', true)),
      (s) => setCards(s.docs.map((d) => ({ id: d.id, ...d.data() }) as Card).sort((a, b) => (b.archivedAt ?? 0) - (a.archivedAt ?? 0))),
      () => setCards([]),
    );
  }, [boardId, on]);
  return cards;
}

export function useComments(boardId: string, cardId: string) {
  const [comments, setComments] = useState<Comment[]>([]);
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, 'boards', boardId, 'cards', cardId, 'comments'), orderBy('createdAt', 'desc')),
        (s) => setComments(s.docs.map((d) => ({ id: d.id, ...d.data() }) as Comment)),
        () => setComments([]),
      ),
    [boardId, cardId],
  );
  return comments;
}

export function useUsers() {
  const [users, setUsers] = useState<Record<string, AppUser>>({});
  useEffect(
    () =>
      onSnapshot(collection(db, 'users'), (s) => {
        const map: Record<string, AppUser> = {};
        s.docs.forEach((d) => (map[d.id] = { ...(d.data() as AppUser), uid: d.id }));
        setUsers(resolveUsers(map));
      }, () => setUsers({})),
    [],
  );
  return users;
}

/* ---------------- team: admins, departments, names ---------------- */

const teamRef = () => doc(db, 'config', 'team');

export function useTeamConfig() {
  const [team, setTeam] = useState<TeamConfig>(emptyTeam);
  useEffect(
    () =>
      onSnapshot(
        teamRef(),
        (d) => setTeam(d.exists() ? Object.assign({ admins: [], departments: DEFAULT_DEPARTMENTS }, d.data()) : emptyTeam()),
        () => setTeam(emptyTeam()),
      ),
    [],
  );
  return team;
}

/** The first person to open the app becomes its admin (the rules only allow this while config/team is missing). */
export async function ensureTeamConfig(uid: string) {
  const d = await getDoc(teamRef());
  if (!d.exists()) await setDoc(teamRef(), { admins: [uid], departments: DEFAULT_DEPARTMENTS });
}

export const saveDepartments = (departments: Department[]) => updateDoc(teamRef(), { departments });
export const setAdmin = (uid: string, on: boolean) => updateDoc(teamRef(), { admins: on ? arrayUnion(uid) : arrayRemove(uid) });
/** People an admin removed from the team (config/removed { uids }). They can no longer use the app. */
export function useRemoved(signedIn: boolean) {
  const [r, setR] = useState<{ ids: string[]; names: Record<string, string> }>({ ids: [], names: {} });
  useEffect(() => {
    if (!signedIn) return;
    return onSnapshot(
      doc(db, 'config', 'removed'),
      (s) => setR({ ids: (s.data()?.uids as string[] | undefined) ?? [], names: (s.data()?.names as Record<string, string>) ?? {} }),
      () => setR({ ids: [], names: {} }),
    );
  }, [signedIn]);
  return r;
}

/** Admin: take a person out of the team, their tasks and the boards. */
export async function removeMember(uid: string, name: string, boardIds: string[]) {
  await setDoc(doc(db, 'config', 'removed'), { uids: arrayUnion(uid), names: { [uid]: name } }, { merge: true });
  await updateDoc(teamRef(), { admins: arrayRemove(uid) }).catch(() => undefined);
  for (const bid of boardIds) {
    const snap = await getDocs(query(collection(db, 'boards', bid, 'cards'), where('memberIds', 'array-contains', uid)));
    for (let i = 0; i < snap.docs.length; i += 400) {
      const b = writeBatch(db);
      snap.docs.slice(i, i + 400).forEach((d) => b.update(d.ref, { memberIds: arrayRemove(uid) }));
      await b.commit();
    }
    await updateDoc(doc(db, 'boards', bid), { memberIds: arrayRemove(uid) }).catch(() => undefined);
  }
  await deleteDoc(doc(db, 'users', uid));
}

/** Admin: let a removed person back in (they write their name again on next sign-in). */
export const restoreMember = (uid: string) => setDoc(doc(db, 'config', 'removed'), { uids: arrayRemove(uid) }, { merge: true });

/** Admins can fix how a teammate's name is shown. */
export const renameUser = (uid: string, displayName: string) => updateDoc(doc(db, 'users', uid), { displayName: displayName.trim().slice(0, 60) });

export const setUserDepartment = (uid: string, departmentId: string | null) =>
  updateDoc(doc(db, 'users', uid), { departmentId });

/**
 * First sign-in: the person picks who they are. Picking a name that came from Trello
 * moves that name's tasks to them.
 */
export async function chooseName(me: string, name: string, placeholderId?: string) {
  let departmentId: string | null = null;
  if (placeholderId) {
    const ph = await getDoc(doc(db, 'users', placeholderId));
    departmentId = (ph.data()?.departmentId as string | undefined) ?? null;
    await updateDoc(doc(db, 'users', placeholderId), { claimedBy: me });
    const boards = await getDocs(collection(db, 'boards'));
    for (const b of boards.docs) {
      const cards = await getDocs(query(collection(db, 'boards', b.id, 'cards'), where('memberIds', 'array-contains', placeholderId)));
      const batch = writeBatch(db);
      cards.docs.forEach((c) => {
        const ids = (c.data().memberIds as string[]).map((x) => (x === placeholderId ? me : x));
        batch.update(c.ref, { memberIds: [...new Set(ids)] });
      });
      const members = b.data().memberIds as string[];
      if (members.includes(placeholderId))
        batch.update(b.ref, { memberIds: [...new Set(members.map((x) => (x === placeholderId ? me : x)))] });
      await batch.commit();
    }
  }
  await updateDoc(doc(db, 'users', me), { displayName: name.trim(), nameChosen: true, ...(departmentId ? { departmentId } : {}) });
}

/* ---------------- boards ---------------- */

const defaultLabels = (): Label[] =>
  brand.labelColors.slice(0, 6).map((color) => ({ id: uid(), name: '', color }));

export async function createBoard(title: string, color: string, ownerId: string) {
  const r = await addDoc(collection(db, 'boards'), {
    title,
    color,
    ownerId,
    memberIds: [ownerId],
    labels: defaultLabels(),
    createdAt: serverTimestamp(),
  });
  return r.id;
}

export const updateBoard = (boardId: string, data: Partial<Omit<Board, 'id'>>) =>
  updateDoc(doc(db, 'boards', boardId), data);

export const addBoardMember = (boardId: string, userId: string) =>
  updateDoc(doc(db, 'boards', boardId), { memberIds: arrayUnion(userId) });

export const removeBoardMember = (boardId: string, userId: string) =>
  updateDoc(doc(db, 'boards', boardId), { memberIds: arrayRemove(userId) });

export async function deleteBoard(boardId: string) {
  const cards = await getDocs(collection(db, 'boards', boardId, 'cards'));
  for (const c of cards.docs) await deleteCard(boardId, { id: c.id, ...c.data() } as Card);
  const lists = await getDocs(collection(db, 'boards', boardId, 'lists'));
  const b = writeBatch(db);
  lists.docs.forEach((l) => b.delete(l.ref));
  b.delete(doc(db, 'boards', boardId));
  await b.commit();
}

/* ---------------- lists ---------------- */

export const createList = (boardId: string, title: string, pos: number) =>
  addDoc(collection(db, 'boards', boardId, 'lists'), { title, pos, archived: false });

export const updateList = (boardId: string, listId: string, data: Partial<Omit<List, 'id'>>) =>
  updateDoc(doc(db, 'boards', boardId, 'lists', listId), data);

export async function deleteList(boardId: string, listId: string, cards: Card[]) {
  for (const c of cards.filter((c) => c.listId === listId)) await deleteCard(boardId, c);
  await deleteDoc(doc(db, 'boards', boardId, 'lists', listId));
}

/* ---------------- cards ---------------- */

export const createCard = (boardId: string, listId: string, title: string, pos: number, createdBy: string) =>
  addDoc(collection(db, 'boards', boardId, 'cards'), {
    listId,
    title,
    description: '',
    pos,
    labelIds: [],
    memberIds: [],
    dueDate: null,
    dueComplete: false,
    checklists: [],
    attachments: [],
    commentCount: 0,
    coverColor: null,
    archived: false,
    createdBy,
    createdAt: serverTimestamp(),
  });

export const updateCard = (boardId: string, cardId: string, data: Partial<Omit<Card, 'id'>>) =>
  updateDoc(doc(db, 'boards', boardId, 'cards', cardId), data);

/** Make the next copy of a recurring card (once, even if several phones try at the same time). */
export async function rollRepeat(boardId: string, cardId: string) {
  const ref_ = doc(db, 'boards', boardId, 'cards', cardId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref_);
    if (!snap.exists()) return;
    const cur = { id: cardId, ...snap.data() } as Card;
    const rule = cur.repeat;
    const now = today();
    if (!rule?.next || cur.archived || rule.next > now) return;
    // if the app was closed for a while, make only the latest copy (no pile of old ones)
    let day = rule.next;
    while (advance(day, rule) <= now) day = advance(day, rule);
    const copy = copyFor(cur, day, rule);
    const cref = doc(db, 'boards', boardId, 'cards', copy.id);
    const exists = (await tx.get(cref)).exists();
    if (!exists) tx.set(cref, { ...copy.data, createdAt: serverTimestamp() });
    tx.update(ref_, { repeat: null });
  });
}

/** Add/remove an id in one of the card's array fields without overwriting concurrent edits. */
export const toggleCardArray = (boardId: string, cardId: string, field: 'labelIds' | 'memberIds', id: string, on: boolean) =>
  updateDoc(doc(db, 'boards', boardId, 'cards', cardId), { [field]: on ? arrayUnion(id) : arrayRemove(id) });

export async function deleteCard(boardId: string, card: Card) {
  await Promise.all(
    (card.attachments || []).map((a) => deleteObject(ref(storage, a.path)).catch(() => undefined)),
  );
  const comments = await getDocs(collection(db, 'boards', boardId, 'cards', card.id, 'comments'));
  const b = writeBatch(db);
  comments.docs.forEach((c) => b.delete(c.ref));
  b.delete(doc(db, 'boards', boardId, 'cards', card.id));
  await b.commit();
}

/* ---------------- comments ---------------- */

export async function addComment(
  boardId: string,
  cardId: string,
  text: string,
  author: { uid: string; displayName: string | null; photoURL: string | null },
) {
  await addDoc(collection(db, 'boards', boardId, 'cards', cardId, 'comments'), {
    text,
    authorId: author.uid,
    authorName: author.displayName || '',
    authorPhoto: author.photoURL || null,
    createdAt: serverTimestamp(),
  });
  await updateDoc(doc(db, 'boards', boardId, 'cards', cardId), { commentCount: increment(1) });
}

export async function deleteComment(boardId: string, cardId: string, commentId: string) {
  await deleteDoc(doc(db, 'boards', boardId, 'cards', cardId, 'comments', commentId));
  await updateDoc(doc(db, 'boards', boardId, 'cards', cardId), { commentCount: increment(-1) });
}

/* ---------------- attachments ---------------- */

export const MAX_UPLOAD_MB = 20;

export function uploadAttachment(
  boardId: string,
  card: Card,
  file: File,
  userId: string,
  onProgress: (pct: number) => void,
) {
  const id = uid();
  const safeName = file.name.replace(/[^\p{L}\p{N}._-]+/gu, '_');
  const path = `boards/${boardId}/cards/${card.id}/${id}-${safeName}`;
  const task = uploadBytesResumable(ref(storage, path), file, { contentType: file.type });
  return new Promise<void>((resolve, reject) => {
    task.on(
      'state_changed',
      (s) => onProgress(Math.round((s.bytesTransferred / s.totalBytes) * 100)),
      reject,
      async () => {
        const url = await getDownloadURL(task.snapshot.ref);
        const att: Attachment = {
          id,
          name: file.name,
          url,
          path,
          contentType: file.type,
          size: file.size,
          uploadedBy: userId,
          uploadedAt: Date.now(),
        };
        await updateDoc(doc(db, 'boards', boardId, 'cards', card.id), { attachments: arrayUnion(att) });
        resolve();
      },
    );
  });
}

export async function removeAttachment(boardId: string, card: Card, att: Attachment) {
  await deleteObject(ref(storage, att.path)).catch(() => undefined);
  await updateCard(boardId, card.id, { attachments: card.attachments.filter((a) => a.id !== att.id) });
}

/* ---------------- Trello import ---------------- */

const norm = (s: string) => s.trim().toLowerCase();

/**
 * Match Trello members to people in the app (by name or email). Names nobody matches
 * become "placeholder" people that can be assigned now and claimed on first sign-in.
 */
export function matchTrelloMembers(board: ImportedBoard, users: Record<string, AppUser>) {
  const map: Record<string, string> = {};
  for (const m of board.members) {
    const ph = users['trello_' + m.id];
    if (ph) {
      map[m.id] = ph.claimedBy || ph.uid;
      continue;
    }
    const u = Object.values(users).find(
      (u) =>
        !u.placeholder &&
        (norm(u.displayName) === norm(m.fullName) ||
          norm(u.email.split('@')[0]) === norm(m.username) ||
          norm(u.displayName) === norm(m.username)),
    );
    map[m.id] = u ? u.uid : 'trello_' + m.id;
  }
  return map;
}

export async function importTrelloBoard(board: ImportedBoard, ownerId: string, users: Record<string, AppUser>) {
  const memberMap = matchTrelloMembers(board, users);
  // Create the placeholder people first
  const newPeople = board.members.filter((m) => memberMap[m.id] === 'trello_' + m.id && !users['trello_' + m.id]);
  for (let i = 0; i < newPeople.length; i += 400) {
    const b = writeBatch(db);
    newPeople.slice(i, i + 400).forEach((m) =>
      b.set(doc(db, 'users', 'trello_' + m.id), {
        uid: 'trello_' + m.id,
        displayName: m.fullName,
        email: '',
        photoURL: null,
        placeholder: true,
      }),
    );
    await b.commit();
  }
  const boardRef = doc(collection(db, 'boards'));
  // Rules require a new board to start with only its owner as member.
  await writeBatch(db)
    .set(boardRef, {
      title: board.title,
      color: board.color,
      ownerId,
      memberIds: [ownerId],
      labels: board.labels,
      createdAt: serverTimestamp(),
    })
    .commit();
  const extraMembers = [...new Set(Object.values(memberMap))].filter((id) => id !== ownerId && !id.startsWith('trello_'));

  const ops: ((b: ReturnType<typeof writeBatch>) => void)[] = [];
  if (extraMembers.length) ops.push((b) => b.update(boardRef, { memberIds: arrayUnion(...extraMembers) }));
  const listIdMap: Record<string, string> = {};
  for (const l of board.lists) {
    const r = doc(collection(db, 'boards', boardRef.id, 'lists'));
    listIdMap[l.id] = r.id;
    ops.push((b) => b.set(r, { title: l.title, pos: l.pos, archived: false }));
  }
  const commentsByCard: Record<string, ImportedBoard['comments']> = {};
  board.comments.forEach((c) => (commentsByCard[c.cardTrelloId] ??= []).push(c));
  for (const c of board.cards) {
    const r = doc(collection(db, 'boards', boardRef.id, 'cards'));
    const comments = commentsByCard[c.trelloId] ?? [];
    ops.push((b) =>
      b.set(r, {
        listId: listIdMap[c.listId],
        title: c.title,
        description: c.description,
        pos: c.pos,
        labelIds: c.labelIds,
        memberIds: [...new Set(c.trelloMemberIds.map((id) => memberMap[id]).filter(Boolean))],
        dueDate: c.dueDate,
        dueComplete: c.dueComplete,
        checklists: c.checklists,
        attachments: [],
        commentCount: comments.length,
        coverColor: c.coverColor,
        archived: false,
        createdBy: ownerId,
        createdAt: serverTimestamp(),
      }),
    );
    for (const cm of comments) {
      const cr = doc(collection(db, 'boards', boardRef.id, 'cards', r.id, 'comments'));
      ops.push((b) =>
        b.set(cr, {
          text: cm.text,
          authorId: 'trello',
          authorName: cm.authorName,
          authorPhoto: null,
          createdAt: Timestamp.fromMillis(cm.createdAt),
        }),
      );
    }
  }
  for (let i = 0; i < ops.length; i += 400) {
    const b = writeBatch(db);
    ops.slice(i, i + 400).forEach((op) => op(b));
    await b.commit();
  }
  return boardRef.id;
}

/* ---------------- cross-board cards ---------------- */

/** Live cards of several boards at once (for "My tasks", team and reminders). */
export function useAllCards(boardIds: string[]) {
  const [byBoard, setByBoard] = useState<Record<string, BoardCard[]>>({});
  const key = [...boardIds].sort().join(',');
  useEffect(() => {
    const ids = key ? key.split(',') : [];
    const unsubs = ids.map((bid) =>
      onSnapshot(
        collection(db, 'boards', bid, 'cards'),
        (s) =>
          setByBoard((prev) => ({
            ...prev,
            [bid]: s.docs.map((d) => ({ id: d.id, boardId: bid, ...d.data() }) as BoardCard).filter((c) => !c.archived),
          })),
        () => undefined,
      ),
    );
    setByBoard((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => ids.includes(k))));
    return () => unsubs.forEach((u) => u());
  }, [key]);
  return useMemo(() => Object.values(byBoard).flat(), [byBoard]);
}

/** Lists of several boards (to show a card's list name and detect "done" lists). */
export function useAllLists(boardIds: string[]) {
  const [byBoard, setByBoard] = useState<Record<string, (List & { boardId: string })[]>>({});
  const key = [...boardIds].sort().join(',');
  useEffect(() => {
    const ids = key ? key.split(',') : [];
    const unsubs = ids.map((bid) =>
      onSnapshot(
        collection(db, 'boards', bid, 'lists'),
        (s) => setByBoard((prev) => ({ ...prev, [bid]: s.docs.map((d) => ({ id: d.id, boardId: bid, ...d.data() }) as List & { boardId: string }) })),
        () => undefined,
      ),
    );
    return () => unsubs.forEach((u) => u());
  }, [key]);
  return useMemo(() => Object.fromEntries(Object.values(byBoard).flat().map((l) => [l.id, l])), [byBoard]);
}

/* ---------------- notifications ---------------- */

export function useNotifications(userId: string | undefined) {
  const [items, setItems] = useState<AppNotification[]>([]);
  useEffect(() => {
    if (!userId) return;
    return onSnapshot(
      query(collection(db, 'users', userId, 'notifications'), orderBy('createdAt', 'desc'), limit(100)),
      (s) => setItems(s.docs.map((d) => ({ id: d.id, ...d.data() }) as AppNotification)),
      () => setItems([]),
    );
  }, [userId]);
  return items;
}

export async function sendNotification(toUid: string, n: Omit<AppNotification, 'id' | 'read' | 'createdAt'>) {
  const clip = (s: string, k: number) => (s.length > k ? s.slice(0, k - 1) + '…' : s);
  pushToTeammate(toUid, {
    title: n.type === 'assigned' ? `${n.fromName} שייך/ה אותך למשימה` : `${n.fromName} הגיב/ה במשימה`,
    body: n.type === 'comment' && n.text ? `${clip(n.cardTitle, 60)}: ${clip(n.text, 120)}` : clip(n.cardTitle, 160),
    url: `/b/${n.boardId}/c/${n.cardId}`,
    tag: `card-${n.cardId}`,
  });
  await addDoc(collection(db, 'users', toUid, 'notifications'), { ...n, read: false, createdAt: Date.now() }).catch(
    (e) => console.warn('notification failed', e),
  );
}

/** A reminder (late / due soon) as a regular notification, made once per task and due date, so it can be read or unread like the rest. */
export async function ensureReminder(userId: string, card: { boardId: string; id: string; title: string; dueDate: number | null }, boardTitle: string) {
  if (!card.dueDate) return;
  const ref = doc(db, 'users', userId, 'notifications', `rem_${card.boardId}_${card.id}_${card.dueDate}`);
  await runTransaction(db, async (tx) => {
    if ((await tx.get(ref)).exists()) return;
    tx.set(ref, {
      type: 'reminder', boardId: card.boardId, cardId: card.id, cardTitle: card.title.slice(0, 200), boardTitle,
      fromName: '', dueDate: card.dueDate, read: false, createdAt: Date.now(),
    });
  });
}

export async function markNotificationsRead(userId: string, ids: string[], read = true) {
  for (let i = 0; i < ids.length; i += 400) {
    const b = writeBatch(db);
    ids.slice(i, i + 400).forEach((id) => b.update(doc(db, 'users', userId, 'notifications', id), { read }));
    await b.commit();
  }
}
