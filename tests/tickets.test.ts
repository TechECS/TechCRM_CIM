import { describe, expect, it } from 'vitest';
import { createTestCrm } from './helpers';

const input = { customerId: 'c1', title: 'Falla el correo', priority: 'P1' as const, queue: 'Soporte' };

describe('tickets', () => {
  it('calcula el plazo según la prioridad', async () => {
    const { crm } = createTestCrm();
    expect((await crm.tickets.open(input)).dueAt).toBe('2026-12-29T14:00:00.000Z');
  });
  it('se traspasa enviándolo a una cola y aceptándolo', async () => {
    const { crm, state } = createTestCrm();
    const { id } = await crm.tickets.open(input);
    await crm.tickets.accept(id);
    expect((await crm.tickets.dispatch(id, 'Sistemas')).owner).toBeNull();
    state.agent = 'Luis';
    expect((await crm.tickets.accept(id)).owner).toBe('Luis');
  });
  it('solo su responsable cambia el estado, y nadie puede quitárselo', async () => {
    const { crm, state } = createTestCrm();
    const { id } = await crm.tickets.open(input);
    await crm.tickets.accept(id);
    state.agent = 'Luis';
    await expect(crm.tickets.changeStatus(id, 'resolved')).rejects.toThrow('Solo la persona responsable');
    await expect(crm.tickets.accept(id)).rejects.toThrow('ya es responsable');
  });
  it('no permite saltarse estados', async () => {
    const { crm } = createTestCrm();
    const { id } = await crm.tickets.open(input);
    await crm.tickets.accept(id);
    await expect(crm.tickets.changeStatus(id, 'closed')).rejects.toThrow('No se puede pasar');
  });
});
