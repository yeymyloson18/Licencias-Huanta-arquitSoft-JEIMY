# Plan de implementación: Réplica de lectura de PostgreSQL

**Rama**: `021-replica-lectura` | **Fecha**: 2026-12-08 | **Especificación**: [spec.md](spec.md)

## Resumen

Agregar una réplica de lectura asíncrona de PostgreSQL en el servidor, enviar a ella las lecturas de
reportes y tablero con respaldo automático en la principal, y prepararla en el mismo paso del CD.

## Contexto técnico

- **Lenguaje**: TypeScript estricto (NestJS 11, Prisma 6.19); scripts POSIX `sh`.
- **Base**: PostgreSQL 16 (imagen `postgres:16-alpine`), replicación física en streaming.
- **Pruebas**: Jest (unitarias e integración), `verificar-desplegar.sh` (dobles) y
  `verificar-replica.sh --levantar` (Docker) en el job `infra-produccion`.
- **Restricciones**: servidor de 2 GB; la réplica con 256 MB; sin reiniciar la principal; sin
  cambios de contrato ni de esquema.

## Verificación constitucional

| Principio | Cumplimiento |
| --- | --- |
| I. Monolito modular + Clean Architecture | El cliente de lectura vive en `compartido/infraestructura`; los adaptadores de cada módulo lo reciben por su raíz de composición; el dominio no cambia |
| II. Contrato primero | Sin cambios en `openapi.yaml` |
| III. Modelo de datos por módulo | Sin cambios de esquema; la réplica es una copia física completa |
| IV. TypeScript estricto | Sí |
| V. Toda tarea con prueba | Cada tarea lleva su prueba (ver tasks.md) |
| VI. Escenarios de calidad | EQ-01/EQ-02 (lecturas separadas) y EQ-03 (la réplica no es punto de falla) |
| VII. Datos personales | La réplica guarda los mismos datos cifrados; los avisos no llevan cadenas de conexión ni datos |
| VIII. Flujo Git | Rama propia, PR con los checks en verde |

## Estructura

```text
apps/api/src/compartido/infraestructura/cliente-lectura.ts          (nuevo)
apps/api/src/compartido/infraestructura/configuracion.ts            (DATABASE_URL_LECTURA opcional)
apps/api/src/compartido/compartido.module.ts                        (proveedor CLIENTE_LECTURA)
apps/api/src/modulos/tramites/infraestructura/lector-para-reportes-postgres.ts
apps/api/src/modulos/pagos/infraestructura/repositorio-esquelas-postgres.ts
apps/api/src/modulos/licencias/infraestructura/repositorio-licencias-postgres.ts
apps/api/test/unit/compartido/infraestructura/cliente-lectura.spec.ts (nuevo)
apps/api/test/integracion/replica-lectura.e2e-spec.ts               (nuevo)
infra/produccion/docker-compose.yml                                 (postgres-replica, DATABASE_URL_LECTURA)
infra/produccion/iniciar-replica.sh, preparar-replica.sh, verificar-replica.sh (nuevos)
infra/produccion/desplegar.sh, verificar-desplegar.sh
.github/workflows/cd.yml (copia los scripts nuevos), ci.yml (verificar-replica en infra-produccion)
```

## Fases y commits

1. Especificación, investigación, plan y tareas.
2. API: cliente de lectura, configuración y adaptadores, con pruebas unitarias e integración.
3. Infraestructura: réplica, scripts, despliegue y sus verificaciones.
4. Documentación: ADR-008, base de datos, resultados, criterios.

## Seguimiento de complejidad

Ninguna excepción a la constitución.
