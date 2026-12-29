# TechCRM

CRM de TechECS para atender clientes, contratar servicios, resolver tickets y facturar. Está pensado primero para uso interno y después para otras empresas y sectores.

**Estado:** etapa 1. La interfaz funciona como demo en el navegador, con datos y precios ficticios. Todavía no hay servidor: los correos, el banco y la puesta en marcha de servicios están simulados.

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

- **Clientes:** búsqueda por teléfono, NIF, nombre, correo o localidad, y varias fichas abiertas a la vez.
- **Contactos:** motivo, submotivo, resultado y notas de cada conversación.
- **Órdenes:** altas, cambios y bajas con precios, dependencias entre productos y tareas que se pueden reintentar.
- **Tickets:** colas, un único responsable, traspaso con aceptación y plazos por prioridad.
- **Facturación:** emisión mensual, envío, remesa SEPA y conciliación, todo simulado.

## Organización del código

| Carpeta | Contenido | Puede depender de |
| --- | --- | --- |
| `src/domain` | Reglas de negocio, sin librerías | Nada |
| `src/application` | Casos de uso y puertos (interfaces) | `domain` |
| `src/infrastructure` | Implementación de los puertos; hoy, la demo | `application`, `domain` |
| `src/ui` | Pantallas en React | `application`, `domain` |
| `src/main.tsx` | Une las piezas | Todas |
| `prototype` | Prototipo original, solo como referencia | |

ESLint comprueba estos límites. Para adaptar el CRM a otra empresa se cambia `OrganizationSettings`: catálogo, colas, motivos y guías.

La decisión de arquitectura está en [docs/adr/0001-monolito-modular-con-eventos.md](docs/adr/0001-monolito-modular-con-eventos.md).

## Contribuir

- Los commits siguen [Conventional Commits](https://www.conventionalcommits.org/es/), por ejemplo `feat(tickets): añade la cola de sistemas`.
- Las versiones siguen [Semantic Versioning](https://semver.org/lang/es/).
- Una regla de negocio nueva va en `domain` y lleva su prueba.

Autor: Adan Nahir Abad Mora, TechECS_EU.
