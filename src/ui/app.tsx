import { useEffect, useState } from 'react';
import { useCrm } from './crm-context';
import { BillingBoard } from './features/billing/billing-board';
import { CustomerSearch } from './features/customers/customer-search';
import { CustomerWindow } from './features/customers/customer-window';
import { DnsWindow } from './features/customers/dns-window';
import { OrderBoard } from './features/orders/order-board';
import { OrderRunner } from './features/orders/order-runner';
import { OrderWindow } from './features/orders/order-window';
import { TicketBoard } from './features/tickets/ticket-board';
import { ContextBanner } from './shell/context-banner';
import { MenuBar, type DemoControls } from './shell/menu-bar';
import { SidePanel } from './shell/side-panel';
import { useWindowTitle } from './shell/window-title';
import { formatDateTime } from './format';
import { useCustomers } from './use-customer';
import { useNow } from './use-now';
import { useWorkbench, windowId, WorkbenchProvider, type AppWindow } from './workbench';

export function App({ demo }: { demo: DemoControls }) {
  return <WorkbenchProvider><Desktop demo={demo} /></WorkbenchProvider>;
}

function Desktop({ demo }: { demo: DemoControls }) {
  const { crm, agent, notice, dismiss } = useCrm();
  const { windows, active, open, close } = useWorkbench();
  const [maximized, setMaximized] = useState(false);
  const now = useNow();
  const titleOf = useWindowTitle();
  const customers = useCustomers();
  const customer = 'customerId' in active ? customers.find((item) => item.id === active.customerId) : undefined;
  const title = ['TechCRM', customer && `[${customer.name.toUpperCase()}]`, active.kind === 'customer' ? 'Página central de interacción' : titleOf(active)].filter(Boolean).join(' - ');

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(dismiss, 6000);
    return () => clearTimeout(timer);
  }, [notice, dismiss]);

  // «/» lleva al buscador desde cualquier ventana.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.key !== '/' || target.closest('input, textarea, select, dialog')) return;
      event.preventDefault();
      open({ kind: 'search' });
      requestAnimationFrame(() => document.getElementById('search-name')?.focus());
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className={maximized ? 'app maximized' : 'app'}>
      <OrderRunner />
      <header className="title-bar">
        <h1>{title}</h1>
        <button type="button" className="window-button" aria-pressed={maximized} onClick={() => setMaximized(!maximized)} aria-label="Ampliar la ventana de trabajo">□</button>
        <button type="button" className="window-button close" disabled={active.kind === 'search'} onClick={() => close(active)} aria-label="Cerrar la ventana actual">×</button>
      </header>
      <MenuBar demo={demo} />
      <ContextBanner />
      <SidePanel />
      {/* Las ventanas siguen montadas al cambiar de una a otra, así no se pierde lo escrito. */}
      <main>
        {windows.map((window) => (
          <div key={windowId(window)} className="work-window" hidden={windowId(window) !== windowId(active)}><Content window={window} /></div>
        ))}
      </main>
      <footer className="status-bar">
        <span>Agente: <b>{agent}</b></span>
        <span>Empresa: <b>{crm.settings.name}</b></span>
        <b>{customer ? `Ficha activa: ${customer.name}` : 'Sin cliente activo'}</b>
        <time dateTime={now.toISOString()}>{formatDateTime(now.toISOString())}</time>
      </footer>
      <div className="toast" role="status">{notice && <p className={notice.tone}>{notice.text}<button type="button" onClick={dismiss} aria-label="Cerrar aviso">×</button></p>}</div>
    </div>
  );
}

function Content({ window }: { window: AppWindow }) {
  switch (window.kind) {
    case 'search': return <CustomerSearch />;
    case 'customer': return <CustomerWindow customerId={window.customerId} />;
    case 'order': return <OrderWindow customerId={window.customerId} orderId={window.orderId} />;
    case 'dns': return <DnsWindow serviceId={window.serviceId} />;
    case 'tickets': return <TicketBoard view={window.view} />;
    case 'orders': return <OrderBoard view={window.view} />;
    case 'billing': return <BillingBoard />;
  }
}
