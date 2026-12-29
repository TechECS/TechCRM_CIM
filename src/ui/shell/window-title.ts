import { useCallback } from 'react';
import { useCrm, useQuery } from '../crm-context';
import { useCustomers } from '../use-customer';
import type { AppWindow } from '../workbench';

/** Título de una ventana, igual en la lista lateral y en la barra superior. */
export function useWindowTitle(): (window: AppWindow) => string {
  const { crm } = useCrm();
  const customers = useCustomers();
  const orders = useQuery(useCallback(() => crm.orders.list(), [crm])) ?? [];
  return (window) => {
    switch (window.kind) {
      case 'search': return 'Buscar cliente';
      case 'customer': return customers.find((customer) => customer.id === window.customerId)?.name ?? 'Cliente';
      case 'order': return `Orden de trabajo ${orders.find((order) => order.id === window.orderId)?.ref ?? 'nueva'}`;
      case 'dns': return 'DNS y caché';
      case 'tickets': return 'Bandejas de tickets';
      case 'orders': return 'Órdenes y peticiones';
      case 'billing': return 'Facturación del mes';
    }
  };
}
