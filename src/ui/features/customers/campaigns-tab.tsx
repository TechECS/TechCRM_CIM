import { defaultConfig } from '../../../domain/catalog';
import { isActive } from '../../../domain/order';
import { useCrm } from '../../crm-context';
import type { CustomerFile } from '../../use-customer';
import { useWorkbench } from '../../workbench';

/** Campañas de productos que el cliente todavía no tiene. */
export function CampaignsTab({ file }: { file: CustomerFile }) {
  const { crm } = useCrm();
  const { prepareOrder } = useWorkbench();
  const owned = new Set(file.services.filter((service) => service.status !== 'cancelled').map((service) => service.productId));
  const campaigns = crm.settings.campaigns.filter((campaign) => !owned.has(campaign.productId));
  return (
    <section className="box grow">
      <h2 className="red">Campañas comerciales disponibles</h2>
      {!campaigns.length && <p className="empty">Ya tiene los productos de todas las campañas.</p>}
      {campaigns.map((campaign) => {
        const product = crm.settings.catalog.find((item) => item.id === campaign.productId);
        return product && (
          <article key={campaign.title} className="campaign">
            <div><h3>{campaign.title}</h3><p>{campaign.text}</p></div>
            <button type="button" disabled={file.orders.some(isActive)} onClick={() => prepareOrder(file.customer.id, [{ action: 'add', productId: product.id, config: defaultConfig(product) }])}>Ofrecer {product.name}</button>
          </article>
        );
      })}
    </section>
  );
}
