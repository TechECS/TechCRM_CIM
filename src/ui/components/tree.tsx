import type { ReactNode } from 'react';

/** Carpeta del árbol, que se abre y se cierra. */
export const Folder = ({ label, children }: { label: string; children: ReactNode }) => (
  <li>
    <details open>
      <summary><i className="folder" aria-hidden="true" />{label}</summary>
      <ul>{children}</ul>
    </details>
  </li>
);

export const Leaf = ({ selected, muted, onSelect, children }: { selected: boolean; muted?: boolean; onSelect: () => void; children: ReactNode }) => (
  <li><button type="button" className={muted ? 'leaf muted' : 'leaf'} aria-pressed={selected} onClick={onSelect}><i className="cube" aria-hidden="true" />{children}</button></li>
);
