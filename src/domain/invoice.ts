import type { Customer } from './customer';
import { DomainError } from './errors';
import type { Service } from './service';

export const INVOICE_STATUS = {
  issued: 'Emitida', sent: 'Enviada', remitted: 'En el banco', paid: 'Cobrada', returned: 'Devuelta',
} as const;
export type InvoiceStatus = keyof typeof INVOICE_STATUS;

export const PAYMENT_METHODS = { sepa: 'Domiciliación SEPA', transfer: 'Transferencia' } as const;

/** Mes de facturación con formato AAAA-MM. */
export type Period = string;

export interface InvoiceLine {
  readonly serviceId: string;
  readonly concept: string;
  readonly amountCents: number;
}

export interface Invoice {
  readonly id: string;
  readonly number: string;
  readonly period: Period;
  readonly customerId: string;
  readonly method: keyof typeof PAYMENT_METHODS;
  readonly issuedAt: string;
  readonly dueAt: string;
  readonly lines: readonly InvoiceLine[];
  readonly status: InvoiceStatus;
}

export type InvoiceDraft = Pick<Invoice, 'customerId' | 'period' | 'method' | 'lines'>;

export const VAT_RATE = 0.21;
export const vatOf = (cents: number) => Math.round(cents * VAT_RATE);
export const baseOf = (invoice: Pick<Invoice, 'lines'>) => invoice.lines.reduce((sum, line) => sum + line.amountCents, 0);
export const totalOf = (invoice: Pick<Invoice, 'lines'>) => baseOf(invoice) + vatOf(baseOf(invoice));

const PAYMENT_DAYS = 15;

export const isUnpaid = (invoice: Invoice, now: Date) =>
  invoice.status === 'returned' || (invoice.status !== 'paid' && new Date(invoice.dueAt) < now);
export const debtOf = (invoices: readonly Invoice[], now: Date) =>
  invoices.filter((invoice) => isUnpaid(invoice, now)).reduce((sum, invoice) => sum + totalOf(invoice), 0);

/**
 * Facturas que faltan por emitir en un periodo. Repetirlo no duplica nada:
 * cada cuota se factura una vez al mes y cada pago único, una sola vez.
 */
export function draftInvoices(
  period: Period,
  customers: readonly Customer[],
  services: readonly Service[],
  invoices: readonly Invoice[],
): InvoiceDraft[] {
  return customers.flatMap((customer): InvoiceDraft[] => {
    const billed = invoices.filter((invoice) => invoice.customerId === customer.id);
    const isBilled = (service: Service) =>
      billed.some((invoice) =>
        (service.billing === 'once' || invoice.period === period) &&
        invoice.lines.some((line) => line.serviceId === service.id));
    const lines = services
      .filter((service) => service.customerId === customer.id && service.status === 'active')
      .filter((service) => service.since.slice(0, 7) <= period && !isBilled(service))
      .map((service) => ({ serviceId: service.id, concept: service.name, amountCents: service.priceCents }));
    return lines.length ? [{ customerId: customer.id, period, method: customer.iban ? 'sepa' : 'transfer', lines }] : [];
  });
}

export function issueInvoice(draft: InvoiceDraft, header: { id: string; number: string; at: Date }): Invoice {
  const dueAt = new Date(header.at.getTime() + PAYMENT_DAYS * 86_400_000).toISOString();
  return { ...draft, id: header.id, number: header.number, issuedAt: header.at.toISOString(), dueAt, status: 'issued' };
}

/** Número correlativo dentro de la serie anual: DEMO-2026-0007. */
export function nextNumber(series: string, invoices: readonly Invoice[]): number {
  const used = invoices.filter((invoice) => invoice.number.startsWith(series)).map((invoice) => Number(invoice.number.slice(series.length)));
  return Math.max(0, ...used) + 1;
}

export function moveInvoice(invoice: Invoice, status: InvoiceStatus): Invoice {
  const allowed: Record<InvoiceStatus, readonly InvoiceStatus[]> = {
    issued: ['sent'],
    sent: invoice.method === 'sepa' ? ['remitted'] : ['paid'],
    remitted: ['paid', 'returned'],
    returned: ['remitted', 'paid'],
    paid: [],
  };
  if (!allowed[invoice.status].includes(status)) {
    throw new DomainError(`La factura ${invoice.number} no puede pasar de «${INVOICE_STATUS[invoice.status]}» a «${INVOICE_STATUS[status]}».`);
  }
  return { ...invoice, status };
}
