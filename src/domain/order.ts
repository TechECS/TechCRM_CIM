import { configErrors, priceOf, type Config, type Product, type ProductOption, type Step } from './catalog';
import { ACTIONS, NEW_HOLDER, type Action } from './action';
import { DomainError } from './errors';
import type { Service } from './service';
import type { Stamp } from './stamp';

export const ORDER_STATUS = {
  running: 'En proceso', failed: 'Con error', exception: 'En excepción', completed: 'Completada', cancelled: 'Anulada',
} as const;
export type OrderStatus = keyof typeof ORDER_STATUS;

export const ACCEPTANCES = { signature: 'Firma digital', email: 'Correo', call: 'Llamada grabada' } as const;
export type Acceptance = keyof typeof ACCEPTANCES;

/** Línea que prepara el agente. Todas menos el alta actúan sobre un servicio contratado. */
export type DraftLine =
  | { readonly action: 'add'; readonly productId: string; readonly config: Config }
  | { readonly action: Exclude<Action, 'add'>; readonly serviceId: string; readonly config: Config };

export interface OrderLine {
  readonly action: Action;
  readonly serviceId: string;
  readonly productId: string;
  readonly name: string;
  readonly billing: 'monthly' | 'once';
  readonly config: Config;
  readonly priceCents: number;
  readonly previousCents: number;
}

export const TASK_STATUS = {
  pending: 'Pendiente', done: 'Hecha', manual: 'Hecha a mano', skipped: 'Omitida', failed: 'Error', exception: 'Excepción',
} as const;

export interface TaskEvent extends Stamp {
  readonly text: string;
}

export interface Task {
  readonly id: string;
  readonly line: number;
  readonly step: Step;
  readonly status: keyof typeof TASK_STATUS;
  readonly attempts: number;
  /** Dato de la línea que hay que corregir cuando la tarea está en excepción. */
  readonly field: string | null;
  readonly ticketRef: string | null;
  readonly log: readonly TaskEvent[];
}

/**
 * Resultado de ejecutar una tarea. Un error es técnico y se reintenta.
 * Una excepción se debe a un dato incorrecto y hay que corregirlo antes.
 */
export type TaskResult =
  | { readonly status: 'done'; readonly message: string }
  | { readonly status: 'failed'; readonly message: string }
  | { readonly status: 'exception'; readonly message: string; readonly field: string | null };

export interface Order {
  readonly id: string;
  readonly ref: string;
  readonly customerId: string;
  readonly agent: string;
  readonly createdAt: string;
  readonly acceptance: Acceptance;
  readonly status: OrderStatus;
  /** Se está anulando: las tareas pendientes deshacen lo que ya se había hecho. */
  readonly cancelling: boolean;
  readonly lines: readonly OrderLine[];
  readonly tasks: readonly Task[];
}

export interface OrderContext {
  readonly catalog: readonly Product[];
  /** Servicios del cliente que no están de baja. */
  readonly services: readonly Service[];
}

export function draftErrors(draft: readonly DraftLine[], context: OrderContext): string[] {
  if (!draft.length) return ['Añade al menos una línea a la orden.'];
  const errors: string[] = [];
  const touched = draft.flatMap((line) => (line.action === 'add' ? [] : [line.serviceId]));
  if (new Set(touched).size !== touched.length) errors.push('Hay varias líneas sobre el mismo servicio.');

  const leaving = new Set(draft.flatMap((line) => (line.action === 'remove' || line.action === 'transfer' ? [line.serviceId] : [])));
  const kept = context.services.filter((service) => !leaving.has(service.id)).map((service) => service.productId);
  const added = draft.flatMap((line) => (line.action === 'add' ? [line.productId] : []));
  const available = new Set([...kept, ...added]);
  const products = [...available].map((id) => findProduct(context, id));
  const provided = new Set(products.map((product) => product.provides ?? product.id));
  for (const product of products) {
    for (const required of product.requires) {
      if (!provided.has(required)) errors.push(`${product.name} necesita ${findProduct(context, required).name}.`);
    }
  }
  for (const line of draft) {
    const product = productOfLine(line, context);
    if (line.action !== 'add') {
      const { status } = findService(context, line.serviceId);
      const expected = line.action === 'resume' ? 'suspended' : 'active';
      if (line.action !== 'remove' && status !== expected) errors.push(`${product.name}: el servicio debe estar ${expected === 'active' ? 'activo' : 'suspendido'}.`);
    }
    const subject = { options: optionsFor(line.action, product) };
    errors.push(...configErrors(subject, line.config).map((message) => `${product.name}. ${message}`));
  }
  return errors;
}

export function priceLines(draft: readonly DraftLine[], context: OrderContext, newId: () => string): OrderLine[] {
  return draft.map((line) => {
    const product = productOfLine(line, context);
    const service = line.action === 'add' ? null : findService(context, line.serviceId);
    const keepsConfig = line.action !== 'add' && line.action !== 'change';
    const priceCents = line.action === 'add' || line.action === 'change' ? priceOf(product, line.config) : (service?.priceCents ?? 0);
    const isCharged = (status: Service['status'] | undefined) => status === 'active';
    return {
      action: line.action,
      serviceId: service?.id ?? newId(),
      productId: product.id,
      name: product.name,
      billing: product.billing,
      config: keepsConfig ? { ...service?.config, ...line.config } : line.config,
      priceCents: ACTIONS[line.action].charged ? priceCents : 0,
      previousCents: isCharged(service?.status) ? (service?.priceCents ?? 0) : 0,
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
    stepsFor(line, context).map((step): Task => ({
      id: newId(), line: index, step, status: 'pending', attempts: 0, field: null, ticketRef: null, log: [],
    })),
  );
  return { ...header, status: 'running', cancelling: false, lines, tasks };
}

export const isBlocked = (order: Order) => order.status === 'failed' || order.status === 'exception';
export const isActive = (order: Order) => order.status === 'running' || isBlocked(order);
export const blockedTask = (order: Order) =>
  isBlocked(order) ? order.tasks.find((task) => task.status === 'failed' || task.status === 'exception') : undefined;
export const nextTask = (order: Order): Task | undefined =>
  order.status === 'running' ? order.tasks.find((task) => task.status === 'pending') : undefined;

export function recordTaskResult(order: Order, taskId: string, result: TaskResult, at: string): Order {
  return changeTask(order, taskId, (task) => ({
    ...task,
    status: result.status,
    attempts: task.attempts + 1,
    field: result.status === 'exception' ? result.field : null,
    log: [...task.log, { at, agent: task.step.system, text: result.message }],
  }));
}

export function retryTask(order: Order, taskId: string, stamp: Stamp): Order {
  const task = requireBlocked(order, taskId);
  if (task.field) throw new DomainError('Corrige el dato antes de reintentar la tarea.');
  return reopen(order, task, stamp, 'Reintento solicitado.');
}

/** Corrige el dato que provocó la excepción y vuelve a lanzar la tarea. */
export function correctTask(order: Order, taskId: string, value: string, catalog: readonly Product[], stamp: Stamp): Order {
  const task = requireBlocked(order, taskId);
  const line = order.lines[task.line];
  const product = catalog.find((candidate) => candidate.id === line?.productId);
  const option = line && product && optionsFor(line.action, product).find((candidate) => candidate.key === task.field);
  if (!line || !product || !option || option.type !== 'text') throw new DomainError('Esta tarea no tiene datos que corregir.');
  const config = { ...line.config, [option.key]: value.trim() };
  if (config[option.key] === line.config[option.key]) throw new DomainError('El dato es el mismo que ha provocado la excepción.');
  const [error] = configErrors({ options: [option] }, config);
  if (error) throw new DomainError(error);
  const lines = order.lines.map((item, index) => (index === task.line ? { ...item, config } : item));
  return reopen({ ...order, lines }, task, stamp, `${option.label}: ${line.config[option.key]} → ${config[option.key]}.`);
}

/** Da por hecha una tarea que se ha resuelto fuera del sistema. */
export function completeTaskManually(order: Order, taskId: string, reason: string, stamp: Stamp): Order {
  requireBlocked(order, taskId);
  if (!reason.trim()) throw new DomainError('Explica cómo se ha resuelto la tarea.');
  return changeTask(order, taskId, (task) => ({
    ...task, status: 'manual', field: null, log: [...task.log, { ...stamp, text: `Completada a mano: ${reason.trim()}` }],
  }));
}

export function linkTicket(order: Order, taskId: string, ticketRef: string, stamp: Stamp): Order {
  return changeTask(order, taskId, (task) => ({
    ...task, ticketRef, log: [...task.log, { ...stamp, text: `Escalada en el ticket ${ticketRef}.` }],
  }));
}

export function requireBlocked(order: Order, taskId: string): Task {
  const task = blockedTask(order);
  if (task?.id !== taskId) throw new DomainError('La tarea ya no está detenida.');
  return task;
}

function reopen(order: Order, target: Task, stamp: Stamp, text: string): Order {
  return changeTask(order, target.id, (task) => ({
    ...task, status: 'pending', field: null, log: [...task.log, { ...stamp, text }],
  }));
}

/** El estado de la orden se deduce siempre del de sus tareas. */
function changeTask(order: Order, taskId: string, change: (task: Task) => Task): Order {
  const tasks = order.tasks.map((task) => (task.id === taskId ? change(task) : task));
  const has = (status: Task['status']) => tasks.some((task) => task.status === status);
  const status = has('exception') ? 'exception' : has('failed') ? 'failed' : has('pending') ? 'running' : order.cancelling ? 'cancelled' : 'completed';
  return { ...order, tasks, status };
}

/** Omite lo que falta y añade las tareas que deshacen lo ya hecho, en orden inverso. */
export function cancelOrder(order: Order, stamp: Stamp, newId: () => string): Order {
  if (!isActive(order)) throw new DomainError('La orden ya está terminada.');
  if (order.cancelling) throw new DomainError('La orden ya se está anulando.');
  const undo = order.tasks
    .filter((task) => task.step.undo && (task.status === 'done' || task.status === 'manual'))
    .reverse()
    .map((task): Task => ({
      id: newId(), line: task.line, status: 'pending', attempts: 0, field: null, ticketRef: null, log: [],
      step: { key: `undo-${task.step.key}`, name: task.step.undo ?? '', system: task.step.system },
    }));
  const skipped = order.tasks.map((task): Task =>
    task.status === 'done' || task.status === 'manual'
      ? task
      : { ...task, status: 'skipped', field: null, log: [...task.log, { ...stamp, text: 'Omitida al anular la orden.' }] });
  return { ...order, cancelling: true, tasks: [...skipped, ...undo], status: undo.length ? 'running' : 'cancelled' };
}

export interface ServiceChange {
  readonly service: Service;
  /** NIF del nuevo titular, si el servicio cambia de cliente. */
  readonly newHolder: string | null;
}

/** Cambios en los servicios al completar una orden. */
export function resultingServices(order: Order, context: OrderContext, at: string): ServiceChange[] {
  return order.lines.map((line) => {
    const product = findProduct(context, line.productId);
    const current = context.services.find((service) => service.id === line.serviceId);
    const { [NEW_HOLDER]: newHolder, ...config } = line.config;
    const service: Service = {
      id: line.serviceId,
      customerId: order.customerId,
      productId: product.id,
      name: product.name,
      family: product.family,
      billing: product.billing,
      priceCents: line.action === 'add' || line.action === 'change' ? line.priceCents : (current?.priceCents ?? 0),
      config,
      status: ACTIONS[line.action].result,
      since: current?.since ?? at,
    };
    return { service, newHolder: line.action === 'transfer' ? String(newHolder) : null };
  });
}

function stepsFor(line: OrderLine, context: OrderContext): readonly Step[] {
  const product = findProduct(context, line.productId);
  return line.action === 'add' ? product.steps : ACTIONS[line.action].steps(product.system);
}

/** Datos que pide cada operación. */
export const optionsFor = (action: Action, product: Product): readonly ProductOption[] =>
  action === 'add' || action === 'change' ? product.options : ACTIONS[action].options;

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
  if (!service) throw new DomainError('El servicio ya no está contratado.');
  return service;
}
