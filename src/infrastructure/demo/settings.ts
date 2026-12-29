import type { OrganizationSettings } from '../../application/ports';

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
  guides: [
    { title: 'Solicitud de baja', text: 'Pregunta el motivo y revisa los tickets abiertos. Ofrece una solución antes de preparar la baja. Si la confirma, crea una orden con la línea «Dar de baja».' },
    { title: 'Web caída', text: 'Comprueba si afecta a una página o a toda la web. Pide la hora de inicio y el mensaje de error. Abre un ticket P1 en Sistemas si no carga para nadie.' },
    { title: 'Alta de correo', text: 'El correo profesional necesita un dominio. Pregunta cuántos buzones hacen falta y si hay que migrar mensajes antiguos.' },
    { title: 'Proyecto a medida', text: 'Recoge el objetivo, quién lo usará, con qué se debe conectar y la fecha deseada. No des un plazo cerrado antes de que Desarrollo lo valore.' },
  ],
  catalog: [
    {
      id: 'domain', name: 'Dominio', family: 'Hosting', billing: 'monthly', baseCents: 150, requires: [],
      options: [{ type: 'text', key: 'name', label: 'Nombre del dominio', pattern: '[a-z0-9][a-z0-9.-]*\\.[a-z]{2,}', hint: 'escribe un dominio como empresa.es' }],
      steps: ['Comprobar disponibilidad', 'Registrar el dominio', 'Verificar la propagación DNS'],
    },
    {
      id: 'hosting', name: 'Hosting web', family: 'Hosting', billing: 'monthly', baseCents: 900, requires: ['domain'],
      options: [
        { type: 'select', key: 'plan', label: 'Plan', choices: [{ value: 'Inicio', extraCents: 0 }, { value: 'Empresa', extraCents: 1000 }, { value: 'Tienda online', extraCents: 2500 }] },
        { type: 'toggle', key: 'backup', label: 'Copia diaria', extraCents: 300 },
      ],
      steps: ['Crear el espacio web', 'Instalar el certificado SSL', 'Enviar los accesos'],
    },
    {
      id: 'mail', name: 'Correo profesional', family: 'Hosting', billing: 'monthly', baseCents: 400, requires: ['domain'],
      options: [
        { type: 'number', key: 'mailboxes', label: 'Buzones', min: 1, max: 200, included: 1, unitCents: 300 },
        { type: 'toggle', key: 'antispam', label: 'Filtro avanzado', extraCents: 200 },
      ],
      steps: ['Crear los buzones', 'Configurar SPF, DKIM y DMARC', 'Enviar los accesos'],
    },
    {
      id: 'saas', name: 'Aplicación SaaS', family: 'SaaS', billing: 'monthly', baseCents: 2900, requires: [],
      options: [
        { type: 'text', key: 'tenant', label: 'Subdominio', pattern: '[a-z][a-z0-9-]{2,30}', hint: 'entre 3 y 31 letras minúsculas, números o guiones' },
        { type: 'number', key: 'users', label: 'Usuarios', min: 1, max: 500, included: 3, unitCents: 600 },
        { type: 'select', key: 'support', label: 'Soporte', choices: [{ value: 'Laborables', extraCents: 0 }, { value: '24 horas', extraCents: 4500 }] },
      ],
      steps: ['Crear el entorno', 'Dar de alta a los usuarios', 'Enviar la bienvenida'],
    },
    {
      id: 'maintenance', name: 'Mantenimiento informático', family: 'Informática', billing: 'monthly', baseCents: 4000, requires: [],
      options: [
        { type: 'number', key: 'devices', label: 'Equipos', min: 1, max: 300, included: 2, unitCents: 1200 },
        { type: 'toggle', key: 'onsite', label: 'Visitas presenciales', extraCents: 3500 },
      ],
      steps: ['Hacer el inventario', 'Instalar el agente de supervisión', 'Programar las revisiones'],
    },
    {
      id: 'backup', name: 'Copia de seguridad', family: 'Informática', billing: 'monthly', baseCents: 1200, requires: [],
      options: [{ type: 'number', key: 'gb', label: 'Capacidad (GB)', min: 100, max: 10000, included: 100, unitCents: 5 }],
      steps: ['Reservar el espacio', 'Lanzar la primera copia', 'Probar una restauración'],
    },
    {
      id: 'custom', name: 'Desarrollo a medida', family: 'Desarrollo', billing: 'once', baseCents: 0, requires: [],
      options: [
        { type: 'text', key: 'project', label: 'Proyecto', pattern: '.{3,60}', hint: 'escribe un nombre de entre 3 y 60 caracteres' },
        { type: 'number', key: 'hours', label: 'Horas estimadas', min: 1, max: 2000, included: 0, unitCents: 4500 },
      ],
      steps: ['Validar los requisitos', 'Planificar las entregas', 'Abrir el proyecto'],
    },
  ],
};
