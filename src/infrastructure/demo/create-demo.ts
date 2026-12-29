import { createCrm, type Crm } from '../../application/crm';
import type { BankGateway, TaskExecutor } from '../../application/ports';
import { createSeed, DEMO_AGENTS, RETURNING_CUSTOMER } from './seed';
import { techEcsSettings } from './settings';
import { BrowserRepository, clearDemoData } from './storage';

/** Sesión de la demo: permite cambiar de agente para enseñar el traspaso de tickets. */
export interface DemoSession {
  readonly agents: readonly string[];
  agent: string;
  reset(): void;
}

/** Simula el trabajo real. La verificación DNS falla la primera vez para enseñar el reintento. */
const simulatedExecutor: TaskExecutor = {
  async execute(task) {
    return task.name === 'Verificar la propagación DNS' && task.attempts === 0
      ? 'Los servidores DNS todavía no responden. Espera un momento y reintenta.'
      : null;
  },
};

/** Simula el banco: devuelve el recibo de un cliente para enseñar una devolución. */
const simulatedBank: BankGateway = {
  async submit() {},
  async returnedIds(invoices) {
    return invoices.filter((invoice) => invoice.customerId === RETURNING_CUSTOMER).map((invoice) => invoice.id);
  },
};

export function createDemo(): { crm: Crm; session: DemoSession } {
  const session: DemoSession = { agents: DEMO_AGENTS, agent: DEMO_AGENTS[0], reset: clearDemoData };
  const seed = createSeed(new Date());
  const crm = createCrm({
    customers: new BrowserRepository('customers', seed.customers),
    services: new BrowserRepository('services', seed.services),
    invoices: new BrowserRepository('invoices', seed.invoices),
    interactions: new BrowserRepository('interactions', seed.interactions),
    tickets: new BrowserRepository('tickets', seed.tickets),
    orders: new BrowserRepository('orders', seed.orders),
    executor: simulatedExecutor,
    mailer: { async send() {} },
    bank: simulatedBank,
    settings: techEcsSettings,
    runtime: { now: () => new Date(), newId: randomId, agent: () => session.agent },
  });
  return { crm, session };
}

/** crypto.randomUUID solo existe en páginas HTTPS; getRandomValues funciona siempre. */
function randomId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
