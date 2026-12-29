import type { Customer } from '../../../domain/customer';
import { maskIban } from '../../../domain/iban';
import { baseOf, INVOICE_STATUS, PAYMENT_METHODS, totalOf, vatOf, type Invoice } from '../../../domain/invoice';
import { Badge } from '../../components/badge';
import { Dialog } from '../../components/dialog';
import { useAction, useCrm } from '../../crm-context';
import { formatDate, formatMoney, formatPeriod } from '../../format';
import { INVOICE_TONE } from '../../labels';

/** Factura en pantalla. En la segunda etapa este contenido será el PDF. */
export function InvoiceDialog({ invoice, customer, onClose }: { invoice: Invoice; customer: Customer; onClose: () => void }) {
  const { crm } = useCrm();
  const run = useAction();
  const canMarkPaid = invoice.status === 'returned' || (invoice.status === 'sent' && invoice.method === 'transfer');
  return (
    <Dialog title={`Factura ${invoice.number}`} onClose={onClose}>
      <article className="invoice">
        <header>
          <div><b>{crm.settings.name}</b><small>Documento de ejemplo, sin validez fiscal</small></div>
          <Badge tone={INVOICE_TONE[invoice.status]}>{INVOICE_STATUS[invoice.status]}</Badge>
        </header>
        <dl className="facts">
          <div><dt>Cliente</dt><dd>{customer.name}</dd></div>
          <div><dt>NIF</dt><dd>{customer.taxId || 'Sin indicar'}</dd></div>
          <div><dt>Periodo</dt><dd>{formatPeriod(invoice.period)}</dd></div>
          <div><dt>Emitida</dt><dd>{formatDate(invoice.issuedAt)}</dd></div>
          <div><dt>Vence</dt><dd>{formatDate(invoice.dueAt)}</dd></div>
          <div><dt>Pago</dt><dd>{PAYMENT_METHODS[invoice.method]}{customer.iban && invoice.method === 'sepa' ? ` · ${maskIban(customer.iban)}` : ''}</dd></div>
        </dl>
        <table>
          <thead><tr><th>Concepto</th><th className="number">Importe</th></tr></thead>
          <tbody>{invoice.lines.map((line) => <tr key={line.serviceId}><td>{line.concept}</td><td className="number">{formatMoney(line.amountCents)}</td></tr>)}</tbody>
          <tfoot>
            <tr><td>Base</td><td className="number">{formatMoney(baseOf(invoice))}</td></tr>
            <tr><td>IVA (21 %)</td><td className="number">{formatMoney(vatOf(baseOf(invoice)))}</td></tr>
            <tr><th>Total</th><th className="number">{formatMoney(totalOf(invoice))}</th></tr>
          </tfoot>
        </table>
      </article>
      {canMarkPaid && <button type="button" className="primary" onClick={() => run(() => crm.billing.markPaid(invoice), 'Cobro registrado.')}>Registrar cobro</button>}
    </Dialog>
  );
}
