import type { DnsProvider } from '../../application/ports';
import { isInside, type DnsRecord } from '../../domain/dns';
import { BrowserRepository } from './storage';

interface StoredRecord extends DnsRecord {
  readonly deleted?: boolean;
}

/** Las direcciones son de documentación: no llevan a ningún servidor. */
const record = (id: string, type: DnsRecord['type'], name: string, content: string, proxied = false, priority: number | null = null): StoredRecord =>
  ({ id, type, name, content, proxied, priority, ttl: 1 });

const seed: readonly StoredRecord[] = [
  record('d1', 'A', 'secure.techecs.eu', '192.0.2.10', true),
  record('d2', 'CNAME', 'www.secure.techecs.eu', 'secure.techecs.eu', true),
  record('d3', 'MX', 'secure.techecs.eu', 'mail.secure.techecs.eu', false, 10),
  record('d4', 'A', 'mail.secure.techecs.eu', '192.0.2.25'),
  record('d5', 'TXT', 'secure.techecs.eu', 'v=spf1 mx -all'),
  record('d6', 'A', 'clinicaribera.example', '192.0.2.40', true),
  record('d7', 'A', 'pradovega.example', '192.0.2.41', true),
];

/** Proveedor de DNS simulado. En la fase 4 lo sustituirá el adaptador de Cloudflare. */
export function createSimulatedDns(): DnsProvider {
  const store = new BrowserRepository<StoredRecord>('dns', seed);
  return {
    records: async (root) => (await store.list()).filter((item) => !item.deleted && isInside(item.name, root)),
    save: async (_root, item) => store.save(item),
    remove: async (_root, id) => {
      const item = await store.get(id);
      if (item) await store.save({ ...item, deleted: true });
    },
    purgeHosts: async () => {},
    purgeUrl: async () => {},
  };
}
