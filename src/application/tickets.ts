import { DomainError } from '../domain/errors';
import {
  acceptTicket, addTicketNote, changeTicketStatus, dispatchTicket, openTicket,
  type Ticket, type TicketInput, type TicketStatus,
} from '../domain/ticket';
import type { Stamp } from '../domain/stamp';
import type { OrganizationSettings, Repository, Runtime } from './ports';
import { reference } from './reference';

export class Tickets {
  constructor(
    private readonly tickets: Repository<Ticket>,
    private readonly settings: OrganizationSettings,
    private readonly runtime: Runtime,
  ) {}

  /** Todos los tickets, primero los que vencen antes. */
  async list(): Promise<readonly Ticket[]> {
    return [...(await this.tickets.list())].sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  }

  async listFor(customerId: string): Promise<readonly Ticket[]> {
    return (await this.list()).filter((ticket) => ticket.customerId === customerId);
  }

  async open(input: TicketInput): Promise<Ticket> {
    this.requireQueue(input.queue);
    const id = this.runtime.newId();
    const ticket = openTicket(input, this.stamp(), { id, ref: reference('TK', id) });
    await this.tickets.save(ticket);
    return ticket;
  }

  accept(id: string) {
    return this.change(id, (ticket, stamp) => acceptTicket(ticket, stamp));
  }

  dispatch(id: string, queue: string) {
    this.requireQueue(queue);
    return this.change(id, (ticket, stamp) => dispatchTicket(ticket, queue, stamp));
  }

  changeStatus(id: string, status: TicketStatus) {
    return this.change(id, (ticket, stamp) => changeTicketStatus(ticket, status, stamp));
  }

  addNote(id: string, note: string) {
    return this.change(id, (ticket, stamp) => addTicketNote(ticket, note, stamp));
  }

  private async change(id: string, apply: (ticket: Ticket, stamp: Stamp) => Ticket): Promise<Ticket> {
    const ticket = await this.tickets.get(id);
    if (!ticket) throw new DomainError('No se encuentra el ticket.');
    const changed = apply(ticket, this.stamp());
    await this.tickets.save(changed);
    return changed;
  }

  private stamp(): Stamp {
    return { agent: this.runtime.agent(), at: this.runtime.now().toISOString() };
  }

  private requireQueue(queue: string) {
    if (!this.settings.queues.includes(queue)) throw new DomainError('La cola no existe.');
  }
}
