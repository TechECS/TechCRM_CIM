import { useState, type FormEvent } from 'react';
import { SLA_HOURS, type Priority } from '../../../domain/ticket';
import { Dialog } from '../../components/dialog';
import { Choice, Field } from '../../components/field';
import { useAction, useCrm } from '../../crm-context';
import { PRIORITY } from '../../labels';

const PRIORITIES = Object.fromEntries(
  Object.entries(PRIORITY).map(([key, { label }]) => [key, `${label} · ${SLA_HOURS[key as Priority]} h`]),
);

export function NewTicket({ customerId, initialTitle = '', onClose }: { customerId: string; initialTitle?: string; onClose: () => void }) {
  const { crm, notice } = useCrm();
  const run = useAction();
  const [title, setTitle] = useState(initialTitle);
  const [priority, setPriority] = useState<Priority>('P3');
  const [queue, setQueue] = useState(crm.settings.queues[0] ?? '');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (await run(() => crm.tickets.open({ customerId, title, priority, queue }), `Ticket abierto en ${queue}.`)) onClose();
  };
  return (
    <Dialog title="Abrir ticket" onClose={onClose}>
      {notice?.tone === 'error' && <p role="alert" className="error">{notice.text}</p>}
      <form className="grid" onSubmit={submit}>
        <Field label="Qué ocurre" wide><textarea value={title} onChange={(event) => setTitle(event.target.value)} rows={2} required /></Field>
        <Field label="Prioridad y plazo"><Choice value={priority} options={PRIORITIES} onChange={(value) => setPriority(value as Priority)} /></Field>
        <Field label="Cola"><Choice value={queue} options={crm.settings.queues} onChange={setQueue} /></Field>
        <div className="row wide"><button className="primary">Abrir ticket</button><button type="button" className="quiet" onClick={onClose}>Cancelar</button></div>
      </form>
    </Dialog>
  );
}
