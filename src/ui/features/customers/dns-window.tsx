import { useCallback, useState, type FormEvent } from 'react';
import { canProxy, describeRecord, RECORD_TYPES, TTL, type DnsRecord, type DnsRecordInput, type RecordType } from '../../../domain/dns';
import { Badge } from '../../components/badge';
import { DataTable } from '../../components/data-table';
import { Dialog } from '../../components/dialog';
import { Choice, Facts, Field } from '../../components/field';
import { useAction, useCrm, useQuery } from '../../crm-context';
import { formatDateTime } from '../../format';

const EMPTY: DnsRecordInput = { type: 'A', name: '', content: '', ttl: 1, proxied: true, priority: null };
const HINTS: Record<RecordType, string> = { A: '192.0.2.10', AAAA: '2001:db8::10', CNAME: 'servidor.empresa.es', MX: 'mail.empresa.es', TXT: 'v=spf1 mx -all' };
const ttlLabel = (ttl: number) => (TTL as Readonly<Record<number, string>>)[ttl] ?? `${ttl} s`;

interface Pending {
  readonly before: DnsRecord | null;
  readonly after: DnsRecordInput | null;
}

/** Registros DNS, caché e historial de un dominio o subdominio contratado. */
export function DnsWindow({ serviceId }: { serviceId: string }) {
  const { crm } = useCrm();
  const run = useAction();
  const zone = useQuery(useCallback(() => crm.domains.zone(serviceId), [crm, serviceId]));
  const [selected, setSelected] = useState<DnsRecord | null>(null);
  const [input, setInput] = useState(EMPTY);
  const [pending, setPending] = useState<Pending | null>(null);
  const [url, setUrl] = useState('');
  if (!zone) return null;
  const { root, records, changes } = zone;

  const edit = (record: DnsRecord | null) => { setSelected(record); setInput(record ?? EMPTY); };
  const review = async (event: FormEvent) => {
    event.preventDefault();
    const after = await run(() => crm.domains.check(serviceId, input, selected?.id ?? null));
    if (after) setPending({ before: selected, after });
  };
  const apply = async () => {
    if (!pending) return;
    const { before, after } = pending;
    const done = await run(async () => {
      if (after) await crm.domains.save(serviceId, after, before?.id ?? null);
      else if (before) await crm.domains.remove(serviceId, before.id);
      return true;
    }, 'Cambio de DNS aplicado (simulado).');
    if (!done) return;
    setPending(null);
    edit(null);
  };
  const purge = (target: string | null) => run(() => crm.domains.purge(serviceId, target), 'Caché vaciada (simulado).');

  return (
    <>
      <h2 className="navy">DNS y caché<span>{root}</span></h2>
      <section className="box grow">
        <h3 className="slate">Registros DNS</h3>
        <DataTable
          label="Registros DNS" rows={records} rowKey={(record) => record.id} empty="Este dominio todavía no tiene registros."
          selectedKey={selected?.id ?? null} onSelect={edit}
          columns={[
            { head: 'Nombre', cell: (record) => record.name, sort: (record) => record.name },
            { head: 'Tipo', cell: (record) => <b>{record.type}</b>, sort: (record) => record.type },
            { head: 'Contenido', cell: (record) => (record.priority === null ? record.content : `${record.priority} ${record.content}`), sort: (record) => record.content },
            { head: 'Tráfico', cell: (record) => <Badge tone={record.proxied ? 'info' : 'neutral'}>{record.proxied ? 'Protegido y en caché' : 'Directo'}</Badge>, sort: (record) => String(record.proxied) },
            { head: 'TTL', cell: (record) => ttlLabel(record.ttl), sort: (record) => record.ttl },
          ]}
        />
      </section>
      <form className="box" onSubmit={review}>
        <h3 className="slate">{selected ? `Modificar ${selected.type} ${selected.name}` : 'Añadir registro'}</h3>
        <div className="grid">
          <Field label="Tipo"><Choice value={input.type} options={RECORD_TYPES} onChange={(value) => setInput({ ...input, type: value as RecordType, priority: value === 'MX' ? (input.priority ?? 10) : null })} /></Field>
          <Field label={`Nombre (dentro de ${root})`}><input value={input.name} placeholder="@ o www" onChange={(event) => setInput({ ...input, name: event.target.value })} /></Field>
          <Field label="Contenido"><input value={input.content} placeholder={HINTS[input.type]} onChange={(event) => setInput({ ...input, content: event.target.value })} /></Field>
          {input.type === 'MX' && <Field label="Prioridad"><input type="number" min={0} max={65535} value={input.priority ?? ''} onChange={(event) => setInput({ ...input, priority: Number.isNaN(event.target.valueAsNumber) ? null : event.target.valueAsNumber })} /></Field>}
          <Field label="TTL"><Choice value={String(input.ttl)} options={Object.fromEntries(Object.entries(TTL))} onChange={(value) => setInput({ ...input, ttl: Number(value) })} /></Field>
          {canProxy(input.type) && <label className="check"><input type="checkbox" checked={input.proxied} onChange={(event) => setInput({ ...input, proxied: event.target.checked })} /><span>Proteger y guardar en caché</span></label>}
        </div>
        <div className="actions">
          {selected && <button type="button" onClick={() => setPending({ before: selected, after: null })}>Borrar registro</button>}
          <button type="button" onClick={() => edit(null)}>{selected ? 'Descartar' : 'Limpiar'}</button>
          <button>Revisar cambio</button>
        </div>
      </form>
      <div className="split dns">
        <section className="box column">
          <h3 className="slate">Caché</h3>
          <form className="inline-form" onSubmit={async (event) => { event.preventDefault(); await purge(url); }}>
            <Field label="Vaciar una dirección"><input value={url} placeholder={`https://${root}/logo.png`} onChange={(event) => setUrl(event.target.value)} /></Field>
            <button>Vaciar</button>
          </form>
          <p>Vaciarla toda afecta solo a los nombres de {root}. La web irá algo más lenta unos minutos.</p>
          <div className="actions"><button type="button" onClick={() => purge(null)}>Vaciar toda la caché</button></div>
        </section>
        <section className="box column">
          <h3 className="slate">Historial de cambios</h3>
          <DataTable
            label="Historial de DNS" rows={changes} rowKey={(change) => change.id} empty="Todavía no hay cambios."
            columns={[
              { head: 'Fecha', cell: (change) => formatDateTime(change.at), sort: (change) => change.at },
              { head: 'Cambio', cell: (change) => change.text },
              { head: 'Agente', cell: (change) => change.agent, sort: (change) => change.agent },
              { head: 'Acción', cell: (change) => (change.undone ? 'Deshecho' : change.before || change.after ? <button type="button" onClick={() => run(() => crm.domains.undo(change.id), 'Cambio deshecho (simulado).')}>Deshacer</button> : '-') },
            ]}
          />
        </section>
      </div>
      {pending && (
        <Dialog title="Revisar el cambio de DNS" onClose={() => setPending(null)}>
          <Facts items={[['Ahora', pending.before ? describeRecord(pending.before) : 'No existe'], ['Después', pending.after ? describeRecord(pending.after) : 'Se borra']]} />
          {pending.after && <p>{pending.after.proxied ? 'Protegido y en caché' : 'Tráfico directo'}, TTL {ttlLabel(pending.after.ttl).toLowerCase()}.</p>}
          {pending.before && <p className="warning">Lo que use este registro, como la web o el correo, puede dejar de funcionar. Podrás deshacerlo desde el historial.</p>}
          <div className="actions"><button type="button" onClick={() => setPending(null)}>Volver</button><button type="button" onClick={apply}>{pending.after ? 'Aplicar cambio' : 'Borrar registro'}</button></div>
        </Dialog>
      )}
    </>
  );
}
