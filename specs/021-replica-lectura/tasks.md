# Tareas: Réplica de lectura de PostgreSQL (021)

**Entrada**: `specs/021-replica-lectura/` (spec.md, plan.md, research.md)

**Pruebas**: obligatorias (constitución, principio V).

## Fase 1: Preparación

- [x] T001 Entrada SDD `docs/sdd/021-replica-lectura.md`, spec.md, research.md, plan.md y tasks.md

## Fase 2: Base compartida (bloquea las historias)

- [x] T002 [P] `DATABASE_URL_LECTURA` opcional en `configuracion.ts` (`urlBaseDeDatosLectura`), con prueba en `test/unit/compartido/configuracion.spec.ts`
- [x] T003 `ClienteLectura` y `esErrorDeConexion` en `compartido/infraestructura/cliente-lectura.ts`, con pruebas unitarias (réplica sana, sin réplica, error de conexión, conflicto con la recuperación, error que no es de conexión, aviso una sola vez y de nuevo tras recuperarse, sin cadena de conexión en el aviso)
- [x] T004 Proveedor `CLIENTE_LECTURA` en `compartido.module.ts` (desconecta la réplica al cerrar)

## Fase 3: Historia 1 y 2 — reportes en la réplica con respaldo (P1)

- [x] T005 [US1] `LectorParaReportesPostgres` (trámites) lee con el cliente de lectura
- [x] T006 [P] [US1] `pagadasEntre` de `RepositorioEsquelasPostgres` lee con el cliente de lectura
- [x] T007 [P] [US1] `vigentes` e `itsePorVencer` de `RepositorioLicenciasPostgres` leen con el cliente de lectura
- [x] T008 [US1] Raíces de composición de trámites, pagos y licencias inyectan `CLIENTE_LECTURA`
- [x] T009 [US1][US2] Integración `test/integracion/replica-lectura.e2e-spec.ts`: tablero y reporte con la réplica apuntando a la misma base y con una réplica inalcanzable (200, aviso sin cadena de conexión)

## Fase 4: Historia 3 — despliegue (P2)

- [x] T010 [US3] Servicio `postgres-replica` (256 MB, sin puertos, salud en recuperación) y `DATABASE_URL_LECTURA` en `infra/produccion/docker-compose.yml`
- [x] T011 [US3] `infra/produccion/iniciar-replica.sh` (copia inicial y arranque en modo réplica)
- [x] T012 [US3] `infra/produccion/preparar-replica.sh` (clave, permiso, rol, ranura y límite de WAL; idempotente; clave por la entrada estándar)
- [x] T013 [US3] `desplegar.sh` llama a `preparar-replica.sh` y levanta la réplica después de las migraciones; si no queda sana, avisa y sigue
- [x] T014 [US3] `verificar-desplegar.sh`: casos de la réplica (orden, réplica enferma sale con 0 y avisa, clave generada sin imprimirse)
- [x] T015 [US3] `verificar-replica.sh --levantar` (Docker: principal + réplica, fila escrita y leída, `pg_is_in_recovery`, `pg_stat_replication`) en el job `infra-produccion` de `ci.yml`
- [x] T016 [US3] `cd.yml` copia `iniciar-replica.sh` y `preparar-replica.sh`

## Fase 5: Documentación y cierre

- [x] T017 ADR-008 con la nota de la decisión; `docs/08-sprint-2/base-de-datos.md`; `docs/07-despliegue/guia-vps.md` (memoria y cómo volver a copiar la réplica)
- [x] T018 [servidor] Tras el despliegue: `pg_stat_replication` en `docs/07-despliegue/resultados.md` y criterio 9 en el README
