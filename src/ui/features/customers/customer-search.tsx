import { useCallback, useState, type FormEvent } from 'react';
import { Badge } from '../../components/badge';
import { useCrm, useQuery } from '../../crm-context';
import { CUSTOMER_STATUS } from '../../labels';
import { CustomerForm } from './customer-form';

export function CustomerSearch({ query, onQueryChange, onOpen }: { query: string; onQueryChange: (query: string) => void; onOpen: (id: string) => void }) {
  const { crm } = useCrm();
  const [creating, setCreating] = useState(false);
  const customers = useQuery(useCallback(() => crm.customers.search(query), [crm, query]));
  // Vuelve a buscar: la lista visible puede ir un instante por detrás del texto.
  const openFirst = async (event: FormEvent) => {
    event.preventDefault();
    const [first] = await crm.customers.search(query);
    if (first) onOpen(first.id);
  };
  return (
    <section className="panel" aria-labelledby="customers-title">
      <header>
        <h1 id="customers-title">Clientes</h1>
        <button type="button" className="primary" onClick={() => setCreating(true)}>Nuevo cliente</button>
      </header>
      <form role="search" onSubmit={openFirst}>
        <input
          id="customer-query" type="search" value={query} autoComplete="off"
          aria-label="Buscar cliente" placeholder="Teléfono, NIF, nombre, correo o localidad"
          onChange={(event) => onQueryChange(event.target.value)}
        />
      </form>
      {customers?.length === 0 && <p className="empty">Ningún cliente coincide con «{query}».</p>}
      {customers && customers.length > 0 && (
        <table className="cards">
          <thead><tr><th>Cliente</th><th>NIF</th><th>Teléfono</th><th>Localidad</th><th>Estado</th></tr></thead>
          <tbody>
            {customers.map((customer) => (
              <tr key={customer.id}>
                <td data-label="Cliente"><button type="button" className="link" onClick={() => onOpen(customer.id)}>{customer.name}</button><small>{customer.contactName}</small></td>
                <td data-label="NIF">{customer.taxId}</td>
                <td data-label="Teléfono">{customer.phone}</td>
                <td data-label="Localidad">{customer.city}</td>
                <td data-label="Estado"><Badge tone={CUSTOMER_STATUS[customer.status].tone}>{CUSTOMER_STATUS[customer.status].label}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {creating && <CustomerForm onClose={() => setCreating(false)} onSaved={(customer) => onOpen(customer.id)} />}
    </section>
  );
}
