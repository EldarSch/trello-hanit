import { useState } from 'react';
import { useI18n } from '../i18n';
import { useWs } from '../hooks';
import { moveCard } from '../cardActions';
import type { BoardCard, List } from '../types';
import Modal from './Modal';
import Icon from './Icon';

/** "Move card": pick another list on the same board. */
export default function MoveSheet({ card, onClose }: { card: BoardCard; onClose: () => void }) {
  const { t } = useI18n();
  const { lists, cards } = useWs();
  const options = Object.values(lists as Record<string, List & { boardId?: string }>)
    .filter((l) => l.boardId === card.boardId && !l.archived)
    .sort((a, b) => a.pos - b.pos);
  const [to, setTo] = useState(card.listId);
  return (
    <Modal onClose={onClose} title={t.moveCard}>
      <form
        className="content-form"
        onSubmit={(e) => {
          e.preventDefault();
          const target = options.find((l) => l.id === to);
          if (target) moveCard(card, target, cards, lists, t);
          onClose();
        }}
      >
        <h3 dir="auto">{card.title}</h3>
        <label>
          {t.list}
          <select value={to} onChange={(e) => setTo(e.target.value)}>
            {options.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="primary">
          <Icon name="check" />
          {t.move}
        </button>
      </form>
    </Modal>
  );
}
