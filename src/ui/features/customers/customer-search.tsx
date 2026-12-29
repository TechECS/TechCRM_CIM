import { useCallback, useState, type FormEvent } from 'react';
import { customerRef, type SearchCriteria } from '../../../application/customers';
import type { Customer } from '../../../domain/customer';
import { debtOf } from '../../../domain/invoice';
import { SERVICE_STATUS } from '../../../domain/service';
import { Badge } from '../../components/badge';
import { DataTable } from '../../components/data-table';
import { useAction, useCrm, useQuery } from '../../crm-context';
import { formatDate, formatMoney } from '../../format';
import { CUSTOMER_STATUS, SERVICE_TONE } from '../../labels';
import { useNow } from '../../use-now';
import { useWorkbench } from '../../workbench';
import { CustomerForm } from './customer-form';

const EMPTY: SearchCriteria = { ref: '', name: '', taxId: '', phone: '', email: '', city: '', service: '' };
const LABELS: readonly [keyof SearchCriteria, label: string, example: string][] = [
  ['taxId', 'NIF', '00000000T'], ['phone', 'Teléfono', '600 000 001'], ['ref', 'ID cliente', ''],
  ['name', 'Nombre o razón social', ''], ['city', 'Localidad', ''], ['email', 'Correo', ''], ['service', 'Servicio o dominio', 'empresa.es'],
];

export function CustomerSearch() {
  const { crm } = useCrm();
  const { open } = useWorkbench();
  const run = useAction();
  const now = useNow();
  const [input, setInput] = useState(EMPTY);
  const [criteria, setCriteria] = useState(EMPTY);
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const results = useQuery(useCallback(async () => {
    const [found, invoices] = await Promise.all([crm.customers.find(criteria), crm.billing.list()]);
    return { ...found, invoices };
  }, [crm, criteria]));
  const openCustomer = (customerId: string) => open({ kind: 'customer', customerId });

  // Si solo hay un cliente que coincide, se abre su ficha directamente.
  const search = async (event: FormEvent) => {
    event.preventDefault();
    setCriteria(input);
    setSelected(null);
    const found = await run(() => crm.customers.find(input));
    const [only] = found?.customers ?? [];
    if (only && found?.customers.length === 1) openCustomer(only.id);
  };
  const debt = (customer: Customer) => debtOf(results?.invoices.filter((invoice) => invoice.customerId === customer.id) ?? [], now);
  const nameOf = (id: string) => results?.customers.find((customer) => customer.id === id)?.name ?? '';

  return (
    <>
      <form className="box" role="search" onSubmit={search}>
        <h2 className="plain">Criterios de búsqueda de cliente / servicio</h2>
        <div className="grid">
          {LABELS.map(([key, label, example]) => (
            <label key={key} className="field"><span>{label}:</span>
              <input id={`search-${key}`} value={input[key]} placeholder={example} autoComplete="off" onChange={(event) => setInput({ ...input, [key]: event.target.value })} />
            </label>
          ))}
        </div>
        <div className="actions">
          <button type="button" onClick={() => { setInput(EMPTY); setCriteria(EMPTY); setSelected(null); }}>Limpiar</button>
          <button>Buscar</button>
        </div>
      </form>
      <section className="box grow">
        <h2 className="slate">Resultados de búsqueda - Cliente</h2>
        <DataTable
          label="Clientes encontrados" rows={results?.customers ?? []} rowKey={(customer) => customer.id} empty={results ? 'Ningún cliente cumple estos criterios.' : ''}
          selectedKey={selected} onSelect={(customer) => { setSelected(customer.id); openCustomer(customer.id); }}
          columns={[
            { head: 'ID cliente', cell: customerRef, sort: customerRef },
            { head: 'Tipo', cell: (customer) => (customer.kind === 'company' ? 'Empresa' : 'Particular'), sort: (customer) => customer.kind },
            { head: 'Nombre / razón social', cell: (customer) => <b>{customer.name}</b>, sort: (customer) => customer.name },
            { head: 'NIF', cell: (customer) => customer.taxId, sort: (customer) => customer.taxId },
            { head: 'Teléfono', cell: (customer) => customer.phone },
            { head: 'Localidad', cell: (customer) => customer.city, sort: (customer) => customer.city },
            { head: 'Estado', cell: (customer) => <Badge tone={CUSTOMER_STATUS[customer.status].tone}>{CUSTOMER_STATUS[customer.status].label}</Badge>, sort: (customer) => customer.status },
            { head: 'Deuda', cell: (customer) => <b>{formatMoney(debt(customer))}</b>, sort: debt, numeric: true },
          ]}
        />
        <div className="actions"><button type="button" onClick={() => setCreating(true)}>+ Alta de cliente</button></div>
      </section>
      <section className="box grow">
        <h2 className="slate">Resultados de búsqueda - Servicio</h2>
        <DataTable
          label="Servicios encontrados" rows={results?.services ?? []} rowKey={(service) => service.id} empty={results ? 'Ningún servicio cumple estos criterios.' : ''}
          onSelect={(service) => openCustomer(service.customerId)}
          columns={[
            { head: 'Servicio', cell: (service) => service.name, sort: (service) => service.name },
            { head: 'Identificador', cell: (service) => String(service.config.name ?? service.config.tenant ?? service.config.hostname ?? service.config.address ?? '') },
            { head: 'Familia', cell: (service) => service.family, sort: (service) => service.family },
            { head: 'Cliente', cell: (service) => nameOf(service.customerId), sort: (service) => nameOf(service.customerId) },
            { head: 'Estado', cell: (service) => <Badge tone={SERVICE_TONE[service.status]}>{SERVICE_STATUS[service.status]}</Badge>, sort: (service) => service.status },
            { head: 'Desde', cell: (service) => formatDate(service.since), sort: (service) => service.since },
          ]}
        />
      </section>
      {creating && <CustomerForm onClose={() => setCreating(false)} onSaved={(customer) => openCustomer(customer.id)} />}
    </>
  );
}
