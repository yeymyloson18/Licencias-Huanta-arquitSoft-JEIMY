#!/bin/sh
# Punto de entrada de la réplica de lectura (021, specs/021-replica-lectura/research.md R-05).
# Lo ejecuta el contenedor `postgres-replica` (imagen postgres:16-alpine) como root.
#   - Si su volumen está vacío: espera a la principal y la copia con pg_basebackup, usando el usuario
#     `replicador` y la ranura `replica_lectura` (los prepara `preparar-replica.sh`). La opción -R
#     deja la réplica configurada para seguir a la principal.
#   - Luego arranca PostgreSQL en modo réplica (solo lectura).
# Nunca imprime la clave: pg_basebackup la toma de PGPASSWORD.
set -eu

PGDATA="${PGDATA:-/var/lib/postgresql/data}"
PRINCIPAL="${PRINCIPAL_HOST:-postgres}"
RANURA="${RANURA_REPLICA:-replica_lectura}"

if [ ! -s "$PGDATA/PG_VERSION" ]; then
  if [ -z "${REPLICA_CLAVE:-}" ]; then
    echo "réplica: falta REPLICA_CLAVE; la prepara desplegar.sh (preparar-replica.sh)" >&2
    exit 1
  fi
  echo "réplica: esperando a la base principal"
  until pg_isready -h "$PRINCIPAL" -p 5432 -q; do sleep 2; done
  mkdir -p "$PGDATA"
  # Un intento anterior a medias deja archivos: se empieza de cero (el volumen es solo de la réplica).
  find "$PGDATA" -mindepth 1 -delete
  chown postgres:postgres "$PGDATA"
  chmod 700 "$PGDATA"
  echo "réplica: copiando la base principal (pg_basebackup)"
  su-exec postgres env PGPASSWORD="$REPLICA_CLAVE" \
    pg_basebackup -h "$PRINCIPAL" -p 5432 -U replicador -D "$PGDATA" -X stream -R -S "$RANURA"
  echo "réplica: copia terminada"
fi

exec su-exec postgres postgres \
  -c hot_standby=on \
  -c hot_standby_feedback=on \
  -c shared_buffers=64MB
