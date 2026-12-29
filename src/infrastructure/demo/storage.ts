import type { Repository } from '../../application/ports';

const PREFIX = 'techcrm-demo-v1:';

/** Guarda en el navegador si se puede. Si no, los datos duran hasta recargar la página. */
export class BrowserRepository<T extends { readonly id: string }> implements Repository<T> {
  private readonly items: Map<string, T>;

  constructor(private readonly name: string, seed: readonly T[]) {
    this.items = new Map((read<T[]>(name) ?? seed).map((item) => [item.id, item]));
  }

  async get(id: string) {
    return this.items.get(id);
  }

  async list() {
    return [...this.items.values()];
  }

  async save(...items: readonly T[]) {
    for (const item of items) this.items.set(item.id, item);
    write(this.name, [...this.items.values()]);
  }
}

export function clearDemoData(): void {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key);
  } catch {
    // Sin almacenamiento no hay nada que borrar.
  }
}

function read<T>(name: string): T | null {
  try {
    const text = localStorage.getItem(PREFIX + name);
    return text ? (JSON.parse(text) as T) : null;
  } catch {
    return null;
  }
}

function write(name: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + name, JSON.stringify(value));
  } catch {
    // La demo sigue funcionando en memoria.
  }
}
