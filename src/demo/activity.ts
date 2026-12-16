// Demo build: activity kept in memory.
import { useEffect, useState } from 'react';
import type { Activity, ActivityType } from '../activity';
export type { Activity, ActivityType } from '../activity';

let actor = { id: '', name: '' };
export const setActor = (id: string, name: string) => (actor = { id, name });
const items: Activity[] = [];
const subs = new Set<() => void>();

export function logActivity(type: ActivityType, card: { boardId: string; id: string; title: string }, extra: Partial<Activity> = {}) {
  if (!actor.id) return;
  items.unshift({ id: Math.random().toString(36).slice(2), type, boardId: card.boardId, cardId: card.id, cardTitle: card.title, actorId: actor.id, actorName: actor.name, createdAt: Date.now(), ...extra });
  subs.forEach((f) => f());
}

export function useActivity(_max = 300) {
  const [, setN] = useState(0);
  useEffect(() => {
    const f = () => setN((n) => n + 1);
    subs.add(f);
    return () => void subs.delete(f);
  }, []);
  return [...items];
}
