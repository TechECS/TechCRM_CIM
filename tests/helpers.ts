import { createCrm } from '../src/application/crm';
import type { TaskResult } from '../src/domain/order';
import type { DnsRecord } from '../src/domain/dns';
import type { DnsProvider, Repository } from '../src/application/ports';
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

/** Devuelve la zona completa, como haría un proveedor real, con un registro ajeno al cliente. */
function createTestDns(): DnsProvider {
  const base = { ttl: 1, proxied: true, priority: null, type: 'A' as const };
  const records = new Map<string, DnsRecord>([
    ['main', { ...base, id: 'main', name: 'techecs.eu', content: '192.0.2.1' }],
    ['web', { ...base, id: 'web', name: 'secure.techecs.eu', content: '192.0.2.10' }],
  ]);
  return {
    records: async () => [...records.values()],
    save: async (_root, record) => { records.set(record.id, record); },
    remove: async (_root, id) => { records.delete(id); },
    purgeHosts: async () => {},
    purgeUrl: async () => {},
  };
}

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
    dns: createTestDns(),
    dnsChanges: new MemoryRepository([]),
    monitoring: { incidents: async () => [], check: async () => ({ healthy: true, latencyMs: 1, detail: '' }) },
    settings: techEcsSettings,
    runtime: { now: () => NOW, newId: () => `id${++sequence}`, agent: () => state.agent },
  });
  return { crm, state };
}
