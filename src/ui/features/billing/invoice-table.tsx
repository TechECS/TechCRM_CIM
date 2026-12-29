import { useState } from 'react';
import type { Customer } from '../../../domain/customer';
import { baseOf, INVOICE_STATUS, PAYMENT_METHODS, totalOf, vatOf, type Invoice } from '../../../domain/invoice';
import { Badge } from '../../components/badge';
import { DataTable, type Column } from '../../components/data-table';
import { formatDate, formatMoney, formatPeriod } from '../../format';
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
  const nameOf = (invoice: Invoice) => customerOf(invoice)?.name ?? '';
  const customerColumn: Column<Invoice> = { head: 'Cliente', cell: nameOf, sort: nameOf };
  const selected = invoices.find((invoice) => invoice.id === selectedId);
  const selectedCustomer = selected && customerOf(selected);
  return (
    <>
      <DataTable
        label="Facturas" rows={invoices} rowKey={(invoice) => invoice.id} empty={empty} selectedKey={selectedId} onSelect={(invoice) => setSelectedId(invoice.id)}
        columns={[
          { head: 'Nº factura', cell: (invoice) => invoice.number, sort: (invoice) => invoice.number },
          ...(showCustomer ? [customerColumn] : []),
          { head: 'Periodo', cell: (invoice) => formatPeriod(invoice.period), sort: (invoice) => invoice.period },
          { head: 'Fecha', cell: (invoice) => formatDate(invoice.issuedAt), sort: (invoice) => invoice.issuedAt },
          { head: 'Vencimiento', cell: (invoice) => formatDate(invoice.dueAt), sort: (invoice) => invoice.dueAt },
          { head: 'Pago', cell: (invoice) => PAYMENT_METHODS[invoice.method], sort: (invoice) => invoice.method },
          { head: 'Estado', cell: (invoice) => <Badge tone={INVOICE_TONE[invoice.status]}>{INVOICE_STATUS[invoice.status]}</Badge>, sort: (invoice) => invoice.status },
          { head: 'Base', cell: (invoice) => formatMoney(baseOf(invoice)), sort: baseOf, numeric: true },
          { head: 'IVA', cell: (invoice) => formatMoney(vatOf(baseOf(invoice))), numeric: true },
          { head: 'Total', cell: (invoice) => <b>{formatMoney(totalOf(invoice))}</b>, sort: totalOf, numeric: true },
        ]}
      />
      {selected && selectedCustomer && <InvoiceDialog invoice={selected} customer={selectedCustomer} onClose={() => setSelectedId(null)} />}
    </>
  );
}
