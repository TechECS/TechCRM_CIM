import { useState } from 'react';
import type { Customer } from '../../../domain/customer';
import { isFinished, isOverdue, TICKET_STATUS, type Ticket } from '../../../domain/ticket';
import { Badge } from '../../components/badge';
import { formatRemaining } from '../../format';
import { PRIORITY, TICKET_TONE } from '../../labels';
import { useNow } from '../../use-now';
import { TicketDialog } from './ticket-dialog';

interface Props {
  tickets: readonly Ticket[];
  /** Indica qué tickets se listan. El abierto sigue visible aunque deje de cumplirlo. */
  filter?: (ticket: Ticket) => boolean;
  /** Si se indica, muestra a qué cliente pertenece cada ticket. */
  customers?: readonly Customer[];
  empty: string;
  onOpenCustomer?: (id: string) => void;
}

export function TicketTable({ tickets, filter, customers, empty, onOpenCustomer }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const now = useNow();
  const selected = tickets.find((ticket) => ticket.id === selectedId);
  const visible = filter ? tickets.filter(filter) : tickets;
  return (
    <>
      {!visible.length && <p className="empty">{empty}</p>}
      {visible.length > 0 && <table className="cards">
        <thead>
          <tr><th>Ticket</th>{customers && <th>Cliente</th>}<th>Prioridad</th><th>Estado</th><th>Cola y responsable</th><th>Plazo</th></tr>
        </thead>
        <tbody>
          {visible.map((ticket) => (
            <tr key={ticket.id}>
              <td data-label="Ticket">
                <button type="button" className="link" onClick={() => setSelectedId(ticket.id)}>{ticket.title}</button>
                <small>{ticket.ref}</small>
              </td>
              {customers && <td data-label="Cliente">{customers.find((customer) => customer.id === ticket.customerId)?.name}</td>}
              <td data-label="Prioridad"><Badge tone={PRIORITY[ticket.priority].tone}>{PRIORITY[ticket.priority].label}</Badge></td>
              <td data-label="Estado"><Badge tone={TICKET_TONE[ticket.status]}>{TICKET_STATUS[ticket.status]}</Badge></td>
              <td data-label="Cola">{ticket.queue}<small>{ticket.owner ?? 'Sin responsable'}</small></td>
              <td data-label="Plazo" className={isOverdue(ticket, now) ? 'late' : undefined}>
                {isFinished(ticket) ? 'Terminado' : formatRemaining(ticket.dueAt, now)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>}
      {selected && (
        <TicketDialog
          ticket={selected}
          onClose={() => setSelectedId(null)}
          onOpenCustomer={onOpenCustomer && (() => { setSelectedId(null); onOpenCustomer(selected.customerId); })}
        />
      )}
    </>
  );
}
