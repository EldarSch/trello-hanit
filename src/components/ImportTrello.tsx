import { useState } from 'react';
import { useAuth } from '../auth';
import { importTrelloBoard, useUsers } from '../data';
import { useI18n } from '../i18n';
import { go } from '../router';
import { isTrelloExport, parseTrello, type ImportedBoard } from '../trelloImport';
import Modal from './Modal';

export default function ImportTrello({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const users = useUsers();
  const [board, setBoard] = useState<ImportedBoard | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const onFile = async (f?: File) => {
    setError('');
    setBoard(null);
    if (!f) return;
    try {
      const json = JSON.parse(await f.text());
      if (!isTrelloExport(json)) throw new Error('not trello');
      setBoard(parseTrello(json));
    } catch {
      setError(t.importBadFile);
    }
  };

  const run = async () => {
    if (!board || !user) return;
    setBusy(true);
    try {
      const id = await importTrelloBoard(board, user.uid, users);
      onClose();
      go(`/b/${id}`);
    } catch (e) {
      setError(String(e));
      setBusy(false);
    }
  };

  return (
    <Modal onClose={onClose}>
      <h2>{t.importTrello}</h2>
      <ol className="import-steps">
        <li>{t.importStep1}</li>
        <li>{t.importStep2}</li>
        <li>{t.importStep3}</li>
      </ol>
      <input type="file" accept=".json,application/json" onChange={(e) => onFile(e.target.files?.[0])} />
      {error && <p className="error">{error}</p>}
      {board && (
        <div className="import-summary">
          <b>{board.title}</b>
          <div className="muted small">
            {board.lists.length} {t.importLists} · {board.cards.length} {t.importCards} · {board.labels.length} {t.labels} ·{' '}
            {board.comments.length} {t.comments}
          </div>
          <button className="btn primary" onClick={run} disabled={busy}>
            {busy ? t.loading : t.importNow}
          </button>
        </div>
      )}
    </Modal>
  );
}
