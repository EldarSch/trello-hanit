import { useState } from 'react';
import { useI18n } from '../i18n';
import { renameUser } from '../data';
import Modal from './Modal';
import Icon from './Icon';

/** Admins: change how a teammate's name is shown in the app. */
export default function RenameSheet({ uid, name, onClose }: { uid: string; name: string; onClose: () => void }) {
  const { t } = useI18n();
  const [value, setValue] = useState(name);
  return (
    <Modal onClose={onClose} title={t.renameMember}>
      <form
        className="content-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (value.trim() && value.trim() !== name) renameUser(uid, value);
          onClose();
        }}
      >
        <label>
          {t.displayName}
          <input value={value} maxLength={60} onChange={(e) => setValue(e.target.value)} autoFocus />
        </label>
        <button type="submit" className="primary" disabled={!value.trim()}>
          <Icon name="check" />
          {t.save}
        </button>
      </form>
    </Modal>
  );
}
