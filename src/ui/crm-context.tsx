import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Crm } from '../application/crm';
import { DomainError } from '../domain/errors';

interface CrmContextValue {
  readonly crm: Crm;
  /** Agente que está usando la aplicación. */
  readonly agent: string;
  /** Cambia cada vez que se guarda algo, para volver a leer los datos. */
  readonly revision: number;
  readonly notice: Notice | null;
  refresh(): void;
  notify(text: string, tone?: Notice['tone']): void;
  dismiss(): void;
}
export interface Notice {
  readonly text: string;
  readonly tone: 'ok' | 'error';
}

const CrmContext = createContext<CrmContextValue | null>(null);

export function CrmProvider({ crm, agent, children }: { crm: Crm; agent: string; children: ReactNode }) {
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState<Notice | null>(null);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  const notify = useCallback((text: string, tone: Notice['tone'] = 'ok') => setNotice({ text, tone }), []);
  const dismiss = useCallback(() => setNotice(null), []);
  const value = useMemo(
    () => ({ crm, agent, revision, notice, refresh, notify, dismiss }),
    [crm, agent, revision, notice, refresh, notify, dismiss],
  );
  return <CrmContext value={value}>{children}</CrmContext>;
}

export function useCrm(): CrmContextValue {
  const value = useContext(CrmContext);
  if (!value) throw new Error('useCrm necesita un CrmProvider.');
  return value;
}

/** Lee datos y los vuelve a leer cuando algo cambia. `load` debe venir de useCallback. */
export function useQuery<T>(load: () => Promise<T>): T | undefined {
  const { revision, notify } = useCrm();
  const [data, setData] = useState<T>();
  useEffect(() => {
    let current = true;
    load().then(
      (result) => current && setData(() => result),
      (error: unknown) => current && notify(messageOf(error), 'error'),
    );
    return () => { current = false; };
  }, [load, revision, notify]);
  return data;
}

/** Ejecuta una acción, avisa del resultado y actualiza la pantalla. */
export function useAction() {
  const { refresh, notify } = useCrm();
  return useCallback(async <T,>(action: () => Promise<T>, done?: string): Promise<T | undefined> => {
    try {
      const result = await action();
      refresh();
      if (done) notify(done);
      return result;
    } catch (error) {
      notify(messageOf(error), 'error');
      return undefined;
    }
  }, [refresh, notify]);
}

function messageOf(error: unknown): string {
  if (error instanceof DomainError) return error.message;
  console.error(error);
  return 'No se ha podido completar la operación. Inténtalo de nuevo.';
}
