import { describe, expect, it } from 'vitest';
import type { DnsRecordInput } from '../src/domain/dns';
import { createTestCrm } from './helpers';

const SERVICE = 's12';
const input = (changes: Partial<DnsRecordInput>): DnsRecordInput => ({ type: 'A', name: 'www', content: '192.0.2.20', ttl: 1, proxied: true, priority: null, ...changes });

describe('DNS', () => {
  it('no enseña ni deja tocar lo que está fuera del subdominio', async () => {
    const { crm } = createTestCrm();
    expect((await crm.domains.zone(SERVICE)).records.map((record) => record.id)).toEqual(['web']);
    await expect(crm.domains.remove(SERVICE, 'main')).rejects.toThrow('ya no existe');
    await expect(crm.domains.save(SERVICE, input({}), 'main')).rejects.toThrow('ya no existe');
    await crm.domains.save(SERVICE, input({ name: 'techecs.eu' }), null);
    await crm.domains.save(SERVICE, input({ name: 'otrosecure.techecs.eu' }), null);
    const names = (await crm.domains.zone(SERVICE)).records.map((record) => record.name);
    expect(names.every((name) => name === 'secure.techecs.eu' || name.endsWith('.secure.techecs.eu'))).toBe(true);
    await expect(crm.domains.purge(SERVICE, 'https://techecs.eu/')).rejects.toThrow('debe pertenecer');
    await expect(crm.domains.purge(SERVICE, 'https://secure.techecs.eu.malo.example/')).rejects.toThrow('debe pertenecer');
  });
  it.each([
    [{ content: '999.1.1.1' }, 'IPv4'], [{ type: 'AAAA' as const }, 'IPv6'], [{ type: 'CNAME' as const, content: 'no vale' }, 'servidor'],
    [{ name: '@', content: '192.0.2.10' }, 'ya existe'], [{ name: '@', type: 'CNAME' as const, content: 'otro.example' }, 'alias'],
    [{ type: 'MX' as const, content: 'mail.example.com' }, 'prioridad'], [{ content: ' ' }, 'contenido'],
  ])('rechaza %o', async (changes, message) => {
    const { crm } = createTestCrm();
    await expect(crm.domains.save(SERVICE, input(changes), null)).rejects.toThrow(message);
  });
  it('deshace crear, cambiar y borrar, pero no pisa un cambio posterior', async () => {
    const { crm } = createTestCrm();
    const contents = async () => (await crm.domains.zone(SERVICE)).records.map((record) => record.content).sort();
    const change = async (text: string) => (await crm.domains.zone(SERVICE)).changes.find((item) => item.text.startsWith(text) && !item.undone)?.id ?? '';
    await crm.domains.save(SERVICE, input({ name: '@', content: '192.0.2.11' }), 'web');
    const edited = await change('Cambiado');
    await crm.domains.save(SERVICE, input({ name: '@', content: '192.0.2.11', proxied: false }), 'web');
    await expect(crm.domains.undo(edited)).rejects.toThrow('ha cambiado después');
    await crm.domains.undo((await crm.domains.zone(SERVICE)).changes.filter((item) => item.text.startsWith('Cambiado') && item.id !== edited)[0]?.id ?? '');
    await crm.domains.remove(SERVICE, 'web');
    await expect(crm.domains.undo(edited)).rejects.toThrow('ha cambiado después');
    await crm.domains.undo(await change('Borrado'));
    expect(await contents()).toEqual(['192.0.2.11']);
    await crm.domains.undo(edited);
    expect(await contents()).toEqual(['192.0.2.10']);
    await crm.domains.save(SERVICE, input({}), null);
    await crm.domains.undo(await change('Creado'));
    expect(await contents()).toEqual(['192.0.2.10']);
  });
  it('no gestiona los DNS de un servicio suspendido o de otro tipo', async () => {
    const { crm } = createTestCrm();
    await expect(crm.domains.zone('s4')).rejects.toThrow('no tiene DNS');
    await crm.orders.place('c8', [{ action: 'suspend', serviceId: SERVICE, config: {} }], 'call');
    const [order] = await crm.orders.listFor('c8');
    for (let i = 0; i < 3; i++) await crm.orders.advance(order?.id ?? '');
    await expect(crm.domains.zone(SERVICE)).rejects.toThrow('debe estar activo');
  });
});
