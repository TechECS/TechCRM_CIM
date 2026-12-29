import type { Customer, Relation } from '../../../domain/customer';
import { Choice, Field } from '../../components/field';
import { Folder, Leaf } from '../../components/tree';
import { useAction, useCrm } from '../../crm-context';
import { useCustomers, type CustomerFile } from '../../use-customer';
import { useWorkbench } from '../../workbench';

/** Elige el cliente con el que se relaciona el actual. */
export function RelationField({ customer, relation, label, none }: { customer: Customer; relation: Relation; label: string; none: string }) {
  const { crm } = useCrm();
  const run = useAction();
  const others = useCustomers().filter((item) => item.id !== customer.id);
  return (
    <Field label={label}>
      <Choice
        value={customer[relation] ?? ''} options={{ '': none, ...Object.fromEntries(others.map((item) => [item.id, item.name])) }}
        onChange={(value) => void run(() => crm.customers.link(customer.id, relation, value || null), 'Relación guardada.')}
      />
    </Field>
  );
}

/** Grupo de empresas al que pertenece el cliente. */
export function HierarchyTab({ file }: { file: CustomerFile }) {
  const { open } = useWorkbench();
  const customers = useCustomers();
  const { customer } = file;
  let top = customer;
  for (let parent = file.parent; parent; parent = customers.find((item) => item.id === parent?.parentId)) top = parent;
  return (
    <section className="box grow">
      <h2 className="red">Jerarquía de cuentas y grupo</h2>
      <div className="grid"><RelationField customer={customer} relation="parentId" label="Cuenta matriz" none="Sin cuenta matriz" /></div>
      <ul className="tree inset"><Account account={top} customers={customers} currentId={customer.id} onOpen={(customerId) => open({ kind: 'customer', customerId })} /></ul>
    </section>
  );
}

function Account({ account, customers, currentId, onOpen }: { account: Customer; customers: readonly Customer[]; currentId: string; onOpen: (id: string) => void }) {
  const children = customers.filter((item) => item.parentId === account.id);
  const leaf = <Leaf selected={account.id === currentId} onSelect={() => onOpen(account.id)}>{account.name}<small>{account.taxId} · {account.city}</small></Leaf>;
  if (!children.length) return leaf;
  return (
    <Folder label={`Grupo ${account.name}`}>
      {leaf}
      {children.map((child) => <Account key={child.id} account={child} customers={customers} currentId={currentId} onOpen={onOpen} />)}
    </Folder>
  );
}
