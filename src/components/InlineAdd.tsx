import { useState } from 'react';
import { useI18n } from '../i18n';
import Icon from './Icon';

/** "+ Add something" button that turns into a small form. */
export default function InlineAdd({
  label,
  placeholder,
  onAdd,
  className = '',
  multiline = false,
}: {
  label: string;
  placeholder: string;
  onAdd: (text: string) => void | Promise<unknown>;
  className?: string;
  multiline?: boolean;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const submit = () => {
    const v = text.trim();
    if (!v) return;
    onAdd(v);
    setText('');
  };
  if (!open)
    return (
      <button type="button" className={'add-btn ' + className} onClick={() => setOpen(true)}>
        <Icon name="plus" />
        <span>{label}</span>
      </button>
    );
  return (
    <form
      className={'inline-add ' + className}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {multiline ? (
        <textarea
          autoFocus
          rows={2}
          placeholder={placeholder}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
            if (e.key === 'Escape') setOpen(false);
          }}
        />
      ) : (
        <input
          autoFocus
          placeholder={placeholder}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        />
      )}
      <div className="row">
        <button className="primary" type="submit">
          {label}
        </button>
        <button className="sub" type="button" onClick={() => setOpen(false)}>
          {t.cancel}
        </button>
      </div>
    </form>
  );
}
