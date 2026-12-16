import { useEffect, useState } from 'react';

/** Tiny hash router: "#/" = boards list, "#/b/<id>" = board, "#/b/<id>/c/<cardId>" = open card. */
export function useRoute() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const on = () => setHash(window.location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  return {
    boardId: parts[0] === 'b' ? parts[1] : undefined,
    cardId: parts[0] === 'b' && parts[2] === 'c' ? parts[3] : undefined,
  };
}

export const go = (path: string) => {
  window.location.hash = path;
};
