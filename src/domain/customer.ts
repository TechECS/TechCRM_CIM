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
}

export type CustomerInput = Omit<Customer, 'id' | 'status'>;

const digits = (value: string) => value.replace(/\D/g, '');
export const normalizeTaxId = (value: string) => value.replace(/[\s.-]/g, '').toUpperCase();
export const normalizeText = (value: string) =>
  value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

export function createCustomer(id: string, input: CustomerInput): Customer {
  return { id, status: 'lead', ...validate(input) };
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
