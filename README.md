# TechCRM

CRM de TechECS para atender clientes, contratar servicios, resolver tickets y facturar. Está pensado primero para uso interno y después para otras empresas y sectores.

**Estado:** fase 1. La interfaz funciona como demo en el navegador, con datos y precios ficticios. Todavía no hay servidor: los correos, el banco y la puesta en marcha de servicios están simulados.

## Empezar

Necesitas Node.js 22 o posterior.

```bash
npm install
npm run dev        # abre la demo en local
npm test           # pruebas de las reglas de negocio
npm run lint       # estilo y límites entre capas
npm run build      # genera dist/index.html, un único archivo
```

## Qué incluye

- **Escritorio:** el aspecto y la distribución del prototipo, con varias ventanas abiertas a la vez, contexto del cliente siempre visible, argumentarios y tema claro u oscuro.
- **Clientes:** búsqueda por varios criterios, también por dominio o servicio, grupos de empresas y recomendaciones.
- **Interacciones:** razones, canal, resultado y notas, con el historial completo de cada cliente.
- **Órdenes de trabajo:** alta, modificación, migración, cambio de titular, suspensión, reactivación y baja de 21 servicios.
- **Procesos:** cada orden se divide en tareas. Una tarea detenida se puede corregir, reintentar, escalar o completar a mano. Al anular, se deshace lo que ya estaba hecho.
- **Tickets y averías:** colas, un único responsable, plazos por prioridad, incidencias masivas y diagnóstico.
- **DNS y caché:** registros, vaciado de caché e historial con vuelta atrás para cada dominio, sin salir nunca de él. Simulado hasta la fase 4.
- **Facturación:** emisión mensual, envío, remesa SEPA y conciliación, todo simulado.

En **Herramientas** se elige cuántas incidencias aparecen. «Una en cada tarea» enseña el problema habitual de cada paso.

## Fases

1. Interfaz y demo web.
2. Servidor, base de datos, usuarios y permisos.
3. Facturación automática: ciclos, PDF, correo y banco.
4. DNS y caché reales en Cloudflare, con SecureTech y `secure.techecs.eu` como prueba.

## Organización del código

| Carpeta | Contenido | Puede depender de |
| --- | --- | --- |
| `src/domain` | Reglas de negocio, sin librerías | Nada |
| `src/application` | Casos de uso y puertos (interfaces) | `domain` |
| `src/infrastructure` | Implementación de los puertos; hoy, la demo | `application`, `domain` |
| `src/ui` | Pantallas en React | `application`, `domain` |
| `src/main.tsx` | Une las piezas | Todas |
| `prototype` | Prototipo original, solo como referencia | |

ESLint comprueba estos límites. Para adaptar el CRM a otra empresa se cambia `OrganizationSettings`: catálogo, colas, motivos, campañas y argumentarios.

La decisión de arquitectura está en [docs/adr/0001-monolito-modular-con-eventos.md](docs/adr/0001-monolito-modular-con-eventos.md).

## Contribuir

- Los commits siguen [Conventional Commits](https://www.conventionalcommits.org/es/), por ejemplo `feat(tickets): añade la cola de sistemas`.
- Las versiones siguen [Semantic Versioning](https://semver.org/lang/es/).
- Una regla de negocio nueva va en `domain` y lleva su prueba.

Autor: Adan Nahir Abad Mora, TechECS_EU.
