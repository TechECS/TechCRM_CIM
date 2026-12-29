import { DomainError } from './errors';

export const CHANNELS = { phone: 'Teléfono', email: 'Correo', chat: 'Chat', visit: 'Presencial' } as const;
export type Channel = keyof typeof CHANNELS;

/** Árbol de motivos: el motivo elegido limita los submotivos disponibles. */
export type ReasonTree = Readonly<Record<string, readonly string[]>>;

export interface Interaction {
  readonly id: string;
  readonly customerId: string;
  readonly channel: Channel;
  readonly reason: string;
  readonly subreason: string;
  readonly outcome: string;
  readonly notes: string;
  readonly agent: string;
  readonly at: string;
}

export type InteractionInput = Omit<Interaction, 'id' | 'agent' | 'at'>;

export function createInteraction(
  input: InteractionInput,
  context: { id: string; agent: string; at: string; reasons: ReasonTree },
): Interaction {
  if (!context.reasons[input.reason]?.includes(input.subreason)) {
    throw new DomainError('El submotivo no corresponde al motivo elegido.');
  }
  const notes = input.notes.trim();
  if (!notes) throw new DomainError('Escribe una nota antes de guardar el contacto.');
  return { ...input, notes, id: context.id, agent: context.agent, at: context.at };
}
