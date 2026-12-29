import { useCallback, useState } from 'react';
import { ACTIONS } from '../../../domain/action';
import { configErrors, defaultConfig } from '../../../domain/catalog';
import { vatOf } from '../../../domain/invoice';
import { ACCEPTANCES, optionsFor, type Acceptance, type DraftLine } from '../../../domain/order';
import { monthlyTotal } from '../../../domain/service';
import { Badge } from '../../components/badge';
import { Dialog } from '../../components/dialog';
import { Choice, Field } from '../../components/field';
import { Tabs } from '../../components/tabs';
import { useAction, useCrm, useQuery } from '../../crm-context';
import { formatChange, formatMoney } from '../../format';
import { ACTION_TONE } from '../../labels';
import type { CustomerFile } from '../../use-customer';
import { useWorkbench, type Editor } from '../../workbench';
import { ServiceActions } from '../customers/services-tab';
import { ConfigForm } from './config-form';
import { ServiceTree } from './service-tree';

/** Prepara la orden: servicios a la izquierda, configurador a la derecha y el precio nuevo debajo. */
export function OrderBuilder({ file }: { file: CustomerFile }) {
  const { crm, notify } = useCrm();
  const run = useAction();
  const { draftOf, setDraft, open, close } = useWorkbench();
  const { catalog } = crm.settings;
  const customerId = file.customer.id;
  const { lines, editor } = draftOf(customerId);
  const services = file.services.filter((service) => service.status !== 'cancelled');
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [signing, setSigning] = useState(false);
  const preview = useQuery(useCallback(() => crm.orders.preview(customerId, lines), [crm, customerId, lines]));

  const productOf = (line: DraftLine) => {
    const id = line.action === 'add' ? line.productId : services.find((service) => service.id === line.serviceId)?.productId;
    return catalog.find((product) => product.id === id);
  };
  const families = Object.fromEntries([...new Set(catalog.map((product) => product.family))].map((family) => [family, family]));
  const edited = editor && productOf(editor.line);
  const setEditor = (next: Editor | null) => setDraft(customerId, { lines, editor: next });
  const newLine = (productId: string | undefined): Editor | null => {
    const product = catalog.find((item) => item.id === productId);
    return product ? { index: null, line: { action: 'add', productId: product.id, config: defaultConfig(product) } } : null;
  };
  const accept = () => {
    if (!editor || !edited) return;
    const [error] = configErrors({ options: optionsFor(editor.line.action, edited) }, editor.line.config);
    if (error) return notify(error, 'error');
    const index = editor.index ?? lines.length;
    setDraft(customerId, { lines: lines.toSpliced(index, 1, editor.line), editor: null });
  };
  const removeLine = () => {
    if (selected === null) return;
    setDraft(customerId, { lines: lines.toSpliced(selected, 1), editor: null });
    setSelected(null);
  };

  // La vista previa llega un instante después del borrador: solo se usa cuando coincide.
  const priced = preview?.lines.length === lines.length ? preview.lines : [];
  const errors = lines.length ? (preview?.errors ?? []) : [];
  const before = monthlyTotal(services);
  const change = priced.filter((line) => line.billing === 'monthly').reduce((sum, line) => sum + line.priceCents - line.previousCents, 0);
  const once = priced.filter((line) => line.billing === 'once' && (line.action === 'add' || line.action === 'change')).reduce((sum, line) => sum + line.priceCents - line.previousCents, 0);
  const after = before + change;

  const place = async (acceptance: Acceptance) => {
    const order = await run(() => crm.orders.place(customerId, lines, acceptance), 'Orden tramitada. Los procesos están en marcha.');
    if (!order) return;
    close({ kind: 'order', customerId, orderId: null });
    open({ kind: 'order', customerId, orderId: order.id });
  };

  return (
    <>
      <div className="order-grid">
        <div className="column">
          <fieldset className="grow">
            <legend>Servicios contratados</legend>
            <ServiceTree root={file.customer.name} services={services} selectedId={serviceId} onSelect={setServiceId} />
            <div className="button-grid"><ServiceActions service={services.find((service) => service.id === serviceId)} /></div>
          </fieldset>
          <fieldset className="grow">
            <legend>Productos de la orden</legend>
            <ul className="order-lines inset">
              {!lines.length && <li className="empty">Sin líneas. Elige una familia a la derecha, o un servicio de arriba.</li>}
              {lines.map((line, index) => (
                <li key={index}>
                  <button type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>
                    <Badge tone={ACTION_TONE[line.action]}>{ACTIONS[line.action].label}</Badge>
                    <span>{productOf(line)?.name}</span>
                    <b>{priced[index] && formatChange(priced[index].priceCents - priced[index].previousCents)}</b>
                  </button>
                </li>
              ))}
            </ul>
            <div className="actions start">
              <button type="button" disabled={!lines.length} onClick={() => (errors.length ? notify(errors[0] ?? '', 'error') : notify('La orden es correcta. Ya se puede tramitar.'))}>Cheq.</button>
              <button type="button" disabled={selected === null} onClick={removeLine}>Elim.</button>
              <button
                type="button" disabled={selected === null}
                onClick={() => {
                  const line = selected === null ? undefined : lines[selected];
                  const product = line && productOf(line);
                  if (!line || !product) return;
                  if (!optionsFor(line.action, product).length) return notify('Esta línea no tiene opciones.');
                  setEditor({ index: selected, line });
                }}
              >
                Modif.
              </button>
            </div>
          </fieldset>
        </div>
        <div className="column">
          <Tabs label="Familias de productos" tabs={families} current={edited?.family ?? null} onChange={(family) => setEditor(newLine(catalog.find((product) => product.family === family)?.id))}>
            {!editor || !edited ? <p className="empty">Elige una familia para añadir productos, o un servicio contratado para operar con él.</p> : (
              <section className="configurator" aria-label="Configurador">
                {editor.line.action === 'add' && editor.index === null
                  ? <Field label="Producto"><Choice value={edited.id} options={Object.fromEntries(catalog.filter((item) => item.family === edited.family).map((item) => [item.id, item.name]))} onChange={(id) => setEditor(newLine(id))} /></Field>
                  : <h3>{ACTIONS[editor.line.action].label}: {edited.name}</h3>}
                <fieldset>
                  <legend>Configuración</legend>
                  <ConfigForm options={optionsFor(editor.line.action, edited)} config={editor.line.config} onChange={(config) => setEditor({ ...editor, line: { ...editor.line, config } })} />
                </fieldset>
                <div className="actions">
                  <button type="button" onClick={() => setEditor(null)}>Descartar</button>
                  <button type="button" onClick={accept}>Aceptar</button>
                </div>
              </section>
            )}
          </Tabs>
          <fieldset className="price">
            <legend>Nuevo precio</legend>
            {errors.length > 0 && <ul className="alert-text">{errors.map((error) => <li key={error}>{error}</li>)}</ul>}
            <p>Cuota actual: {formatMoney(before)} → cuota nueva: <b>{formatMoney(after)}</b> ({formatChange(change)})</p>
            {once > 0 && <p>Pago único: <b>{formatMoney(once)}</b></p>}
            <p>Con IVA (21 %): <b>{formatMoney(after + vatOf(after))}</b> al mes{once > 0 && <> y <b>{formatMoney(once + vatOf(once))}</b> en un pago</>}</p>
          </fieldset>
        </div>
      </div>
      <div className="actions">
        <button type="button" disabled={!lines.length || !priced.length || errors.length > 0 || Boolean(editor)} title={editor ? 'Acepta o descarta antes la línea abierta' : undefined} onClick={() => setSigning(true)}>Tramitar orden</button>
        <button type="button" onClick={() => close({ kind: 'order', customerId, orderId: null })}>Cerrar</button>
      </div>
      {signing && (
        <ContractDialog
          summary={[...priced.map((line): readonly [string, string] => [`${ACTIONS[line.action].label} ${line.name}`, formatChange(line.priceCents - line.previousCents)]), ['Cuota nueva', formatMoney(after)]]}
          onClose={() => setSigning(false)} onAccept={place}
        />
      )}
    </>
  );
}

/** La orden no se lanza hasta que consta la aceptación del cliente. */
function ContractDialog({ summary, onClose, onAccept }: { summary: readonly (readonly [string, string])[]; onClose: () => void; onAccept: (acceptance: Acceptance) => void }) {
  const [acceptance, setAcceptance] = useState('');
  return (
    <Dialog title="Contrato y aceptación del cliente" onClose={onClose}>
      <dl className="summary">{summary.map(([label, value], index) => <div key={index}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <Field label="Cómo ha aceptado el cliente"><Choice value={acceptance} options={{ '': 'Pendiente', ...ACCEPTANCES }} onChange={setAcceptance} /></Field>
      <div className="actions">
        <button type="button" onClick={onClose}>Volver</button>
        <button type="button" disabled={!acceptance} onClick={() => onAccept(acceptance as Acceptance)}>Lanzar procesos</button>
      </div>
    </Dialog>
  );
}
