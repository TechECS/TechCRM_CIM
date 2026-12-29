import { describe, expect, it } from 'vitest';
import type { Order } from '../src/domain/order';
import { createTestCrm } from './helpers';

const domain = { action: 'add', productId: 'domain', config: { name: 'valdeluna.example' } } as const;
const mail = { action: 'add', productId: 'mail', config: { mailboxes: 3, antispam: false } } as const;

async function finish(crm: ReturnType<typeof createTestCrm>['crm'], order: Order) {
  let current = order;
  while (current.status === 'running') current = await crm.orders.advance(order.id);
  return current;
}

describe('órdenes', () => {
  it('exige los productos de los que depende', async () => {
    const { crm } = createTestCrm();
    expect((await crm.orders.preview('c4', [mail])).errors).toEqual(['Correo profesional necesita Dominio.']);
    expect((await crm.orders.preview('c4', [domain, mail])).errors).toEqual([]);
  });
  it('impide dar de baja un servicio que otro necesita', async () => {
    const { crm } = createTestCrm();
    const { errors } = await crm.orders.preview('c1', [{ action: 'remove', serviceId: 's1' }]);
    expect(errors).toEqual(['Hosting web necesita Dominio.', 'Correo profesional necesita Dominio.']);
  });
  it('activa los servicios y al cliente al completar las tareas', async () => {
    const { crm } = createTestCrm();
    const order = await finish(crm, await crm.orders.place('c4', [domain, mail], 'email'));
    expect(order.status).toBe('completed');
    const services = await crm.customers.servicesOf('c4');
    expect(services.map((service) => [service.name, service.priceCents])).toEqual([['Dominio', 150], ['Correo profesional', 1000]]);
    expect((await crm.customers.get('c4')).status).toBe('active');
  });
  it('se detiene con un error, no toca los servicios y se puede reintentar', async () => {
    const { crm, state } = createTestCrm();
    const placed = await crm.orders.place('c4', [domain], 'email');
    state.taskError = 'DNS';
    expect((await finish(crm, placed)).status).toBe('failed');
    expect(await crm.customers.servicesOf('c4')).toEqual([]);
    state.taskError = null;
    expect((await finish(crm, await crm.orders.retry(placed.id))).status).toBe('completed');
  });
  it('conserva el resto al dar de baja y al cambiar', async () => {
    const { crm } = createTestCrm();
    await finish(crm, await crm.orders.place('c1', [
      { action: 'remove', serviceId: 's4' },
      { action: 'change', serviceId: 's3', config: { mailboxes: 10, antispam: false } },
    ], 'call'));
    const services = await crm.customers.servicesOf('c1');
    expect(services.find((service) => service.id === 's4')?.status).toBe('cancelled');
    expect(services.find((service) => service.id === 's3')?.priceCents).toBe(3100);
    expect(services).toHaveLength(4);
  });
  it('no admite dos órdenes a la vez para un cliente', async () => {
    const { crm } = createTestCrm();
    await crm.orders.place('c4', [domain], 'email');
    await expect(crm.orders.place('c4', [domain], 'email')).rejects.toThrow('Termina o anula');
  });
});
