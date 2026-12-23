import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './auth';
import { brand } from './brand';
import { refreshPush, syncReminders } from './push';
import { setActor } from './activity';
import { ensureReminder, ensureTeamConfig, rollRepeat, useAllCards, useAllLists, useBoards, useNotifications, useTeamConfig, useUsers } from './data';
import type { Board, BoardCard } from './types';
import { dueRepeats } from './repeat';

export const isDoneList = (title?: string) =>
  !!title && brand.doneListWords.some((w) => title.toLowerCase().includes(w.toLowerCase()));

const MAIN_KEY = 'mainBoardId';
const readMain = () => {
  try {
    return localStorage.getItem(MAIN_KEY);
  } catch {
    return null;
  }
};

/** The board the "Main board" tab opens: the one starred by the user, else the newest. */
export function useMainBoard(boards: Board[] | null) {
  const [mainId, setMainId] = useState<string | null>(readMain);
  useEffect(() => {
    const on = () => setMainId(readMain());
    window.addEventListener('main-board', on);
    return () => window.removeEventListener('main-board', on);
  }, []);
  const main = boards?.find((b) => b.id === mainId) ?? boards?.[0] ?? null;
  return main;
}

export function setMainBoard(id: string) {
  try {
    localStorage.setItem(MAIN_KEY, id);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event('main-board'));
}

export type DueGroup = 'overdue' | 'soon' | 'later' | 'none' | 'done';

export function dueGroup(c: BoardCard, listTitle?: string): DueGroup {
  if (c.completed || c.dueComplete || isDoneList(listTitle)) return 'done';
  if (!c.dueDate) return 'none';
  const diff = c.dueDate - Date.now();
  if (diff < 0) return 'overdue';
  if (diff < 24 * 3600 * 1000) return 'soon';
  return 'later';
}

/** Everything the sidebar, "My tasks", team and notification pages share. */
export function useWorkspace() {
  const { user } = useAuth();
  const boards = useBoards(user?.uid);
  const boardIds = useMemo(() => (boards ?? []).map((b) => b.id), [boards]);
  const cards = useAllCards(boardIds);
  const cardsRef = useRef(cards);
  cardsRef.current = cards;
  const lists = useAllLists(boardIds);
  const notifications = useNotifications(user?.uid);
  const users = useUsers();
  const team = useTeamConfig();
  const me = user ? users[user.uid] : undefined;
  const isAdmin = !!user && team.admins.includes(user.uid);
  /** The name the person picked (falls back to their Google name) */
  const myName = me?.displayName || user?.displayName || user?.email || '';
  const uid = user?.uid;
  if (uid) setActor(uid, myName);
  useEffect(() => {
    if (uid && team.missing) ensureTeamConfig(uid).catch(() => undefined);
  }, [uid, team.missing]);
  useEffect(() => {
    if (uid) refreshPush();
  }, [uid]);
  // keep the push server's list of due dates up to date (quietly, after edits settle)
  useEffect(() => {
    if (!uid || !cards.length) return;
    const t = window.setTimeout(() => syncReminders(cards), 4000);
    return () => clearTimeout(t);
  }, [uid, cards]);
  // Recurring tasks: make today's copies (checked when cards change and every minute)
  useEffect(() => {
    if (!uid) return;
    const busy = new Set<string>();
    const run = () =>
      dueRepeats(cardsRef.current).forEach((c) => {
        const k = c.boardId + '/' + c.id;
        if (busy.has(k)) return;
        busy.add(k);
        rollRepeat(c.boardId, c.id)
          .catch((e) => console.warn('repeat failed', e))
          .finally(() => setTimeout(() => busy.delete(k), 5000));
      });
    run();
    const h = window.setInterval(run, 60000);
    window.addEventListener('focus', run);
    return () => {
      clearInterval(h);
      window.removeEventListener('focus', run);
    };
  }, [uid, cards]);
  // Departments switched off: behave as if there are none (data stays in place)
  const deptById = useMemo(
    () => (brand.features.departments ? Object.fromEntries(team.departments.map((d) => [d.id, d])) : {}),
    [team.departments],
  );
  const boardById = useMemo(() => Object.fromEntries((boards ?? []).map((b) => [b.id, b])), [boards]);
  const myCards = useMemo(() => cards.filter((c) => user && c.memberIds?.includes(user.uid)), [cards, user]);
  const reminders = useMemo(
    () =>
      myCards
        .filter((c) => {
          const g = dueGroup(c, lists[c.listId]?.title);
          return g === 'overdue' || g === 'soon';
        })
        .sort((a, b) => (a.dueDate ?? 0) - (b.dueDate ?? 0)),
    [myCards, lists],
  );
  // Late / due-soon tasks become regular notifications (read / unread like the rest)
  const made = useRef(new Set<string>());
  useEffect(() => {
    if (!uid) return;
    const have = new Set(notifications.map((n) => n.id));
    reminders.forEach((c) => {
      const id = `rem_${c.boardId}_${c.id}_${c.dueDate}`;
      if (have.has(id) || made.current.has(id)) return;
      made.current.add(id);
      ensureReminder(uid, c, boardById[c.boardId]?.title ?? '').catch((e) => console.warn('reminder failed', e));
    });
  }, [uid, reminders, notifications, boardById]);
  const unread = notifications.filter((n) => !n.read).length;
  return {
    user, boards, boardById, cards, lists, myCards, notifications, reminders, badge: unread,
    users, team, me, isAdmin, myName, deptById,
  };
}

export type Workspace = ReturnType<typeof useWorkspace>;
export const WorkspaceCtx = createContext<Workspace | null>(null);
export const useWs = () => useContext(WorkspaceCtx)!;
