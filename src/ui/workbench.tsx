import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { ACTIONS, type Action } from '../domain/action';
import { defaultConfig } from '../domain/catalog';
import type { DraftLine } from '../domain/order';
import type { Service } from '../domain/service';

/** Ventanas que se pueden tener abiertas a la vez. */
export type AppWindow =
  | { readonly kind: 'search' }
  | { readonly kind: 'customer'; readonly customerId: string }
  /** Sin orderId, es la orden que se está preparando. */
  | { readonly kind: 'order'; readonly customerId: string; readonly orderId: string | null }
  | { readonly kind: 'dns'; readonly customerId: string; readonly serviceId: string }
  | { readonly kind: 'tickets'; readonly view: string }
  | { readonly kind: 'orders'; readonly view: string }
  | { readonly kind: 'billing' };

export const windowId = (window: AppWindow): string => {
  if (window.kind === 'customer') return `customer:${window.customerId}`;
  if (window.kind === 'order') return `order:${window.customerId}:${window.orderId ?? 'new'}`;
  if (window.kind === 'dns') return `dns:${window.serviceId}`;
  return window.kind;
};

export const isNested = (window: AppWindow): window is Extract<AppWindow, { kind: 'order' | 'dns' }> => window.kind === 'order' || window.kind === 'dns';

/** Línea abierta en el configurador. Con index null todavía no está en la orden. */
export interface Editor {
  readonly index: number | null;
  readonly line: DraftLine;
}
export interface Draft {
  readonly lines: readonly DraftLine[];
  readonly editor: Editor | null;
}
const EMPTY: Draft = { lines: [], editor: null };

interface Workbench {
  readonly windows: readonly AppWindow[];
  readonly active: AppWindow;
  open(window: AppWindow): void;
  close(window: AppWindow): void;
  closeAll(): void;
  draftOf(customerId: string): Draft;
  setDraft(customerId: string, draft: Draft): void;
  /** Añade líneas a la orden en preparación y abre su ventana. */
  prepareOrder(customerId: string, lines?: readonly DraftLine[]): void;
  /** Prepara una operación sobre un servicio contratado. */
  prepareAction(service: Service, action: Exclude<Action, 'add'>): void;
}

const WorkbenchContext = createContext<Workbench | null>(null);
const SEARCH: AppWindow = { kind: 'search' };

export function WorkbenchProvider({ children }: { children: ReactNode }) {
  const [{ windows, activeId }, setState] = useState({ windows: [SEARCH] as readonly AppWindow[], activeId: 'search' });
  const [drafts, setDrafts] = useState<Readonly<Record<string, Draft>>>({});

  const open = useCallback((window: AppWindow) => setState((state) => {
    // Las órdenes y los DNS cuelgan de la ficha de su cliente.
    const needed: AppWindow[] = isNested(window) ? [{ kind: 'customer', customerId: window.customerId }, window] : [window];
    let next = [...state.windows];
    for (const item of needed) {
      const index = next.findIndex((candidate) => windowId(candidate) === windowId(item));
      next = index < 0 ? [...next, item] : next.map((candidate, i) => (i === index ? item : candidate));
    }
    return { windows: next, activeId: windowId(window) };
  }), []);

  const close = useCallback((window: AppWindow) => {
    if (window.kind === 'order' && !window.orderId) setDrafts((all) => ({ ...all, [window.customerId]: EMPTY }));
    if (window.kind === 'customer') setDrafts((all) => ({ ...all, [window.customerId]: EMPTY }));
    setState((state) => {
      const id = windowId(window);
      const isClosed = (item: AppWindow) =>
        item.kind !== 'search' && (windowId(item) === id || (window.kind === 'customer' && isNested(item) && item.customerId === window.customerId));
      const next = state.windows.filter((item) => !isClosed(item));
      const stays = next.some((item) => windowId(item) === state.activeId);
      const fallback = isNested(window) ? `customer:${window.customerId}` : 'search';
      return { windows: next, activeId: stays ? state.activeId : fallback };
    });
  }, []);
  const closeAll = useCallback(() => { setDrafts({}); setState({ windows: [SEARCH], activeId: 'search' }); }, []);

  const draftOf = useCallback((customerId: string) => drafts[customerId] ?? EMPTY, [drafts]);
  const setDraft = useCallback((customerId: string, draft: Draft) => setDrafts((all) => ({ ...all, [customerId]: draft })), []);

  const prepareOrder = useCallback((customerId: string, lines: readonly DraftLine[] = []) => {
    const draft = draftOf(customerId);
    // La última línea añadida queda abierta para configurarla.
    const last = lines.at(-1);
    const all = [...draft.lines, ...lines];
    setDraft(customerId, last ? { lines: all, editor: { index: all.length - 1, line: last } } : draft);
    open({ kind: 'order', customerId, orderId: null });
  }, [draftOf, setDraft, open]);

  const prepareAction = useCallback((service: Service, action: Exclude<Action, 'add'>) => {
    const { lines } = draftOf(service.customerId);
    const index = lines.findIndex((line) => line.action !== 'add' && line.serviceId === service.id);
    const line: DraftLine = {
      action, serviceId: service.id,
      config: action === 'change' ? service.config : defaultConfig(ACTIONS[action]),
    };
    const position = index < 0 ? lines.length : index;
    // Lo que no pide datos entra directamente en la orden.
    const direct = action !== 'change' && !ACTIONS[action].options.length;
    setDraft(service.customerId, direct
      ? { lines: lines.toSpliced(position, 1, line), editor: null }
      : { lines, editor: { index: index < 0 ? null : index, line } });
    open({ kind: 'order', customerId: service.customerId, orderId: null });
  }, [draftOf, setDraft, open]);

  const active = windows.find((window) => windowId(window) === activeId) ?? SEARCH;
  const value = useMemo(
    () => ({ windows, active, open, close, closeAll, draftOf, setDraft, prepareOrder, prepareAction }),
    [windows, active, open, close, closeAll, draftOf, setDraft, prepareOrder, prepareAction],
  );
  return <WorkbenchContext value={value}>{children}</WorkbenchContext>;
}

export function useWorkbench(): Workbench {
  const value = useContext(WorkbenchContext);
  if (!value) throw new Error('useWorkbench necesita un WorkbenchProvider.');
  return value;
}
