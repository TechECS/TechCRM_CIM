import type { Customer } from '../domain/customer';
import {
  draftInvoices, issueInvoice, moveInvoice, nextNumber, type Invoice, type InvoiceDraft, type Period,
} from '../domain/invoice';
import type { Service } from '../domain/service';
import type { BankGateway, InvoiceMailer, OrganizationSettings, Repository, Runtime } from './ports';

/** Ciclo de facturación: emitir, enviar, llevar al banco y conciliar los cobros. */
export class Billing {
  constructor(
    private readonly invoices: Repository<Invoice>,
    private readonly customers: Repository<Customer>,
    private readonly services: Repository<Service>,
    private readonly mailer: InvoiceMailer,
    private readonly bank: BankGateway,
    private readonly settings: OrganizationSettings,
    private readonly runtime: Runtime,
  ) {}

  async list(): Promise<readonly Invoice[]> {
    return [...(await this.invoices.list())].sort((a, b) => b.number.localeCompare(a.number));
  }

  async listFor(customerId: string): Promise<readonly Invoice[]> {
    return (await this.list()).filter((invoice) => invoice.customerId === customerId);
  }

  async preview(period: Period): Promise<readonly InvoiceDraft[]> {
    return draftInvoices(period, await this.customers.list(), await this.services.list(), await this.invoices.list());
  }

  async issue(period: Period): Promise<readonly Invoice[]> {
    const at = this.runtime.now();
    const series = `${this.settings.invoiceSeries}-${at.getFullYear()}-`;
    const first = nextNumber(series, await this.invoices.list());
    const issued = (await this.preview(period)).map((draft, index) =>
      issueInvoice(draft, { id: this.runtime.newId(), number: series + String(first + index).padStart(4, '0'), at }));
    await this.invoices.save(...issued);
    return issued;
  }

  async send(period: Period): Promise<readonly Invoice[]> {
    const pending = await this.inStatus(period, 'issued');
    await this.mailer.send(pending);
    return this.moveAll(pending.map((invoice) => moveInvoice(invoice, 'sent')));
  }

  /** Agrupa en una remesa las facturas domiciliadas que ya se han enviado. */
  async remit(period: Period): Promise<readonly Invoice[]> {
    const pending = (await this.inStatus(period, 'sent')).filter((invoice) => invoice.method === 'sepa');
    await this.bank.submit(pending);
    return this.moveAll(pending.map((invoice) => moveInvoice(invoice, 'remitted')));
  }

  /** Aplica la respuesta del banco a las facturas remesadas. */
  async reconcile(period: Period): Promise<readonly Invoice[]> {
    const pending = await this.inStatus(period, 'remitted');
    const returned = new Set(await this.bank.returnedIds(pending));
    return this.moveAll(pending.map((invoice) => moveInvoice(invoice, returned.has(invoice.id) ? 'returned' : 'paid')));
  }

  async markPaid(invoice: Invoice): Promise<void> {
    await this.moveAll([moveInvoice(invoice, 'paid')]);
  }

  private async inStatus(period: Period, status: Invoice['status']) {
    return (await this.invoices.list()).filter((invoice) => invoice.period === period && invoice.status === status);
  }

  private async moveAll(invoices: readonly Invoice[]) {
    await this.invoices.save(...invoices);
    return invoices;
  }
}
