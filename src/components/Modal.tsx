import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export default function Modal({ onClose, children, wide }: { onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.classList.add('no-scroll');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('no-scroll');
    };
  }, [onClose]);
  // Rendered on <body> so it always sits above the header and side menu.
  return createPortal(
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal>
        <button className="icon-btn modal-close" onClick={onClose} aria-label="close">
          ✕
        </button>
        {children}
      </div>
    </div>,
    document.body,
  );
}
