import { useState } from 'react';
import { defaultConfig, priceOf, type Product } from '../../../domain/catalog';
import { isActive } from '../../../domain/order';
import { useCrm } from '../../crm-context';
import { formatMoney } from '../../format';
import type { CustomerFile } from '../../use-customer';
import { useWorkbench } from '../../workbench';

/** Combina productos del catálogo, calcula el importe y prepara la orden. */
export function OfferTab({ file }: { file: CustomerFile }) {
  const { crm } = useCrm();
  const { prepareOrder } = useWorkbench();
  const { catalog } = crm.settings;
  const [chosen, setChosen] = useState<readonly string[]>([]);
  const products = catalog.filter((product) => chosen.includes(product.id));
  const owned = file.services.filter((service) => service.status !== 'cancelled').map((service) => service.productId);
  const provided = new Set([...owned, ...chosen].map((id) => catalog.find((product) => product.id === id)?.provides ?? id));
  const missing = [...new Set(products.flatMap((product) => product.requires).filter((id) => !provided.has(id)))];
  const startingPrice = (product: Product) => priceOf(product, defaultConfig(product));
  const sum = (billing: Product['billing']) => products.filter((product) => product.billing === billing).reduce((total, product) => total + startingPrice(product), 0);
  const toggle = (id: string) => setChosen(chosen.includes(id) ? chosen.filter((item) => item !== id) : [...chosen, id]);
  const running = file.orders.some(isActive);
  return (
    <section className="box grow">
      <h2 className="red">Configurador de ofertas</h2>
      <div className="offer">
        {[...new Set(catalog.map((product) => product.family))].map((family) => (
          <fieldset key={family}>
            <legend>{family}</legend>
            {catalog.filter((product) => product.family === family).map((product) => (
              <label key={product.id} className="check">
                <input type="checkbox" checked={chosen.includes(product.id)} onChange={() => toggle(product.id)} />
                <span>{product.name}{owned.includes(product.id) && <small>Ya lo tiene</small>}</span>
                <b>{startingPrice(product) ? `${formatMoney(startingPrice(product))}${product.billing === 'monthly' ? '/mes' : ''}` : 'Según cantidad'}</b>
              </label>
            ))}
          </fieldset>
        ))}
      </div>
      {missing.map((id) => {
        const required = catalog.find((product) => product.id === id);
        return required && <p key={id} className="warning">La oferta también necesita {required.name}. <button type="button" onClick={() => toggle(id)}>Añadir</button></p>;
      })}
      <div className="actions">
        <p className="total">Desde <b>{formatMoney(sum('monthly'))}</b> al mes{sum('once') > 0 && <> y <b>{formatMoney(sum('once'))}</b> en un pago</>}, sin IVA</p>
        <button
          type="button" disabled={!chosen.length || running} title={running ? 'Hay una orden en curso' : undefined}
          onClick={() => {
            prepareOrder(file.customer.id, products.map((product) => ({ action: 'add', productId: product.id, config: defaultConfig(product) })));
            setChosen([]);
          }}
        >
          Preparar orden
        </button>
      </div>
    </section>
  );
}
