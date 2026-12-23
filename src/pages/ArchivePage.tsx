import { useState } from 'react';
import { deleteCard, updateCard, useArchivedCards, useLists } from '../data';
import { formatDate, useI18n } from '../i18n';
import { useWs } from '../hooks';
import { ask } from '../dialogs';
import { logActivity } from '../activity';
import { offerUndo } from '../undo';
import Icon from '../components/Icon';
import PageFrame, { BadgeIcon, Empty, LocalSearch, Num } from '../components/PageFrame';

/** A board's archive (was a window, now a page like the design): search, put back, or delete forever. */
export default function ArchivePage({ boardId }: { boardId: string }) {
  const { t, lang } = useI18n();
  const { boardById, users } = useWs();
  const board = boardById[boardId];
  const cards = useArchivedCards(boardId);
  const lists = useLists(boardId);
  const [q, setQ] = useState('');
  const listName = (id: string) => lists.find((l) => l.id === id)?.title;
  const query = q.trim().toLowerCase();
  const shown = [...cards]
    .sort((a, b) => (b.archivedAt ?? 0) - (a.archivedAt ?? 0))
    .filter(
      (c) =>
        !query ||
        [
          c.title,
          c.description,
          listName(c.listId),
          ...(board?.labels ?? []).filter((l) => c.labelIds?.includes(l.id)).map((l) => l.name),
          ...(c.memberIds ?? []).map((id) => users[id]?.displayName),
        ]
          .join(' ')
          .toLowerCase()
          .includes(query),
    );

  return (
    <PageFrame
      name="archive"
      back
      title={
        <>
          {t.archiveTitle} {cards.length > 0 && <Num n={cards.length} />}
        </>
      }
    >
      {board && <p className="note">{board.title}</p>}
      <LocalSearch value={q} onChange={setQ} label={t.searchArchive} />
      {shown.length ? (
        <div className="panel feed">
          {shown.map((c) => (
            <div key={c.id} className="feed-item archived">
              <BadgeIcon icon="archive" tone="gold" />
              <div className="who">
                <span className="literal">{c.title}</span>
                <small>
                  {listName(c.listId) ?? ''}
                  {c.archivedAt ? ` · ${formatDate(c.archivedAt, lang)}` : ''}
                </small>
              </div>
              <button
                type="button"
                className="sub"
                disabled={!listName(c.listId)}
                onClick={() => {
                  updateCard(boardId, c.id, { archived: false });
                  logActivity('restored', { boardId, ...c });
                  offerUndo(t.restoredToBoard, () => updateCard(boardId, c.id, { archived: true, archivedAt: c.archivedAt ?? Date.now() }));
                }}
              >
                <Icon name="undo" />
                <span>{t.restore}</span>
              </button>
              <button
                type="button"
                className="square danger"
                aria-label={t.deleteForever}
                title={t.deleteForever}
                onClick={() => {
                  if (!ask(t.confirmDeleteForever)) return;
                  deleteCard(boardId, c);
                  logActivity('deleted', { boardId, ...c });
                }}
              >
                <Icon name="trash" />
              </button>
            </div>
          ))}
        </div>
      ) : cards.length ? (
        <Empty icon="search" title={t.noResults} />
      ) : (
        <Empty icon="archive" title={t.archiveEmpty} desc={t.archiveEmptyHint} />
      )}
    </PageFrame>
  );
}
