import { configErrors, priceOf, type Config, type Product } from './catalog';
import { DomainError } from './errors';
import type { Service } from './service';

export const ORDER_STATUS = {
  running: 'En proceso', failed: 'Con error', completed: 'Completada', cancelled: 'Anulada',
} as const;
export type OrderStatus = keyof typeof ORDER_STATUS;

export const ACCEPTANCES = { signature: 'Firma digital', email: 'Correo', call: 'Llamada grabada' } as const;
export type Acceptance = keyof typeof ACCEPTANCES;

/** Línea que prepara el agente. Añade, modifica o da de baja un servicio. */
export type DraftLine =
  | { readonly action: 'add'; readonly productId: string; readonly config: Config }
  | { readonly action: 'change'; readonly serviceId: string; readonly config: Config }
  | { readonly action: 'remove'; readonly serviceId: string };

export interface OrderLine {
  readonly action: DraftLine['action'];
  readonly serviceId: string;
  readonly productId: string;
  readonly name: string;
  readonly billing: 'monthly' | 'once';
  readonly config: Config;
  readonly priceCents: number;
  readonly previousCents: number;
}

export interface Task {
  readonly id: string;
  readonly line: number;
  readonly name: string;
  readonly status: 'pending' | 'done' | 'failed';
  readonly attempts: number;
  readonly error: string | null;
}

export interface Order {
  readonly id: string;
  readonly ref: string;
  readonly customerId: string;
  readonly agent: string;
  readonly createdAt: string;
  readonly acceptance: Acceptance;
  readonly status: OrderStatus;
  readonly lines: readonly OrderLine[];
  readonly tasks: readonly Task[];
}

export interface OrderContext {
  readonly catalog: readonly Product[];
  /** Servicios activos del cliente. */
  readonly services: readonly Service[];
}

export function draftErrors(draft: readonly DraftLine[], context: OrderContext): string[] {
  if (!draft.length) return ['Añade al menos una línea a la orden.'];
  const errors: string[] = [];
  const touched = draft.flatMap((line) => (line.action === 'add' ? [] : [line.serviceId]));
  if (new Set(touched).size !== touched.length) errors.push('Hay varias líneas sobre el mismo servicio.');

  const removed = new Set(draft.flatMap((line) => (line.action === 'remove' ? [line.serviceId] : [])));
  const kept = context.services.filter((service) => !removed.has(service.id)).map((service) => service.productId);
  const added = draft.flatMap((line) => (line.action === 'add' ? [line.productId] : []));
  const available = new Set([...kept, ...added]);
  for (const productId of available) {
    const product = findProduct(context, productId);
    for (const required of product.requires) {
      if (!available.has(required)) errors.push(`${product.name} necesita ${findProduct(context, required).name}.`);
    }
  }
  for (const line of draft) {
    if (line.action === 'remove') continue;
    const product = productOfLine(line, context);
    errors.push(...configErrors(product, line.config).map((message) => `${product.name}. ${message}`));
  }
  return errors;
}

export function priceLines(draft: readonly DraftLine[], context: OrderContext, newId: () => string): OrderLine[] {
  return draft.map((line) => {
    const product = productOfLine(line, context);
    const service = line.action === 'add' ? null : findService(context, line.serviceId);
    const config = line.action === 'remove' ? (service?.config ?? {}) : line.config;
    return {
      action: line.action,
      serviceId: service?.id ?? newId(),
      productId: product.id,
      name: product.name,
      billing: product.billing,
      config,
      priceCents: line.action === 'remove' ? 0 : priceOf(product, config),
      previousCents: service?.priceCents ?? 0,
    };
  });
}

export function placeOrder(
  draft: readonly DraftLine[],
  context: OrderContext,
  header: Pick<Order, 'id' | 'ref' | 'customerId' | 'agent' | 'createdAt' | 'acceptance'>,
  newId: () => string,
): Order {
  const [error] = draftErrors(draft, context);
  if (error) throw new DomainError(error);
  const lines = priceLines(draft, context, newId);
  const tasks = lines.flatMap((line, index) =>
    stepsFor(line, context).map((name): Task => ({
      id: newId(), line: index, name, status: 'pending', attempts: 0, error: null,
    })),
  );
  return { ...header, status: 'running', lines, tasks };
}

export const nextTask = (order: Order): Task | undefined =>
  order.status === 'running' ? order.tasks.find((task) => task.status === 'pending') : undefined;

/** Anota el resultado de una tarea. Un error detiene la orden hasta que alguien la reintente. */
export function recordTaskResult(order: Order, taskId: string, error: string | null): Order {
  const tasks = order.tasks.map((task): Task =>
    task.id === taskId
      ? { ...task, status: error ? 'failed' : 'done', attempts: task.attempts + 1, error }
      : task,
  );
  const status = error ? 'failed' : tasks.every((task) => task.status === 'done') ? 'completed' : 'running';
  return { ...order, tasks, status };
}

export function retryOrder(order: Order): Order {
  if (order.status !== 'failed') throw new DomainError('La orden no tiene errores que reintentar.');
  const tasks = order.tasks.map((task): Task => (task.status === 'failed' ? { ...task, status: 'pending' } : task));
  return { ...order, tasks, status: 'running' };
}

export function cancelOrder(order: Order): Order {
  if (order.status === 'completed' || order.status === 'cancelled') {
    throw new DomainError('La orden ya está terminada.');
  }
  return { ...order, status: 'cancelled' };
}

/** Servicios que resultan de una orden completada. */
export function resultingServices(order: Order, context: OrderContext, at: string): Service[] {
  return order.lines.map((line): Service => {
    const product = findProduct(context, line.productId);
    const current = context.services.find((service) => service.id === line.serviceId);
    return {
      id: line.serviceId,
      customerId: order.customerId,
      productId: product.id,
      name: product.name,
      family: product.family,
      billing: product.billing,
      priceCents: line.action === 'remove' ? line.previousCents : line.priceCents,
      config: line.config,
      status: line.action === 'remove' ? 'cancelled' : 'active',
      since: current?.since ?? at,
    };
  });
}

function stepsFor(line: OrderLine, context: OrderContext): readonly string[] {
  if (line.action === 'add') return findProduct(context, line.productId).steps;
  if (line.action === 'change') return ['Aplicar la nueva configuración', 'Actualizar la cuota'];
  return ['Guardar una copia final', 'Retirar el servicio', 'Detener la facturación'];
}

function productOfLine(line: DraftLine, context: OrderContext): Product {
  return findProduct(context, line.action === 'add' ? line.productId : findService(context, line.serviceId).productId);
}

function findProduct(context: OrderContext, id: string): Product {
  const product = context.catalog.find((candidate) => candidate.id === id);
  if (!product) throw new DomainError('El producto no está en el catálogo.');
  return product;
}

function findService(context: OrderContext, id: string): Service {
  const service = context.services.find((candidate) => candidate.id === id);
  if (!service) throw new DomainError('El servicio ya no está activo.');
  return service;
}
