import { useState } from 'react';
import { useAuth } from '../auth';
import { brand } from '../brand';
import { createBoard, useBoards } from '../data';
import { useI18n } from '../i18n';
import { go } from '../router';
import ImportTrello from '../components/ImportTrello';
import Icon from '../components/Icon';
import PageFrame from '../components/PageFrame';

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
    <button
      type="button"
      key={b.id}
      className="board-tile"
      style={{ background: `linear-gradient(150deg, ${b.color}, #0a1d33)` }}
      onClick={() => go(`/b/${b.id}`)}
    >
      {b.title}
    </button>
  );

  return (
    <PageFrame
      name="boards"
      back
      title={t.myBoards}
      actions={
        <button type="button" className="glass" onClick={() => setImporting(true)}>
          <Icon name="upload" />
          <span>{t.importTrello}</span>
        </button>
      }
    >
      {importing && <ImportTrello onClose={() => setImporting(false)} />}
      {boards === null ? (
        <p className="note">{t.loading}</p>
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
                <button className="primary grow" type="submit">
                  {t.create}
                </button>
                <button className="sub" type="button" onClick={() => setCreating(false)}>
                  {t.cancel}
                </button>
              </div>
            </form>
          ) : (
            <button type="button" className="board-tile add" onClick={() => setCreating(true)}>
              <Icon name="plus" /> {t.newBoard}
            </button>
          )}
        </div>
      )}
      {boards && boards.length === 0 && !creating && <p className="note">{t.noBoards}</p>}
      {shared.length > 0 && (
        <section className="group section-gap">
          <h2>{t.sharedWithMe}</h2>
          <div className="board-grid">{shared.map(tile)}</div>
        </section>
      )}
    </PageFrame>
  );
}
