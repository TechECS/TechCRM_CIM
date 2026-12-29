import type { Product } from '../domain/catalog';
import type { Invoice } from '../domain/invoice';
import type { ReasonTree } from '../domain/interaction';
import type { Order, Task } from '../domain/order';

/** Almacén de un tipo de dato. En la segunda etapa lo implementará el servidor. */
export interface Repository<T extends { readonly id: string }> {
  get(id: string): Promise<T | undefined>;
  list(): Promise<readonly T[]>;
  save(...items: readonly T[]): Promise<void>;
}

/** Ejecuta una tarea de una orden. Devuelve null si va bien o el motivo del error. */
export interface TaskExecutor {
  execute(task: Task, order: Order): Promise<string | null>;
}

/** Genera el PDF de cada factura y lo envía por correo. */
export interface InvoiceMailer {
  send(invoices: readonly Invoice[]): Promise<void>;
}

/** Presenta remesas de adeudos SEPA y lee la respuesta del banco. */
export interface BankGateway {
  submit(invoices: readonly Invoice[]): Promise<void>;
  returnedIds(invoices: readonly Invoice[]): Promise<readonly string[]>;
}

/** Lo que cambia de una empresa o un sector a otro. */
export interface OrganizationSettings {
  readonly name: string;
  readonly invoiceSeries: string;
  readonly catalog: readonly Product[];
  readonly queues: readonly string[];
  readonly reasons: ReasonTree;
  readonly outcomes: readonly string[];
  readonly guides: readonly { readonly title: string; readonly text: string }[];
}

export interface Runtime {
  now(): Date;
  newId(): string;
  /** Agente que está usando la aplicación. */
  agent(): string;
}
