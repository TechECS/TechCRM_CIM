import { DomainError } from '../domain/errors';
import type { Customer } from '../domain/customer';
import {
  cancelOrder, draftErrors, nextTask, placeOrder, priceLines, recordTaskResult, resultingServices, retryOrder,
  type Acceptance, type DraftLine, type Order, type OrderContext, type OrderLine,
} from '../domain/order';
import type { Service } from '../domain/service';
import type { OrganizationSettings, Repository, Runtime, TaskExecutor } from './ports';
import { reference } from './reference';

export interface OrderPreview {
  readonly lines: readonly OrderLine[];
  readonly errors: readonly string[];
}

export class Orders {
  constructor(
    private readonly orders: Repository<Order>,
    private readonly services: Repository<Service>,
    private readonly customers: Repository<Customer>,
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
    const pending = (await this.listFor(customerId)).find((order) => order.status === 'running' || order.status === 'failed');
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
    const error = await this.executor.execute(task, before);
    const current = await this.get(id);
    if (nextTask(current)?.id !== task.id) return current;
    const order = recordTaskResult(current, task.id, error);
    if (order.status === 'completed') await this.applyToCustomer(order);
    await this.orders.save(order);
    return order;
  }

  retry(id: string) {
    return this.change(id, retryOrder);
  }

  cancel(id: string) {
    return this.change(id, cancelOrder);
  }

  private async applyToCustomer(order: Order): Promise<void> {
    const at = this.runtime.now().toISOString();
    await this.services.save(...resultingServices(order, await this.contextFor(order.customerId), at));
    const customer = await this.customers.get(order.customerId);
    if (customer?.status === 'lead') await this.customers.save({ ...customer, status: 'active' });
  }

  private async contextFor(customerId: string): Promise<OrderContext> {
    const services = (await this.services.list()).filter(
      (service) => service.customerId === customerId && service.status === 'active',
    );
    return { catalog: this.settings.catalog, services };
  }

  private async change(id: string, apply: (order: Order) => Order): Promise<Order> {
    const order = apply(await this.get(id));
    await this.orders.save(order);
    return order;
  }

  private async get(id: string): Promise<Order> {
    const order = await this.orders.get(id);
    if (!order) throw new DomainError('No se encuentra la orden.');
    return order;
  }
}
