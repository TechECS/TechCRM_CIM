import { useState } from 'react';
import { ACTIONS, type Action } from '../../../domain/action';
import { describeConfig } from '../../../domain/catalog';
import { managesDns } from '../../../domain/dns';
import { isActive } from '../../../domain/order';
import { monthlyTotal, SERVICE_STATUS, type Service } from '../../../domain/service';
import { Badge } from '../../components/badge';
import { Facts } from '../../components/field';
import { useCrm } from '../../crm-context';
import { formatDate, formatMoney } from '../../format';
import { SERVICE_TONE } from '../../labels';
import type { CustomerFile } from '../../use-customer';
import { useWorkbench } from '../../workbench';
import { ServiceTree } from '../orders/service-tree';

type ServiceAction = Exclude<Action, 'add'>;
/** Botones del árbol. Cada uno prepara una línea en la orden de trabajo. */
const BUTTONS: readonly [ServiceAction, label: string][] = [
  ['change', 'Modificar'], ['migrate', 'Migrar'], ['transfer', 'Cambiar titular'],
  ['suspend', 'Suspender'], ['resume', 'Reactivar'], ['remove', 'Desinstalar'],
];
const allows = (service: Service, action: ServiceAction) =>
  service.status === 'active' ? action !== 'resume' : service.status === 'suspended' && (action === 'resume' || action === 'remove');

export function ServiceActions({ service, disabled }: { service: Service | undefined; disabled?: boolean }) {
  const { prepareAction } = useWorkbench();
  return BUTTONS.map(([action, label]) => (
    <button key={action} type="button" title={ACTIONS[action].label} disabled={disabled || !service || !allows(service, action)} onClick={() => service && prepareAction(service, action)}>{label}</button>
  ));
}

export function ServicesTab({ file }: { file: CustomerFile }) {
  const { crm } = useCrm();
  const { open, prepareOrder } = useWorkbench();
  const { customer, services, orders } = file;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = services.find((service) => service.id === selectedId);
  const product = crm.settings.catalog.find((item) => item.id === selected?.productId);
  const running = orders.find(isActive);
  return (
    <section className="box grow">
      <h2 className="red">Árbol jerárquico de servicios del cliente</h2>
      <div className="split">
        <div className="column">
          <ServiceTree root={customer.name} services={services} selectedId={selectedId} onSelect={setSelectedId} />
          <p className="total">Cuota mensual actual: <b>{formatMoney(monthlyTotal(services))}</b></p>
        </div>
        <section className="column panel-box">
          <h3 className="slate">Detalles del servicio seleccionado</h3>
          {!selected && <p className="empty">Elige un servicio del árbol para consultarlo y gestionarlo.</p>}
          {selected && (
            <Facts items={[
              ['Servicio', <b>{selected.name}</b>],
              ['Estado', <Badge tone={SERVICE_TONE[selected.status]}>{SERVICE_STATUS[selected.status]}</Badge>],
              ['Configuración', (product && describeConfig(product, selected.config)) || 'Sin opciones'],
              ['Sistema', product?.system],
              ['Precio', `${formatMoney(selected.priceCents)} ${selected.billing === 'monthly' ? 'al mes' : 'pago único'}`],
              ['Alta', formatDate(selected.since)],
            ]} />
          )}
          {running && (
            <p className="warning">La orden {running.ref} está en curso. Termínala o anúlala para preparar otra. <button type="button" onClick={() => open({ kind: 'order', customerId: customer.id, orderId: running.id })}>Ver orden</button></p>
          )}
          <div className="actions">
            {product && managesDns(product) && <button type="button" disabled={selected?.status !== 'active'} onClick={() => selected && open({ kind: 'dns', customerId: customer.id, serviceId: selected.id })}>DNS y caché</button>}
            <ServiceActions service={selected} disabled={Boolean(running)} />
            <button type="button" disabled={Boolean(running)} onClick={() => prepareOrder(customer.id)}>+ Añadir</button>
          </div>
        </section>
      </div>
    </section>
  );
}
