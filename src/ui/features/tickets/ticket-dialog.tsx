import { useState, type FormEvent } from 'react';
import { isFinished, nextStatuses, TICKET_STATUS, type Ticket } from '../../../domain/ticket';
import { Badge } from '../../components/badge';
import { Dialog } from '../../components/dialog';
import { Choice, Field } from '../../components/field';
import { useAction, useCrm } from '../../crm-context';
import { formatDateTime } from '../../format';
import { PRIORITY, TICKET_TONE } from '../../labels';

export function TicketDialog({ ticket, onClose, onOpenCustomer }: {
  ticket: Ticket;
  onClose: () => void;
  onOpenCustomer?: () => void;
}) {
  const { crm, agent, notice } = useCrm();
  const run = useAction();
  const [note, setNote] = useState('');
  const otherQueues = crm.settings.queues.filter((queue) => queue !== ticket.queue);
  const [queue, setQueue] = useState(otherQueues[0] ?? ticket.queue);
  const isOwner = ticket.owner === agent;

  const addNote = async (event: FormEvent) => {
    event.preventDefault();
    if (await run(() => crm.tickets.addNote(ticket.id, note), 'Nota guardada.')) setNote('');
  };

  return (
    <Dialog title={ticket.title} onClose={onClose}>
      <p className="row">
        <span>{ticket.ref}</span>
        <Badge tone={PRIORITY[ticket.priority].tone}>{PRIORITY[ticket.priority].label}</Badge>
        <Badge tone={TICKET_TONE[ticket.status]}>{TICKET_STATUS[ticket.status]}</Badge>
        <span>Cola {ticket.queue} · {ticket.owner ?? 'sin responsable'}</span>
      </p>
      {notice?.tone === 'error' && <p role="alert" className="error">{notice.text}</p>}
      <div className="row">
        {!ticket.owner && !isFinished(ticket) && (
          <button type="button" className="primary" onClick={() => run(() => crm.tickets.accept(ticket.id), 'Ahora eres responsable del ticket.')}>Aceptar ticket</button>
        )}
        {nextStatuses(ticket, agent).map((status) => (
          <button key={status} type="button" onClick={() => run(() => crm.tickets.changeStatus(ticket.id, status), `Ticket: ${TICKET_STATUS[status].toLowerCase()}.`)}>
            Pasar a «{TICKET_STATUS[status]}»
          </button>
        ))}
        {onOpenCustomer && <button type="button" className="quiet" onClick={onOpenCustomer}>Ver cliente</button>}
      </div>
      {isOwner && !isFinished(ticket) && (
        <div className="row end">
          <Field label="Enviar a otra cola"><Choice value={queue} options={otherQueues} onChange={setQueue} /></Field>
          <button type="button" onClick={() => run(() => crm.tickets.dispatch(ticket.id, queue), `Enviado a ${queue}.`)}>Enviar</button>
        </div>
      )}
      {ticket.owner && !isOwner && <p className="hint">Solo {ticket.owner} puede cambiar el estado. Tú puedes añadir notas.</p>}
      <h3>Historial</h3>
      <ol className="timeline">
        {ticket.history.map((event, index) => (
          <li key={index}><time dateTime={event.at}>{formatDateTime(event.at)}</time><p>{event.text}<small>{event.agent}</small></p></li>
        ))}
      </ol>
      {ticket.status !== 'closed' && (
        <form className="row end" onSubmit={addNote}>
          <Field label="Nueva nota" wide><input value={note} onChange={(event) => setNote(event.target.value)} required /></Field>
          <button>Guardar nota</button>
        </form>
      )}
    </Dialog>
  );
}
