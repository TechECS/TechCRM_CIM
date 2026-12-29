import type { CustomerStatus } from '../domain/customer';
import type { Action } from '../domain/action';
import type { InvoiceStatus } from '../domain/invoice';
import type { OrderStatus, Task } from '../domain/order';
import type { Service } from '../domain/service';
import type { Priority, TicketStatus } from '../domain/ticket';
import type { Tone } from './components/badge';

export const CUSTOMER_STATUS: Record<CustomerStatus, { label: string; tone: Tone }> = {
  lead: { label: 'Potencial', tone: 'info' },
  active: { label: 'Activo', tone: 'ok' },
  inactive: { label: 'Inactivo', tone: 'neutral' },
};
export const PRIORITY: Record<Priority, { label: string; tone: Tone }> = {
  P1: { label: 'P1 Crítica', tone: 'bad' },
  P2: { label: 'P2 Alta', tone: 'warn' },
  P3: { label: 'P3 Normal', tone: 'info' },
  P4: { label: 'P4 Baja', tone: 'neutral' },
};
export const TICKET_TONE: Record<TicketStatus, Tone> = {
  open: 'warn', in_progress: 'info', waiting: 'neutral', resolved: 'ok', closed: 'neutral',
};
export const ORDER_TONE: Record<OrderStatus, Tone> = {
  running: 'info', failed: 'bad', exception: 'warn', completed: 'ok', cancelled: 'neutral',
};
export const TASK_TONE: Record<Task['status'], Tone> = {
  pending: 'neutral', done: 'ok', manual: 'ok', skipped: 'neutral', failed: 'bad', exception: 'warn',
};
export const INVOICE_TONE: Record<InvoiceStatus, Tone> = {
  issued: 'neutral', sent: 'info', remitted: 'info', paid: 'ok', returned: 'bad',
};
export const ACTION_TONE: Record<Action, Tone> = {
  add: 'ok', change: 'info', migrate: 'info', transfer: 'info', suspend: 'warn', resume: 'ok', remove: 'bad',
};
export const SERVICE_TONE: Record<Service['status'], Tone> = { active: 'ok', suspended: 'warn', cancelled: 'neutral' };
