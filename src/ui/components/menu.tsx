import { useRef, useState } from 'react';

export interface MenuItem {
  readonly label: string;
  readonly checked?: boolean;
  readonly disabled?: boolean;
  readonly run: () => void;
}

/** Menú desplegable. Se cierra al elegir, al salir de él o con Escape. */
export function Menu({ label, items, up }: { label: string; items: readonly MenuItem[]; up?: boolean }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const [position, setPosition] = useState({ left: 0, top: 0, bottom: 0 });
  const toggle = () => {
    const box = trigger.current?.getBoundingClientRect();
    if (box) setPosition({ left: Math.max(4, Math.min(box.left, innerWidth - 240)), top: box.bottom, bottom: innerHeight - box.top });
    setOpen(!open);
  };
  return (
    <div
      className="menu"
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}
      onKeyDown={(event) => { if (event.key === 'Escape' && open) { setOpen(false); trigger.current?.focus(); } }}
    >
      <button ref={trigger} type="button" aria-expanded={open} onClick={toggle}>{label}</button>
      {open && (
        <ul style={{ left: position.left, ...(up ? { bottom: position.bottom } : { top: position.top }) }}>
          {items.map((item) => (
            <li key={item.label}>
              <button type="button" disabled={item.disabled} aria-pressed={item.checked} onClick={() => { setOpen(false); item.run(); }}>
                <span aria-hidden="true">{item.checked ? '✓' : ''}</span>{item.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
