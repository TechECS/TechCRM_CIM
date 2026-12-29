import { describe, expect, it } from 'vitest';
import { createTestCrm } from './helpers';

const input = { kind: 'company' as const, name: 'Nueva SL', taxId: '', contactName: '', email: 'a@b.example', phone: '', city: '', iban: '' };

describe('clientes', () => {
  it.each([['600000002', 'Talleres Moncayo'], ['clinica ribera', 'Clínica Dental Ribera'], ['b-00000005', 'Academia Punto y Coma']])(
    'encuentra «%s»', async (query, name) => {
      const { crm } = createTestCrm();
      expect((await crm.customers.search(query)).map((customer) => customer.name)).toEqual([name]);
    });
  it('rechaza un NIF repetido', async () => {
    const { crm } = createTestCrm();
    await expect(crm.customers.create({ ...input, taxId: 'B 00000001' })).rejects.toThrow('Ya existe un cliente');
  });
  it('rechaza un IBAN con dígitos de control erróneos', async () => {
    const { crm } = createTestCrm();
    await expect(crm.customers.create({ ...input, iban: 'ES0000000000000000000001' })).rejects.toThrow('IBAN');
  });
  it('guarda los contactos solo en el cliente atendido', async () => {
    const { crm } = createTestCrm();
    const before = (await crm.interactions.listFor('c2')).length;
    await crm.interactions.register({ customerId: 'c1', channel: 'phone', reason: 'Comercial', subreason: 'Presupuesto', outcome: 'Resuelto', notes: 'Hola' });
    expect(await crm.interactions.listFor('c2')).toHaveLength(before);
    expect((await crm.interactions.listFor('c1'))[0]?.notes).toBe('Hola');
  });
  it('combina criterios y busca por servicio contratado', async () => {
    const { crm } = createTestCrm();
    const empty = { ref: '', name: '', taxId: '', phone: '', email: '', city: '', service: '' };
    const byDomain = await crm.customers.find({ ...empty, service: 'clinicaribera.example' });
    expect(byDomain.customers.map((customer) => customer.id)).toEqual(['c1']);
    expect(byDomain.services.map((service) => service.id)).toEqual(['s1']);
    expect((await crm.customers.find({ ...empty, name: 'academia', city: 'alcaniz' })).customers.map((customer) => customer.id)).toEqual(['c6']);
    expect((await crm.customers.find({ ...empty, name: 'academia', city: 'Huesca' })).customers).toEqual([]);
  });
  it('no permite un grupo de cuentas circular', async () => {
    const { crm } = createTestCrm();
    await expect(crm.customers.link('c5', 'parentId', 'c6')).rejects.toThrow('sí mismo');
    await crm.customers.link('c6', 'parentId', null);
    await crm.customers.link('c5', 'parentId', 'c6');
    expect((await crm.customers.get('c5')).parentId).toBe('c6');
  });
});
