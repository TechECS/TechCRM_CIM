import { useState } from 'react';
import type { Customer } from '../../../domain/customer';
import { INVOICE_STATUS, PAYMENT_METHODS, totalOf, type Invoice } from '../../../domain/invoice';
import { Badge } from '../../components/badge';
import { formatMoney, formatPeriod } from '../../format';
import { INVOICE_TONE } from '../../labels';
import { InvoiceDialog } from './invoice-dialog';

export function InvoiceTable({ invoices, customers, showCustomer, empty }: {
  invoices: readonly Invoice[];
  customers: readonly Customer[];
  showCustomer?: boolean;
  empty: string;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const customerOf = (invoice: Invoice) => customers.find((customer) => customer.id === invoice.customerId);
  const selected = invoices.find((invoice) => invoice.id === selectedId);
  const selectedCustomer = selected && customerOf(selected);
  if (!invoices.length) return <p className="empty">{empty}</p>;
  return (
    <>
      <table className="cards">
        <thead><tr><th>Factura</th>{showCustomer && <th>Cliente</th>}<th>Periodo</th><th>Pago</th><th>Estado</th><th className="number">Total</th></tr></thead>
        <tbody>
          {invoices.map((invoice) => (
            <tr key={invoice.id}>
              <td data-label="Factura"><button type="button" className="link" onClick={() => setSelectedId(invoice.id)}>{invoice.number}</button></td>
              {showCustomer && <td data-label="Cliente">{customerOf(invoice)?.name}</td>}
              <td data-label="Periodo">{formatPeriod(invoice.period)}</td>
              <td data-label="Pago">{PAYMENT_METHODS[invoice.method]}</td>
              <td data-label="Estado"><Badge tone={INVOICE_TONE[invoice.status]}>{INVOICE_STATUS[invoice.status]}</Badge></td>
              <td data-label="Total" className="number">{formatMoney(totalOf(invoice))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {selected && selectedCustomer && <InvoiceDialog invoice={selected} customer={selectedCustomer} onClose={() => setSelectedId(null)} />}
    </>
  );
}
