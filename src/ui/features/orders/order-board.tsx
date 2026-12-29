import { useCallback } from 'react';
import { ORDER_STATUS } from '../../../domain/order';
import { Badge } from '../../components/badge';
import { useCrm, useQuery } from '../../crm-context';
import { formatDateTime } from '../../format';
import { ORDER_TONE } from '../../labels';

export function OrderBoard({ onOpenCustomer }: { onOpenCustomer: (id: string) => void }) {
  const { crm } = useCrm();
  const orders = useQuery(useCallback(() => crm.orders.list(), [crm]));
  const customers = useQuery(useCallback(() => crm.customers.search(''), [crm]));
  if (!orders || !customers) return null;
  return (
    <section className="panel" aria-labelledby="orders-title">
      <header><h1 id="orders-title">Órdenes</h1></header>
      {!orders.length && <p className="empty">Todavía no hay órdenes. Abre un cliente y prepara la primera en su pestaña Órdenes.</p>}
      {orders.length > 0 && (
        <table className="cards">
          <thead><tr><th>Orden</th><th>Cliente</th><th>Contenido</th><th>Estado</th><th>Creada</th></tr></thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id}>
                <td data-label="Orden">{order.ref}</td>
                <td data-label="Cliente"><button type="button" className="link" onClick={() => onOpenCustomer(order.customerId)}>{customers.find((customer) => customer.id === order.customerId)?.name}</button></td>
                <td data-label="Contenido">{order.lines.map((line) => line.name).join(', ')}</td>
                <td data-label="Estado"><Badge tone={ORDER_TONE[order.status]}>{ORDER_STATUS[order.status]}</Badge></td>
                <td data-label="Creada">{formatDateTime(order.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
