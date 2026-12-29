import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useCrm } from '../crm-context';

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { notice } = useCrm();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <header className="title-bar">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="window-button close" onClick={onClose} aria-label="Cerrar">×</button>
      </header>
      <div className="dialog-body">
        {notice?.tone === 'error' && <p role="alert" className="error">{notice.text}</p>}
        {children}
      </div>
    </dialog>
  );
}
