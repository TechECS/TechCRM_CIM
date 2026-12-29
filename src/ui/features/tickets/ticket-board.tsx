import { useCallback, useState } from 'react';
import { isFinished, type Ticket } from '../../../domain/ticket';
import { useCrm, useQuery } from '../../crm-context';
import { TicketTable } from './ticket-table';

/** Bandeja propia y colas del equipo. */
export function TicketBoard({ onOpenCustomer }: { onOpenCustomer: (id: string) => void }) {
  const { crm, agent } = useCrm();
  const tickets = useQuery(useCallback(() => crm.tickets.list(), [crm]));
  const customers = useQuery(useCallback(() => crm.customers.search(''), [crm]));
  const [view, setView] = useState('mine');
  if (!tickets || !customers) return null;

  const views: { id: string; label: string; match: (ticket: Ticket) => boolean }[] = [
    { id: 'mine', label: 'Mis tickets', match: (ticket) => ticket.owner === agent && !isFinished(ticket) },
    ...crm.settings.queues.map((queue) => ({
      id: queue, label: queue, match: (ticket: Ticket) => !ticket.owner && ticket.queue === queue && !isFinished(ticket),
    })),
    { id: 'done', label: 'Terminados', match: isFinished },
  ];
  const current = views.find((candidate) => candidate.id === view);
  return (
    <section className="panel" aria-labelledby="tickets-title">
      <header><h1 id="tickets-title">Tickets</h1></header>
      <div className="filters" role="group" aria-label="Bandejas">
        {views.map(({ id, label, match }) => (
          <button key={id} type="button" aria-pressed={id === view} onClick={() => setView(id)}>
            {label} <b>{tickets.filter(match).length}</b>
          </button>
        ))}
      </div>
      <TicketTable
        tickets={tickets}
        filter={current?.match}
        customers={customers}
        empty={view === 'mine' ? 'No tienes tickets. Elige una cola para aceptar uno.' : 'No hay tickets en esta bandeja.'}
        onOpenCustomer={onOpenCustomer}
      />
    </section>
  );
}
