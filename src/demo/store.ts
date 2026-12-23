/**
 * In-memory stand-in for Firestore, used only by the demo build.
 * Saves to localStorage (when allowed) so the demo survives a reload in the same browser.
 */
import type { AppNotification, AppUser, Board, Card, Comment, List, TeamConfig } from '../types';
import { seed as baseSeed } from './seed';
import { isTrelloExport, parseTrello } from '../trelloImport';

// Optional real board for a private demo: src/demo/import.local.json (a Trello export; git-ignored).
const local = Object.values(import.meta.glob('./*.local.json', { eager: true, import: 'default' }))[0];

function seed(): DB {
  const d = baseSeed();
  if (isTrelloExport(local)) {
    // Show the imported board plus one personal sample board.
    for (const k of ['b1', 'b2']) delete d.boards[k];
    for (const t of ['lists', 'cards'] as const)
      for (const [id, v] of Object.entries(d[t])) if (!d.boards[v.boardId]) delete d[t][id];
    d.comments = {};
    for (const id of Object.keys(d.users)) if (id !== 'me') delete d.users[id];
    importInto(d, parseTrello(local), 'me');
  }
  sampleNotifications(d);
  return d;
}
let importInto: (d: DB, b: ReturnType<typeof parseTrello>, owner: string) => void = () => {};
export const setImporter = (fn: typeof importInto) => (importInto = fn);

export interface DB {
  users: Record<string, AppUser>;
  boards: Record<string, Board>;
  lists: Record<string, List & { boardId: string }>;
  cards: Record<string, Card & { boardId: string }>;
  comments: Record<string, Comment & { cardId: string }>;
  notifications?: Record<string, AppNotification & { toUid: string }>;
  config?: TeamConfig;
}

const KEY = local ? 'hanit-demo-trello-v19' : 'hanit-demo-v19';

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* storage blocked */
  }
  return seed();
}

export const db: DB = { users: {}, boards: {}, lists: {}, cards: {}, comments: {} };
let loaded = false;
/** Called once the importer is wired up (avoids a circular import with data.ts). */
export function init() {
  if (loaded) return;
  loaded = true;
  Object.assign(db, load());
}
const listeners = new Set<() => void>();

export function commit() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    /* storage blocked: keep in memory */
  }
  listeners.forEach((l) => l());
}

export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function resetDemo() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  Object.assign(db, seed());
  commit();
}

/** Mimics a Firestore Timestamp (only what the UI uses). */
export const ts = (ms: number) => ({ toMillis: () => ms }) as unknown as Board['createdAt'];
/** After JSON round-trip, timestamps become plain objects: rebuild them. */
export const revive = <T extends { createdAt?: unknown }>(o: T): T => {
  const c = o.createdAt as { ms?: number; toMillis?: () => number } | undefined;
  if (c && typeof c.toMillis !== 'function') return { ...o, createdAt: ts(c.ms ?? Date.now()) };
  return o;
};

/** A few notifications so the demo's bell isn't empty. */
function sampleNotifications(d: DB) {
  const now = Date.now();
  const mine = Object.values(d.cards).filter((c) => c.memberIds?.includes('me'));
  const others = Object.values(d.users).filter((u) => u.uid !== 'me');
  const notes: NonNullable<DB['notifications']> = {};
  mine.slice(0, 3).forEach((c, i) => {
    const from = others[i % Math.max(others.length, 1)];
    const board = d.boards[c.boardId];
    if (!from || !board) return;
    const id = 'n' + i;
    notes[id] = {
      id, toUid: 'me', type: i === 1 ? 'comment' : 'assigned', boardId: c.boardId, cardId: c.id, cardTitle: c.title,
      boardTitle: board.title, fromName: from.displayName, text: i === 1 ? 'עדכנתי את הסטטוס, תעבור כשיש לך דקה' : undefined,
      createdAt: now - (i + 1) * 47 * 60 * 1000, read: i === 2,
    };
  });
  d.notifications = notes;
}
