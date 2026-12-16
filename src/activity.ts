/**
 * Activity feed: who did what, and when (created, marked done, deleted, moved, archived,
 * commented, assigned, due date). Kept in the top-level "activity" collection.
 */
import { useEffect, useState } from 'react';
import { addDoc, collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from './firebase';

export type ActivityType =
  | 'created'
  | 'completed'
  | 'uncompleted'
  | 'deleted'
  | 'moved'
  | 'archived'
  | 'restored'
  | 'commented'
  | 'assigned'
  | 'unassigned'
  | 'due';

export interface Activity {
  id: string;
  type: ActivityType;
  boardId: string;
  cardId: string;
  cardTitle: string;
  actorId: string;
  actorName: string;
  createdAt: number;
  fromList?: string;
  toList?: string;
  targetName?: string;
  text?: string;
  dueDate?: number | null;
}

let actor = { id: '', name: '' };
/** Set once the person is known (see hooks.ts). */
export const setActor = (id: string, name: string) => (actor = { id, name });

type Extra = Partial<Pick<Activity, 'fromList' | 'toList' | 'targetName' | 'text' | 'dueDate'>>;

export function logActivity(type: ActivityType, card: { boardId: string; id: string; title: string }, extra: Extra = {}) {
  if (!actor.id) return;
  const clean = Object.fromEntries(Object.entries(extra).filter(([, v]) => v !== undefined));
  addDoc(collection(db, 'activity'), {
    type,
    boardId: card.boardId,
    cardId: card.id,
    cardTitle: (card.title || '').slice(0, 200),
    actorId: actor.id,
    actorName: actor.name,
    createdAt: Date.now(),
    ...clean,
  }).catch((e) => console.warn('activity log failed', e));
}

export function useActivity(max = 300) {
  const [items, setItems] = useState<Activity[] | null>(null);
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, 'activity'), orderBy('createdAt', 'desc'), limit(max)),
        (s) => setItems(s.docs.map((d) => ({ id: d.id, ...d.data() }) as Activity)),
        () => setItems([]),
      ),
    [max],
  );
  return items;
}
