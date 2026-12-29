import { useCallback, useState } from 'react';
import { totalOf, type Invoice, type InvoiceStatus } from '../../../domain/invoice';
import { useAction, useCrm, useQuery } from '../../crm-context';
import { currentPeriod, formatMoney, formatPeriod } from '../../format';
import { InvoiceTable } from './invoice-table';

interface Step {
  readonly title: string;
  readonly detail: string;
  /** Facturas que esperan este paso. */
  readonly pending: number;
  readonly button: string;
  readonly run: () => Promise<readonly Invoice[]>;
  readonly done: (count: number) => string;
}

/** Ciclo mensual completo. En producción lo lanzará un proceso programado. */
export function BillingBoard() {
  const { crm } = useCrm();
  const run = useAction();
  const [period] = useState(() => currentPeriod(new Date()));
  const drafts = useQuery(useCallback(() => crm.billing.preview(period), [crm, period]));
  const invoices = useQuery(useCallback(() => crm.billing.list(), [crm]));
  const customers = useQuery(useCallback(() => crm.customers.search(''), [crm]));
  if (!drafts || !invoices || !customers) return null;

  const current = invoices.filter((invoice) => invoice.period === period);
  const count = (status: InvoiceStatus, method?: Invoice['method']) =>
    current.filter((invoice) => invoice.status === status && (!method || invoice.method === method)).length;
  const steps: Step[] = [
    { title: 'Emitir', detail: 'Crea una factura por cliente con sus servicios activos.', pending: drafts.length, button: 'Emitir facturas', run: () => crm.billing.issue(period), done: (n) => `${n} facturas emitidas.` },
    { title: 'Enviar', detail: 'Genera el PDF y lo manda por correo.', pending: count('issued'), button: 'Enviar facturas', run: () => crm.billing.send(period), done: (n) => `${n} facturas enviadas (simulado).` },
    { title: 'Llevar al banco', detail: 'Agrupa las domiciliadas en una remesa SEPA.', pending: count('sent', 'sepa'), button: 'Presentar remesa', run: () => crm.billing.remit(period), done: (n) => `Remesa con ${n} recibos presentada (simulado).` },
    { title: 'Conciliar', detail: 'Marca los recibos cobrados y los devueltos.', pending: count('remitted'), button: 'Leer respuesta', run: () => crm.billing.reconcile(period), done: (n) => `${n} recibos conciliados (simulado).` },
  ];
  const nextIndex = steps.findIndex((step) => step.pending > 0);
  const sum = (items: readonly Pick<Invoice, 'lines'>[]) => items.reduce((total, item) => total + totalOf(item), 0);

  return (
    <section className="box grow" aria-labelledby="billing-title">
      <h2 id="billing-title" className="red">Ciclo de facturación de {formatPeriod(period)}</h2>
      <dl className="kpis">
        <div><dt>Por emitir</dt><dd>{formatMoney(sum(drafts))}</dd></div>
        <div><dt>Facturado</dt><dd>{formatMoney(sum(current))}</dd></div>
        <div><dt>Cobrado</dt><dd>{formatMoney(sum(current.filter((invoice) => invoice.status === 'paid')))}</dd></div>
        <div><dt>Devuelto</dt><dd>{formatMoney(sum(current.filter((invoice) => invoice.status === 'returned')))}</dd></div>
      </dl>
      <ol className="steps">
        {steps.map((step, index) => (
          <li key={step.title} className={index === nextIndex ? 'current' : undefined}>
            <h3>{index + 1}. {step.title}</h3>
            <p>{step.detail}</p>
            <button
              type="button"
              disabled={step.pending === 0}
              onClick={() => run(step.run, step.done(step.pending))}
            >
              {step.button}{step.pending > 0 && ` (${step.pending})`}
            </button>
          </li>
        ))}
      </ol>
      <h3 className="slate">Facturas emitidas</h3>
      <InvoiceTable invoices={invoices} customers={customers} showCustomer empty="Todavía no hay facturas." />
    </section>
  );
}
