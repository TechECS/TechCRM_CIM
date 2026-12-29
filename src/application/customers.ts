import { createCustomer, matchesCustomer, updateCustomer, type Customer, type CustomerInput } from '../domain/customer';
import { DomainError } from '../domain/errors';
import type { Service } from '../domain/service';
import type { Repository, Runtime } from './ports';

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
