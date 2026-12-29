import {
  createCustomer, linkCustomer, matchesCustomer, meetsCriteria, normalizeText, updateCustomer,
  type Customer, type CustomerCriteria, type CustomerInput, type Relation,
} from '../domain/customer';
import { DomainError } from '../domain/errors';
import type { Service } from '../domain/service';
import type { Repository, Runtime } from './ports';
import { reference } from './reference';

export interface SearchCriteria extends CustomerCriteria {
  /** Referencia del cliente, como CL-A1B2C3. */
  readonly ref: string;
  /** Texto de un servicio: su nombre, un dominio, un subdominio… */
  readonly service: string;
}
export interface SearchResults {
  readonly customers: readonly Customer[];
  readonly services: readonly Service[];
}

export const customerRef = (customer: Pick<Customer, 'id'>) => reference('CL', customer.id);

export class Customers {
  constructor(
    private readonly customers: Repository<Customer>,
    private readonly services: Repository<Service>,
    private readonly runtime: Runtime,
  ) {}

  async search(query: string): Promise<readonly Customer[]> {
    const found = (await this.customers.list()).filter((customer) => matchesCustomer(customer, query));
    return found.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }

  /** Busca clientes y los servicios que tienen contratados. */
  async find(criteria: SearchCriteria): Promise<SearchResults> {
    const text = normalizeText(criteria.service);
    const services = (await this.services.list()).filter((service) =>
      normalizeText([service.name, ...Object.values(service.config)].join(' ')).includes(text));
    const customers = (await this.search('')).filter((customer) =>
      meetsCriteria(customer, criteria)
      && customerRef(customer).includes(criteria.ref.trim().toUpperCase())
      && (!text || services.some((service) => service.customerId === customer.id)));
    const ids = new Set(customers.map((customer) => customer.id));
    return { customers, services: services.filter((service) => ids.has(service.customerId)) };
  }

  /** Une el cliente a su cuenta matriz o a quien lo recomendó. */
  async link(id: string, relation: Relation, targetId: string | null): Promise<void> {
    await this.customers.save(linkCustomer(await this.customers.list(), id, relation, targetId));
  }

  async get(id: string): Promise<Customer> {
    const customer = await this.customers.get(id);
    if (!customer) throw new DomainError('No se encuentra el cliente.');
    return customer;
  }

  async create(input: CustomerInput): Promise<Customer> {
    const customer = createCustomer(this.runtime.newId(), input);
    await this.requireUniqueTaxId(customer);
    await this.customers.save(customer);
    return customer;
  }

  async update(id: string, input: CustomerInput): Promise<Customer> {
    const customer = updateCustomer(await this.get(id), input);
    await this.requireUniqueTaxId(customer);
    await this.customers.save(customer);
    return customer;
  }

  async servicesOf(customerId: string): Promise<readonly Service[]> {
    return (await this.services.list()).filter((service) => service.customerId === customerId);
  }

  private async requireUniqueTaxId(customer: Customer): Promise<void> {
    if (!customer.taxId) return;
    const twin = (await this.customers.list()).find((other) => other.taxId === customer.taxId && other.id !== customer.id);
    if (twin) throw new DomainError(`Ya existe un cliente con ese NIF: ${twin.name}.`);
  }
}
