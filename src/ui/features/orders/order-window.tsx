import { isActive, ORDER_STATUS } from '../../../domain/order';
import { useCustomerFile } from '../../use-customer';
import { useWorkbench } from '../../workbench';
import { OrderBuilder } from './order-builder';
import { Provisioning } from './provisioning';

/** Orden de trabajo: primero se prepara y, una vez tramitada, se siguen sus procesos. */
export function OrderWindow({ customerId, orderId }: { customerId: string; orderId: string | null }) {
  const file = useCustomerFile(customerId);
  const { open } = useWorkbench();
  if (!file) return null;
  const order = file.orders.find((item) => item.id === orderId);
  const running = file.orders.find(isActive);
  return (
    <>
      <h2 className="navy">Orden de trabajo<span>Nº orden: {order?.ref ?? 'sin tramitar'}</span></h2>
      {order && <Provisioning order={order} customer={file.customer} />}
      {!orderId && !running && <OrderBuilder file={file} />}
      {!orderId && running && (
        <p className="warning">La orden {running.ref} de este cliente está {ORDER_STATUS[running.status].toLowerCase()}. Termínala o anúlala para preparar otra. <button type="button" onClick={() => open({ kind: 'order', customerId, orderId: running.id })}>Ver orden</button></p>
      )}
    </>
  );
}
