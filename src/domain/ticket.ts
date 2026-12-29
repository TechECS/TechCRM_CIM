import { DomainError } from './errors';

export const TICKET_STATUS = {
  open: 'Abierto',
  in_progress: 'En curso',
  waiting: 'Esperando al cliente',
  resolved: 'Resuelto',
  closed: 'Cerrado',
} as const;
export type TicketStatus = keyof typeof TICKET_STATUS;

/** Horas máximas de resolución según la prioridad. */
export const SLA_HOURS = { P1: 4, P2: 8, P3: 24, P4: 72 } as const;
export type Priority = keyof typeof SLA_HOURS;

const TRANSITIONS: Readonly<Record<TicketStatus, readonly TicketStatus[]>> = {
  open: ['in_progress'],
  in_progress: ['waiting', 'resolved'],
  waiting: ['in_progress', 'resolved'],
  resolved: ['in_progress', 'closed'],
  closed: [],
};

export interface TicketEvent {
  readonly at: string;
  readonly agent: string;
  readonly text: string;
}

export interface Ticket {
  readonly id: string;
  readonly ref: string;
  readonly customerId: string;
  readonly title: string;
  readonly priority: Priority;
  readonly status: TicketStatus;
  readonly queue: string;
  /** null: está en la cola, a la espera de que alguien lo acepte. */
  readonly owner: string | null;
  readonly openedAt: string;
  readonly dueAt: string;
  readonly history: readonly TicketEvent[];
}

export interface TicketInput {
  readonly customerId: string;
  readonly title: string;
  readonly priority: Priority;
  readonly queue: string;
}

export interface Stamp {
  readonly agent: string;
  readonly at: string;
}

export const isFinished = (ticket: Ticket) => ticket.status === 'resolved' || ticket.status === 'closed';
export const isOverdue = (ticket: Ticket, now: Date) => !isFinished(ticket) && new Date(ticket.dueAt) < now;

export const nextStatuses = (ticket: Ticket, agent: string): readonly TicketStatus[] =>
  ticket.owner === agent ? TRANSITIONS[ticket.status] : [];

export function openTicket(input: TicketInput, stamp: Stamp, ids: { id: string; ref: string }): Ticket {
  const title = input.title.trim();
  if (!title) throw new DomainError('Describe el problema para abrir el ticket.');
  const dueAt = new Date(new Date(stamp.at).getTime() + SLA_HOURS[input.priority] * 3_600_000).toISOString();
  const ticket: Ticket = {
    ...input, ...ids, title, status: 'open', owner: null, openedAt: stamp.at, dueAt, history: [],
  };
  return record(ticket, stamp, `Ticket abierto en la cola ${input.queue}.`);
}

export function acceptTicket(ticket: Ticket, stamp: Stamp): Ticket {
  if (ticket.owner) throw new DomainError(`${ticket.owner} ya es responsable de este ticket.`);
  if (isFinished(ticket)) throw new DomainError('El ticket ya está terminado.');
  return record({ ...ticket, owner: stamp.agent, status: 'in_progress' }, stamp, 'Ticket aceptado.');
}

export function dispatchTicket(ticket: Ticket, queue: string, stamp: Stamp): Ticket {
  requireOwner(ticket, stamp.agent);
  if (isFinished(ticket)) throw new DomainError('Un ticket terminado no se puede enviar a otra cola.');
  return record({ ...ticket, owner: null, status: 'open', queue }, stamp, `Enviado a la cola ${queue}.`);
}

export function changeTicketStatus(ticket: Ticket, status: TicketStatus, stamp: Stamp): Ticket {
  requireOwner(ticket, stamp.agent);
  if (!TRANSITIONS[ticket.status].includes(status)) {
    throw new DomainError(`No se puede pasar de «${TICKET_STATUS[ticket.status]}» a «${TICKET_STATUS[status]}».`);
  }
  return record({ ...ticket, status }, stamp, `Estado: ${TICKET_STATUS[status]}.`);
}

export function addTicketNote(ticket: Ticket, note: string, stamp: Stamp): Ticket {
  if (ticket.status === 'closed') throw new DomainError('Un ticket cerrado no admite notas.');
  if (!note.trim()) throw new DomainError('La nota está vacía.');
  return record(ticket, stamp, note.trim());
}

function requireOwner(ticket: Ticket, agent: string) {
  if (ticket.owner !== agent) throw new DomainError('Solo la persona responsable puede cambiar este ticket.');
}

const record = (ticket: Ticket, stamp: Stamp, text: string): Ticket => ({
  ...ticket,
  history: [...ticket.history, { ...stamp, text }],
});
