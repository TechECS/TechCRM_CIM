import type { ReactNode } from 'react';
import { customerRef } from '../../application/customers';
import { debtOf } from '../../domain/invoice';
import { isActive, ORDER_STATUS } from '../../domain/order';
import { monthlyTotal } from '../../domain/service';
import { isFinished } from '../../domain/ticket';
import { Facts } from '../components/field';
import { formatMoney } from '../format';
import { CUSTOMER_STATUS } from '../labels';
import { alertsFor, useCustomerFile, useCustomers, type CustomerFile } from '../use-customer';
import { useNow } from '../use-now';
import { useWorkbench } from '../workbench';

/** Resumen del cliente, siempre visible sobre las ventanas. */
export function ContextBanner() {
  const { active } = useWorkbench();
  return 'customerId' in active ? <Loaded key={active.customerId} customerId={active.customerId} /> : <Banner />;
}

function Loaded({ customerId }: { customerId: string }) {
  return <Banner file={useCustomerFile(customerId)} />;
}

function Banner({ file }: { file?: CustomerFile | undefined }) {
  const now = useNow();
  const { windows, active, open } = useWorkbench();
  const customers = useCustomers();
  const opened = windows.flatMap((window) => (window.kind === 'customer' ? [window.customerId] : []));
  const customer = file?.customer;
  const running = file?.orders.find(isActive);
  const debt = file ? debtOf(file.invoices, now) : 0;
  const count = (status: string) => file?.services.filter((service) => service.status === status).length;
  const alerts = file ? alertsFor(file, now) : [];
  return (
    <section className={file ? 'banner' : 'banner idle'} aria-label="Contexto del cliente">
      <Panel title="Información llamante">
        <Facts items={[
          ['ID cliente', customer && <b>{customerRef(customer)}</b>],
          ['Cliente', customer && <b className="alert-text">{customer.name.toUpperCase()}</b>],
          ['NIF', customer?.taxId],
          ['Localidad', customer?.city],
          ['Teléfono', customer && <b className="ok-text">{customer.phone}</b>],
          ['Estado', customer && <b className="ok-text">{CUSTOMER_STATUS[customer.status].label}</b>],
          ['Contacto', customer?.contactName],
        ]} />
      </Panel>
      <Panel title="Contexto">
        <select
          aria-label="Cliente activo" value={customer?.id ?? ''} disabled={!opened.length}
          onChange={(event) => event.target.value && open({ kind: 'customer', customerId: event.target.value })}
        >
          {!('customerId' in active) && <option value="">{opened.length ? 'Elige una ficha abierta' : 'Sin cliente activo'}</option>}
          {customers.filter((item) => opened.includes(item.id)).map((item) => <option key={item.id} value={item.id}>[{customerRef(item)}] {item.name}</option>)}
        </select>
        <Facts items={[
          ['Clase cliente', customer && <b>{customer.kind === 'company' ? 'Empresa' : 'Particular'}</b>],
          ['Grupo', customer && (file.parent?.name ?? 'Sin cuenta matriz')],
        ]} />
      </Panel>
      <Panel title="Información de servicio">
        <Facts items={[
          ['Servicios activos', file && <b>{count('active')}</b>],
          ['Suspendidos', count('suspended')],
          ['Cuota mensual', file && <b>{formatMoney(monthlyTotal(file.services))}</b>],
          ['Orden en curso', file && (running ? `${running.ref}, ${ORDER_STATUS[running.status].toLowerCase()}` : 'Ninguna')],
          ['Tickets abiertos', file?.tickets.filter((ticket) => !isFinished(ticket)).length],
          ['Deuda', file && <b className={debt ? 'alert-text' : undefined}>{formatMoney(debt)}</b>],
        ]} />
      </Panel>
      <Panel title="Avisos">
        <div className="notices">
          {alerts.length ? <ul>{alerts.map((alert) => <li key={alert}>{alert}</li>)}</ul> : <p>{file ? 'Sin avisos.' : 'Elige un cliente para ver sus avisos.'}</p>}
        </div>
      </Panel>
    </section>
  );
}

const Panel = ({ title, children }: { title: string; children: ReactNode }) => <section><h2 className="red">{title}</h2>{children}</section>;
