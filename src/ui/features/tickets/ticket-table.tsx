import { useState } from 'react';
import type { Customer } from '../../../domain/customer';
import { isFinished, isOverdue, TICKET_STATUS, type Ticket } from '../../../domain/ticket';
import { Badge } from '../../components/badge';
import { DataTable, type Column } from '../../components/data-table';
import { formatRemaining } from '../../format';
import { PRIORITY, TICKET_TONE } from '../../labels';
import { useNow } from '../../use-now';
import { TicketDialog } from './ticket-dialog';

interface Props {
  tickets: readonly Ticket[];
  /** Indica qué tickets se listan. El abierto sigue visible aunque deje de cumplirlo. */
  filter?: ((ticket: Ticket) => boolean) | undefined;
  /** Si se indica, muestra a qué cliente pertenece cada ticket. */
  customers?: readonly Customer[];
  empty: string;
  onOpenCustomer?: (id: string) => void;
}

export function TicketTable({ tickets, filter, customers, empty, onOpenCustomer }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const now = useNow();
  const selected = tickets.find((ticket) => ticket.id === selectedId);
  const nameOf = (ticket: Ticket) => customers?.find((customer) => customer.id === ticket.customerId)?.name ?? '';
  const customerColumn: Column<Ticket> = { head: 'Cliente', cell: nameOf, sort: nameOf };
  return (
    <>
      <DataTable
        label="Tickets" rows={filter ? tickets.filter(filter) : tickets} rowKey={(ticket) => ticket.id} empty={empty}
        selectedKey={selectedId} onSelect={(ticket) => setSelectedId(ticket.id)}
        columns={[
          { head: 'Ticket', cell: (ticket) => ticket.ref, sort: (ticket) => ticket.ref },
          { head: 'Asunto', cell: (ticket) => ticket.title, sort: (ticket) => ticket.title },
          ...(customers ? [customerColumn] : []),
          { head: 'Sev.', cell: (ticket) => <Badge tone={PRIORITY[ticket.priority].tone}>{PRIORITY[ticket.priority].label}</Badge>, sort: (ticket) => ticket.priority },
          { head: 'Estado', cell: (ticket) => <Badge tone={TICKET_TONE[ticket.status]}>{TICKET_STATUS[ticket.status]}</Badge>, sort: (ticket) => ticket.status },
          { head: 'Cola', cell: (ticket) => ticket.queue, sort: (ticket) => ticket.queue },
          { head: 'Responsable', cell: (ticket) => ticket.owner ?? 'Sin asignar', sort: (ticket) => ticket.owner ?? '' },
          { head: 'Plazo', cell: (ticket) => (isFinished(ticket) ? 'Terminado' : <span className={isOverdue(ticket, now) ? 'alert-text' : undefined}>{formatRemaining(ticket.dueAt, now)}</span>), sort: (ticket) => ticket.dueAt },
        ]}
      />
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
