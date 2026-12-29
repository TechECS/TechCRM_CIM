import { describeConfig } from '../../../domain/catalog';
import { SERVICE_STATUS, type Service } from '../../../domain/service';
import { Folder, Leaf } from '../../components/tree';
import { useCrm } from '../../crm-context';

/** Servicios agrupados por familia, como carpetas. */
export function ServiceTree({ root, services, selectedId, onSelect }: { root: string; services: readonly Service[]; selectedId: string | null; onSelect: (id: string) => void }) {
  const { crm } = useCrm();
  const families = [...new Set(services.map((service) => service.family))];
  return (
    <ul className="tree inset">
      <Folder label={`Cliente: ${root}`}>
        {!services.length && <li className="empty">Sin servicios contratados.</li>}
        {families.map((family) => (
          <Folder key={family} label={family}>
            {services.filter((service) => service.family === family).map((service) => {
              const product = crm.settings.catalog.find((item) => item.id === service.productId);
              return (
                <Leaf key={service.id} selected={service.id === selectedId} muted={service.status !== 'active'} onSelect={() => onSelect(service.id)}>
                  {service.name}{service.status !== 'active' && ` [${SERVICE_STATUS[service.status]}]`}
                  <small>{product && describeConfig(product, service.config)}</small>
                </Leaf>
              );
            })}
          </Folder>
        ))}
      </Folder>
    </ul>
  );
}
