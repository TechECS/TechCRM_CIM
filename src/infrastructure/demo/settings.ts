import type { OrganizationSettings } from '../../application/ports';
import { catalog } from './catalog';

/** Configuración de TechECS para la demo. Los precios son de ejemplo. */
export const techEcsSettings: OrganizationSettings = {
  name: 'TechECS',
  invoiceSeries: 'DEMO',
  queues: ['Soporte', 'Sistemas', 'Desarrollo', 'Administración'],
  reasons: {
    'Soporte técnico': ['Web o hosting', 'Correo', 'Equipos', 'Aplicación SaaS'],
    Comercial: ['Información', 'Presupuesto', 'Ampliar servicio'],
    Administración: ['Factura', 'Pago', 'Cambio de datos'],
    Fidelización: ['Queja', 'Solicitud de baja'],
  },
  outcomes: ['Resuelto', 'Se abre ticket', 'Se envía información', 'Llamar más tarde'],
  campaigns: [
    { title: 'Copia de seguridad para todos', text: 'Clientes sin copia de seguridad gestionada. Explica qué pasaría si perdieran sus datos.', productId: 'backup' },
    { title: 'Correo con dominio propio', text: 'Clientes con dominio que todavía usan un correo gratuito.', productId: 'mail' },
    { title: 'Equipos protegidos', text: 'Antivirus gestionado para clientes con mantenimiento informático.', productId: 'antivirus' },
    { title: 'CRM dedicado', text: 'Para empresas que gestionan sus clientes en hojas de cálculo.', productId: 'dedicated-crm' },
  ],
  guides: [
    { title: 'Solicitud de baja', text: 'Pregunta el motivo y revisa los tickets abiertos. Ofrece una solución antes de preparar la baja. Si la confirma, crea una orden con la línea «Dar de baja».' },
    { title: 'Web caída', text: 'Comprueba si afecta a una página o a toda la web. Pide la hora de inicio y el mensaje de error. Abre un ticket P1 en Sistemas si no carga para nadie.' },
    { title: 'Alta de correo', text: 'El correo profesional necesita un dominio. Pregunta cuántos buzones hacen falta y si hay que migrar mensajes antiguos.' },
    { title: 'Proyecto a medida', text: 'Recoge el objetivo, quién lo usará, con qué se debe conectar y la fecha deseada. No des un plazo cerrado antes de que Desarrollo lo valore.' },
    { title: 'Impago', text: 'Comprueba en Facturación si el recibo está devuelto. Ofrece otra forma de pago. Si no paga en el plazo acordado, prepara una orden de suspensión; al cobrar, una de reactivación.' },
    { title: 'Cambio de titular', text: 'El nuevo titular debe existir como cliente. Pide su NIF y la cesión firmada. El servicio no puede tener deuda.' },
    { title: 'Traslado de dominio', text: 'Pide el NIF del titular y el código de autorización del proveedor actual. Si alguno falla, la orden queda en excepción y podrás corregirlo.' },
  ],
  catalog,
};
