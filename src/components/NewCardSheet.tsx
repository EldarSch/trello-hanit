import { useState } from 'react';
import Modal from './Modal';
import { useI18n } from '../i18n';
import type { List } from '../types';

/** "New card" from the toolbar: a title and the list it goes to. */
export default function NewCardSheet({ lists, onAdd, onClose }: { lists: List[]; onAdd: (listId: string, title: string) => void; onClose: () => void }) {
  const { t } = useI18n();
  const [title, setTitle] = useState('');
  const [listId, setListId] = useState(lists[0]?.id ?? '');
  return (
    <Modal onClose={onClose} title={t.newCard}>
      <form
        className="content-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim() && listId) onAdd(listId, title.trim());
        }}
      >
        <label>
          {t.cardTitle}
          <input autoFocus maxLength={300} placeholder={t.whatToDo} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label>
          {t.list}
          <select value={listId} onChange={(e) => setListId(e.target.value)}>
            {lists.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </select>
        </label>
        <div className="foot">
          <button type="submit" className="primary" disabled={!title.trim()}>
            {t.addCard}
          </button>
        </div>
      </form>
    </Modal>
  );
}
