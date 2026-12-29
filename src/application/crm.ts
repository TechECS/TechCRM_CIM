import type { Customer } from '../domain/customer';
import type { Interaction } from '../domain/interaction';
import type { Invoice } from '../domain/invoice';
import type { Order } from '../domain/order';
import type { Service } from '../domain/service';
import type { Ticket } from '../domain/ticket';
import { Billing } from './billing';
import { Customers } from './customers';
import { Interactions } from './interactions';
import { Orders } from './orders';
import type { BankGateway, InvoiceMailer, Monitoring, OrganizationSettings, Repository, Runtime, TaskExecutor } from './ports';
import { Tickets } from './tickets';

export interface CrmDependencies {
  readonly customers: Repository<Customer>;
  readonly services: Repository<Service>;
  readonly invoices: Repository<Invoice>;
  readonly interactions: Repository<Interaction>;
  readonly tickets: Repository<Ticket>;
  readonly orders: Repository<Order>;
  readonly executor: TaskExecutor;
  readonly mailer: InvoiceMailer;
  readonly bank: BankGateway;
  readonly monitoring: Monitoring;
  readonly settings: OrganizationSettings;
  readonly runtime: Runtime;
}

export interface Crm {
  readonly settings: OrganizationSettings;
  readonly customers: Customers;
  readonly interactions: Interactions;
  readonly tickets: Tickets;
  readonly orders: Orders;
  readonly billing: Billing;
  readonly monitoring: Monitoring;
}

export function createCrm(deps: CrmDependencies): Crm {
  const { settings, runtime } = deps;
  const tickets = new Tickets(deps.tickets, settings, runtime);
  return {
    settings,
    customers: new Customers(deps.customers, deps.services, runtime),
    interactions: new Interactions(deps.interactions, settings, runtime),
    tickets,
    orders: new Orders(deps.orders, deps.services, deps.customers, tickets, deps.executor, settings, runtime),
    billing: new Billing(deps.invoices, deps.customers, deps.services, deps.mailer, deps.bank, settings, runtime),
    monitoring: deps.monitoring,
  };
}
