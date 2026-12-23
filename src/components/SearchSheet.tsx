import { useMemo, useState } from 'react';
import Modal from './Modal';
import Icon from './Icon';
import { useI18n } from '../i18n';
import { useWs } from '../hooks';
import { openCard } from '../router';

/** "Search cards": title, description, label or teammate, on every board. */
export default function SearchSheet({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const ws = useWs();
  const [q, setQ] = useState('');
  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    return ws.cards
      .filter((c) => {
        if (!term) return true;
        const board = ws.boardById[c.boardId];
        const labels = (board?.labels ?? []).filter((l) => c.labelIds?.includes(l.id)).map((l) => l.name);
        const people = (c.memberIds ?? []).map((id) => ws.users[id]?.displayName ?? '');
        return [c.title, c.description, ...labels, ...people].join(' ').toLowerCase().includes(term);
      })
      .sort((a, b) => Number(!!a.completed) - Number(!!b.completed))
      .slice(0, 60);
  }, [q, ws.cards, ws.boardById, ws.users]);
  return (
    <Modal onClose={onClose} title={t.searchCards}>
      <input
        autoFocus
        type="search"
        autoComplete="off"
        placeholder={t.searchPlaceholder}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div className="entries">
        {results.map((c) => (
          <button
            type="button"
            key={c.boardId + c.id}
            className="entry"
            onClick={() => {
              onClose();
              openCard(c.boardId, c.id);
            }}
          >
            <Icon name={c.completed ? 'check' : 'tasks'} />
            <div>
              <span dir="auto">{c.title}</span>
              <br />
              <small>{ws.lists[c.listId]?.title ?? ''}</small>
            </div>
          </button>
        ))}
        {results.length === 0 && <p>{t.noResults}</p>}
      </div>
    </Modal>
  );
}
