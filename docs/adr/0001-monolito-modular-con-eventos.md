# 1. Monolito modular con eventos

- **Estado:** propuesta
- **Fecha:** 2026-12-29

## Contexto

TechCRM empieza con un equipo pequeño y uso interno. Más adelante se venderá a otras empresas. La facturación debe funcionar sola y no puede duplicar ni perder facturas.

## Decisión

Una sola aplicación, dividida en módulos con límites comprobados por ESLint, y una base de datos PostgreSQL. Los módulos se avisan con eventos guardados en la misma transacción que el cambio (*transactional outbox*). Un proceso de trabajo aparte los consume y ejecuta las tareas programadas.

## Alternativas descartadas

- **Microservicios desde el principio:** añaden despliegues, red y consistencia entre bases de datos antes de conocer bien los límites.
- **Monolito sin módulos:** es rápido al principio, pero repite el problema del prototipo.
- **Eventos como única fuente de datos (*event sourcing*):** complica consultas y cambios de esquema sin una necesidad clara.

## Consecuencias

- Un único despliegue y transacciones locales entre clientes, servicios y facturas.
- Cada consumidor de eventos debe admitir repeticiones sin duplicar efectos.
- Un módulo se extraerá a un servicio propio cuando necesite escalar, desplegarse o aislarse por separado.
