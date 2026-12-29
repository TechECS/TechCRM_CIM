import { useState, type FormEvent } from 'react';
import { describeConfig } from '../../../domain/catalog';
import { optionsFor, TASK_STATUS, type Order, type Task } from '../../../domain/order';
import { Badge } from '../../components/badge';
import { Choice, Facts, Field } from '../../components/field';
import { Tabs } from '../../components/tabs';
import { useAction, useCrm } from '../../crm-context';
import { formatDateTime } from '../../format';
import { TASK_TONE } from '../../labels';

const TABS = { log: 'Registro', info: 'Info técnica', service: 'Servicio' } as const;

/** Detalle de una tarea y gestiones para desbloquearla. */
export function TaskDetail({ order, task }: { order: Order; task: Task }) {
  const { crm } = useCrm();
  const [tab, setTab] = useState<keyof typeof TABS>('log');
  const line = order.lines[task.line];
  const product = crm.settings.catalog.find((item) => item.id === line?.productId);
  return (
    <section className="column box" aria-label={`Tarea ${task.step.name}`}>
      <h3 className="slate">{task.step.name}</h3>
      {(task.status === 'failed' || task.status === 'exception') && <TaskActions key={task.attempts} order={order} task={task} />}
      <Tabs label="Detalle de la tarea" tabs={TABS} current={tab} onChange={setTab}>
        {tab === 'log' && (task.log.length
          ? <ol className="timeline">{task.log.map((event, index) => <li key={index}><time dateTime={event.at}>{formatDateTime(event.at)}</time><p>{event.text}<small>{event.agent}</small></p></li>)}</ol>
          : <p className="empty">La tarea todavía no ha empezado.</p>)}
        {tab === 'info' && (
          <Facts items={[
            ['Estado', <Badge tone={TASK_TONE[task.status]}>{TASK_STATUS[task.status]}</Badge>], ['Sistema', task.step.system], ['Intentos', task.attempts],
            ['Ticket', task.ticketRef ?? 'Sin escalar'], ['Si se anula', task.step.undo ?? 'No hay nada que deshacer'], ['Código', <code>{task.step.key}</code>],
          ]} />
        )}
        {tab === 'service' && line && <Facts items={[['Servicio', line.name], ['Datos', (product && describeConfig({ options: [...new Set([...product.options, ...optionsFor(line.action, product)])] }, line.config)) || 'Sin datos']]} />}
      </Tabs>
    </section>
  );
}

function TaskActions({ order, task }: { order: Order; task: Task }) {
  const { crm } = useCrm();
  const run = useAction();
  const line = order.lines[task.line];
  const product = crm.settings.catalog.find((item) => item.id === line?.productId);
  const option = line && product && optionsFor(line.action, product).find((item) => item.key === task.field);
  const [value, setValue] = useState(String(line?.config[task.field ?? ''] ?? ''));
  const [reason, setReason] = useState('');
  const [queue, setQueue] = useState(crm.settings.queues[0] ?? '');

  const correct = (event: FormEvent) => {
    event.preventDefault();
    void run(() => crm.orders.correctTask(order.id, task.id, value), 'Dato corregido. La tarea se vuelve a lanzar.');
  };
  const complete = (event: FormEvent) => {
    event.preventDefault();
    void run(() => crm.orders.completeTask(order.id, task.id, reason), 'Tarea completada a mano.');
  };
  return (
    <div className="task-actions">
      <p className={task.status === 'exception' ? 'warning' : 'error'}><b>{TASK_STATUS[task.status]}.</b> {task.log.findLast((event) => event.agent === task.step.system)?.text}</p>
      {option
        ? <form className="inline-form" onSubmit={correct}><Field label={`Corregir ${option.label}`}><input value={value} onChange={(event) => setValue(event.target.value)} /></Field><button>Corregir y continuar</button></form>
        : <button type="button" onClick={() => run(() => crm.orders.retryTask(order.id, task.id))}>{task.status === 'exception' ? 'Resuelto, reintentar tarea' : 'Reintentar tarea'}</button>}
      {task.ticketRef
        ? <p>Escalada en el ticket <b>{task.ticketRef}</b>.</p>
        : <div className="inline-form"><Field label="Escalar a la cola"><Choice value={queue} options={crm.settings.queues} onChange={setQueue} /></Field><button type="button" onClick={() => run(() => crm.orders.escalateTask(order.id, task.id, queue), `Ticket abierto en ${queue}.`)}>Escalar</button></div>}
      <form className="inline-form" onSubmit={complete}><Field label="Forzar: explica cómo se ha resuelto"><input value={reason} onChange={(event) => setReason(event.target.value)} /></Field><button>Completar a mano</button></form>
    </div>
  );
}
