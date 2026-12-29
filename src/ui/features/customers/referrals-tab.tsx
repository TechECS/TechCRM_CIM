import { CUSTOMER_STATUS } from '../../labels';
import { DataTable } from '../../components/data-table';
import { useCustomers, type CustomerFile } from '../../use-customer';
import { useWorkbench } from '../../workbench';
import { RelationField } from './hierarchy-tab';

/** Clientes que llegan recomendados por otros (member get member). */
export function ReferralsTab({ file }: { file: CustomerFile }) {
  const { open } = useWorkbench();
  const referred = useCustomers().filter((item) => item.referrerId === file.customer.id);
  return (
    <section className="box grow">
      <h2 className="red">Recomendaciones entre clientes (MGM)</h2>
      <div className="grid"><RelationField customer={file.customer} relation="referrerId" label="Lo recomendó" none="Nadie, llegó por su cuenta" /></div>
      <h3 className="slate">Clientes que ha recomendado</h3>
      <DataTable
        label="Clientes recomendados" rows={referred} rowKey={(item) => item.id} empty="Todavía no ha recomendado a nadie."
        onSelect={(item) => open({ kind: 'customer', customerId: item.id })}
        columns={[
          { head: 'Cliente', cell: (item) => item.name, sort: (item) => item.name },
          { head: 'Localidad', cell: (item) => item.city, sort: (item) => item.city },
          { head: 'Estado', cell: (item) => CUSTOMER_STATUS[item.status].label, sort: (item) => item.status },
        ]}
      />
    </section>
  );
}
