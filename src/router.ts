import { useEffect, useState } from 'react';

/**
 * Tiny router: "/" = main board, "/boards", "/my", "/team", "/notifications", "/settings",
 * "/b/<id>" = board, "/b/<id>/c/<cardId>" = open card.
 * Uses the URL hash normally; the demo build keeps the route in memory instead.
 */
export type Page = 'home' | 'board' | 'boards' | 'my' | 'team' | 'activity' | 'notifications' | 'settings';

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
  };
}

export const go = (path: string) => {
  if (MEMORY) {
    memoryPath = path;
    window.dispatchEvent(new Event(EVENT));
  } else window.location.hash = path;
};
