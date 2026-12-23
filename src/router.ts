import { useEffect, useState } from 'react';

/**
 * Tiny router: "/" = main board, "/boards", "/my", "/team", "/notifications", "/settings", "/profile", "/overview", "/archive",
 * "/b/<id>" = board, "/b/<id>/c/<cardId>" = open card.
 * Uses the URL hash normally; the demo build keeps the route in memory instead.
 */
export type Page = 'home' | 'board' | 'boards' | 'my' | 'team' | 'activity' | 'notifications' | 'settings' | 'profile' | 'overview' | 'archive';

const MEMORY = import.meta.env.VITE_DEMO === 'true';
let memoryPath = '/';
const EVENT = 'app-route';

const current = () => (MEMORY ? memoryPath : window.location.hash.replace(/^#/, ''));

export function useRoute() {
  const [path, setPath] = useState(current);
  useEffect(() => {
    const on = () => setPath(current());
    window.addEventListener(MEMORY ? EVENT : 'hashchange', on);
    return () => window.removeEventListener(MEMORY ? EVENT : 'hashchange', on);
  }, []);
  const parts = path.split('/').filter(Boolean);
  const page = (parts[0] === 'b' ? 'board' : parts[0] || 'home') as Page;
  return {
    page,
    boardId: parts[0] === 'b' ? parts[1] : undefined,
    cardId: parts[0] === 'b' && parts[2] === 'c' ? parts[3] : undefined,
    /** "/archive/<boardId>", "/my/<uid>" (one teammate's tasks) */
    param: parts[0] !== 'b' ? parts[1] : undefined,
  };
}

// Where to go back to when a card that was opened from another screen
// (My tasks, Notifications, Activity) is closed.
let returnTo: string | null = null;

export const go = (path: string, back = false) => {
  if (!/\/c\//.test(path)) returnTo = null;
  if (!back) {
    trail.push(current() || '/');
    if (trail.length > 30) trail.shift();
  }
  if (MEMORY) {
    memoryPath = path;
    window.dispatchEvent(new Event(EVENT));
  } else window.location.hash = path;
};

/** The "back" arrow on inner pages: the screen you came from, else the main board. */
export const goBack = () => {
  const here = current();
  let to = trail.pop();
  while (to !== undefined && to === here) to = trail.pop();
  go(to ?? '/', true);
};
const trail: string[] = [];

/** Open a card, remembering the current screen so closing it comes back here. */
export const openCard = (boardId: string, cardId: string) => {
  const here = current() || '/';
  const fromBoard = here === `/b/${boardId}` || here.startsWith(`/b/${boardId}/`);
  go(`/b/${boardId}/c/${cardId}`);
  returnTo = fromBoard ? null : here;
};

/** Close the open card: back to the screen it was opened from, or to its board. */
export const closeCard = (boardId: string) => {
  const back = returnTo;
  go(back ?? `/b/${boardId}`);
};
