import { useState } from 'react';
import { Tabs } from '../../components/tabs';
import { useCustomerFile } from '../../use-customer';
import { CampaignsTab } from './campaigns-tab';
import { ContactTab } from './contact-tab';
import { HierarchyTab } from './hierarchy-tab';
import { InteractionPanel } from './interaction-panel';
import { InvoicesTab } from './invoices-tab';
import { OfferTab } from './offer-tab';
import { OtherTab } from './other-tab';
import { RecordsTab } from './records-tab';
import { ReferralsTab } from './referrals-tab';
import { ServicesTab } from './services-tab';
import { SupportTab } from './support-tab';

const TABS = {
  contact: 'Información de contacto', services: 'Servicios contratados (árbol)', offer: 'Configurador oferta', hierarchy: 'Jerarquía',
  records: 'Registros de cliente', invoices: 'Facturación', campaigns: 'Campañas comerciales', other: 'Otra información',
  referrals: 'Información MGM', support: 'Averías y soporte',
} as const;
export type CustomerTab = keyof typeof TABS;

/** Página central de interacción: la ficha del cliente y la conversación en curso. */
export function CustomerWindow({ customerId }: { customerId: string }) {
  const file = useCustomerFile(customerId);
  const [tab, setTab] = useState<CustomerTab>('contact');
  if (!file) return null;
  return (
    <>
      <Tabs label="Secciones de la ficha" tabs={TABS} current={tab} onChange={setTab}>
        {tab === 'contact' && <ContactTab file={file} />}
        {tab === 'services' && <ServicesTab file={file} />}
        <div hidden={tab !== 'offer'}><OfferTab file={file} /></div>
        {tab === 'hierarchy' && <HierarchyTab file={file} />}
        {tab === 'records' && <RecordsTab file={file} />}
        {tab === 'invoices' && <InvoicesTab file={file} />}
        {tab === 'campaigns' && <CampaignsTab file={file} />}
        {tab === 'other' && <OtherTab file={file} />}
        {tab === 'referrals' && <ReferralsTab file={file} />}
        <div hidden={tab !== 'support'}><SupportTab file={file} /></div>
      </Tabs>
      <InteractionPanel customerId={customerId} onOpenTab={setTab} />
    </>
  );
}
