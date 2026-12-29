import { useCallback, useState } from 'react';
import { debtOf } from '../../../domain/invoice';
import type { DraftLine } from '../../../domain/order';
import { monthlyTotal } from '../../../domain/service';
import { isFinished, isOverdue } from '../../../domain/ticket';
import { Badge } from '../../components/badge';
import { useCrm, useQuery } from '../../crm-context';
import { formatMoney } from '../../format';
import { CUSTOMER_STATUS } from '../../labels';
import { useNow } from '../../use-now';
import { InvoiceTable } from '../billing/invoice-table';
import { OrderBuilder } from '../orders/order-builder';
import { OrderProgress } from '../orders/order-progress';
import { NewTicket } from '../tickets/new-ticket';
import { TicketTable } from '../tickets/ticket-table';
import { CustomerForm } from './customer-form';
import { InteractionsTab } from './interactions-tab';
import { ServicesTab } from './services-tab';

const TABS = { contact: 'Contacto', services: 'Servicios', orders: 'Órdenes', tickets: 'Tickets', invoices: 'Facturas' } as const;
type Tab = keyof typeof TABS;

/** Ficha de un cliente. Sigue montada al cambiar de cliente, así no se pierde lo escrito. */
export function Workspace({ customerId, hidden, onClose }: { customerId: string; hidden: boolean; onClose: () => void }) {
  const { crm } = useCrm();
  const now = useNow();
  const [tab, setTab] = useState<Tab>('contact');
  const [draft, setDraft] = useState<readonly DraftLine[]>([]);
  const [dialog, setDialog] = useState<'edit' | 'ticket' | null>(null);
  const data = useQuery(useCallback(async () => {
    const [customer, services, orders, tickets, invoices] = await Promise.all([
      crm.customers.get(customerId), crm.customers.servicesOf(customerId), crm.orders.listFor(customerId),
      crm.tickets.listFor(customerId), crm.billing.listFor(customerId),
    ]);
    return { customer, services, orders, tickets, invoices };
  }, [crm, customerId]));
  if (!data) return null;

  const { customer, services, orders, tickets, invoices } = data;
  const active = services.filter((service) => service.status === 'active');
  const openTickets = tickets.filter((ticket) => !isFinished(ticket));
  const overdue = openTickets.filter((ticket) => isOverdue(ticket, now)).length;
  const debt = debtOf(invoices, now);
  const pendingOrder = orders.find((order) => order.status === 'running' || order.status === 'failed');
  const alerts = [
    debt > 0 && `Debe ${formatMoney(debt)}.`,
    overdue > 0 && `${overdue === 1 ? 'Un ticket ha' : `${overdue} tickets han`} superado el plazo.`,
    pendingOrder?.status === 'failed' && `La orden ${pendingOrder.ref} tiene un error.`,
  ].filter((alert) => alert !== false && alert !== undefined);
  const counts: Partial<Record<Tab, number>> = { services: active.length, orders: draft.length, tickets: openTickets.length };
  const addLine = (line: DraftLine) => { setDraft([...draft, line]); setTab('orders'); };
  const id = (name: string) => `${name}-${customerId}`;

  return (
    <article className="workspace" hidden={hidden} aria-label={customer.name}>
      <header className="context">
        <div className="who">
          <h1>{customer.name}</h1>
          <p className="row"><Badge tone={CUSTOMER_STATUS[customer.status].tone}>{CUSTOMER_STATUS[customer.status].label}</Badge><span>{customer.taxId || 'Sin NIF'}</span></p>
          <p className="row"><button type="button" onClick={() => setDialog('edit')}>Editar</button><button type="button" onClick={() => setDialog('ticket')}>Abrir ticket</button><button type="button" className="quiet" onClick={onClose}>Cerrar ficha</button></p>
        </div>
        <dl className="facts">
          <div><dt>Teléfono</dt><dd>{customer.phone || 'Sin indicar'}</dd></div>
          <div><dt>Correo</dt><dd>{customer.email || 'Sin indicar'}</dd></div>
          <div><dt>Contacto</dt><dd>{customer.contactName || customer.name}</dd></div>
          <div><dt>Localidad</dt><dd>{customer.city || 'Sin indicar'}</dd></div>
        </dl>
        <dl className="facts">
          <div><dt>Cuota mensual</dt><dd>{formatMoney(monthlyTotal(services))}</dd></div>
          <div><dt>Servicios activos</dt><dd>{active.length}</dd></div>
          <div><dt>Tickets abiertos</dt><dd>{openTickets.length}</dd></div>
          <div><dt>Forma de pago</dt><dd>{customer.iban ? 'Domiciliación' : 'Transferencia'}</dd></div>
        </dl>
        <div className={alerts.length ? 'alerts active' : 'alerts'}>
          <h2>Avisos</h2>
          {alerts.length ? <ul>{alerts.map((alert) => <li key={alert}>{alert}</li>)}</ul> : <p>Nada pendiente.</p>}
        </div>
      </header>
      <div className="tabs" role="tablist" aria-label="Secciones de la ficha">
        {(Object.keys(TABS) as Tab[]).map((key, index, keys) => (
          <button
            key={key} id={id(`tab-${key}`)} type="button" role="tab" aria-selected={tab === key} aria-controls={id('panel')} tabIndex={tab === key ? 0 : -1}
            onClick={() => setTab(key)}
            onKeyDown={(event) => {
              const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
              const next = step && keys[(index + step + keys.length) % keys.length];
              if (!next) return;
              setTab(next);
              document.getElementById(id(`tab-${next}`))?.focus();
            }}
          >
            {TABS[key]}{counts[key] ? <b>{counts[key]}</b> : null}
          </button>
        ))}
      </div>
      <div id={id('panel')} role="tabpanel" aria-labelledby={id(`tab-${tab}`)} className="panel">
        <div hidden={tab !== 'contact'}><InteractionsTab customerId={customerId} /></div>
        {tab === 'services' && <ServicesTab services={services} draft={draft} onAddLine={addLine} />}
        <div hidden={tab !== 'orders'}>
          {pendingOrder
            ? <p className="hint">Hay una orden en marcha. Podrás crear otra cuando termine o la anules.</p>
            : <OrderBuilder customerId={customerId} services={active} draft={draft} onDraftChange={setDraft} onPlaced={() => setDraft([])} />}
          {orders.map((order) => <OrderProgress key={order.id} order={order} />)}
        </div>
        {tab === 'tickets' && <TicketTable tickets={tickets} empty="Este cliente no tiene tickets." />}
        {tab === 'invoices' && <InvoiceTable invoices={invoices} customers={[customer]} empty="Este cliente no tiene facturas." />}
      </div>
      {dialog === 'edit' && <CustomerForm customer={customer} onClose={() => setDialog(null)} />}
      {dialog === 'ticket' && <NewTicket customerId={customerId} onClose={() => setDialog(null)} />}
    </article>
  );
}
