import type { ProductOption, Step } from './catalog';
import type { Service } from './service';

/** Dato que identifica al nuevo titular en un cambio de titular. */
export const NEW_HOLDER = 'newHolder';

interface ActionRules {
  readonly label: string;
  /** Si el cliente sigue pagando el servicio al terminar. */
  readonly charged: boolean;
  readonly result: Service['status'];
  readonly options: readonly ProductOption[];
  /** Pasos comunes a todos los productos. El alta usa los de cada producto. */
  readonly steps: (system: string) => readonly Step[];
}

const step = (key: string, name: string, system: string, undo?: string): Step => (undo ? { key, name, system, undo } : { key, name, system });

/** Operaciones que admite una orden de trabajo. */
export const ACTIONS = {
  add: { label: 'Alta', charged: true, result: 'active', options: [], steps: () => [] },
  change: {
    label: 'Modificación', charged: true, result: 'active', options: [],
    steps: (system) => [
      step('check-change', 'Comprobar que el cambio es posible', system),
      step('apply-config', 'Aplicar la nueva configuración', system, 'Restaurar la configuración anterior'),
      step('update-fee', 'Actualizar la cuota', 'Facturación', 'Restaurar la cuota anterior'),
      step('notify-customer', 'Avisar al cliente', 'Notificaciones'),
    ],
  },
  migrate: {
    label: 'Migración', charged: true, result: 'active',
    options: [{ type: 'text', key: 'destination', label: 'Servidor de destino', pattern: '[a-z0-9][a-z0-9.-]{2,60}', hint: 'escribe el nombre del servidor, como srv-02' }],
    steps: (system) => [
      step('check-destination', 'Comprobar el destino', 'Infraestructura'),
      step('copy-data', 'Copiar los datos', system, 'Borrar la copia del destino'),
      step('verify-data', 'Verificar la copia', system),
      step('switch-traffic', 'Cambiar el tráfico al destino', 'DNS', 'Devolver el tráfico al origen'),
      step('retire-origin', 'Retirar el servidor de origen', 'Infraestructura'),
    ],
  },
  transfer: {
    label: 'Cambio de titular', charged: false, result: 'active',
    options: [{ type: 'text', key: NEW_HOLDER, label: 'NIF del nuevo titular', pattern: '[A-Z0-9]{9}', hint: 'escribe los 9 caracteres, en mayúsculas y sin espacios' }],
    steps: () => [
      step('check-debt', 'Comprobar que no hay deuda', 'Facturación'),
      step('validate-new-holder', 'Validar al nuevo titular', 'Clientes'),
      step('sign-assignment', 'Firmar la cesión', 'Contratos'),
      step('move-billing', 'Pasar la cuota al nuevo titular', 'Facturación', 'Devolver la cuota al titular anterior'),
      step('notify-customer', 'Avisar a los dos clientes', 'Notificaciones'),
    ],
  },
  suspend: {
    label: 'Suspensión', charged: false, result: 'suspended', options: [],
    steps: (system) => [
      step('notify-customer', 'Avisar al cliente', 'Notificaciones'),
      step('block-access', 'Bloquear el acceso', system, 'Desbloquear el acceso'),
      step('pause-billing', 'Pausar la cuota', 'Facturación', 'Reanudar la cuota'),
    ],
  },
  resume: {
    label: 'Reactivación', charged: true, result: 'active', options: [],
    steps: (system) => [
      step('check-debt', 'Comprobar que no hay deuda', 'Facturación'),
      step('unblock-access', 'Desbloquear el acceso', system, 'Bloquear el acceso'),
      step('health-check', 'Comprobar que el servicio funciona', 'Supervisión'),
      step('resume-billing', 'Reanudar la cuota', 'Facturación', 'Pausar la cuota'),
    ],
  },
  remove: {
    label: 'Baja', charged: false, result: 'cancelled', options: [],
    steps: (system) => [
      step('check-commitment', 'Comprobar permanencia y deuda', 'Facturación'),
      step('final-backup', 'Guardar una copia final', 'Copias'),
      step('withdraw', 'Retirar el servicio', system, 'Recuperar el servicio desde la copia'),
      step('revoke-access', 'Retirar los accesos', 'Identidad', 'Devolver los accesos'),
      step('stop-billing', 'Detener la facturación', 'Facturación', 'Reanudar la facturación'),
    ],
  },
} as const satisfies Record<string, ActionRules>;

export type Action = keyof typeof ACTIONS;
