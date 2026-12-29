import { useState } from 'react';
import { Dialog } from '../components/dialog';
import { Menu } from '../components/menu';
import { useCrm } from '../crm-context';
import { CustomerForm } from '../features/customers/customer-form';
import { NewTicket } from '../features/tickets/new-ticket';
import { useWorkbench } from '../workbench';

/** Lo que solo existe en la demo: cambiar de agente, elegir incidencias y volver a empezar. */
export interface DemoControls {
  readonly agents: readonly string[];
  readonly onAgentChange: (agent: string) => void;
  readonly incidents: Readonly<Record<string, string>>;
  readonly incidentMode: string;
  readonly onIncidentModeChange: (mode: string) => void;
  readonly onReset: () => void;
}

export function MenuBar({ demo }: { demo: DemoControls }) {
  const { crm, agent } = useCrm();
  const { active, windows, open, close, closeAll, prepareOrder } = useWorkbench();
  const [dialog, setDialog] = useState<'customer' | 'ticket' | 'about' | null>(null);
  const customerId = 'customerId' in active ? active.customerId : null;
  const toggleTheme = () => {
    const root = document.documentElement;
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
  };
  return (
    <nav className="menu-bar" aria-label="Menú principal">
      <Menu label="Archivo" items={[
        { label: 'Nuevo cliente', run: () => setDialog('customer') },
        { label: 'Cerrar ventana', disabled: active.kind === 'search', run: () => close(active) },
        { label: 'Cerrar todas', disabled: windows.length === 1, run: closeAll },
        { label: 'Restablecer la demo', run: demo.onReset },
      ]} />
      <Menu label="Buscar" items={[
        { label: 'Clientes y servicios', run: () => open({ kind: 'search' }) },
        { label: 'Órdenes de trabajo', run: () => open({ kind: 'orders', view: 'active' }) },
      ]} />
      <Menu label="Tickets" items={[
        { label: 'Nuevo ticket', disabled: !customerId, run: () => setDialog('ticket') },
        { label: 'Mis tickets', run: () => open({ kind: 'tickets', view: 'mine' }) },
        ...crm.settings.queues.map((queue) => ({ label: `Cola ${queue}`, run: () => open({ kind: 'tickets', view: queue }) })),
      ]} />
      <Menu label="Acciones" items={[
        { label: 'Nueva orden de trabajo', disabled: !customerId, run: () => customerId && prepareOrder(customerId) },
        { label: 'Órdenes detenidas', run: () => open({ kind: 'orders', view: 'blocked' }) },
        { label: 'Facturación del mes', run: () => open({ kind: 'billing' }) },
      ]} />
      <Menu label="Herramientas" items={[
        ...demo.agents.map((name) => ({ label: `Trabajar como ${name}`, checked: name === agent, run: () => demo.onAgentChange(name) })),
        ...Object.entries(demo.incidents).map(([mode, label]) => ({
          label: `Demo: ${label.toLowerCase()}`, checked: mode === demo.incidentMode, run: () => demo.onIncidentModeChange(mode),
        })),
      ]} />
      <Menu label="Ayuda" items={[{ label: 'Acerca de esta demo', run: () => setDialog('about') }]} />
      <button type="button" onClick={toggleTheme}>Tema claro/oscuro</button>
      <strong>ENTORNO DEMO, DATOS FICTICIOS</strong>
      {dialog === 'customer' && <CustomerForm onClose={() => setDialog(null)} onSaved={(customer) => open({ kind: 'customer', customerId: customer.id })} />}
      {dialog === 'ticket' && customerId && <NewTicket customerId={customerId} onClose={() => setDialog(null)} />}
      {dialog === 'about' && (
        <Dialog title="Acerca de esta demo" onClose={() => setDialog(null)}>
          <p>Todos los datos y precios son ficticios y se guardan solo en este navegador. Ningún correo, recibo ni proceso sale de aquí.</p>
          <p>En Herramientas puedes cambiar de agente y elegir cuántas incidencias aparecen en los procesos. Con «Una en cada tarea», cada tarea se detiene una vez con su problema más habitual.</p>
          <p>Atajo de teclado: <kbd>/</kbd> abre la búsqueda.</p>
        </Dialog>
      )}
    </nav>
  );
}
