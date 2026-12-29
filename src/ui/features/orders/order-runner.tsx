import { useCallback, useEffect } from 'react';
import { isBlocked, nextTask } from '../../../domain/order';
import { useCrm, useQuery } from '../../crm-context';

const TASK_DELAY_MS = 900;

/** Avanza las órdenes en marcha. En producción lo hará un proceso del servidor. */
export function OrderRunner() {
  const { crm, refresh, notify } = useCrm();
  const orders = useQuery(useCallback(() => crm.orders.list(), [crm]));
  const next = orders?.find((order) => nextTask(order));
  const key = next && `${next.id}/${nextTask(next)?.id}/${nextTask(next)?.attempts}`;

  useEffect(() => {
    const id = key?.split('/')[0];
    if (!id) return;
    const timer = setTimeout(async () => {
      const order = await crm.orders.advance(id);
      refresh();
      if (order.status === 'completed') notify(`Orden ${order.ref} completada.`);
      if (order.status === 'cancelled') notify(`Orden ${order.ref} anulada. Los servicios no han cambiado.`);
      if (isBlocked(order)) notify(`La orden ${order.ref} necesita atención.`, 'error');
    }, TASK_DELAY_MS);
    return () => clearTimeout(timer);
  }, [crm, key, refresh, notify]);
  return null;
}
