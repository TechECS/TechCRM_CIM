import { maskIban } from '../../../domain/iban';
import { CHANNELS } from '../../../domain/interaction';
import { baseOf } from '../../../domain/invoice';
import { isFinished } from '../../../domain/ticket';
import { Facts } from '../../components/field';
import { formatDate, formatDateTime, formatMoney } from '../../format';
import type { CustomerFile } from '../../use-customer';

/** Resumen de la relación con el cliente. */
export function OtherTab({ file }: { file: CustomerFile }) {
  const { customer, services, orders, tickets, invoices, interactions } = file;
  const first = services.map((service) => service.since).sort()[0];
  const [last] = interactions;
  const closed = tickets.filter(isFinished).length;
  const byChannel = Object.entries(CHANNELS).map(([channel, label]) => [label, interactions.filter((item) => item.channel === channel).length] as const);
  return (
    <section className="box grow">
      <h2 className="red">Otra información</h2>
      <div className="split">
        <section className="column panel-box">
          <h3 className="slate">Relación comercial</h3>
          <Facts items={[
            ['Primer servicio', first ? formatDate(first) : 'Todavía ninguno'],
            ['Órdenes tramitadas', orders.length],
            ['Facturado sin IVA', formatMoney(invoices.reduce((sum, invoice) => sum + baseOf(invoice), 0))],
            ['Forma de pago', customer.iban ? `Domiciliación, ${maskIban(customer.iban)}` : 'Transferencia'],
          ]} />
        </section>
        <section className="column panel-box">
          <h3 className="slate">Atención recibida</h3>
          <Facts items={[
            ['Último contacto', last ? formatDateTime(last.at) : 'Ninguno'],
            ['Tickets', `${tickets.length} en total, ${closed} terminados`],
            ...byChannel,
          ]} />
        </section>
      </div>
    </section>
  );
}
