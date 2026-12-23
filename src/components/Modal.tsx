import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';
import { useI18n } from '../i18n';

/**
 * A sheet (native <dialog>): centered on computers, slides up from the bottom on phones.
 * Title bar with a close button on top, content below. Escape and a tap outside close it.
 */
export default function Modal({
  onClose,
  children,
  title,
  wide,
  className,
}: {
  onClose: () => void;
  children: ReactNode;
  title?: ReactNode;
  wide?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { t } = useI18n();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (!d.open) {
      try {
        d.showModal();
      } catch {
        d.setAttribute('open', '');
      }
    }
    d.scrollTop = 0;
    document.dispatchEvent(new Event('hanit-sheet'));
    const onCancel = (e: Event) => {
      e.preventDefault();
      closeRef.current();
    };
    d.addEventListener('cancel', onCancel);
    return () => {
      d.removeEventListener('cancel', onCancel);
      if (d.open) d.close();
      document.dispatchEvent(new Event('hanit-sheet'));
    };
  }, []);
  // Rendered on <body> so it always sits above the header and the bottom bar.
  return createPortal(
    <dialog
      ref={ref}
      className={'sheet' + (wide ? ' wide' : '') + (className ? ' ' + className : '')}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="topline">
        {title ? <h2 className="sheet-title">{title}</h2> : <span className="spacer" />}
        <button type="button" className="square" onClick={onClose} aria-label={t.close} title={t.close}>
          <Icon name="close" />
        </button>
      </div>
      <div className="content">{children}</div>
    </dialog>,
    document.body,
  );
}
