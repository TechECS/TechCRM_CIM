import { createInteraction, type Interaction, type InteractionInput } from '../domain/interaction';
import type { OrganizationSettings, Repository, Runtime } from './ports';

export class Interactions {
  constructor(
    private readonly interactions: Repository<Interaction>,
    private readonly settings: OrganizationSettings,
    private readonly runtime: Runtime,
  ) {}

  async listFor(customerId: string): Promise<readonly Interaction[]> {
    const found = (await this.interactions.list()).filter((interaction) => interaction.customerId === customerId);
    return found.sort((a, b) => b.at.localeCompare(a.at));
  }

  async register(input: InteractionInput): Promise<Interaction> {
    const interaction = createInteraction(input, {
      id: this.runtime.newId(),
      agent: this.runtime.agent(),
      at: this.runtime.now().toISOString(),
      reasons: this.settings.reasons,
    });
    await this.interactions.save(interaction);
    return interaction;
  }
}
