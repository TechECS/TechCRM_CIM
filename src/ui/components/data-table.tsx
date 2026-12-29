import { useState, type ReactNode } from 'react';

export interface Column<T> {
  readonly head: string;
  readonly cell: (row: T) => ReactNode;
  /** Valor por el que se ordena. Sin él, la columna no se puede ordenar. */
  readonly sort?: (row: T) => string | number;
  readonly numeric?: boolean;
}

interface Props<T> {
  label: string;
  columns: readonly Column<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  empty: string;
  selectedKey?: string | null;
  /** Si se indica, la primera columna es un botón y la fila responde al clic. */
  onSelect?: (row: T) => void;
}

/** Tabla con cabeceras que ordenan. En el móvil cada fila se convierte en una tarjeta. */
export function DataTable<T>({ label, columns, rows, rowKey, empty, selectedKey, onSelect }: Props<T>) {
  const [order, setOrder] = useState<{ head: string; descending: boolean } | null>(null);
  const sort = columns.find((column) => column.head === order?.head)?.sort;
  const compare = (a: T, b: T) => {
    const [x, y] = sort ? [sort(a), sort(b)] : [0, 0];
    return typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'es');
  };
  const sorted = sort ? [...rows].sort((a, b) => (order?.descending ? compare(b, a) : compare(a, b))) : rows;
  const toggle = (head: string) => setOrder({ head, descending: order?.head === head && !order.descending });
  if (!rows.length) return <div className="table-box"><p className="empty">{empty}</p></div>;
  return (
    <div className="table-box">
      <table aria-label={label}>
        <thead>
          <tr>
            {columns.map(({ head, sort: sortable, numeric }) => {
              const direction = order?.head === head ? (order.descending ? 'descending' : 'ascending') : undefined;
              return (
                <th key={head} className={numeric ? 'number' : undefined} aria-sort={direction}>
                  {sortable ? <button type="button" onClick={() => toggle(head)}>{head} <i aria-hidden="true">{direction === 'ascending' ? '△' : '▽'}</i></button> : head}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => (
            <tr key={rowKey(row)} className={rowKey(row) === selectedKey ? 'selected' : undefined} onClick={onSelect && (() => onSelect(row))}>
              {columns.map((column, index) => (
                <td key={column.head} data-label={column.head} className={column.numeric ? 'number' : undefined}>
                  {index === 0 && onSelect ? <button type="button" className="link">{column.cell(row)}</button> : column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
