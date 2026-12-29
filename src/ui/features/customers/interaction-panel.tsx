import { useState, type FormEvent } from 'react';
import { CHANNELS, type Channel } from '../../../domain/interaction';
import { Choice, Field } from '../../components/field';
import { Menu } from '../../components/menu';
import { useAction, useCrm } from '../../crm-context';
import { useWorkbench } from '../../workbench';
import { NewTicket } from '../tickets/new-ticket';
import type { CustomerTab } from './customer-window';

const OPENS_TICKET = 'Se abre ticket';

/** Conversación en curso. Está siempre a la vista, sea cual sea la pestaña. */
export function InteractionPanel({ customerId, onOpenTab }: { customerId: string; onOpenTab: (tab: CustomerTab) => void }) {
  const { crm } = useCrm();
  const { prepareOrder, close } = useWorkbench();
  const run = useAction();
  const { reasons, outcomes } = crm.settings;
  const firstReason = Object.keys(reasons)[0] ?? '';
  const [reason, setReason] = useState(firstReason);
  const [subreason, setSubreason] = useState(reasons[firstReason]?.[0] ?? '');
  const [channel, setChannel] = useState<Channel>('phone');
  const [outcome, setOutcome] = useState(outcomes[0] ?? '');
  const [notes, setNotes] = useState('');
  const [ticketTitle, setTicketTitle] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const saved = await run(() => crm.interactions.register({ customerId, channel, reason, subreason, outcome, notes }), 'Interacción guardada.');
    if (!saved) return;
    if (outcome === OPENS_TICKET) setTicketTitle(saved.notes);
    setNotes('');
  };
  return (
    <section className="box interaction" aria-label="Detalle de la interacción actual">
      <h2 className="red">Detalle interacción actual</h2>
      <form className="grid" onSubmit={submit}>
        <Field label="Razón 1"><Choice value={reason} options={Object.keys(reasons)} onChange={(value) => { setReason(value); setSubreason(reasons[value]?.[0] ?? ''); }} /></Field>
        <Field label="Razón 2"><Choice value={subreason} options={reasons[reason] ?? []} onChange={setSubreason} /></Field>
        <Field label="Canal"><Choice value={channel} options={CHANNELS} onChange={(value) => setChannel(value as Channel)} /></Field>
        <Field label="Resultado"><Choice value={outcome} options={outcomes} onChange={setOutcome} /></Field>
        <Field label="Notas de la interacción" wide><input value={notes} placeholder="Escribe aquí lo hablado con el cliente..." onChange={(event) => setNotes(event.target.value)} /></Field>
        <button className="save">Guardar interacción</button>
      </form>
      <div className="actions spread">
        <button type="button" onClick={() => setTicketTitle('')}>Tickets</button>
        <Menu up label="Gest. comercial ▾" items={[
          { label: 'Orden de trabajo', run: () => prepareOrder(customerId) },
          { label: 'Cambios, traslados y bajas', run: () => onOpenTab('services') },
          { label: 'Configurar una oferta', run: () => onOpenTab('offer') },
          { label: 'Campañas comerciales', run: () => onOpenTab('campaigns') },
        ]} />
        <Menu up label="Gest. clientes ▾" items={[
          { label: 'Datos de contacto', run: () => onOpenTab('contact') },
          { label: 'Grupo de empresas', run: () => onOpenTab('hierarchy') },
          { label: 'Recomendaciones', run: () => onOpenTab('referrals') },
        ]} />
        <button type="button" className="last" onClick={() => close({ kind: 'customer', customerId })}>× Cerrar</button>
      </div>
      {ticketTitle !== null && <NewTicket customerId={customerId} initialTitle={ticketTitle} onClose={() => setTicketTitle(null)} />}
    </section>
  );
}
