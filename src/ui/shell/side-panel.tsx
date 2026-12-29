import { useState } from 'react';
import { normalizeText } from '../../domain/customer';
import { useCrm } from '../crm-context';
import { ORDER_VIEWS } from '../features/orders/order-views';
import { isNested, useWorkbench, windowId } from '../workbench';
import { useWindowTitle } from './window-title';

/** Ventanas abiertas, argumentarios y búsqueda de órdenes. */
export function SidePanel() {
  return <aside><OpenWindows /><Guides /><OrderSearch /></aside>;
}

function OpenWindows() {
  const { windows, active, open, close } = useWorkbench();
  const titleOf = useWindowTitle();
  return (
    <section aria-labelledby="windows-title">
      <h2 id="windows-title" className="red">Abrir ventanas</h2>
      <ul className="windows">
        {windows.map((window) => {
          const current = windowId(window) === windowId(active);
          return (
            <li key={windowId(window)} className={[isNested(window) && 'nested', current && 'current'].filter(Boolean).join(' ')}>
              <button type="button" aria-current={current ? 'page' : undefined} onClick={() => open(window)}><i className="window" aria-hidden="true" />{titleOf(window)}</button>
              {window.kind !== 'search' && <button type="button" onClick={() => close(window)} aria-label={`Cerrar ${titleOf(window)}`}>×</button>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Guides() {
  const { crm } = useCrm();
  const [query, setQuery] = useState('');
  const text = normalizeText(query);
  const guides = crm.settings.guides.filter((guide) => normalizeText(`${guide.title} ${guide.text}`).includes(text));
  return (
    <section className="guides" aria-labelledby="guides-title">
      <h2 id="guides-title" className="red">Argumentarios</h2>
      <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Buscar argumentario" placeholder="Buscar argumentario..." />
      <div className="inset">
        {guides.map((guide) => <details key={guide.title}><summary>{guide.title}</summary><p>{guide.text}</p></details>)}
        {!guides.length && <p className="empty">Sin resultados.</p>}
      </div>
    </section>
  );
}

function OrderSearch() {
  const { open } = useWorkbench();
  const [view, setView] = useState('active');
  return (
    <form className="order-search" onSubmit={(event) => { event.preventDefault(); open({ kind: 'orders', view }); }}>
      <h2 className="red">Búsqueda órdenes / peticiones</h2>
      <fieldset aria-label="Tipo de orden">
        {ORDER_VIEWS.map((item) => (
          <label key={item.id}><input type="radio" name="order-view" checked={view === item.id} onChange={() => setView(item.id)} />{item.label}</label>
        ))}
      </fieldset>
      <button>Buscar</button>
    </form>
  );
}
