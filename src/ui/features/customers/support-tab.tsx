import { useCallback, useState, type FormEvent } from 'react';
import type { Diagnosis } from '../../../application/ports';
import type { Priority } from '../../../domain/ticket';
import { Badge } from '../../components/badge';
import { DataTable } from '../../components/data-table';
import { Choice, Field } from '../../components/field';
import { useAction, useCrm, useQuery } from '../../crm-context';
import type { CustomerFile } from '../../use-customer';
import { PRIORITIES } from '../tickets/new-ticket';
import { TicketTable } from '../tickets/ticket-table';

/** Incidencias masivas, apertura de averías y diagnóstico de los servicios. */
export function SupportTab({ file }: { file: CustomerFile }) {
  const { crm } = useCrm();
  const run = useAction();
  const { customer, tickets } = file;
  const services = file.services.filter((service) => service.status !== 'cancelled');
  const systemOf = (productId: string) => crm.settings.catalog.find((product) => product.id === productId)?.system ?? '';
  const [service, setService] = useState('General');
  const [priority, setPriority] = useState<Priority>('P3');
  const [queue, setQueue] = useState(crm.settings.queues[0] ?? '');
  const [description, setDescription] = useState('');
  const [diagnoses, setDiagnoses] = useState<Readonly<Record<string, Diagnosis>>>({});
  const incidents = useQuery(useCallback(() => crm.monitoring.incidents(), [crm])) ?? [];
  const affecting = incidents.filter((incident) => services.some((item) => incident.systems.includes(systemOf(item.productId))));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const title = service === 'General' ? description : `${service}: ${description}`;
    if (await run(() => crm.tickets.open({ customerId: customer.id, title, priority, queue }), `Ticket abierto en ${queue}.`)) setDescription('');
  };
  const diagnose = () => run(async () => {
    const results = await Promise.all(services.map(async (item) => [item.id, await crm.monitoring.check(item)] as const));
    setDiagnoses(Object.fromEntries(results));
  }, 'Diagnóstico terminado (simulado).');

  return (
    <>
      <h2 className="red">Soporte y averías</h2>
      {affecting.map((incident) => <p key={incident.ref} className="warning"><b>{incident.ref}</b> · Incidencia masiva que afecta a sus servicios: {incident.title.toLowerCase()}.</p>)}
      <div className="split support">
        <form className="box column" onSubmit={submit}>
          <h3 className="slate">Nueva incidencia</h3>
          <Field label="Servicio afectado"><Choice value={service} options={['General', ...new Set(services.map((item) => item.name))]} onChange={setService} /></Field>
          <Field label="Severidad y plazo"><Choice value={priority} options={PRIORITIES} onChange={(value) => setPriority(value as Priority)} /></Field>
          <Field label="Cola"><Choice value={queue} options={crm.settings.queues} onChange={setQueue} /></Field>
          <Field label="Descripción"><textarea rows={3} required value={description} onChange={(event) => setDescription(event.target.value)} /></Field>
          <div className="actions"><button>Crear ticket</button></div>
        </form>
        <section className="box column">
          <h3 className="slate">Tickets del cliente</h3>
          <TicketTable tickets={tickets} empty="Este cliente no tiene tickets." />
        </section>
      </div>
      <section className="box">
        <h3 className="slate">Diagnóstico de servicios</h3>
        <DataTable
          label="Diagnóstico" rows={services} rowKey={(item) => item.id} empty="No hay servicios que comprobar."
          columns={[
            { head: 'Servicio', cell: (item) => item.name, sort: (item) => item.name },
            { head: 'Sistema', cell: (item) => systemOf(item.productId), sort: (item) => systemOf(item.productId) },
            { head: 'Estado', cell: (item) => { const result = diagnoses[item.id]; return result ? <Badge tone={result.healthy ? 'ok' : 'bad'}>{result.healthy ? 'Correcto' : 'Con problemas'}</Badge> : 'Sin ejecutar'; } },
            { head: 'Latencia', cell: (item) => (diagnoses[item.id]?.latencyMs ? `${diagnoses[item.id]?.latencyMs} ms` : '-') },
            { head: 'Detalle', cell: (item) => diagnoses[item.id]?.detail ?? '-' },
          ]}
        />
        <div className="actions"><button type="button" disabled={!services.length} onClick={diagnose}>Ejecutar diagnóstico</button></div>
      </section>
    </>
  );
}
