import { checkRecord, checkUrl, describeRecord, isInside, managesDns, sameRecord, type DnsChange, type DnsRecord, type DnsRecordInput } from '../domain/dns';
import { DomainError } from '../domain/errors';
import type { Service } from '../domain/service';
import type { DnsProvider, OrganizationSettings, Repository, Runtime } from './ports';

export interface DnsZone {
  readonly root: string;
  readonly records: readonly DnsRecord[];
  readonly changes: readonly DnsChange[];
}

/** DNS y caché de los dominios contratados. Nada sale nunca del dominio de cada servicio. */
export class Domains {
  constructor(
    private readonly services: Repository<Service>,
    private readonly changes: Repository<DnsChange>,
    private readonly provider: DnsProvider,
    private readonly settings: OrganizationSettings,
    private readonly runtime: Runtime,
  ) {}

  async zone(serviceId: string): Promise<DnsZone> {
    const root = await this.rootOf(serviceId);
    const [records, changes] = await Promise.all([this.recordsOf(root), this.changes.list()]);
    return {
      root,
      records: [...records].sort((a, b) => a.name.length - b.name.length || a.type.localeCompare(b.type)),
      changes: changes.filter((change) => change.serviceId === serviceId).sort((a, b) => b.at.localeCompare(a.at)),
    };
  }

  /** Valida un cambio sin aplicarlo, para enseñarlo antes de confirmar. */
  async check(serviceId: string, input: DnsRecordInput, id: string | null): Promise<DnsRecordInput> {
    const root = await this.rootOf(serviceId);
    return checkRecord(input, root, (await this.recordsOf(root)).filter((record) => record.id !== id));
  }

  async save(serviceId: string, input: DnsRecordInput, id: string | null): Promise<void> {
    const root = await this.rootOf(serviceId);
    const before = id ? await this.record(root, id) : null;
    const after = { ...(await this.check(serviceId, input, id)), id: id ?? this.runtime.newId() };
    await this.provider.save(root, after);
    await this.log(serviceId, before ? `Cambiado: ${describeRecord(before)} por ${describeRecord(after)}` : `Creado: ${describeRecord(after)}`, before, after);
  }

  async remove(serviceId: string, id: string): Promise<void> {
    const root = await this.rootOf(serviceId);
    const before = await this.record(root, id);
    await this.provider.remove(root, id);
    await this.log(serviceId, `Borrado: ${describeRecord(before)}`, before, null);
  }

  /** Deja el registro como estaba antes de un cambio, si nadie lo ha tocado después. */
  async undo(changeId: string): Promise<void> {
    const change = await this.changes.get(changeId);
    if (!change || change.undone || (!change.before && !change.after)) throw new DomainError('Este cambio no se puede deshacer.');
    const root = await this.rootOf(change.serviceId);
    const id = (change.before ?? change.after)?.id;
    const records = await this.recordsOf(root);
    const others = records.filter((record) => record.id !== id);
    const current = records.find((record) => record.id === id);
    const untouched = change.after ? current && sameRecord(current, change.after) : !current;
    if (!untouched) throw new DomainError('El registro ha cambiado después. Deshaz primero el cambio más reciente.');
    if (change.before) await this.provider.save(root, { ...checkRecord(change.before, root, others), id: change.before.id });
    else if (change.after) await this.provider.remove(root, change.after.id);
    await this.changes.save({ ...change, undone: true });
    await this.log(change.serviceId, `Deshecho: ${change.text}`, null, null);
  }

  /** Vacía la caché de una dirección o, sin ella, la de todos los nombres del servicio. */
  async purge(serviceId: string, url: string | null): Promise<void> {
    const root = await this.rootOf(serviceId);
    if (url !== null) {
      const target = checkUrl(url, root);
      await this.provider.purgeUrl(root, target);
      return this.log(serviceId, `Caché vaciada: ${target}`, null, null);
    }
    const hosts = [...new Set((await this.recordsOf(root)).filter((record) => record.proxied).map((record) => record.name))];
    if (!hosts.length) throw new DomainError('Ningún nombre pasa por la caché.');
    await this.provider.purgeHosts(root, hosts);
    return this.log(serviceId, `Caché vaciada: ${hosts.join(', ')}`, null, null);
  }

  private async log(serviceId: string, text: string, before: DnsRecord | null, after: DnsRecord | null): Promise<void> {
    await this.changes.save({ id: this.runtime.newId(), serviceId, text, before, after, undone: false, agent: this.runtime.agent(), at: this.runtime.now().toISOString() });
  }

  private async record(root: string, id: string): Promise<DnsRecord> {
    const record = (await this.recordsOf(root)).find((candidate) => candidate.id === id);
    if (!record) throw new DomainError('El registro ya no existe.');
    return record;
  }

  /** El proveedor puede devolver la zona entera: aquí se descarta lo que no es del cliente. */
  private async recordsOf(root: string): Promise<readonly DnsRecord[]> {
    return (await this.provider.records(root)).filter((record) => isInside(record.name, root));
  }

  private async rootOf(serviceId: string): Promise<string> {
    const service = await this.services.get(serviceId);
    const product = this.settings.catalog.find((candidate) => candidate.id === service?.productId);
    if (!service || !product || !managesDns(product)) throw new DomainError('Este servicio no tiene DNS.');
    if (service.status !== 'active') throw new DomainError('El servicio debe estar activo para gestionar sus DNS.');
    return String(service.config.name).toLowerCase();
  }
}
