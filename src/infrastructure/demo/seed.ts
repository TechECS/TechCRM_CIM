import type { Customer } from '../../domain/customer';
import { defaultConfig, priceOf, type Config } from '../../domain/catalog';
import type { Interaction } from '../../domain/interaction';
import { draftInvoices, issueInvoice, nextNumber, type Invoice } from '../../domain/invoice';
import { placeOrder, recordTaskResult, type Order } from '../../domain/order';
import type { Service } from '../../domain/service';
import { SLA_HOURS, type Priority, type Ticket } from '../../domain/ticket';
import { techEcsSettings } from './settings';

export const DEMO_AGENTS = ['Agente Soporte', 'Agente Comercial'] as const;
/** Cliente cuyo recibo devuelve el banco simulado. */
export const RETURNING_CUSTOMER = 'c2';
const [SUPPORT] = DEMO_AGENTS;

/** Clientes y datos ficticios, con fechas relativas al momento de abrir la demo. */
export function createSeed(now: Date) {
  const ago = (hours: number) => new Date(now.getTime() - hours * 3_600_000).toISOString();
  const days = (count: number) => ago(count * 24);

  const customers: Customer[] = [
    { id: 'c1', kind: 'company', name: 'Clínica Dental Ribera', taxId: 'B00000001', contactName: 'Recepción', email: 'hola@clinicaribera.example', phone: '600 000 001', city: 'Zaragoza', iban: 'ES5500000000000000000001', status: 'active', parentId: null, referrerId: null },
    { id: 'c2', kind: 'company', name: 'Talleres Moncayo', taxId: 'B00000002', contactName: 'Administración', email: 'taller@moncayo.example', phone: '600 000 002', city: 'Tarazona', iban: 'ES2800000000000000000002', status: 'active', parentId: null, referrerId: null },
    { id: 'c3', kind: 'person', name: 'Laura Prado Vega', taxId: '00000000T', contactName: '', email: 'laura@pradovega.example', phone: '600 000 003', city: 'Huesca', iban: '', status: 'active', parentId: null, referrerId: null },
    { id: 'c4', kind: 'company', name: 'Bodegas Valdeluna', taxId: 'B00000004', contactName: 'Compras', email: 'compras@valdeluna.example', phone: '600 000 004', city: 'Cariñena', iban: '', status: 'lead', parentId: null, referrerId: null },
    { id: 'c5', kind: 'company', name: 'Academia Punto y Coma', taxId: 'B00000005', contactName: 'Secretaría', email: 'secretaria@puntoycoma.example', phone: '600 000 005', city: 'Teruel', iban: 'ES4400000000000000000005', status: 'active', parentId: null, referrerId: 'c1' },
    { id: 'c6', kind: 'company', name: 'Academia Punto y Coma Alcañiz', taxId: 'B00000006', contactName: 'Dirección', email: 'alcaniz@puntoycoma.example', phone: '600 000 006', city: 'Alcañiz', iban: '', status: 'active', parentId: 'c5', referrerId: null },
    { id: 'c7', kind: 'company', name: 'TechECS_EU', taxId: 'B00000007', contactName: 'Administración', email: 'admin@techecs.example', phone: '600 000 007', city: 'Zaragoza', iban: '', status: 'active', parentId: null, referrerId: null },
    { id: 'c8', kind: 'company', name: 'SecureTech', taxId: 'B00000008', contactName: 'Sistemas', email: 'sistemas@securetech.example', phone: '600 000 008', city: 'Zaragoza', iban: '', status: 'active', parentId: 'c7', referrerId: null },
  ];

  const service = (id: string, customerId: string, productId: string, config: Config, since: string): Service => {
    const product = techEcsSettings.catalog.find((item) => item.id === productId);
    if (!product) throw new Error(`Producto desconocido en los datos de ejemplo: ${productId}`);
    const full = { ...defaultConfig(product), ...config };
    return {
      id, customerId, productId, config: full, since, status: 'active',
      name: product.name, family: product.family, billing: product.billing, priceCents: priceOf(product, full),
    };
  };
  const services = [
    service('s1', 'c1', 'domain', { name: 'clinicaribera.example' }, days(400)),
    service('s2', 'c1', 'hosting', { plan: 'Empresa', backup: true }, days(400)),
    service('s3', 'c1', 'mail', { mailboxes: 6 }, days(380)),
    service('s4', 'c1', 'maintenance', { devices: 8 }, days(200)),
    service('s5', 'c2', 'maintenance', { devices: 5, onsite: true }, days(320)),
    service('s6', 'c2', 'backup', { gb: 500 }, days(120)),
    service('s7', 'c3', 'domain', { name: 'pradovega.example' }, days(90)),
    service('s8', 'c3', 'hosting', {}, days(90)),
    service('s9', 'c5', 'saas', { tenant: 'puntoycoma', users: 12 }, days(60)),
    service('s10', 'c6', 'network', { address: 'Calle de Ejemplo 1, Alcañiz', points: 4 }, days(75)),
    { ...service('s11', 'c6', 'antivirus', { devices: 14 }, days(50)), status: 'suspended' as const },
    service('s12', 'c8', 'subdomain', { name: 'secure.techecs.eu' }, days(1)),
  ];

  const interaction = (id: string, customerId: string, at: string, reason: string, subreason: string, outcome: string, notes: string, channel: Interaction['channel'] = 'phone'): Interaction =>
    ({ id, customerId, at, reason, subreason, outcome, notes, channel, agent: SUPPORT });
  const interactions = [
    interaction('i1', 'c1', ago(3), 'Soporte técnico', 'Correo', 'Se abre ticket', 'No reciben correos con adjuntos desde esta mañana.'),
    interaction('i2', 'c1', days(9), 'Administración', 'Factura', 'Resuelto', 'Pide un duplicado de la última factura.', 'email'),
    interaction('i3', 'c2', ago(20), 'Soporte técnico', 'Equipos', 'Se abre ticket', 'El ordenador de recepción se apaga solo.'),
    interaction('i4', 'c4', days(2), 'Comercial', 'Presupuesto', 'Se envía información', 'Quiere una tienda online para la próxima campaña.'),
    interaction('i5', 'c5', days(4), 'Soporte técnico', 'Aplicación SaaS', 'Resuelto', 'Una profesora no podía entrar. Contraseña restablecida.', 'chat'),
  ];

  const ticket = (n: number, customerId: string, title: string, priority: Priority, queue: string, owner: string | null, openedAt: string): Ticket => ({
    id: `t${n}`, ref: `TK-DEMO${n}`, customerId, title, priority, queue, owner, openedAt,
    status: owner ? 'in_progress' : 'open',
    dueAt: new Date(new Date(openedAt).getTime() + SLA_HOURS[priority] * 3_600_000).toISOString(),
    history: [
      { at: openedAt, agent: SUPPORT, text: `Ticket abierto en la cola ${queue}.` },
      ...(owner ? [{ at: openedAt, agent: owner, text: 'Ticket aceptado.' }] : []),
    ],
  });
  const tickets = [
    ticket(1, 'c1', 'No llegan los correos con adjuntos', 'P2', 'Sistemas', null, ago(3)),
    ticket(2, 'c2', 'El equipo de recepción se apaga solo', 'P3', 'Soporte', SUPPORT, ago(20)),
    ticket(3, 'c5', 'Añadir un informe de asistencia', 'P4', 'Desarrollo', null, ago(30)),
    ticket(4, 'c3', 'La web tarda mucho en cargar', 'P2', 'Sistemas', null, ago(11)),
  ];

  // Facturas ya cobradas de los dos meses anteriores. El mes actual queda por facturar.
  const monthsBack = (count: number) => new Date(Date.UTC(now.getFullYear(), now.getMonth() - count, 1, 8));
  const invoices: Invoice[] = [];
  for (const at of [monthsBack(2), monthsBack(1)]) {
    const series = `${techEcsSettings.invoiceSeries}-${at.getFullYear()}-`;
    for (const draft of draftInvoices(at.toISOString().slice(0, 7), customers, services, invoices)) {
      const number = series + String(nextNumber(series, invoices)).padStart(4, '0');
      invoices.push({ ...issueInvoice(draft, { id: `f${invoices.length + 1}`, number, at }), status: 'paid' });
    }
  }

  // Orden detenida por un dato incorrecto, para enseñar cómo se gestiona una excepción.
  let sequence = 0;
  const transfer = placeOrder(
    [{ action: 'add', productId: 'domain-transfer', config: { name: 'moncayo.example', holder: 'B00000020', authCode: 'DEMO-4821' } }],
    { catalog: techEcsSettings.catalog, services: services.filter((item) => item.customerId === 'c2') },
    { id: 'o1', ref: 'OT-DEMO1', customerId: 'c2', agent: SUPPORT, createdAt: ago(2), acceptance: 'signature' },
    () => `o1-${++sequence}`,
  );
  const orders: Order[] = [recordTaskResult(transfer, transfer.tasks[0]?.id ?? '', {
    status: 'exception', field: 'holder', message: 'El NIF del titular no coincide con el que tiene el proveedor actual.',
  }, ago(2))];
  return { customers, services, interactions, tickets, invoices, orders };
}
