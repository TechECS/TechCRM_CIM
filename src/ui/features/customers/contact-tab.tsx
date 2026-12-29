import { useState } from 'react';
import { CHANNELS, type Interaction } from '../../../domain/interaction';
import { INVOICE_STATUS } from '../../../domain/invoice';
import { isActive, ORDER_STATUS } from '../../../domain/order';
import { isFinished, TICKET_STATUS } from '../../../domain/ticket';
import { ACTIONS } from '../../../domain/action';
import { DataTable } from '../../components/data-table';
import { Dialog } from '../../components/dialog';
import { Choice, Facts, ReadOnly } from '../../components/field';
import { formatDateTime, formatMoney, formatPeriod } from '../../format';
import { monthlyTotal } from '../../../domain/service';
import { totalOf } from '../../../domain/invoice';
import { CUSTOMER_STATUS } from '../../labels';
import type { CustomerFile } from '../../use-customer';
import { useWorkbench } from '../../workbench';
import { InvoiceDialog } from '../billing/invoice-dialog';
import { TicketDialog } from '../tickets/ticket-dialog';
import { CustomerForm } from './customer-form';

const TYPES = { all: 'Todos', interaction: 'Interacción', ticket: 'Ticket', order: 'Orden', invoice: 'Envío' } as const;
interface Row {
  readonly type: Exclude<keyof typeof TYPES, 'all'>;
  readonly id: string;
  readonly ref: string;
  readonly status: string;
  readonly open: boolean;
  readonly reason: string;
  readonly detail: string;
  readonly result: string;
  readonly at: string;
  readonly closedAt: string | null;
  readonly agent: string;
}

/** Datos del cliente y todo lo que ha pasado con él, en una sola tabla. */
export function ContactTab({ file }: { file: CustomerFile }) {
  const { customer } = file;
  const { open } = useWorkbench();
  const [editing, setEditing] = useState(false);
  const [type, setType] = useState('all');
  const [state, setState] = useState('all');
  const [selected, setSelected] = useState<Row | null>(null);
  const rows = rowsOf(file).filter((row) => (type === 'all' || row.type === type) && (state === 'all' || row.open === (state === 'open')));
  const ticket = selected?.type === 'ticket' && file.tickets.find((item) => item.id === selected.id);
  const invoice = selected?.type === 'invoice' && file.invoices.find((item) => item.id === selected.id);
  const interaction = selected?.type === 'interaction' && file.interactions.find((item) => item.id === selected.id);
  const close = () => setSelected(null);
  return (
    <>
      <section className="box">
        <h2 className="slate">Información del contacto</h2>
        <div className="grid">
          <ReadOnly label="NIF" value={customer.taxId} />
          <ReadOnly label="Correo electrónico" value={customer.email} />
          <ReadOnly label="Estado" value={CUSTOMER_STATUS[customer.status].label} />
          <ReadOnly label="Persona de contacto" value={customer.contactName || customer.name} />
          <ReadOnly label="Teléfono" value={customer.phone} />
          <ReadOnly label="Localidad" value={customer.city} />
          <ReadOnly label="Clase cliente" value={customer.kind === 'company' ? 'Empresa' : 'Particular'} />
          <ReadOnly label="Cuota mensual" value={formatMoney(monthlyTotal(file.services))} />
        </div>
        <div className="actions"><button type="button" onClick={() => setEditing(true)}>Detalle / Editar</button></div>
      </section>
      <section className="box grow">
        <h2 className="slate">Interacciones – Tickets – Envíos – Órdenes de trabajo</h2>
        <div className="toolbar">
          <label>Tipo: <Choice value={type} options={TYPES} onChange={setType} /></label>
          <label>Estado: <Choice value={state} options={{ all: 'Todos', open: 'En proceso', closed: 'Cerrada' }} onChange={setState} /></label>
          <button type="button" onClick={() => { setType('all'); setState('all'); }}>Ver todo</button>
        </div>
        <DataTable
          label="Historial del cliente" rows={rows} rowKey={(row) => `${row.type}-${row.id}`} empty="No hay nada que mostrar con estos filtros."
          onSelect={(row) => (row.type === 'order' ? open({ kind: 'order', customerId: customer.id, orderId: row.id }) : setSelected(row))}
          columns={[
            { head: 'ID', cell: (row) => row.ref, sort: (row) => row.ref },
            { head: 'Tipo', cell: (row) => <b>{TYPES[row.type]}</b>, sort: (row) => row.type },
            { head: 'Estado', cell: (row) => row.status, sort: (row) => row.status },
            { head: 'Razón 1 / Tipo', cell: (row) => row.reason, sort: (row) => row.reason },
            { head: 'Razón 2 / Desc.', cell: (row) => row.detail },
            { head: 'Resultado', cell: (row) => row.result },
            { head: 'F. apertura', cell: (row) => formatDateTime(row.at), sort: (row) => row.at },
            { head: 'F. cierre', cell: (row) => (row.closedAt ? formatDateTime(row.closedAt) : '-'), sort: (row) => row.closedAt ?? '' },
            { head: 'Agente', cell: (row) => row.agent, sort: (row) => row.agent },
          ]}
        />
      </section>
      {editing && <CustomerForm customer={customer} onClose={() => setEditing(false)} />}
      {ticket && <TicketDialog ticket={ticket} onClose={close} />}
      {invoice && <InvoiceDialog invoice={invoice} customer={customer} onClose={close} />}
      {interaction && <InteractionDialog interaction={interaction} onClose={close} />}
    </>
  );
}

function InteractionDialog({ interaction, onClose }: { interaction: Interaction; onClose: () => void }) {
  return (
    <Dialog title="Interacción" onClose={onClose}>
      <Facts items={[
        ['Fecha', formatDateTime(interaction.at)], ['Canal', CHANNELS[interaction.channel]], ['Razón 1', interaction.reason],
        ['Razón 2', interaction.subreason], ['Resultado', interaction.outcome], ['Agente', interaction.agent],
      ]} />
      <p className="inset">{interaction.notes}</p>
    </Dialog>
  );
}

function rowsOf({ interactions, tickets, orders, invoices }: CustomerFile): Row[] {
  const rows: Row[] = [
    ...interactions.map((item): Row => ({
      type: 'interaction', id: item.id, ref: item.at.slice(2, 16).replace(/\D/g, ''), status: 'Cerrada', open: false, reason: item.reason, detail: item.subreason,
      result: item.outcome, at: item.at, closedAt: item.at, agent: item.agent,
    })),
    ...tickets.map((item): Row => ({
      type: 'ticket', id: item.id, ref: item.ref, status: TICKET_STATUS[item.status], open: !isFinished(item), reason: item.queue, detail: item.title,
      result: item.priority, at: item.openedAt, closedAt: isFinished(item) ? (item.history.at(-1)?.at ?? null) : null, agent: item.owner ?? 'Sin asignar',
    })),
    ...orders.map((item): Row => ({
      type: 'order', id: item.id, ref: item.ref, status: ORDER_STATUS[item.status], open: isActive(item),
      reason: [...new Set(item.lines.map((line) => ACTIONS[line.action].label))].join(', '), detail: item.lines.map((line) => line.name).join(', '),
      result: `${item.tasks.length} tareas`, at: item.createdAt,
      closedAt: isActive(item) ? null : (item.tasks.flatMap((task) => task.log.map((event) => event.at)).sort().at(-1) ?? item.createdAt), agent: item.agent,
    })),
    ...invoices.map((item): Row => ({
      type: 'invoice', id: item.id, ref: item.number, status: INVOICE_STATUS[item.status], open: item.status !== 'paid', reason: 'Factura',
      detail: formatPeriod(item.period), result: formatMoney(totalOf(item)), at: item.issuedAt, closedAt: null, agent: 'Facturación',
    })),
  ];
  return rows.sort((a, b) => b.at.localeCompare(a.at));
}
