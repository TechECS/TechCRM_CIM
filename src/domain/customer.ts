import { DomainError } from './errors';
import { isValidIban, normalizeIban } from './iban';

export type CustomerKind = 'company' | 'person';
export type CustomerStatus = 'lead' | 'active' | 'inactive';

export interface Customer {
  readonly id: string;
  readonly kind: CustomerKind;
  readonly name: string;
  readonly taxId: string;
  readonly contactName: string;
  readonly email: string;
  readonly phone: string;
  readonly city: string;
  /** Cuenta con mandato SEPA firmado. Vacío: el cliente paga por transferencia. */
  readonly iban: string;
  readonly status: CustomerStatus;
  /** Cuenta matriz del grupo al que pertenece. */
  readonly parentId: string | null;
  /** Cliente que lo recomendó. */
  readonly referrerId: string | null;
}

export type CustomerInput = Omit<Customer, 'id' | 'status' | Relation>;
export type Relation = 'parentId' | 'referrerId';

/** Criterios de búsqueda. Los vacíos no filtran y los demás se cumplen todos a la vez. */
export interface CustomerCriteria {
  readonly name: string;
  readonly taxId: string;
  readonly phone: string;
  readonly email: string;
  readonly city: string;
}

const digits = (value: string) => value.replace(/\D/g, '');
export const normalizeTaxId = (value: string) => value.replace(/[\s.-]/g, '').toUpperCase();
export const normalizeText = (value: string) =>
  value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

export function createCustomer(id: string, input: CustomerInput): Customer {
  return { id, status: 'lead', parentId: null, referrerId: null, ...validate(input) };
}

export function updateCustomer(customer: Customer, input: CustomerInput): Customer {
  return { ...customer, ...validate(input) };
}

export function matchesCustomer(customer: Customer, query: string): boolean {
  const text = normalizeText(query);
  if (!text) return true;
  const haystack = normalizeText([customer.name, customer.contactName, customer.email, customer.city].join(' '));
  if (text.split(/\s+/).every((word) => haystack.includes(word))) return true;
  if (normalizeTaxId(customer.taxId).includes(normalizeTaxId(query))) return true;
  const number = digits(query);
  return number.length >= 3 && /^[\d\s+().-]+$/.test(query) && digits(customer.phone).includes(number);
}

export function meetsCriteria(customer: Customer, criteria: CustomerCriteria): boolean {
  const has = (value: string, text: string) => normalizeText(value).includes(normalizeText(text));
  return has(`${customer.name} ${customer.contactName}`, criteria.name)
    && normalizeTaxId(customer.taxId).includes(normalizeTaxId(criteria.taxId))
    && digits(customer.phone).includes(digits(criteria.phone))
    && has(customer.email, criteria.email)
    && has(customer.city, criteria.city);
}

/** Relaciona un cliente con otro, sin permitir que la cadena vuelva a él. */
export function linkCustomer(customers: readonly Customer[], id: string, relation: Relation, targetId: string | null): Customer {
  const byId = (wanted: string | null) => customers.find((candidate) => candidate.id === wanted);
  const customer = byId(id);
  if (!customer || (targetId && !byId(targetId))) throw new DomainError('No se encuentra el cliente.');
  for (let current = byId(targetId); current; current = byId(current[relation])) {
    if (current.id === id) throw new DomainError('Un cliente no puede depender de sí mismo.');
  }
  return { ...customer, [relation]: targetId };
}

function validate(input: CustomerInput): CustomerInput {
  const name = input.name.trim();
  const phone = input.phone.trim();
  const email = input.email.trim().toLowerCase();
  if (!name) throw new DomainError('El nombre es obligatorio.');
  if (!phone && !email) throw new DomainError('Indica al menos un teléfono o un correo.');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new DomainError('El correo no es válido.');
  const iban = normalizeIban(input.iban);
  if (iban && !isValidIban(iban)) throw new DomainError('El IBAN no es válido.');
  return {
    kind: input.kind,
    name,
    phone,
    email,
    taxId: normalizeTaxId(input.taxId),
    contactName: input.contactName.trim(),
    city: input.city.trim(),
    iban,
  };
}
