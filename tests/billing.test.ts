import { describe, expect, it } from 'vitest';
import { baseOf, totalOf } from '../src/domain/invoice';
import { createTestCrm, PERIOD } from './helpers';

describe('facturación', () => {
  it('emite una factura por cliente, con IVA y numeración correlativa', async () => {
    const { crm } = createTestCrm();
    const issued = await crm.billing.issue(PERIOD);
    expect(issued.map((invoice) => [invoice.customerId, baseOf(invoice)])).toEqual([['c1', 15450], ['c2', 14300], ['c3', 1050], ['c5', 8300], ['c8', 100]]);
    expect(issued[0] && totalOf(issued[0])).toBe(18695);
    const numbers = (await crm.billing.list()).map((invoice) => Number(invoice.number.slice(-4))).sort((a, b) => a - b);
    expect(numbers).toEqual(numbers.map((_, index) => index + 1));
  });
  it('no duplica facturas si el ciclo se repite', async () => {
    const { crm } = createTestCrm();
    await crm.billing.issue(PERIOD);
    expect(await crm.billing.issue(PERIOD)).toEqual([]);
  });
  it('solo lleva al banco las domiciliadas y separa las devueltas', async () => {
    const { crm } = createTestCrm();
    await crm.billing.issue(PERIOD);
    await crm.billing.send(PERIOD);
    expect((await crm.billing.remit(PERIOD)).map((invoice) => invoice.customerId)).toEqual(['c1', 'c2', 'c5']);
    const result = await crm.billing.reconcile(PERIOD);
    expect(result.map((invoice) => invoice.status)).toEqual(['paid', 'returned', 'paid']);
    const transfer = (await crm.billing.listFor('c3')).find((invoice) => invoice.period === PERIOD);
    expect(transfer?.status).toBe('sent');
  });
  it('factura los pagos únicos una sola vez', async () => {
    const { crm } = createTestCrm();
    let order = await crm.orders.place('c4', [{ action: 'add', productId: 'custom', config: { project: 'Tienda', hours: 10 } }], 'email');
    while (order.status === 'running') order = await crm.orders.advance(order.id);
    await crm.billing.issue(PERIOD);
    expect((await crm.billing.listFor('c4')).map(baseOf)).toEqual([45000]);
    expect((await crm.billing.preview('2027-01')).some((draft) => draft.customerId === 'c4')).toBe(false);
  });
});
