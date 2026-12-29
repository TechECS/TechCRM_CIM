import type { Product } from './catalog';
import { DomainError } from './errors';
import type { Stamp } from './stamp';

export const RECORD_TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'TXT'] as const;
export type RecordType = (typeof RECORD_TYPES)[number];
/** Segundos que se guarda la respuesta. El valor 1 significa automático. */
export const TTL = { 1: 'Automático', 300: '5 minutos', 3600: '1 hora', 86400: '1 día' } as const;

export interface DnsRecord {
  readonly id: string;
  readonly type: RecordType;
  /** Nombre completo, como www.empresa.es. */
  readonly name: string;
  readonly content: string;
  readonly ttl: number;
  /** El tráfico pasa por el proveedor, que protege y guarda en caché. */
  readonly proxied: boolean;
  /** Solo en MX: gana el número más bajo. */
  readonly priority: number | null;
}
export type DnsRecordInput = Omit<DnsRecord, 'id'>;

/** Movimiento del historial. Guarda el registro anterior y el nuevo para poder deshacerlo. */
export interface DnsChange extends Stamp {
  readonly id: string;
  readonly serviceId: string;
  readonly text: string;
  readonly before: DnsRecord | null;
  readonly after: DnsRecord | null;
  readonly undone: boolean;
}

const HOST = /^(?=.{1,253}$)([a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?\.)+[a-z]{2,}$/;
const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;

export const canProxy = (type: RecordType) => type === 'A' || type === 'AAAA' || type === 'CNAME';
export const managesDns = (product: Product) => (product.provides ?? product.id) === 'domain';
export const describeRecord = (record: DnsRecordInput) => `${record.type} ${record.name} → ${record.content}`;

export const sameRecord = (a: DnsRecord, b: DnsRecord) =>
  describeRecord(a) === describeRecord(b) && a.ttl === b.ttl && a.proxied === b.proxied && a.priority === b.priority;

/** Un cliente solo puede tocar los nombres que cuelgan de su dominio o subdominio. */
export function isInside(host: string, root: string): boolean {
  return host === root || host.endsWith(`.${root}`);
}

/** Admite «www», «@» o el nombre completo. */
export function fullName(name: string, root: string): string {
  const text = name.trim().toLowerCase().replace(/\.$/, '');
  if (!text || text === '@') return root;
  return isInside(text, root) ? text : `${text}.${root}`;
}

/** Normaliza un registro y comprueba que es válido junto a los demás de la zona. */
export function checkRecord(input: DnsRecordInput, root: string, others: readonly DnsRecord[]): DnsRecordInput {
  const name = fullName(input.name, root);
  const content = input.type === 'TXT' ? input.content.trim() : input.content.trim().toLowerCase().replace(/\.$/, '');
  if (!HOST.test(name.replace(/^\*\./, ''))) throw new DomainError('El nombre no es válido.');
  if (!content) throw new DomainError('Falta el contenido del registro.');
  if (input.type === 'A' && !IPV4.test(content)) throw new DomainError('Un registro A necesita una dirección IPv4, como 192.0.2.10.');
  if (input.type === 'AAAA' && !isIpv6(content)) throw new DomainError('Un registro AAAA necesita una dirección IPv6.');
  if ((input.type === 'CNAME' || input.type === 'MX') && !HOST.test(content)) throw new DomainError(`Un registro ${input.type} necesita el nombre de un servidor.`);
  if (input.type === 'CNAME' && content === name) throw new DomainError('Un alias no puede apuntar a sí mismo.');
  const isValidPriority = Number.isInteger(input.priority) && Number(input.priority) >= 0 && Number(input.priority) <= 65535;
  if (input.type === 'MX' && !isValidPriority) throw new DomainError('La prioridad debe estar entre 0 y 65535.');
  const siblings = others.filter((record) => record.name === name);
  if (siblings.some((record) => record.type === input.type && record.content === content)) throw new DomainError('Ese registro ya existe.');
  if (siblings.some((record) => record.type === 'CNAME' || input.type === 'CNAME')) throw new DomainError('Un alias CNAME no puede compartir nombre con otros registros.');
  const proxied = input.proxied && canProxy(input.type);
  return { type: input.type, name, content, ttl: proxied ? 1 : input.ttl, proxied, priority: input.type === 'MX' ? input.priority : null };
}

/** Comprueba que una dirección web pertenece al cliente antes de vaciar su caché. */
export function checkUrl(value: string, root: string): string {
  const url = URL.canParse(value.trim()) ? new URL(value.trim()) : null;
  if (!url || url.protocol !== 'https:') throw new DomainError('Escribe una dirección completa que empiece por https://.');
  if (!isInside(url.hostname, root)) throw new DomainError(`La dirección debe pertenecer a ${root}.`);
  return url.href;
}

const isIpv6 = (value: string) => value.includes(':') && URL.canParse(`http://[${value}]/`);
