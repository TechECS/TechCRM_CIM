import type { Product, Step } from '../../domain/catalog';

/** Tareas de puesta en marcha: nombre, sistema y, si hace falta, cómo se deshacen. */
const STEPS = {
  'check-domain': ['Comprobar disponibilidad', 'Registrador'],
  'register-domain': ['Registrar el dominio', 'Registrador'],
  'verify-dns': ['Verificar la propagación DNS', 'DNS'],
  'validate-holder': ['Validar el titular', 'Registrador'],
  'request-transfer': ['Solicitar el traslado al proveedor actual', 'Registrador'],
  'receive-domain': ['Recibir el dominio', 'Registrador'],
  'move-dns': ['Copiar los registros DNS', 'DNS', 'Borrar los registros DNS'],
  'create-web': ['Crear el espacio web', 'Hosting', 'Borrar el espacio web'],
  'install-ssl': ['Instalar el certificado SSL', 'Certificados', 'Revocar el certificado'],
  'send-access': ['Enviar los accesos', 'Notificaciones', 'Anular los accesos enviados'],
  'create-server': ['Crear el servidor', 'Infraestructura', 'Eliminar el servidor'],
  'harden-server': ['Aplicar las medidas de seguridad', 'Infraestructura'],
  'enable-monitoring': ['Activar la supervisión', 'Supervisión', 'Desactivar la supervisión'],
  'validate-ssl': ['Validar la propiedad del dominio', 'Certificados'],
  'create-mailboxes': ['Crear los buzones', 'Correo', 'Borrar los buzones'],
  'mail-dns': ['Configurar SPF, DKIM y DMARC', 'DNS', 'Restaurar los registros DNS'],
  'import-mail': ['Importar los mensajes antiguos', 'Correo', 'Borrar los mensajes importados'],
  'buy-licenses': ['Comprar las licencias', 'Proveedor', 'Devolver las licencias'],
  'assign-licenses': ['Asignar las licencias', 'Identidad', 'Retirar las licencias'],
  'reserve-subdomain': ['Reservar el subdominio', 'DNS', 'Liberar el subdominio'],
  'create-tenant': ['Crear el entorno', 'Plataforma SaaS', 'Eliminar el entorno'],
  'create-users': ['Dar de alta a los usuarios', 'Identidad', 'Borrar los usuarios'],
  'send-welcome': ['Enviar la bienvenida', 'Notificaciones'],
  'create-database': ['Crear la base de datos', 'Infraestructura', 'Eliminar la base de datos'],
  'deploy-app': ['Desplegar la aplicación', 'Despliegues', 'Retirar la aplicación'],
  'load-settings': ['Cargar la configuración inicial', 'Plataforma SaaS'],
  'import-customers': ['Importar los datos del cliente', 'Plataforma SaaS', 'Borrar los datos importados'],
  'create-admin': ['Crear el administrador', 'Identidad', 'Borrar el administrador'],
  'check-credentials': ['Validar las credenciales de la API', 'Integraciones'],
  'map-fields': ['Relacionar los campos', 'Integraciones'],
  'first-sync': ['Hacer la primera sincronización', 'Integraciones', 'Borrar los datos sincronizados'],
  'exchange-metadata': ['Intercambiar los metadatos SAML', 'Identidad', 'Eliminar la relación de confianza'],
  'test-login': ['Probar el inicio de sesión', 'Identidad'],
  'inventory': ['Hacer el inventario', 'Soporte'],
  'install-agent': ['Instalar el agente de supervisión', 'Supervisión', 'Desinstalar el agente'],
  'schedule-reviews': ['Programar las revisiones', 'Agenda', 'Cancelar las revisiones'],
  'receive-device': ['Recibir el equipo', 'Taller', 'Devolver el equipo'],
  'diagnose': ['Diagnosticar la avería', 'Taller'],
  'approve-quote': ['Aprobar el presupuesto', 'Ventas'],
  'repair': ['Reparar el equipo', 'Taller'],
  'deliver-device': ['Probar y entregar el equipo', 'Taller'],
  'schedule-visit': ['Programar la visita', 'Agenda', 'Cancelar la visita'],
  'install-network': ['Instalar y configurar la red', 'Instalaciones', 'Retirar la instalación'],
  'test-coverage': ['Medir la cobertura', 'Instalaciones'],
  'reserve-storage': ['Reservar el espacio', 'Copias', 'Liberar el espacio'],
  'first-backup': ['Lanzar la primera copia', 'Copias', 'Borrar la primera copia'],
  'test-restore': ['Probar una restauración', 'Copias'],
  'deploy-antivirus': ['Instalar la protección en los equipos', 'Seguridad', 'Desinstalar la protección'],
  'set-policies': ['Aplicar las políticas', 'Seguridad'],
  'sign-scope': ['Firmar el alcance y la autorización', 'Contratos'],
  'run-audit': ['Ejecutar la auditoría', 'Seguridad'],
  'deliver-report': ['Entregar el informe', 'Seguridad'],
  'validate-requirements': ['Validar los requisitos', 'Desarrollo'],
  'collect-deposit': ['Cobrar el anticipo', 'Facturación', 'Devolver el anticipo'],
  'plan-deliveries': ['Planificar las entregas', 'Desarrollo'],
  'create-repository': ['Crear el repositorio y los entornos', 'Desarrollo', 'Archivar el repositorio'],
  'approve-design': ['Aprobar el diseño', 'Desarrollo'],
  'publish': ['Publicar la primera versión', 'Despliegues', 'Retirar la publicación'],
  'connect-payments': ['Conectar la pasarela de pago', 'Pagos', 'Desconectar la pasarela'],
} as const;

function steps(...keys: (keyof typeof STEPS)[]): Step[] {
  return keys.map((key) => {
    const [name, system, undo] = STEPS[key];
    return undo ? { key, name, system, undo } : { key, name, system };
  });
}

/** Servicios de TechECS para la demo. Los precios son de ejemplo. */
export const catalog: readonly Product[] = [
  {
    id: 'domain', name: 'Dominio', family: 'Hosting', system: 'Registrador', billing: 'monthly', baseCents: 150, requires: [],
    options: [
      { type: 'text', key: 'name', label: 'Nombre del dominio', pattern: '[a-z0-9][a-z0-9.-]*\\.[a-z]{2,}', hint: 'escribe un dominio como empresa.es' },
    ],
    steps: steps('check-domain', 'register-domain', 'verify-dns'),
  },
  {
    id: 'domain-transfer', name: 'Traslado de dominio', family: 'Hosting', system: 'Registrador', billing: 'monthly', baseCents: 150, provides: 'domain', requires: [],
    options: [
      { type: 'text', key: 'name', label: 'Nombre del dominio', pattern: '[a-z0-9][a-z0-9.-]*\\.[a-z]{2,}', hint: 'escribe un dominio como empresa.es' },
      { type: 'text', key: 'holder', label: 'NIF del titular', pattern: '[A-Z0-9]{9}', hint: 'escribe los 9 caracteres, en mayúsculas y sin espacios' },
      { type: 'text', key: 'authCode', label: 'Código de autorización', pattern: '\\S{6,40}', hint: 'escribe entre 6 y 40 caracteres, sin espacios' },
    ],
    steps: steps('validate-holder', 'request-transfer', 'receive-domain', 'move-dns', 'verify-dns'),
  },
  {
    id: 'subdomain', name: 'Subdominio gestionado', family: 'Hosting', system: 'DNS', billing: 'monthly', baseCents: 100, provides: 'domain', requires: [],
    options: [
      { type: 'text', key: 'name', label: 'Subdominio', pattern: '[a-z0-9][a-z0-9-]*(\\.[a-z0-9-]+)+\\.[a-z]{2,}', hint: 'escribe el nombre completo, como cliente.empresa.es' },
    ],
    steps: steps('reserve-subdomain', 'verify-dns', 'install-ssl'),
  },
  {
    id: 'hosting', name: 'Hosting web', family: 'Hosting', system: 'Hosting', billing: 'monthly', baseCents: 900, requires: ['domain'],
    options: [
      { type: 'select', key: 'plan', label: 'Plan', choices: [{ value: 'Inicio', extraCents: 0 }, { value: 'Empresa', extraCents: 1000 }, { value: 'Tienda online', extraCents: 2500 }] },
      { type: 'toggle', key: 'backup', label: 'Copia diaria', extraCents: 300 },
    ],
    steps: steps('create-web', 'install-ssl', 'send-access'),
  },
  {
    id: 'vps', name: 'Servidor VPS', family: 'Hosting', system: 'Infraestructura', billing: 'monthly', baseCents: 1900, requires: [],
    options: [
      { type: 'text', key: 'hostname', label: 'Nombre del servidor', pattern: '[a-z0-9][a-z0-9-]{2,40}', hint: 'usa entre 3 y 41 letras minúsculas, números o guiones' },
      { type: 'select', key: 'size', label: 'Tamaño', choices: [{ value: '2 vCPU, 4 GB', extraCents: 0 }, { value: '4 vCPU, 8 GB', extraCents: 1800 }, { value: '8 vCPU, 16 GB', extraCents: 4800 }] },
      { type: 'toggle', key: 'managed', label: 'Administración incluida', extraCents: 3500 },
    ],
    steps: steps('create-server', 'harden-server', 'enable-monitoring', 'send-access'),
  },
  {
    id: 'ssl', name: 'Certificado SSL avanzado', family: 'Hosting', system: 'Certificados', billing: 'monthly', baseCents: 700, requires: ['domain'],
    options: [
      { type: 'text', key: 'site', label: 'Web o dominio', pattern: '[a-z0-9][a-z0-9.-]*\\.[a-z]{2,}', hint: 'escribe un dominio como empresa.es' },
    ],
    steps: steps('validate-ssl', 'install-ssl'),
  },
  {
    id: 'mail', name: 'Correo profesional', family: 'Correo', system: 'Correo', billing: 'monthly', baseCents: 400, requires: ['domain'],
    options: [
      { type: 'number', key: 'mailboxes', label: 'Buzones', min: 1, max: 200, included: 1, unitCents: 300 },
      { type: 'toggle', key: 'antispam', label: 'Filtro avanzado', extraCents: 200 },
    ],
    steps: steps('create-mailboxes', 'mail-dns', 'import-mail', 'send-access'),
  },
  {
    id: 'm365', name: 'Licencias de Microsoft 365', family: 'Correo', system: 'Identidad', billing: 'monthly', baseCents: 0, requires: [],
    options: [
      { type: 'text', key: 'admin', label: 'Correo del administrador', pattern: '[^\\s@]+@[^\\s@]+\\.[^\\s@]+', hint: 'escribe un correo válido' },
      { type: 'number', key: 'licenses', label: 'Licencias', min: 1, max: 500, included: 0, unitCents: 1250 },
    ],
    steps: steps('buy-licenses', 'assign-licenses', 'send-access'),
  },
  {
    id: 'saas', name: 'Aplicación SaaS', family: 'SaaS', system: 'Plataforma SaaS', billing: 'monthly', baseCents: 2900, requires: [],
    options: [
      { type: 'text', key: 'tenant', label: 'Subdominio', pattern: '[a-z][a-z0-9-]{2,30}', hint: 'entre 3 y 31 letras minúsculas, números o guiones' },
      { type: 'number', key: 'users', label: 'Usuarios', min: 1, max: 500, included: 3, unitCents: 600 },
      { type: 'select', key: 'support', label: 'Soporte', choices: [{ value: 'Laborables', extraCents: 0 }, { value: '24 horas', extraCents: 4500 }] },
    ],
    steps: steps('reserve-subdomain', 'create-tenant', 'create-users', 'send-welcome'),
  },
  {
    id: 'dedicated-crm', name: 'CRM dedicado', family: 'SaaS', system: 'Plataforma SaaS', billing: 'monthly', baseCents: 9900, requires: [],
    options: [
      { type: 'text', key: 'tenant', label: 'Subdominio', pattern: '[a-z][a-z0-9-]{2,30}', hint: 'entre 3 y 31 letras minúsculas, números o guiones' },
      { type: 'text', key: 'admin', label: 'Correo del administrador', pattern: '[^\\s@]+@[^\\s@]+\\.[^\\s@]+', hint: 'escribe un correo válido' },
      { type: 'select', key: 'size', label: 'Servidor', choices: [{ value: 'Básico', extraCents: 0 }, { value: 'Avanzado', extraCents: 6000 }] },
      { type: 'number', key: 'users', label: 'Usuarios', min: 1, max: 500, included: 10, unitCents: 500 },
    ],
    steps: steps('reserve-subdomain', 'create-server', 'create-database', 'deploy-app', 'install-ssl', 'load-settings', 'import-customers', 'create-admin', 'send-access'),
  },
  {
    id: 'api', name: 'Conector API', family: 'SaaS', system: 'Integraciones', billing: 'monthly', baseCents: 4500, requires: [],
    options: [
      { type: 'text', key: 'endpoint', label: 'Dirección de la API', pattern: 'https://\\S{4,200}', hint: 'escribe una dirección que empiece por https://' },
      { type: 'select', key: 'sync', label: 'Sincronización', choices: [{ value: 'Cada hora', extraCents: 0 }, { value: 'Cada 5 minutos', extraCents: 1000 }, { value: 'Tiempo real', extraCents: 2500 }] },
    ],
    steps: steps('check-credentials', 'map-fields', 'first-sync'),
  },
  {
    id: 'sso', name: 'Inicio de sesión único (SSO)', family: 'SaaS', system: 'Identidad', billing: 'monthly', baseCents: 3000, requires: [],
    options: [
      { type: 'text', key: 'metadata', label: 'URL de metadatos SAML', pattern: 'https://\\S{4,200}', hint: 'escribe una dirección que empiece por https://' },
      { type: 'toggle', key: 'mfa', label: 'Doble factor obligatorio', extraCents: 400 },
    ],
    steps: steps('exchange-metadata', 'test-login'),
  },
  {
    id: 'maintenance', name: 'Mantenimiento informático', family: 'Informática', system: 'Soporte', billing: 'monthly', baseCents: 4000, requires: [],
    options: [
      { type: 'number', key: 'devices', label: 'Equipos', min: 1, max: 300, included: 2, unitCents: 1200 },
      { type: 'toggle', key: 'onsite', label: 'Visitas presenciales', extraCents: 3500 },
    ],
    steps: steps('inventory', 'install-agent', 'schedule-reviews'),
  },
  {
    id: 'repair', name: 'Reparación de equipo', family: 'Informática', system: 'Taller', billing: 'once', baseCents: 3000, requires: [],
    options: [
      { type: 'text', key: 'device', label: 'Equipo y número de serie', pattern: '.{4,80}', hint: 'escribe el modelo y el número de serie' },
      { type: 'number', key: 'hours', label: 'Horas de taller', min: 1, max: 40, included: 1, unitCents: 3500 },
    ],
    steps: steps('receive-device', 'diagnose', 'approve-quote', 'repair', 'deliver-device'),
  },
  {
    id: 'network', name: 'Instalación de red y wifi', family: 'Informática', system: 'Instalaciones', billing: 'once', baseCents: 18000, requires: [],
    options: [
      { type: 'text', key: 'address', label: 'Dirección de la visita', pattern: '.{5,120}', hint: 'escribe la dirección completa' },
      { type: 'number', key: 'points', label: 'Puntos de acceso', min: 1, max: 60, included: 1, unitCents: 9000 },
    ],
    steps: steps('schedule-visit', 'install-network', 'test-coverage'),
  },
  {
    id: 'backup', name: 'Copia de seguridad', family: 'Seguridad', system: 'Copias', billing: 'monthly', baseCents: 1200, requires: [],
    options: [
      { type: 'number', key: 'gb', label: 'Capacidad (GB)', min: 100, max: 10000, included: 100, unitCents: 5 },
    ],
    steps: steps('reserve-storage', 'first-backup', 'test-restore'),
  },
  {
    id: 'antivirus', name: 'Antivirus gestionado', family: 'Seguridad', system: 'Seguridad', billing: 'monthly', baseCents: 0, requires: [],
    options: [
      { type: 'number', key: 'devices', label: 'Equipos', min: 1, max: 500, included: 0, unitCents: 450 },
    ],
    steps: steps('deploy-antivirus', 'set-policies', 'enable-monitoring'),
  },
  {
    id: 'audit', name: 'Auditoría de seguridad', family: 'Seguridad', system: 'Seguridad', billing: 'once', baseCents: 60000, requires: [],
    options: [
      { type: 'text', key: 'site', label: 'Web o dominio', pattern: '[a-z0-9][a-z0-9.-]*\\.[a-z]{2,}', hint: 'escribe un dominio como empresa.es' },
      { type: 'toggle', key: 'internal', label: 'Incluir la red interna', extraCents: 40000 },
    ],
    steps: steps('sign-scope', 'run-audit', 'deliver-report'),
  },
  {
    id: 'website', name: 'Página web corporativa', family: 'Desarrollo', system: 'Desarrollo', billing: 'once', baseCents: 90000, requires: ['hosting'],
    options: [
      { type: 'text', key: 'project', label: 'Proyecto', pattern: '.{3,60}', hint: 'escribe un nombre de entre 3 y 60 caracteres' },
      { type: 'number', key: 'pages', label: 'Páginas', min: 1, max: 100, included: 5, unitCents: 6000 },
    ],
    steps: steps('validate-requirements', 'collect-deposit', 'approve-design', 'create-repository', 'publish'),
  },
  {
    id: 'shop', name: 'Tienda online', family: 'Desarrollo', system: 'Desarrollo', billing: 'once', baseCents: 240000, requires: ['hosting'],
    options: [
      { type: 'text', key: 'project', label: 'Proyecto', pattern: '.{3,60}', hint: 'escribe un nombre de entre 3 y 60 caracteres' },
      { type: 'number', key: 'products', label: 'Productos que se cargan', min: 1, max: 5000, included: 50, unitCents: 100 },
    ],
    steps: steps('validate-requirements', 'collect-deposit', 'approve-design', 'create-repository', 'connect-payments', 'publish'),
  },
  {
    id: 'custom', name: 'Desarrollo a medida', family: 'Desarrollo', system: 'Desarrollo', billing: 'once', baseCents: 0, requires: [],
    options: [
      { type: 'text', key: 'project', label: 'Proyecto', pattern: '.{3,60}', hint: 'escribe un nombre de entre 3 y 60 caracteres' },
      { type: 'number', key: 'hours', label: 'Horas estimadas', min: 1, max: 2000, included: 0, unitCents: 4500 },
    ],
    steps: steps('validate-requirements', 'collect-deposit', 'plan-deliveries', 'create-repository', 'publish'),
  },
];
