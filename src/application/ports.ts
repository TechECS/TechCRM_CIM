import type { Product } from '../domain/catalog';
import type { Invoice } from '../domain/invoice';
import type { ReasonTree } from '../domain/interaction';
import type { Customer } from '../domain/customer';
import type { Service } from '../domain/service';
import type { OrderLine, Task, TaskResult } from '../domain/order';

/** Almacén de un tipo de dato. En la segunda etapa lo implementará el servidor. */
export interface Repository<T extends { readonly id: string }> {
  get(id: string): Promise<T | undefined>;
  list(): Promise<readonly T[]>;
  save(...items: readonly T[]): Promise<void>;
}

export interface TaskRequest {
  readonly task: Task;
  readonly line: OrderLine;
  readonly customer: Customer;
  readonly customers: readonly Customer[];
}

/** Ejecuta una tarea de una orden en el sistema que corresponda. */
export interface TaskExecutor {
  execute(request: TaskRequest): Promise<TaskResult>;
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

export interface MassIncident {
  readonly ref: string;
  readonly title: string;
  /** Sistemas afectados: los mismos nombres que usa el catálogo. */
  readonly systems: readonly string[];
}
export interface Diagnosis {
  readonly healthy: boolean;
  readonly latencyMs: number;
  readonly detail: string;
}

/** Supervisión de los servicios en marcha. */
export interface Monitoring {
  incidents(): Promise<readonly MassIncident[]>;
  check(service: Service): Promise<Diagnosis>;
}

export interface Campaign {
  readonly title: string;
  readonly text: string;
  readonly productId: string;
}

/** Lo que cambia de una empresa o un sector a otro. */
export interface OrganizationSettings {
  readonly name: string;
  readonly invoiceSeries: string;
  readonly catalog: readonly Product[];
  readonly queues: readonly string[];
  readonly reasons: ReasonTree;
  readonly outcomes: readonly string[];
  readonly campaigns: readonly Campaign[];
  readonly guides: readonly { readonly title: string; readonly text: string }[];
}

export interface Runtime {
  now(): Date;
  newId(): string;
  /** Agente que está usando la aplicación. */
  agent(): string;
}
