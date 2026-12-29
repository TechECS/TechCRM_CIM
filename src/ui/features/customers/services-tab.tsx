import { describeConfig } from '../../../domain/catalog';
import type { DraftLine } from '../../../domain/order';
import { SERVICE_STATUS, type Service } from '../../../domain/service';
import { Badge } from '../../components/badge';
import { useCrm } from '../../crm-context';
import { formatDate, formatMoney } from '../../format';

/** Servicios contratados, agrupados por familia. */
export function ServicesTab({ services, draft, onAddLine }: { services: readonly Service[]; draft: readonly DraftLine[]; onAddLine: (line: DraftLine) => void }) {
  const { crm } = useCrm();
  const families = [...new Set(services.map((service) => service.family))];
  const inDraft = new Set(draft.flatMap((line) => (line.action === 'add' ? [] : [line.serviceId])));
  if (!services.length) return <p className="empty">Sin servicios contratados. Prepara la primera orden en la pestaña Órdenes.</p>;
  return (
    <ul className="tree">
      {families.map((family) => (
        <li key={family}>
          <h2>{family}</h2>
          <ul>
            {services.filter((service) => service.family === family).map((service) => {
              const product = crm.settings.catalog.find((candidate) => candidate.id === service.productId);
              return (
                <li key={service.id} className={service.status === 'cancelled' ? 'cancelled' : undefined}>
                  <span><b>{service.name}</b><small>{product && describeConfig(product, service.config)}</small><small>Desde {formatDate(service.since)}</small></span>
                  <span className="amount">{formatMoney(service.priceCents)}<small>{service.billing === 'monthly' ? 'al mes' : 'pago único'}</small></span>
                  {service.status === 'cancelled' && <Badge>{SERVICE_STATUS.cancelled}</Badge>}
                  {service.status === 'active' && inDraft.has(service.id) && <Badge tone="info">En la orden</Badge>}
                  {service.status === 'active' && !inDraft.has(service.id) && (
                    <span className="row">
                      <button type="button" onClick={() => onAddLine({ action: 'change', serviceId: service.id, config: service.config })}>Cambiar</button>
                      <button type="button" onClick={() => onAddLine({ action: 'remove', serviceId: service.id })}>Dar de baja</button>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ul>
  );
}
