import { useCallback } from 'react';
import { isFinished, type Ticket } from '../../../domain/ticket';
import { Tabs } from '../../components/tabs';
import { useCrm, useQuery } from '../../crm-context';
import { useCustomers } from '../../use-customer';
import { useWorkbench } from '../../workbench';
import { TicketTable } from './ticket-table';

/** Bandeja propia y colas del equipo. */
export function TicketBoard({ view }: { view: string }) {
  const { crm, agent } = useCrm();
  const { open } = useWorkbench();
  const tickets = useQuery(useCallback(() => crm.tickets.list(), [crm]));
  const customers = useCustomers();
  if (!tickets) return null;
  const views: { id: string; label: string; match: (ticket: Ticket) => boolean }[] = [
    { id: 'mine', label: 'Mis tickets', match: (ticket) => ticket.owner === agent && !isFinished(ticket) },
    ...crm.settings.queues.map((queue) => ({ id: queue, label: queue, match: (ticket: Ticket) => !ticket.owner && ticket.queue === queue && !isFinished(ticket) })),
    { id: 'done', label: 'Terminados', match: isFinished },
  ];
  const labels = Object.fromEntries(views.map(({ id, label, match }) => [id, `${label} (${tickets.filter(match).length})`]));
  return (
    <Tabs label="Bandejas" tabs={labels} current={view} onChange={(next) => open({ kind: 'tickets', view: next })}>
      <section className="box grow">
        <h2 className="red">Bandejas de tickets</h2>
        <TicketTable
          tickets={tickets} filter={views.find((item) => item.id === view)?.match} customers={customers}
          empty={view === 'mine' ? 'No tienes tickets. Elige una cola para aceptar uno.' : 'No hay tickets en esta bandeja.'}
          onOpenCustomer={(customerId) => open({ kind: 'customer', customerId })}
        />
      </section>
    </Tabs>
  );
}
