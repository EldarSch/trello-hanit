import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { onUndoOffer, type UndoOffer } from '../undo';

/** The bottom "Undo" bar (like Google Calendar), shown on every page. */
export default function UndoToast() {
  const { t } = useI18n();
  const [undo, setUndo] = useState<UndoOffer | null>(null);
  const timer = useRef(0);
  useEffect(
    () =>
      onUndoOffer((o) => {
        clearTimeout(timer.current);
        setUndo(o);
        timer.current = window.setTimeout(() => setUndo(null), 7000);
      }),
    [],
  );
  useEffect(() => () => clearTimeout(timer.current), []);
  if (!undo) return null;
  return (
    <div className="undo-toast" role="status">
      <span dir="auto">{undo.text}</span>
      <button
        className="undo-btn"
        onClick={() => {
          undo.run();
          clearTimeout(timer.current);
          setUndo(null);
        }}
      >
        {t.undo}
      </button>
    </div>
  );
}
