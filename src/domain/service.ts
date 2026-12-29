import type { Config } from './catalog';

export const SERVICE_STATUS = { active: 'Activo', suspended: 'Suspendido', cancelled: 'Baja' } as const;

/** Producto que un cliente tiene contratado. */
export interface Service {
  readonly id: string;
  readonly customerId: string;
  readonly productId: string;
  readonly name: string;
  readonly family: string;
  readonly billing: 'monthly' | 'once';
  readonly priceCents: number;
  readonly config: Config;
  readonly status: keyof typeof SERVICE_STATUS;
  readonly since: string;
}

export const monthlyTotal = (services: readonly Service[]) =>
  services
    .filter((service) => service.status === 'active' && service.billing === 'monthly')
    .reduce((total, service) => total + service.priceCents, 0);
