/**
 * In-memory stand-in for Firestore, used only by the demo build.
 * Saves to localStorage (when allowed) so the demo survives a reload in the same browser.
 */
import type { AppUser, Board, Card, Comment, List } from '../types';
import { seed } from './seed';

export interface DB {
  users: Record<string, AppUser>;
  boards: Record<string, Board>;
  lists: Record<string, List & { boardId: string }>;
  cards: Record<string, Card & { boardId: string }>;
  comments: Record<string, Comment & { cardId: string }>;
}

const KEY = 'hanit-demo-v1';

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* storage blocked */
  }
  return seed();
}

export const db: DB = load();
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
