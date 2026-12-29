import { useCallback, useEffect, useState } from 'react';
import { useCrm, useQuery } from './crm-context';
import { Choice } from './components/field';
import { BillingBoard } from './features/billing/billing-board';
import { CustomerSearch } from './features/customers/customer-search';
import { Workspace } from './features/customers/workspace';
import { Guides } from './features/guides';
import { OrderBoard } from './features/orders/order-board';
import { TicketBoard } from './features/tickets/ticket-board';

const SECTIONS = { customers: 'Clientes', tickets: 'Tickets', orders: 'Órdenes', billing: 'Facturación' } as const;
type Section = keyof typeof SECTIONS;
type View = { readonly section: Section } | { readonly customerId: string };

interface Props {
  agents: readonly string[];
  onAgentChange: (agent: string) => void;
  onReset: () => void;
}

export function App({ agents, onAgentChange, onReset }: Props) {
  const { crm, agent, notice, dismiss } = useCrm();
  const [view, setView] = useState<View>({ section: 'customers' });
  const [openIds, setOpenIds] = useState<readonly string[]>([]);
  const [query, setQuery] = useState('');
  const customers = useQuery(useCallback(() => crm.customers.search(''), [crm]));
  const activeId = 'customerId' in view ? view.customerId : null;
  const section = 'section' in view ? view.section : null;

  const openCustomer = (id: string) => {
    setOpenIds((ids) => (ids.includes(id) ? ids : [...ids, id]));
    setView({ customerId: id });
  };
  const closeCustomer = (id: string) => {
    setOpenIds((ids) => ids.filter((openId) => openId !== id));
    setView({ section: 'customers' });
  };

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(dismiss, 6000);
    return () => clearTimeout(timer);
  }, [notice, dismiss]);

  // «/» lleva al buscador desde cualquier pantalla.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.key !== '/' || target.closest('input, textarea, select, dialog')) return;
      event.preventDefault();
      setView({ section: 'customers' });
      requestAnimationFrame(() => document.getElementById('customer-query')?.focus());
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="app">
      <header className="top">
        <strong>Tech<span>CRM</span></strong>
        <p>Demo con datos y precios ficticios</p>
        <label>Agente <Choice value={agent} options={agents} onChange={onAgentChange} /></label>
        <button type="button" onClick={onReset}>Restablecer demo</button>
      </header>
      <aside>
        <nav aria-label="Principal">
          {(Object.keys(SECTIONS) as Section[]).map((key) => (
            <button key={key} type="button" aria-current={section === key ? 'page' : undefined} onClick={() => setView({ section: key })}>{SECTIONS[key]}</button>
          ))}
        </nav>
        {openIds.length > 0 && (
          <section className="open" aria-labelledby="open-title">
            <h2 id="open-title">Fichas abiertas</h2>
            <ul>
              {openIds.map((id) => {
                const name = customers?.find((customer) => customer.id === id)?.name ?? '';
                return (
                  <li key={id} className={activeId === id ? 'current' : undefined}>
                    <button type="button" aria-current={activeId === id ? 'page' : undefined} onClick={() => setView({ customerId: id })}>{name}</button>
                    <button type="button" onClick={() => closeCustomer(id)} aria-label={`Cerrar ${name}`}>×</button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        <Guides />
      </aside>
      <main>
        {section === 'customers' && <CustomerSearch query={query} onQueryChange={setQuery} onOpen={openCustomer} />}
        {section === 'tickets' && <TicketBoard onOpenCustomer={openCustomer} />}
        {section === 'orders' && <OrderBoard onOpenCustomer={openCustomer} />}
        {section === 'billing' && <BillingBoard />}
        {openIds.map((id) => <Workspace key={id} customerId={id} hidden={activeId !== id} onClose={() => closeCustomer(id)} />)}
      </main>
      <div className="toast" role="status">{notice && <p className={notice.tone}>{notice.text}<button type="button" onClick={dismiss} aria-label="Cerrar aviso">×</button></p>}</div>
    </div>
  );
}
