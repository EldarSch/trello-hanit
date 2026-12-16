import type { List } from '../types';
import { deleteCard, updateCard, useArchivedCards } from '../data';
import { formatDate, useI18n } from '../i18n';
import { ask } from '../dialogs';
import Modal from './Modal';
import Icon from './Icon';
import { logActivity } from '../activity';

/** The board's archive: cards moved there can go back to the board or be deleted forever. */
export default function ArchiveModal({ boardId, lists, onClose }: { boardId: string; lists: List[]; onClose: () => void }) {
  const { t, lang } = useI18n();
  const cards = useArchivedCards(boardId);
  const listName = (id: string) => lists.find((l) => l.id === id)?.title;
  return (
    <Modal onClose={onClose}>
      <div className="archive-modal">
        <h2 className="modal-title">
          <Icon name="archive" size={22} /> {t.archiveTitle}
          {cards.length > 0 && <span className="pill">{cards.length}</span>}
        </h2>
        {cards.length === 0 ? (
          <p className="muted">{t.archiveEmpty}</p>
        ) : (
          <ul className="archive-list">
            {cards.map((c) => (
              <li key={c.id} className="archive-item">
                <div className="archive-info">
                  <div className="archive-title" dir="auto">
                    {c.title}
                  </div>
                  <div className="muted small">
                    {listName(c.listId) ? `${t.inList} ${listName(c.listId)}` : ''}
                    {c.archivedAt ? ` · ${formatDate(c.archivedAt, lang)}` : ''}
                  </div>
                </div>
                <div className="archive-actions">
                  <button
                    className="btn small"
                    onClick={() => {
                      updateCard(boardId, c.id, { archived: false });
                      logActivity('restored', { boardId, ...c });
                    }}
                    disabled={!listName(c.listId)}
                  >
                    {t.restore}
                  </button>
                  <button
                    className="icon-btn danger"
                    aria-label={t.deleteForever}
                    title={t.deleteForever}
                    onClick={() => {
                      if (!ask(t.confirmDeleteForever)) return;
                      deleteCard(boardId, c);
                      logActivity('deleted', { boardId, ...c });
                    }}
                  >
                    <Icon name="trash" size={18} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
