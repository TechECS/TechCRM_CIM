import { useCallback, useState, type FormEvent } from 'react';
import { CHANNELS, type Channel } from '../../../domain/interaction';
import { Choice, Field } from '../../components/field';
import { useAction, useCrm, useQuery } from '../../crm-context';
import { formatDateTime } from '../../format';
import { NewTicket } from '../tickets/new-ticket';

const OPENS_TICKET = 'Se abre ticket';

/** Registro del contacto en curso e historial del cliente. */
export function InteractionsTab({ customerId }: { customerId: string }) {
  const { crm } = useCrm();
  const run = useAction();
  const { reasons, outcomes } = crm.settings;
  const firstReason = Object.keys(reasons)[0] ?? '';
  const [channel, setChannel] = useState<Channel>('phone');
  const [reason, setReason] = useState(firstReason);
  const [subreason, setSubreason] = useState(reasons[firstReason]?.[0] ?? '');
  const [outcome, setOutcome] = useState(outcomes[0] ?? '');
  const [notes, setNotes] = useState('');
  const [ticketTitle, setTicketTitle] = useState<string | null>(null);
  const history = useQuery(useCallback(() => crm.interactions.listFor(customerId), [crm, customerId]));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const saved = await run(() => crm.interactions.register({ customerId, channel, reason, subreason, outcome, notes }), 'Contacto guardado.');
    if (!saved) return;
    if (outcome === OPENS_TICKET) setTicketTitle(saved.notes);
    setNotes('');
  };
  return (
    <div className="split">
      <form className="grid box" onSubmit={submit}>
        <h2 className="wide">Contacto actual</h2>
        <Field label="Canal"><Choice value={channel} options={CHANNELS} onChange={(value) => setChannel(value as Channel)} /></Field>
        <Field label="Resultado"><Choice value={outcome} options={outcomes} onChange={setOutcome} /></Field>
        <Field label="Motivo"><Choice value={reason} options={Object.keys(reasons)} onChange={(value) => { setReason(value); setSubreason(reasons[value]?.[0] ?? ''); }} /></Field>
        <Field label="Submotivo"><Choice value={subreason} options={reasons[reason] ?? []} onChange={setSubreason} /></Field>
        <Field label="Notas" wide><textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} required /></Field>
        <div className="wide"><button className="primary">{outcome === OPENS_TICKET ? 'Guardar y abrir ticket' : 'Guardar contacto'}</button></div>
      </form>
      <section aria-label="Historial de contactos">
        <h2>Historial</h2>
        {history?.length === 0 && <p className="empty">Es el primer contacto con este cliente.</p>}
        <ol className="timeline">
          {history?.map((item) => (
            <li key={item.id}>
              <time dateTime={item.at}>{formatDateTime(item.at)}</time>
              <p>{item.notes}<small>{CHANNELS[item.channel]} · {item.reason}, {item.subreason.toLowerCase()} · {item.outcome} · {item.agent}</small></p>
            </li>
          ))}
        </ol>
      </section>
      {ticketTitle !== null && <NewTicket customerId={customerId} initialTitle={ticketTitle} onClose={() => setTicketTitle(null)} />}
    </div>
  );
}
