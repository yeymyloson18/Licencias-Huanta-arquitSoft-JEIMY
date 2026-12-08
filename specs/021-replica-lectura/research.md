# Investigación: Réplica de lectura de PostgreSQL (021)

## R-01 Réplica asíncrona en el mismo servidor en lugar de Patroni síncrono

- **Decisión**: replicación física en streaming, asíncrona, a un contenedor `postgres-replica` en el
  mismo droplet.
- **Por qué**: Patroni necesita al menos tres nodos con un almacén de consenso (etcd) y una réplica
  síncrona detiene las escrituras si la réplica cae; el servidor tiene 2 GB y 1 CPU. La réplica
  asíncrona usa unos 256 MB, no frena las escrituras y separa las lecturas pesadas de los reportes.
- **Límite honesto**: no protege si cae el servidor entero (eso sigue siendo ADR-008 a futuro, con un
  segundo servidor o una base administrada).

## R-02 Qué lecturas van a la réplica

- **Decisión**: solo las lecturas de reportes y tablero (`LectorParaReportesPostgres` de trámites,
  `pagadasEntre` de pagos, `vigentes` e `itsePorVencer` de licencias).
- **Por qué**: son las consultas más pesadas (agrupaciones por mes) y toleran unos segundos de atraso.
  La consulta del trámite, la bandeja y la caja necesitan leer lo que se acaba de escribir.

## R-03 Respaldo en la principal

- **Decisión**: `ClienteLectura.leer(consulta)` ejecuta la consulta en la réplica y, ante un error de
  conexión (`PrismaClientInitializationError`, códigos P1001, P1002, P1008, P1017, P2024) o un
  conflicto con la recuperación (SQLSTATE 40001 / "conflict with recovery"), la repite en la
  principal. Otros errores se propagan para no ocultar fallas reales.
- **Aviso**: se registra una vez mientras dure la caída; vuelve a registrarse si la réplica se
  recupera y cae de nuevo. Nunca incluye el error original (puede traer la cadena de conexión).

## R-04 Preparación en la principal sin reiniciarla

- **Decisión**: `preparar-replica.sh` usa `docker compose exec` en el contenedor de la principal:
  agrega una línea `host replication replicador all scram-sha-256` a `pg_hba.conf` si falta, crea el
  rol `replicador` (REPLICATION LOGIN), fija su clave, crea la ranura física `replica_lectura` y fija
  `max_slot_wal_keep_size = '1GB'`, todo con `pg_reload_conf()` (sin reinicio).
- **Clave**: se lee de `REPLICA_CLAVE` en el `.env`; si falta, se genera (24 bytes aleatorios,
  alfanumérica) y se agrega al `.env`. Se envía a `psql` por la entrada estándar (`\set`), nunca por
  argumentos visibles en la lista de procesos.

## R-05 Arranque de la réplica

- **Decisión**: `iniciar-replica.sh` como punto de entrada del contenedor `postgres:16-alpine`: si el
  volumen está vacío, espera a la principal y copia con `pg_basebackup -X stream -R -S
  replica_lectura` como usuario `postgres` (`su-exec`); luego arranca `postgres` con
  `hot_standby=on`, `hot_standby_feedback=on` y `shared_buffers=64MB`.
- **Salud**: `pg_isready` y `SELECT pg_is_in_recovery()` igual a `t`.

## R-06 Conexión de la API

- **Decisión**: `DATABASE_URL_LECTURA` directa a `postgres-replica:5432` (no por PgBouncer, que solo
  conoce la principal), con `connection_limit=5` y `connect_timeout=3`.
- **Desarrollo y CI**: la variable no se define; el cliente de lectura usa la principal.
