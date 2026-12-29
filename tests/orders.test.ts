import { describe, expect, it } from 'vitest';
import { blockedTask, type Order } from '../src/domain/order';
import { createTestCrm, OK } from './helpers';

const domain = { action: 'add', productId: 'domain', config: { name: 'valdeluna.example' } } as const;
const mail = { action: 'add', productId: 'mail', config: { mailboxes: 3, antispam: false } } as const;

const blockedId = (order: Order) => blockedTask(order)?.id ?? '';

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
    const { errors } = await crm.orders.preview('c1', [{ action: 'remove', serviceId: 's1', config: {} }]);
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
    state.taskResult = { status: 'failed', message: 'DNS' };
    const failed = await finish(crm, placed);
    expect(failed.status).toBe('failed');
    expect(await crm.customers.servicesOf('c4')).toEqual([]);
    state.taskResult = OK;
    expect((await finish(crm, await crm.orders.retryTask(placed.id, blockedId(failed)))).status).toBe('completed');
  });
  it('en una excepción exige corregir el dato y entrega el servicio corregido', async () => {
    const { crm, state } = createTestCrm();
    const placed = await crm.orders.place('c4', [domain], 'email');
    state.taskResult = { status: 'exception', field: 'name', message: 'Dominio ocupado' };
    const stopped = await finish(crm, placed);
    expect(stopped.status).toBe('exception');
    const task = blockedId(stopped);
    await expect(crm.orders.retryTask(placed.id, task)).rejects.toThrow('Corrige el dato');
    await expect(crm.orders.correctTask(placed.id, task, 'valdeluna.example')).rejects.toThrow('El dato es el mismo');
    await expect(crm.orders.correctTask(placed.id, task, 'no vale')).rejects.toThrow('Nombre del dominio');
    state.taskResult = OK;
    await finish(crm, await crm.orders.correctTask(placed.id, task, 'bodega.example'));
    expect((await crm.customers.servicesOf('c4'))[0]?.config.name).toBe('bodega.example');
  });
  it('permite completar a mano con un motivo, y activa el servicio si era la última tarea', async () => {
    const { crm, state } = createTestCrm();
    let order = await crm.orders.place('c4', [domain], 'email');
    order = await crm.orders.advance(order.id);
    order = await crm.orders.advance(order.id);
    state.taskResult = { status: 'failed', message: 'DNS' };
    order = await crm.orders.advance(order.id);
    await expect(crm.orders.completeTask(order.id, blockedId(order), ' ')).rejects.toThrow('Explica');
    expect((await crm.orders.completeTask(order.id, blockedId(order), 'Comprobado')).status).toBe('completed');
    expect(await crm.customers.servicesOf('c4')).toHaveLength(1);
  });
  it('escala una tarea detenida en un único ticket', async () => {
    const { crm, state } = createTestCrm();
    const placed = await crm.orders.place('c4', [domain], 'email');
    state.taskResult = { status: 'failed', message: 'DNS' };
    const failed = await finish(crm, placed);
    const escalated = await crm.orders.escalateTask(placed.id, blockedId(failed), 'Sistemas');
    expect(escalated.status).toBe('failed');
    expect((await crm.tickets.listFor('c4')).map((ticket) => ticket.queue)).toEqual(['Sistemas']);
    await expect(crm.orders.escalateTask(placed.id, blockedId(failed), 'Sistemas')).rejects.toThrow('ya está escalada');
  });
  it('acepta un dominio trasladado donde hace falta un dominio', async () => {
    const { crm } = createTestCrm();
    const transfer = { action: 'add', productId: 'domain-transfer', config: { name: 'valdeluna.example', holder: 'B00000004', authCode: 'ABC123' } } as const;
    expect((await crm.orders.preview('c4', [transfer, mail])).errors).toEqual([]);
  });
  it('conserva el resto al dar de baja y al cambiar', async () => {
    const { crm } = createTestCrm();
    await finish(crm, await crm.orders.place('c1', [
      { action: 'remove', serviceId: 's4', config: {} },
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
  it('suspende sin cobrar y reactiva', async () => {
    const { crm } = createTestCrm();
    const status = async () => (await crm.customers.servicesOf('c5')).find((service) => service.id === 's9')?.status;
    await finish(crm, await crm.orders.place('c5', [{ action: 'suspend', serviceId: 's9', config: {} }], 'call'));
    expect(await status()).toBe('suspended');
    expect((await crm.billing.preview('2026-12')).some((draft) => draft.customerId === 'c5')).toBe(false);
    expect((await crm.orders.preview('c5', [{ action: 'suspend', serviceId: 's9', config: {} }])).errors).toHaveLength(1);
    await finish(crm, await crm.orders.place('c5', [{ action: 'resume', serviceId: 's9', config: {} }], 'call'));
    expect(await status()).toBe('active');
  });
  it('cambia de titular sin volver a cobrar el mes ya facturado', async () => {
    const { crm } = createTestCrm();
    await crm.billing.issue('2026-12');
    await finish(crm, await crm.orders.place('c5', [{ action: 'transfer', serviceId: 's9', config: { newHolder: 'B00000004' } }], 'signature'));
    expect((await crm.customers.servicesOf('c4')).map((service) => service.id)).toEqual(['s9']);
    expect(await crm.customers.servicesOf('c5')).toEqual([]);
    expect(await crm.billing.preview('2026-12')).toEqual([]);
    expect((await crm.billing.preview('2027-01')).find((draft) => draft.customerId === 'c4')?.lines).toHaveLength(1);
  });
  it('al anular deshace lo hecho y no activa el servicio', async () => {
    const { crm } = createTestCrm();
    const order = await crm.orders.place('c4', [{ action: 'add', productId: 'saas', config: { tenant: 'bodega', users: 3, support: 'Laborables' } }], 'email');
    await crm.orders.advance(order.id);
    await crm.orders.advance(order.id);
    const cancelled = await finish(crm, await crm.orders.cancel(order.id));
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.tasks.map((task) => [task.step.name, task.status])).toEqual([
      ['Reservar el subdominio', 'done'], ['Crear el entorno', 'done'], ['Dar de alta a los usuarios', 'skipped'], ['Enviar la bienvenida', 'skipped'],
      ['Eliminar el entorno', 'done'], ['Liberar el subdominio', 'done'],
    ]);
    expect(await crm.customers.servicesOf('c4')).toEqual([]);
  });
});
