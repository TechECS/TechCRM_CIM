import { useEffect } from 'react';
import { describeConfig } from '../../../domain/catalog';
import { nextTask, ORDER_STATUS, type Order } from '../../../domain/order';
import { Badge } from '../../components/badge';
import { useAction, useCrm } from '../../crm-context';
import { formatDateTime } from '../../format';
import { ORDER_TONE } from '../../labels';

const TASK_LABEL = { pending: 'Pendiente', done: 'Hecha', failed: 'Error' } as const;
const TASK_DELAY_MS = 900;

export function OrderProgress({ order }: { order: Order }) {
  const { crm, refresh, notify } = useCrm();
  const run = useAction();
  const taskId = nextTask(order)?.id;

  useEffect(() => {
    if (!taskId) return;
    const timer = setTimeout(async () => {
      const result = await crm.orders.advance(order.id);
      refresh();
      if (result.status === 'completed') notify(`Orden ${result.ref} completada.`);
      if (result.status === 'failed') notify(`La orden ${result.ref} necesita atención.`, 'error');
    }, TASK_DELAY_MS);
    return () => clearTimeout(timer);
  }, [crm, order.id, taskId, refresh, notify]);

  const done = order.tasks.filter((task) => task.status === 'done').length;
  return (
    <details className="order" open={order.status === 'running' || order.status === 'failed'}>
      <summary>
        <b>{order.ref}</b> <Badge tone={ORDER_TONE[order.status]}>{ORDER_STATUS[order.status]}</Badge>
        <span>{done} de {order.tasks.length} tareas · {formatDateTime(order.createdAt)} · {order.agent}</span>
        <progress max={order.tasks.length} value={done} aria-label={`Avance de ${order.ref}`} />
      </summary>
      {order.lines.map((line, index) => {
        const product = crm.settings.catalog.find((candidate) => candidate.id === line.productId);
        return (
          <section key={line.serviceId}>
            <h4>{line.name}<small>{product && describeConfig(product, line.config)}</small></h4>
            <ol className="tasks">
              {order.tasks.filter((task) => task.line === index).map((task) => (
                <li key={task.id} className={task.id === taskId ? 'current' : task.status}>
                  <span>{task.name}{task.status === 'failed' && <small>{task.error}</small>}</span>
                  <em>{task.id === taskId ? 'En curso' : TASK_LABEL[task.status]}</em>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
      {(order.status === 'running' || order.status === 'failed') && (
        <div className="row">
          {order.status === 'failed' && <button type="button" className="primary" onClick={() => run(() => crm.orders.retry(order.id))}>Reintentar tarea</button>}
          <button type="button" onClick={() => run(() => crm.orders.cancel(order.id), 'Orden anulada. Los servicios no han cambiado.')}>Anular orden</button>
        </div>
      )}
    </details>
  );
}
