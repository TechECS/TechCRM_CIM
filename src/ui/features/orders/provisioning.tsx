import { useState } from 'react';
import { ACTIONS } from '../../../domain/action';
import type { Customer } from '../../../domain/customer';
import { ACCEPTANCES, blockedTask, isActive, nextTask, ORDER_STATUS, TASK_STATUS, type Order, type Task } from '../../../domain/order';
import { Badge } from '../../components/badge';
import { ReadOnly } from '../../components/field';
import { useAction, useCrm } from '../../crm-context';
import { formatDateTime } from '../../format';
import { ORDER_TONE, TASK_TONE } from '../../labels';
import { useWorkbench } from '../../workbench';
import { TaskDetail } from './task-detail';

/** Procesos de una orden tramitada: tareas por línea y gestión de cada una. */
export function Provisioning({ order, customer }: { order: Order; customer: Customer }) {
  const { crm } = useCrm();
  const run = useAction();
  const { close, prepareOrder } = useWorkbench();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const current = nextTask(order);
  const blocked = blockedTask(order);
  // Si nadie ha elegido una tarea, se muestra la que necesita atención.
  const selected = order.tasks.find((task) => task.id === selectedId) ?? blocked ?? current ?? order.tasks.at(-1);
  const count = (...statuses: Task['status'][]) => order.tasks.filter((task) => statuses.includes(task.status)).length;
  const active = isActive(order);
  return (
    <>
      <div className="grid order-head">
        <ReadOnly label="Cliente" value={customer.name} />
        <ReadOnly label="Tipo" value={[...new Set(order.lines.map((line) => ACTIONS[line.action].label))].join(', ')} />
        <ReadOnly label="Fecha" value={formatDateTime(order.createdAt)} />
        <ReadOnly label="Aceptación" value={ACCEPTANCES[order.acceptance]} />
        <div className="field"><span>Estado de procesos:</span><Badge tone={ORDER_TONE[order.status]}>{order.cancelling && active ? 'Anulando' : ORDER_STATUS[order.status]}</Badge></div>
      </div>
      <dl className="kpis">
        <div><dt>Tareas</dt><dd>{order.tasks.length}</dd></div>
        <div><dt>Hechas</dt><dd>{count('done', 'manual')}</dd></div>
        <div><dt>Pendientes</dt><dd>{count('pending')}</dd></div>
        <div className={blocked ? 'bad' : undefined}><dt>Detenidas</dt><dd>{count('failed', 'exception')}</dd></div>
      </dl>
      <div className="split provisioning">
        <section className="column box">
          <h3 className="slate">Procesos y tareas</h3>
          <div className="process inset">
            {order.lines.map((line, index) => (
              <section key={line.serviceId}>
                <h4>{ACTIONS[line.action].label}: {line.name}</h4>
                <ol>
                  {order.tasks.filter((task) => task.line === index).map((task) => (
                    <li key={task.id}>
                      <button type="button" aria-pressed={task.id === selected?.id} onClick={() => setSelectedId(task.id)}>
                        <span>{task.step.name}<small>{task.step.system}</small></span>
                        <Badge tone={task.id === current?.id ? 'info' : TASK_TONE[task.status]}>{task.id === current?.id ? 'En curso' : TASK_STATUS[task.status]}</Badge>
                      </button>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        </section>
        {selected && <TaskDetail key={selected.id} order={order} task={selected} />}
      </div>
      <div className="actions">
        {active && !order.cancelling && <button type="button" onClick={() => run(() => crm.orders.cancel(order.id), 'Anulando la orden: se deshace lo que ya estaba hecho.')}>Anular orden</button>}
        {!active && <button type="button" onClick={() => prepareOrder(customer.id)}>Crear otra orden</button>}
        <button type="button" onClick={() => close({ kind: 'order', customerId: customer.id, orderId: order.id })}>Cerrar</button>
      </div>
    </>
  );
}
