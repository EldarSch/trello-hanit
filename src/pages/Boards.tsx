import { useState } from 'react';
import { useAuth } from '../auth';
import { brand } from '../brand';
import { createBoard, useBoards } from '../data';
import { useI18n } from '../i18n';
import { go } from '../router';
import ImportTrello from '../components/ImportTrello';

export default function Boards() {
  const { user } = useAuth();
  const { t } = useI18n();
  const boards = useBoards(user?.uid);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [color, setColor] = useState(brand.boardColors[0]);
  const [importing, setImporting] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !user) return;
    const id = await createBoard(title.trim(), color, user.uid);
    setTitle('');
    setCreating(false);
    go(`/b/${id}`);
  };

  const mine = boards?.filter((b) => b.ownerId === user?.uid) ?? [];
  const shared = boards?.filter((b) => b.ownerId !== user?.uid) ?? [];

  const tile = (b: (typeof mine)[number]) => (
    <button key={b.id} className="board-tile" style={{ background: b.color }} onClick={() => go(`/b/${b.id}`)}>
      {b.title}
    </button>
  );

  return (
    <main className="page boards-page">
      <div className="row">
        <h2 className="grow">{t.myBoards}</h2>
        <button className="btn" onClick={() => setImporting(true)}>
          ⇪ {t.importTrello}
        </button>
      </div>
      {importing && <ImportTrello onClose={() => setImporting(false)} />}
      {boards === null ? (
        <p className="muted">{t.loading}</p>
      ) : (
        <div className="board-grid">
          {mine.map(tile)}
          {creating ? (
            <form className="board-tile new-form" onSubmit={submit}>
              <input autoFocus placeholder={t.boardTitle} value={title} onChange={(e) => setTitle(e.target.value)} />
              <div className="swatches">
                {brand.boardColors.map((c) => (
                  <button
                    type="button"
                    key={c}
                    className={'swatch' + (c === color ? ' on' : '')}
                    style={{ background: c }}
                    onClick={() => setColor(c)}
                    aria-label={c}
                  />
                ))}
              </div>
              <div className="row">
                <button className="btn primary" type="submit">
                  {t.create}
                </button>
                <button className="btn ghost" type="button" onClick={() => setCreating(false)}>
                  {t.cancel}
                </button>
              </div>
            </form>
          ) : (
            <button className="board-tile add" onClick={() => setCreating(true)}>
              + {t.newBoard}
            </button>
          )}
        </div>
      )}
      {boards && boards.length === 0 && !creating && <p className="muted">{t.noBoards}</p>}
      {shared.length > 0 && (
        <>
          <h2>{t.sharedWithMe}</h2>
          <div className="board-grid">{shared.map(tile)}</div>
        </>
      )}
    </main>
  );
}
