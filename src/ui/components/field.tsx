import type { ReactNode } from 'react';

/** Etiqueta unida a su control. */
export function Field({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return <label className={wide ? 'field wide' : 'field'}><span>{label}:</span>{children}</label>;
}

/** Dato de solo lectura con el aspecto de un campo. */
export const ReadOnly = ({ label, value }: { label: string; value: string }) => (
  <Field label={label}><input readOnly value={value} /></Field>
);

export function Choice({ value, options, onChange }: {
  value: string;
  options: readonly string[] | Readonly<Record<string, string>>;
  onChange: (value: string) => void;
}) {
  const entries = Array.isArray(options)
    ? options.map((option: string) => [option, option] as const)
    : Object.entries(options as Record<string, string>);
  return (
    <select value={value} onChange={(event) => onChange(event.target.value)}>
      {entries.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select>
  );
}

/** Lista de pares dato y valor. */
export const Facts = ({ items }: { items: readonly (readonly [label: string, value: ReactNode])[] }) => (
  <dl className="facts">{items.map(([label, value]) => <div key={label}><dt>{label}:</dt><dd>{value}</dd></div>)}</dl>
);
