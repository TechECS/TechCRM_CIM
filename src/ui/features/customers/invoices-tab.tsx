import { useState } from 'react';
import { maskIban } from '../../../domain/iban';
import { isUnpaid, PAYMENT_METHODS, totalOf, type Invoice } from '../../../domain/invoice';
import { Facts } from '../../components/field';
import { Tabs } from '../../components/tabs';
import { useAction, useCrm } from '../../crm-context';
import { formatDate, formatMoney } from '../../format';
import type { CustomerFile } from '../../use-customer';
import { useNow } from '../../use-now';
import { useWorkbench } from '../../workbench';
import { InvoiceTable } from '../billing/invoice-table';

const TABS = { data: 'Datos facturación', payments: 'Pagos y cobros', recovery: 'Acciones recobro' } as const;

/** Facturas del cliente, forma de pago y recobro de impagos. */
export function InvoicesTab({ file }: { file: CustomerFile }) {
  const { customer, invoices, services } = file;
  const [tab, setTab] = useState<keyof typeof TABS>('data');
  const now = useNow();
  const unpaid = invoices.filter((invoice) => isUnpaid(invoice, now));
  const sum = (items: readonly Invoice[]) => formatMoney(items.reduce((total, invoice) => total + totalOf(invoice), 0));
  const monthly = services.filter((service) => service.status === 'active' && service.billing === 'monthly');
  return (
    <>
      <section className="box grow">
        <h2 className="red">Facturación, impagos y gestión de cobros</h2>
        <InvoiceTable invoices={invoices} customers={[customer]} empty="Este cliente todavía no tiene facturas." />
      </section>
      <Tabs label="Detalle de facturación" tabs={TABS} current={tab} onChange={setTab}>
        <div className="panel-box">
          {tab === 'data' && (
            <Facts items={[
              ['Titular', customer.name], ['NIF', customer.taxId || 'Sin indicar'], ['Envío de facturas', customer.email || 'Sin correo'],
              ['Ciclo', 'Mensual, el día 1'], ['Cuotas activas', monthly.length],
            ]} />
          )}
          {tab === 'payments' && (
            <Facts items={[
              ['Forma de pago', PAYMENT_METHODS[customer.iban ? 'sepa' : 'transfer']], ['Cuenta', customer.iban ? maskIban(customer.iban) : 'No domiciliada'],
              ['Cobrado', sum(invoices.filter((invoice) => invoice.status === 'paid'))],
              ['Pendiente', sum(invoices.filter((invoice) => invoice.status !== 'paid'))],
            ]} />
          )}
          {tab === 'recovery' && (unpaid.length ? <Recovery file={file} unpaid={unpaid} /> : <p className="empty">No hay facturas impagadas.</p>)}
        </div>
      </Tabs>
    </>
  );
}

function Recovery({ file, unpaid }: { file: CustomerFile; unpaid: readonly Invoice[] }) {
  const { crm } = useCrm();
  const run = useAction();
  const { prepareOrder } = useWorkbench();
  const active = file.services.filter((service) => service.status === 'active' && service.billing === 'monthly');
  return (
    <>
      {unpaid.map((invoice) => (
        <p key={invoice.id} className="warning">
          {invoice.number}, {formatMoney(totalOf(invoice))}, vence el {formatDate(invoice.dueAt)}.{' '}
          {invoice.status !== 'issued' && <button type="button" onClick={() => run(() => crm.billing.markPaid(invoice), 'Cobro registrado.')}>Registrar cobro</button>}
        </p>
      ))}
      <button type="button" disabled={!active.length} onClick={() => prepareOrder(file.customer.id, active.map((service) => ({ action: 'suspend', serviceId: service.id, config: {} })))}>Preparar suspensión por impago</button>
    </>
  );
}
