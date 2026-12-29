import { useCallback } from 'react';
import { blockedTask, nextTask, ORDER_STATUS, type Order } from '../../../domain/order';
import { ACTIONS } from '../../../domain/action';
import { Badge } from '../../components/badge';
import { DataTable } from '../../components/data-table';
import { Choice } from '../../components/field';
import { useCrm, useQuery } from '../../crm-context';
import { formatDateTime } from '../../format';
import { ORDER_TONE } from '../../labels';
import { useCustomers } from '../../use-customer';
import { useWorkbench } from '../../workbench';
import { ORDER_VIEWS } from './order-views';

export function OrderBoard({ view }: { view: string }) {
  const { crm } = useCrm();
  const { open } = useWorkbench();
  const customers = useCustomers();
  const orders = useQuery(useCallback(() => crm.orders.list(), [crm]));
  if (!orders) return null;
  const current = ORDER_VIEWS.find((item) => item.id === view);
  const nameOf = (order: Order) => customers.find((customer) => customer.id === order.customerId)?.name ?? '';
  const taskOf = (order: Order) => (blockedTask(order) ?? nextTask(order))?.step.name ?? '-';
  return (
    <section className="box grow">
      <h2 className="red">Órdenes y peticiones</h2>
      <div className="toolbar">
        <label>Mostrar: <Choice value={view} options={Object.fromEntries(ORDER_VIEWS.map((item) => [item.id, item.label]))} onChange={(next) => open({ kind: 'orders', view: next })} /></label>
      </div>
      <DataTable
        label={current?.label ?? 'Órdenes'} rows={orders.filter((order) => current?.match(order))} rowKey={(order) => order.id} empty="No hay órdenes de este tipo."
        onSelect={(order) => open({ kind: 'order', customerId: order.customerId, orderId: order.id })}
        columns={[
          { head: 'Nº orden', cell: (order) => order.ref, sort: (order) => order.ref },
          { head: 'Cliente', cell: nameOf, sort: nameOf },
          { head: 'Contenido', cell: (order) => order.lines.map((line) => `${ACTIONS[line.action].label}: ${line.name}`).join(', ') },
          { head: 'Estado de procesos', cell: (order) => <Badge tone={ORDER_TONE[order.status]}>{ORDER_STATUS[order.status]}</Badge>, sort: (order) => order.status },
          { head: 'Tarea actual', cell: taskOf, sort: taskOf },
          { head: 'Creada', cell: (order) => formatDateTime(order.createdAt), sort: (order) => order.createdAt },
          { head: 'Agente', cell: (order) => order.agent, sort: (order) => order.agent },
        ]}
      />
    </section>
  );
}
