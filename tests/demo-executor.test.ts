import { describe, expect, it } from 'vitest';
import { ACTIONS } from '../src/domain/action';
import { defaultConfig } from '../src/domain/catalog';
import { optionsFor, type OrderLine, type Task } from '../src/domain/order';
import { catalog } from '../src/infrastructure/demo/catalog';
import { createSimulatedExecutor } from '../src/infrastructure/demo/executor';
import { createSeed } from '../src/infrastructure/demo/seed';
import { NOW } from './helpers';

const { customers } = createSeed(NOW);
const [customer] = customers;
const actions = Object.keys(ACTIONS) as (keyof typeof ACTIONS)[];
const cases = catalog.flatMap((product) => actions.flatMap((action) =>
  (action === 'add' ? product.steps : ACTIONS[action].steps(product.system)).map((step) => ({ product, action, step }))));

describe('incidencias de la demo', () => {
  it.each(cases)('$product.id / $action / $step.key se puede resolver', async ({ product, action, step }) => {
    if (!customer) throw new Error('Faltan clientes.');
    const config = { ...defaultConfig(product), holder: customer.taxId, newHolder: 'B00000002' };
    const line: OrderLine = { action, serviceId: 's', productId: product.id, name: product.name, billing: product.billing, config, priceCents: 0, previousCents: 0 };
    const task: Task = { id: 't', line: 0, step, status: 'pending', attempts: 0, field: null, ticketRef: null, log: [] };
    const executor = createSimulatedExecutor(() => 'all');
    const first = await executor.execute({ task, line, customer, customers });
    expect(first.status).not.toBe('done');
    // El dato que se pide corregir tiene que existir en la línea y ser un texto.
    if (first.status === 'exception' && first.field) {
      expect(optionsFor(action, product).find((option) => option.key === first.field)?.type).toBe('text');
    }
    const log = [{ at: '', agent: step.system, text: first.message }];
    expect((await executor.execute({ task: { ...task, log }, line, customer, customers })).status).toBe('done');
  });
});
