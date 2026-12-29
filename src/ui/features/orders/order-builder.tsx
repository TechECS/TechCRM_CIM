import { useCallback, useState } from 'react';
import { defaultConfig, describeConfig, priceOf, type Config } from '../../../domain/catalog';
import { ACCEPTANCES, type Acceptance, type DraftLine } from '../../../domain/order';
import { vatOf } from '../../../domain/invoice';
import type { Service } from '../../../domain/service';
import { Badge } from '../../components/badge';
import { Choice, Field } from '../../components/field';
import { useAction, useCrm, useQuery } from '../../crm-context';
import { formatMoney } from '../../format';
import { ConfigForm } from './config-form';

const ACTIONS = { add: { label: 'Alta', tone: 'ok' }, change: { label: 'Cambio', tone: 'info' }, remove: { label: 'Baja', tone: 'bad' } } as const;

interface Props {
  customerId: string;
  services: readonly Service[];
  draft: readonly DraftLine[];
  onDraftChange: (draft: readonly DraftLine[]) => void;
  onPlaced: () => void;
}

/** Prepara una orden: elegir productos, configurarlos, revisar el importe y confirmar. */
export function OrderBuilder({ customerId, services, draft, onDraftChange, onPlaced }: Props) {
  const { crm } = useCrm();
  const run = useAction();
  const [editing, setEditing] = useState<number | null>(null);
  const [acceptance, setAcceptance] = useState<Acceptance | ''>('');
  const preview = useQuery(useCallback(() => crm.orders.preview(customerId, draft), [crm, customerId, draft]));
  const families = [...new Set(crm.settings.catalog.map((product) => product.family))];

  const productIdOf = (line: DraftLine) =>
    line.action === 'add' ? line.productId : services.find((service) => service.id === line.serviceId)?.productId;
  const add = (productId: string) => {
    const product = crm.settings.catalog.find((candidate) => candidate.id === productId);
    if (!product) return;
    onDraftChange([...draft, { action: 'add', productId, config: defaultConfig(product) }]);
    setEditing(draft.length);
  };
  const configure = (index: number, config: Config) =>
    onDraftChange(draft.map((line, i) => (i === index && line.action !== 'remove' ? { ...line, config } : line)));
  const remove = (index: number) => {
    onDraftChange(draft.filter((_, i) => i !== index));
    setEditing(null);
  };
  const place = async () => {
    if (!acceptance) return;
    if (await run(() => crm.orders.place(customerId, draft, acceptance), 'Orden enviada. Las tareas están en marcha.')) onPlaced();
  };

  // La vista previa llega un instante después del borrador: solo se usa cuando coincide.
  const lines = preview?.lines.length === draft.length ? preview.lines : [];
  const monthly = lines.filter((line) => line.billing === 'monthly').reduce((sum, line) => sum + line.priceCents - line.previousCents, 0);
  const once = lines.filter((line) => line.billing === 'once' && line.action !== 'remove').reduce((sum, line) => sum + line.priceCents, 0);
  const signed = (cents: number) => `${cents > 0 ? '+' : ''}${formatMoney(cents)}`;

  return (
    <section className="builder" aria-label="Nueva orden">
      <div className="catalog">
        <h3>Añadir del catálogo</h3>
        {families.map((family) => (
          <fieldset key={family}>
            <legend>{family}</legend>
            {crm.settings.catalog.filter((product) => product.family === family).map((product) => (
              <button key={product.id} type="button" onClick={() => add(product.id)}>
                <span>{product.name}</span>
                <small>desde {formatMoney(priceOf(product, defaultConfig(product)) || 4500)}{product.billing === 'monthly' ? '/mes' : '/hora'}</small>
              </button>
            ))}
          </fieldset>
        ))}
      </div>
      <div className="draft">
        <h3>Líneas de la orden</h3>
        {!draft.length && <p className="empty">Elige un producto, o cambia o da de baja un servicio desde la pestaña Servicios.</p>}
        <ul>
          {draft.map((line, index) => {
            const product = crm.settings.catalog.find((candidate) => candidate.id === productIdOf(line));
            if (!product) return null;
            const price = lines[index];
            return (
              <li key={index}>
                <div className="line">
                  <Badge tone={ACTIONS[line.action].tone}>{ACTIONS[line.action].label}</Badge>
                  <span><b>{product.name}</b>{line.action !== 'remove' && <small>{describeConfig(product, line.config) || 'Sin configurar'}</small>}</span>
                  <span className="amount">{price && signed(price.priceCents - price.previousCents)}</span>
                  {line.action !== 'remove' && (
                    <button type="button" className="quiet" aria-expanded={editing === index} onClick={() => setEditing(editing === index ? null : index)}>
                      {editing === index ? 'Listo' : 'Configurar'}
                    </button>
                  )}
                  <button type="button" className="quiet" onClick={() => remove(index)} aria-label={`Quitar ${product.name}`}>×</button>
                </div>
                {editing === index && line.action !== 'remove' && <ConfigForm product={product} config={line.config} onChange={(config) => configure(index, config)} />}
              </li>
            );
          })}
        </ul>
        {draft.length > 0 && (
          <>
            {preview && preview.errors.length > 0 && (
              <div className="error" role="status"><b>Falta por revisar</b><ul>{preview.errors.map((error) => <li key={error}>{error}</li>)}</ul></div>
            )}
            <dl className="totals">
              <div><dt>Cambio en la cuota mensual</dt><dd>{signed(monthly)}</dd></div>
              {once > 0 && <div><dt>Pago único</dt><dd>{formatMoney(once)}</dd></div>}
              <div><dt>IVA (21 %)</dt><dd>{signed(vatOf(monthly + once))}</dd></div>
            </dl>
            <div className="row end">
              <Field label="Cómo ha aceptado el cliente"><Choice value={acceptance} options={{ '': 'Pendiente de aceptar', ...ACCEPTANCES }} onChange={(value) => setAcceptance(value as Acceptance | '')} /></Field>
              <button type="button" className="primary" disabled={!acceptance || !preview || preview.errors.length > 0} onClick={place}>Tramitar orden</button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
