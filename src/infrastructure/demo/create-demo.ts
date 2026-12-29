import { createCrm, type Crm } from '../../application/crm';
import type { BankGateway, Monitoring } from '../../application/ports';
import { createSimulatedExecutor, type IncidentMode } from './executor';
import { createSimulatedDns } from './dns';
import { createSeed, DEMO_AGENTS, RETURNING_CUSTOMER } from './seed';
import { techEcsSettings } from './settings';
import { BrowserRepository, clearDemoData } from './storage';

/** Sesión de la demo: permite cambiar de agente para enseñar el traspaso de tickets. */
export interface DemoSession {
  readonly agents: readonly string[];
  agent: string;
  incidents: IncidentMode;
  reset(): void;
}

/** Simula el banco: devuelve el recibo de un cliente para enseñar una devolución. */
const simulatedBank: BankGateway = {
  async submit() {},
  async returnedIds(invoices) {
    return invoices.filter((invoice) => invoice.customerId === RETURNING_CUSTOMER).map((invoice) => invoice.id);
  },
};

/** Simula la supervisión: una incidencia masiva en Correo y el resto de servicios bien. */
const simulatedMonitoring: Monitoring = {
  async incidents() {
    return [{ ref: 'INC-2041', title: 'Retraso en la entrega de mensajes', systems: ['Correo'] }];
  },
  async check(service) {
    const latencyMs = 18 + (service.id.length * 7 + service.priceCents) % 60;
    if (service.status === 'suspended') return { healthy: false, latencyMs: 0, detail: 'Servicio suspendido.' };
    if (service.productId === 'mail') return { healthy: false, latencyMs: 940, detail: 'Hay mensajes en cola. Afectado por INC-2041.' };
    return { healthy: true, latencyMs, detail: 'Responde con normalidad.' };
  },
};

export function createDemo(): { crm: Crm; session: DemoSession } {
  const session: DemoSession = { agents: DEMO_AGENTS, agent: DEMO_AGENTS[0], incidents: 'usual', reset: clearDemoData };
  const seed = createSeed(new Date());
  const crm = createCrm({
    customers: new BrowserRepository('customers', seed.customers),
    services: new BrowserRepository('services', seed.services),
    invoices: new BrowserRepository('invoices', seed.invoices),
    interactions: new BrowserRepository('interactions', seed.interactions),
    tickets: new BrowserRepository('tickets', seed.tickets),
    orders: new BrowserRepository('orders', seed.orders),
    executor: createSimulatedExecutor(() => session.incidents),
    mailer: { async send() {} },
    bank: simulatedBank,
    dns: createSimulatedDns(),
    dnsChanges: new BrowserRepository('dns-changes', []),
    monitoring: simulatedMonitoring,
    settings: techEcsSettings,
    runtime: { now: () => new Date(), newId: randomId, agent: () => session.agent },
  });
  return { crm, session };
}

/** crypto.randomUUID solo existe en páginas HTTPS; getRandomValues funciona siempre. */
function randomId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
