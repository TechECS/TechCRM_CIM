import { useState } from 'react';
import { DataTable } from '../../components/data-table';
import { formatDateTime } from '../../format';
import type { CustomerFile } from '../../use-customer';

/** Registro de actividad: cada movimiento de tickets y de tareas, del más reciente al más antiguo. */
export function RecordsTab({ file }: { file: CustomerFile }) {
  const [query, setQuery] = useState('');
  const records = [
    ...file.tickets.flatMap((ticket) => ticket.history.map((event) => ({ ...event, origin: ticket.ref, subject: ticket.title }))),
    ...file.orders.flatMap((order) => [
      { at: order.createdAt, agent: order.agent, text: 'Orden tramitada.', origin: order.ref, subject: order.lines.map((line) => line.name).join(', ') },
      ...order.tasks.flatMap((task) => task.log.map((event) => ({ ...event, origin: order.ref, subject: task.step.name }))),
    ]),
    ...file.interactions.map((item) => ({ at: item.at, agent: item.agent, text: item.notes, origin: 'Interacción', subject: item.reason })),
  ]
    .map((record, index) => ({ ...record, key: String(index) }))
    .filter((record) => `${record.agent} ${record.text} ${record.origin} ${record.subject}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => b.at.localeCompare(a.at));
  return (
    <section className="box grow">
      <h2 className="red">Registros de cliente</h2>
      <div className="toolbar"><label>Buscar: <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></label></div>
      <DataTable
        label="Registros" rows={records} rowKey={(record) => record.key} empty="Sin registros."
        columns={[
          { head: 'Fecha', cell: (record) => formatDateTime(record.at), sort: (record) => record.at },
          { head: 'Origen', cell: (record) => <b>{record.origin}</b>, sort: (record) => record.origin },
          { head: 'Asunto', cell: (record) => record.subject, sort: (record) => record.subject },
          { head: 'Movimiento', cell: (record) => record.text },
          { head: 'Agente o sistema', cell: (record) => record.agent, sort: (record) => record.agent },
        ]}
      />
    </section>
  );
}
