import { useState, type FormEvent } from 'react';
import type { Customer, CustomerInput, CustomerKind } from '../../../domain/customer';
import { Dialog } from '../../components/dialog';
import { Choice, Field } from '../../components/field';
import { useAction, useCrm } from '../../crm-context';

const EMPTY: CustomerInput = { kind: 'company', name: '', taxId: '', contactName: '', email: '', phone: '', city: '', iban: '' };

/** Alta y edición de clientes. */
export function CustomerForm({ customer, onClose, onSaved }: { customer?: Customer; onClose: () => void; onSaved?: (customer: Customer) => void }) {
  const { crm, notice } = useCrm();
  const run = useAction();
  const [input, setInput] = useState<CustomerInput>(customer ?? EMPTY);
  const set = <K extends keyof CustomerInput>(key: K, value: CustomerInput[K]) => setInput({ ...input, [key]: value });
  const text = (key: Exclude<keyof CustomerInput, 'kind'>, type = 'text') => (
    <input type={type} value={input[key]} onChange={(event) => set(key, event.target.value)} />
  );
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const saved = await run(
      () => (customer ? crm.customers.update(customer.id, input) : crm.customers.create(input)),
      customer ? 'Datos guardados.' : 'Cliente creado.',
    );
    if (!saved) return;
    onSaved?.(saved);
    onClose();
  };
  return (
    <Dialog title={customer ? 'Editar cliente' : 'Nuevo cliente'} onClose={onClose}>
      {notice?.tone === 'error' && <p role="alert" className="error">{notice.text}</p>}
      <form className="grid" onSubmit={submit} noValidate>
        <Field label="Tipo"><Choice value={input.kind} options={{ company: 'Empresa', person: 'Particular' }} onChange={(value) => set('kind', value as CustomerKind)} /></Field>
        <Field label="NIF">{text('taxId')}</Field>
        <Field label="Nombre o razón social" wide>{text('name')}</Field>
        <Field label="Teléfono">{text('phone', 'tel')}</Field>
        <Field label="Correo">{text('email', 'email')}</Field>
        <Field label="Persona de contacto">{text('contactName')}</Field>
        <Field label="Localidad">{text('city')}</Field>
        <Field label="IBAN con mandato SEPA firmado (vacío si paga por transferencia)" wide>{text('iban')}</Field>
        <div className="row wide"><button className="primary">{customer ? 'Guardar' : 'Crear cliente'}</button><button type="button" className="quiet" onClick={onClose}>Cancelar</button></div>
      </form>
    </Dialog>
  );
}
