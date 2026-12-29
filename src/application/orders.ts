import { DomainError } from '../domain/errors';
import { normalizeTaxId, type Customer } from '../domain/customer';
import {
  cancelOrder, completeTaskManually, correctTask, draftErrors, isActive, linkTicket, nextTask, placeOrder, priceLines,
  recordTaskResult, requireBlocked, resultingServices, retryTask,
  type Acceptance, type DraftLine, type Order, type OrderContext, type OrderLine,
} from '../domain/order';
import type { Service } from '../domain/service';
import type { Stamp } from '../domain/stamp';
import type { OrganizationSettings, Repository, Runtime, TaskExecutor } from './ports';
import { reference } from './reference';
import type { Tickets } from './tickets';

export interface OrderPreview {
  readonly lines: readonly OrderLine[];
  readonly errors: readonly string[];
}

export class Orders {
  constructor(
    private readonly orders: Repository<Order>,
    private readonly services: Repository<Service>,
    private readonly customers: Repository<Customer>,
    private readonly tickets: Pick<Tickets, 'open'>,
    private readonly executor: TaskExecutor,
    private readonly settings: OrganizationSettings,
    private readonly runtime: Runtime,
  ) {}

  async list(): Promise<readonly Order[]> {
    return [...(await this.orders.list())].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async listFor(customerId: string): Promise<readonly Order[]> {
    return (await this.list()).filter((order) => order.customerId === customerId);
  }

  async preview(customerId: string, draft: readonly DraftLine[]): Promise<OrderPreview> {
    const context = await this.contextFor(customerId);
    return { lines: priceLines(draft, context, this.runtime.newId), errors: draftErrors(draft, context) };
  }

  async place(customerId: string, draft: readonly DraftLine[], acceptance: Acceptance): Promise<Order> {
    const pending = (await this.listFor(customerId)).find(isActive);
    if (pending) throw new DomainError(`Termina o anula antes la orden ${pending.ref}.`);
    const id = this.runtime.newId();
    const order = placeOrder(draft, await this.contextFor(customerId), {
      id,
      ref: reference('OT', id),
      customerId,
      agent: this.runtime.agent(),
      createdAt: this.runtime.now().toISOString(),
      acceptance,
    }, this.runtime.newId);
    await this.orders.save(order);
    return order;
  }

  /** Ejecuta la siguiente tarea pendiente. Al completar la última, actualiza los servicios. */
  async advance(id: string): Promise<Order> {
    const before = await this.get(id);
    const task = nextTask(before);
    if (!task) return before;
    const line = before.lines[task.line];
    const customers = await this.customers.list();
    const customer = customers.find((candidate) => candidate.id === before.customerId);
    if (!line || !customer) throw new DomainError('La orden está incompleta.');
    const result = await this.executor.execute({ task, line, customer, customers });
    const current = await this.get(id);
    if (nextTask(current)?.id !== task.id) return current;
    const order = recordTaskResult(current, task.id, result, this.stamp().at);
    return this.store(order);
  }

  retryTask(id: string, taskId: string) {
    return this.change(id, (order) => retryTask(order, taskId, this.stamp()));
  }

  correctTask(id: string, taskId: string, value: string) {
    return this.change(id, (order) => correctTask(order, taskId, value, this.settings.catalog, this.stamp()));
  }

  completeTask(id: string, taskId: string, reason: string) {
    return this.change(id, (order) => completeTaskManually(order, taskId, reason, this.stamp()));
  }

  /** Abre un ticket para que otro equipo desbloquee la tarea. */
  async escalateTask(id: string, taskId: string, queue: string): Promise<Order> {
    const order = await this.get(id);
    const task = requireBlocked(order, taskId);
    if (task.ticketRef) throw new DomainError(`La tarea ya está escalada en ${task.ticketRef}.`);
    const ticket = await this.tickets.open({
      customerId: order.customerId,
      title: `${order.ref}: ${task.step.name}. ${task.log.at(-1)?.text ?? ''}`,
      priority: 'P2',
      queue,
    });
    return this.change(id, (current) => linkTicket(current, taskId, ticket.ref, this.stamp()));
  }

  cancel(id: string) {
    return this.change(id, (order) => cancelOrder(order, this.stamp(), this.runtime.newId));
  }

  private async applyToCustomer(order: Order): Promise<void> {
    const at = this.runtime.now().toISOString();
    const customers = await this.customers.list();
    const services = resultingServices(order, await this.contextFor(order.customerId), at).map(({ service, newHolder }) => {
      if (!newHolder) return service;
      const holder = customers.find((candidate) => candidate.taxId === normalizeTaxId(newHolder));
      if (!holder) throw new DomainError(`No hay ningún cliente con el NIF ${newHolder}.`);
      return { ...service, customerId: holder.id };
    });
    await this.services.save(...services);
    const customer = customers.find((candidate) => candidate.id === order.customerId);
    if (customer?.status === 'lead') await this.customers.save({ ...customer, status: 'active' });
  }

  private async contextFor(customerId: string): Promise<OrderContext> {
    const services = (await this.services.list()).filter(
      (service) => service.customerId === customerId && service.status !== 'cancelled',
    );
    return { catalog: this.settings.catalog, services };
  }

  private async change(id: string, apply: (order: Order) => Order): Promise<Order> {
    return this.store(apply(await this.get(id)));
  }

  /** Guarda la orden y, si acaba de completarse, actualiza los servicios del cliente. */
  private async store(order: Order): Promise<Order> {
    if (order.status === 'completed') await this.applyToCustomer(order);
    await this.orders.save(order);
    return order;
  }

  private stamp(): Stamp {
    return { agent: this.runtime.agent(), at: this.runtime.now().toISOString() };
  }

  private async get(id: string): Promise<Order> {
    const order = await this.orders.get(id);
    if (!order) throw new DomainError('No se encuentra la orden.');
    return order;
  }
}
