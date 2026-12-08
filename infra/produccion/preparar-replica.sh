#!/usr/bin/env sh
# Prepara la base principal para la réplica de lectura (021, research R-04). Lo llama desplegar.sh;
# también se puede correr a mano:  ./preparar-replica.sh
# Idempotente y sin reiniciar la principal:
#   1. REPLICA_CLAVE en el .env: si falta, la genera (alfanumérica, 32 caracteres) y la agrega.
#   2. pg_hba.conf de la principal: permite `replication` al usuario `replicador`.
#   3. Rol `replicador` (REPLICATION LOGIN) con esa clave, ranura física `replica_lectura` (si perdió
#      su WAL, se rehace) y como máximo 1 GB de WAL retenido; recarga la configuración.
# La clave nunca se imprime ni pasa por la línea de órdenes: llega a psql por la entrada estándar.
# Sale con 0 si todo quedó listo y con 1 si algo falló (desplegar.sh lo trata como aviso).
set -eu

CARPETA="$(cd "$(dirname "$0")" && pwd)"
cd "$CARPETA"
ENV_ARCHIVO="${ENV_ARCHIVO:-.env}"
PROYECTO="${COMPOSE_PROJECT_NAME:-licencias}"

dc() { docker compose -p "$PROYECTO" --env-file "$ENV_ARCHIVO" "$@"; }
leer_variable() { sed -n "s/^$1=//p" "$ENV_ARCHIVO" | tail -n 1; }
registrar() { printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"; }

clave="$(leer_variable REPLICA_CLAVE)"
if [ -z "$clave" ]; then
  clave="$(head -c 48 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 32)"
  printf 'REPLICA_CLAVE=%s\n' "$clave" >> "$ENV_ARCHIVO"
  registrar "réplica: se generó REPLICA_CLAVE en el .env (no se muestra)"
fi
case "$clave" in
  *[!A-Za-z0-9]* | "")
    registrar "ERROR: REPLICA_CLAVE debe ser alfanumérica"
    exit 1
    ;;
esac

registrar "réplica: preparando la base principal (permiso, rol, ranura)"
# shellcheck disable=SC2016  # $PGDATA y $POSTGRES_* se expanden dentro del contenedor.
dc exec -T postgres sh -c '
  archivo="$PGDATA/pg_hba.conf"
  grep -q "^host replication replicador " "$archivo" ||
    printf "host replication replicador all scram-sha-256\n" >> "$archivo"
'

{
  printf "\\\\set clave '%s'\n" "$clave"
  cat <<'SQL'
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'replicador') THEN
    CREATE ROLE replicador WITH REPLICATION LOGIN;
  END IF;
END
$$;
ALTER ROLE replicador WITH REPLICATION LOGIN PASSWORD :'clave';
-- Una ranura que perdió su WAL (la réplica estuvo caída más de 1 GB de cambios) ya no sirve.
SELECT pg_drop_replication_slot(slot_name) FROM pg_replication_slots
 WHERE slot_name = 'replica_lectura' AND wal_status = 'lost' AND NOT active;
SELECT pg_create_physical_replication_slot('replica_lectura')
 WHERE NOT EXISTS (SELECT 1 FROM pg_replication_slots WHERE slot_name = 'replica_lectura');
ALTER SYSTEM SET max_slot_wal_keep_size = '1GB';
SELECT pg_reload_conf();
SQL
} | dc exec -T postgres sh -c 'psql -X -q -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -o /dev/null'

registrar "réplica: base principal lista"
