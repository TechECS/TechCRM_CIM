import type { TaskExecutor, TaskRequest } from '../../application/ports';
import { NEW_HOLDER } from '../../domain/action';
import type { TaskResult } from '../../domain/order';

export const INCIDENT_MODES = { none: 'Sin incidencias', usual: 'Incidencias habituales', all: 'Una en cada tarea' } as const;
export type IncidentMode = keyof typeof INCIDENT_MODES;

const TAKEN_SUBDOMAINS = ['demo', 'crm', 'clientes'];

const failed = (message: string): TaskResult => ({ status: 'failed', message });
/** Con campo, el agente corrige el dato. Sin campo, lo resuelve fuera y reintenta. */
const exception = (message: string, field: string | null = null): TaskResult => ({ status: 'exception', message, field });

/** Comprobaciones que dependen de los datos y se aplican siempre. */
const RULES: Readonly<Record<string, (request: TaskRequest) => TaskResult | null>> = {
  'reserve-subdomain': ({ line }) =>
    TAKEN_SUBDOMAINS.includes(String(line.config.tenant)) ? exception(`El subdominio «${line.config.tenant}» ya está ocupado.`, 'tenant') : null,
  'validate-holder': ({ line, customer }) =>
    line.config.holder === customer.taxId ? null : exception('El NIF del titular no coincide con el que tiene el proveedor actual.', 'holder'),
  'validate-new-holder': ({ line, customer, customers }) => {
    const holder = customers.find((candidate) => candidate.taxId === line.config[NEW_HOLDER]);
    if (!holder) return exception('No hay ningún cliente con ese NIF. Corrígelo o crea antes su ficha.', NEW_HOLDER);
    return holder.id === customer.id ? exception('El nuevo titular es el mismo que el actual.', NEW_HOLDER) : null;
  },
};

/** Problema típico de cada tarea, que aparece en el primer intento. */
const INCIDENTS: Readonly<Record<string, TaskResult>> = {
  'check-domain': exception('El dominio ya está registrado por otra persona.', 'name'),
  'register-domain': failed('El registrador no responde.'),
  'verify-dns': failed('Los servidores DNS todavía no responden. Espera un momento y reintenta.'),
  'validate-holder': failed('El registrador no permite consultar el titular en este momento.'),
  'request-transfer': exception('El proveedor actual rechaza el código de autorización. Pide uno nuevo al cliente.', 'authCode'),
  'receive-domain': exception('El dominio está bloqueado por el proveedor actual. El cliente debe desbloquearlo.'),
  'move-dns': failed('Un registro DNS tiene un formato que no se reconoce.'),
  'create-web': failed('El servidor no tiene espacio suficiente.'),
  'install-ssl': failed('No se ha podido emitir el certificado porque el dominio aún no apunta al servidor.'),
  'send-access': exception('El correo con los accesos ha sido devuelto. Confirma la dirección con el cliente.'),
  'create-server': failed('No hay capacidad en la región elegida.'),
  'harden-server': failed('El cortafuegos no ha aceptado una de las reglas.'),
  'enable-monitoring': failed('El agente de supervisión no envía datos.'),
  'validate-ssl': exception('El dominio del certificado no pertenece al cliente.', 'site'),
  'create-mailboxes': failed('El servidor de correo ha rechazado uno de los buzones.'),
  'mail-dns': exception('El cliente gestiona el DNS con otro proveedor y debe añadir los registros.'),
  'import-mail': exception('La contraseña del correo antiguo no es correcta.'),
  'buy-licenses': exception('El administrador indicado no existe en Microsoft 365.', 'admin'),
  'assign-licenses': failed('Quedan usuarios sin licencia asignada.'),
  'reserve-subdomain': failed('El servicio DNS no ha confirmado la reserva.'),
  'create-tenant': failed('El entorno ha superado el tiempo máximo de creación.'),
  'create-users': exception('Dos usuarios tienen el mismo correo.'),
  'send-welcome': exception('El correo de bienvenida ha sido devuelto.'),
  'create-database': failed('La base de datos no ha arrancado.'),
  'deploy-app': failed('La aplicación no responde a la comprobación de estado tras el despliegue.'),
  'load-settings': failed('Falta una plantilla de configuración.'),
  'import-customers': exception('El archivo del cliente tiene filas sin NIF.'),
  'create-admin': exception('El correo del administrador ya pertenece a otro usuario.', 'admin'),
  'check-credentials': exception('La API no responde en la dirección indicada.', 'endpoint'),
  'map-fields': exception('Hay un campo obligatorio sin equivalente.'),
  'first-sync': failed('La sincronización se ha cortado por límite de peticiones.'),
  'exchange-metadata': exception('La dirección de metadatos no devuelve un documento SAML válido.', 'metadata'),
  'test-login': failed('El proveedor de identidad ha rechazado la firma.'),
  'inventory': exception('Faltan equipos por identificar.'),
  'install-agent': failed('Un equipo está apagado o sin conexión.'),
  'schedule-reviews': exception('El cliente no tiene disponibilidad en las fechas propuestas.'),
  'receive-device': exception('El número de serie no coincide con el del equipo recibido.', 'device'),
  'diagnose': failed('El equipo no arranca y hace falta un segundo diagnóstico.'),
  'approve-quote': exception('El cliente todavía no ha aceptado el presupuesto.'),
  'repair': exception('La pieza necesaria está agotada.'),
  'deliver-device': failed('El equipo no ha superado la prueba final.'),
  'schedule-visit': exception('La dirección está incompleta.', 'address'),
  'install-network': exception('No hay acceso al cuarto de comunicaciones.'),
  'test-coverage': failed('Una zona no llega a la señal mínima.'),
  'reserve-storage': failed('El almacén de copias no tiene espacio.'),
  'first-backup': failed('La primera copia se ha interrumpido.'),
  'test-restore': failed('La copia restaurada no coincide con el original.'),
  'deploy-antivirus': failed('Un equipo tiene otro antivirus instalado.'),
  'set-policies': failed('Una política no se ha aplicado en todos los equipos.'),
  'sign-scope': exception('Falta la autorización firmada para auditar ese dominio.', 'site'),
  'run-audit': failed('El análisis se ha detenido por una interrupción del servicio.'),
  'deliver-report': exception('La persona que debe recibir el informe no está confirmada.'),
  'validate-requirements': exception('Faltan requisitos por definir con el cliente.'),
  'collect-deposit': exception('El anticipo todavía no se ha recibido.'),
  'plan-deliveries': exception('No hay equipo disponible en las fechas pedidas.'),
  'create-repository': failed('No se ha podido crear el entorno de pruebas.'),
  'approve-design': exception('El cliente ha pedido cambios en el diseño.'),
  'publish': failed('Una prueba automática ha fallado antes de publicar.'),
  'connect-payments': exception('La pasarela no ha verificado al comercio.'),
  'check-change': exception('El cambio necesita la aprobación de un supervisor.'),
  'apply-config': failed('El sistema no ha aceptado la nueva configuración.'),
  'update-fee': failed('El sistema de facturación está cerrando el mes.'),
  'notify-customer': exception('El correo del cliente ha sido devuelto.'),
  'check-destination': exception('El servidor de destino no existe o no tiene espacio.', 'destination'),
  'copy-data': failed('La copia se ha interrumpido.'),
  'verify-data': failed('Hay archivos que no coinciden.'),
  'switch-traffic': failed('El tráfico sigue llegando al servidor de origen.'),
  'retire-origin': failed('El servidor de origen todavía recibe conexiones.'),
  'check-debt': exception('El cliente tiene una factura pendiente.'),
  'validate-new-holder': failed('No se ha podido consultar al nuevo titular.'),
  'sign-assignment': exception('Falta la firma de uno de los titulares.'),
  'move-billing': failed('El nuevo titular no tiene cuenta de facturación.'),
  'block-access': failed('Quedan sesiones abiertas.'),
  'pause-billing': failed('El sistema de facturación no ha confirmado la pausa.'),
  'unblock-access': failed('El acceso sigue bloqueado en un servidor.'),
  'health-check': failed('El servicio no responde tras reactivarlo.'),
  'resume-billing': failed('El sistema de facturación no ha confirmado la reanudación.'),
  'check-commitment': exception('El servicio tiene permanencia. Decide si se aplica la penalización.'),
  'final-backup': failed('La copia final se ha interrumpido.'),
  'withdraw': failed('Otro servicio todavía usa este recurso.'),
  'revoke-access': failed('Queda una clave de acceso activa.'),
  'stop-billing': failed('El sistema de facturación no ha confirmado la baja.'),
};
const USUAL = new Set(['verify-dns', 'request-transfer', 'deploy-app', 'approve-quote', 'approve-design', 'check-credentials', 'switch-traffic', 'schedule-visit', 'import-mail']);
const DONE: TaskResult = { status: 'done', message: 'Tarea completada.' };

/** Ejecutor simulado. El modo decide cuántas incidencias aparecen. */
export function createSimulatedExecutor(mode: () => IncidentMode): TaskExecutor {
  return {
    async execute(request) {
      const { step, log } = request.task;
      const rule = RULES[step.key]?.(request);
      if (rule) return rule;
      const incident = INCIDENTS[step.key];
      const alreadySeen = incident && log.some((event) => event.text === incident.message);
      const applies = mode() === 'all' || (mode() === 'usual' && USUAL.has(step.key));
      return incident && applies && !alreadySeen ? incident : DONE;
    },
  };
}
