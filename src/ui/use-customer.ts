import { useCallback } from 'react';
import type { Customer } from '../domain/customer';
import { debtOf, type Invoice } from '../domain/invoice';
import type { Interaction } from '../domain/interaction';
import { blockedTask, isActive, type Order } from '../domain/order';
import type { Service } from '../domain/service';
import { isFinished, isOverdue, type Ticket } from '../domain/ticket';
import { useCrm, useQuery } from './crm-context';
import { formatMoney } from './format';

export interface CustomerFile {
  readonly customer: Customer;
  readonly parent: Customer | undefined;
  readonly services: readonly Service[];
  readonly orders: readonly Order[];
  readonly tickets: readonly Ticket[];
  readonly invoices: readonly Invoice[];
  readonly interactions: readonly Interaction[];
}

/** Todo lo que se sabe de un cliente. */
export function useCustomerFile(customerId: string): CustomerFile | undefined {
  const { crm } = useCrm();
  return useQuery(useCallback(async () => {
    const [customers, services, orders, tickets, invoices, interactions] = await Promise.all([
      crm.customers.search(''), crm.customers.servicesOf(customerId), crm.orders.listFor(customerId),
      crm.tickets.listFor(customerId), crm.billing.listFor(customerId), crm.interactions.listFor(customerId),
    ]);
    const customer = await crm.customers.get(customerId);
    return { customer, parent: customers.find((item) => item.id === customer.parentId), services, orders, tickets, invoices, interactions };
  }, [crm, customerId]));
}

export const useCustomers = () => {
  const { crm } = useCrm();
  return useQuery(useCallback(() => crm.customers.search(''), [crm])) ?? [];
};

/** Lo que el agente debe saber antes de atender al cliente. */
export function alertsFor(file: CustomerFile, now: Date): string[] {
  const debt = debtOf(file.invoices, now);
  const overdue = file.tickets.filter((ticket) => !isFinished(ticket) && isOverdue(ticket, now)).length;
  const suspended = file.services.filter((service) => service.status === 'suspended');
  const order = file.orders.find(isActive);
  const blocked = order && blockedTask(order);
  return [
    ...(debt > 0 ? [`Debe ${formatMoney(debt)}.`] : []),
    ...(blocked ? [`La orden ${order.ref} está detenida en «${blocked.step.name}».`] : []),
    ...(overdue ? [overdue === 1 ? 'Un ticket ha superado el plazo.' : `${overdue} tickets han superado el plazo.`] : []),
    ...(suspended.length ? [`Suspendido: ${suspended.map((service) => service.name).join(', ')}.`] : []),
  ];
}
