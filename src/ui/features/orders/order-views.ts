import { ACTIONS, type Action } from '../../../domain/action';
import { isActive, isBlocked, type Order } from '../../../domain/order';

const ofType = (action: Action) => ({
  id: action, label: `Peticiones de ${ACTIONS[action].label.toLowerCase()}`, match: (order: Order) => order.lines.some((line) => line.action === action),
});

/** Consultas de la búsqueda de órdenes. */
export const ORDER_VIEWS: readonly { readonly id: string; readonly label: string; readonly match: (order: Order) => boolean }[] = [
  { id: 'active', label: 'Órdenes pendientes', match: isActive },
  { id: 'blocked', label: 'Órdenes detenidas', match: isBlocked },
  { id: 'completed', label: 'Órdenes completadas', match: (order) => order.status === 'completed' },
  { id: 'cancelled', label: 'Órdenes anuladas', match: (order) => order.status === 'cancelled' },
  ...(Object.keys(ACTIONS) as Action[]).map(ofType),
];
