import { useId, type ReactNode } from 'react';

interface Props<K extends string> {
  label: string;
  tabs: Readonly<Record<K, string>>;
  current: K | null;
  onChange: (key: K) => void;
  children: ReactNode;
}

/** Pestañas que se recorren con las flechas del teclado. */
export function Tabs<K extends string>({ label, tabs, current, onChange, children }: Props<K>) {
  const id = useId();
  const keys = Object.keys(tabs) as K[];
  return (
    <div className="tab-area">
      <div className="tabs" role="tablist" aria-label={label}>
        {keys.map((key, index) => (
          <button
            key={key} id={`${id}-${key}`} type="button" role="tab" aria-selected={key === current} aria-controls={`${id}-panel`}
            tabIndex={key === current || (!current && index === 0) ? 0 : -1}
            onClick={() => onChange(key)}
            onKeyDown={(event) => {
              const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
              const next = step && keys[(index + step + keys.length) % keys.length];
              if (!next) return;
              onChange(next);
              document.getElementById(`${id}-${next}`)?.focus();
            }}
          >
            {tabs[key]}
          </button>
        ))}
      </div>
      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={current ? `${id}-${current}` : undefined} aria-label={current ? undefined : label} className="tab-panel">{children}</div>
    </div>
  );
}
