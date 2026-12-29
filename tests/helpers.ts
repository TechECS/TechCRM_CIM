import { createCrm } from '../src/application/crm';
import type { TaskResult } from '../src/domain/order';
import type { Repository } from '../src/application/ports';
import { createSeed, RETURNING_CUSTOMER } from '../src/infrastructure/demo/seed';
import { techEcsSettings } from '../src/infrastructure/demo/settings';

class MemoryRepository<T extends { readonly id: string }> implements Repository<T> {
  private readonly items: Map<string, T>;
  constructor(seed: readonly T[]) { this.items = new Map(seed.map((item) => [item.id, item])); }
  async get(id: string) { return this.items.get(id); }
  async list() { return [...this.items.values()]; }
  async save(...items: readonly T[]) { for (const item of items) this.items.set(item.id, item); }
}

export const OK: TaskResult = { status: 'done', message: 'Hecho.' };
export const NOW = new Date('2026-12-29T10:00:00Z');
export const PERIOD = '2026-12';

/** CRM en memoria, con reloj fijo e identificadores previsibles. */
export function createTestCrm() {
  const seed = createSeed(NOW);
  const state = { agent: 'Ana', taskResult: OK as TaskResult };
  let sequence = 0;
  const crm = createCrm({
    customers: new MemoryRepository(seed.customers),
    services: new MemoryRepository(seed.services),
    invoices: new MemoryRepository(seed.invoices),
    interactions: new MemoryRepository(seed.interactions),
    tickets: new MemoryRepository(seed.tickets),
    orders: new MemoryRepository([]),
    executor: { execute: async () => state.taskResult },
    mailer: { send: async () => {} },
    bank: {
      submit: async () => {},
      returnedIds: async (invoices) => invoices.filter((i) => i.customerId === RETURNING_CUSTOMER).map((i) => i.id),
    },
    monitoring: { incidents: async () => [], check: async () => ({ healthy: true, latencyMs: 1, detail: '' }) },
    settings: techEcsSettings,
    runtime: { now: () => NOW, newId: () => `id${++sequence}`, agent: () => state.agent },
  });
  return { crm, state };
}
