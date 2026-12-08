#!/usr/bin/env sh
# Comprobación de la réplica de lectura (021, SC-002) con Docker de verdad:
#   sh infra/produccion/verificar-replica.sh
# Levanta solo `postgres` y `postgres-replica` del compose de producción con un .env de PRUEBA
# (valores ficticios, en un directorio temporal), corre preparar-replica.sh como lo hace
# desplegar.sh y comprueba:
#   1. la réplica queda sana y en modo recuperación (solo lectura);
#   2. la principal la ve en `pg_stat_replication` en estado streaming;
#   3. una fila escrita en la principal aparece en la réplica en menos de 5 s;
#   4. la réplica rechaza escrituras;
#   5. preparar-replica.sh es idempotente (segunda corrida en verde, una sola REPLICA_CLAVE);
#   6. la ranura retiene como máximo 1 GB de WAL.
# Lo corre el job infra-produccion del CI. Borra los contenedores y volúmenes al salir. Nunca
# imprime claves. Sale con 1 si alguna comprobación falla.
set -eu

CARPETA="$(cd "$(dirname "$0")" && pwd)"
TEMPORAL="$(mktemp -d)"
PROYECTO="verificar-replica-$$"
ENV_PRUEBA="$TEMPORAL/prueba.env"
COMPOSE="$CARPETA/docker-compose.yml"

hex() { head -c "$1" /dev/urandom | od -An -tx1 | tr -d ' \n'; }
base64_32() { head -c 32 /dev/urandom | base64 | tr -d '\n'; }

cat > "$ENV_PRUEBA" <<EOF
DOMINIO=localhost
IMAGEN_API=prueba-api
IMAGEN_PORTAL=prueba-portal
VERSION=local
POSTGRES_USER=licencias
POSTGRES_PASSWORD=$(hex 24)
POSTGRES_DB=licencias
JWT_SECRETO=$(hex 48)
CLAVE_CIFRADO_DATOS=$(base64_32)
CLAVE_HMAC_DATOS=$(base64_32)
EOF

dc() { docker compose -p "$PROYECTO" -f "$COMPOSE" --env-file "$ENV_PRUEBA" "$@"; }
limpiar() {
  dc down -v --remove-orphans > /dev/null 2>&1 || true
  rm -rf "$TEMPORAL"
}
trap limpiar EXIT INT TERM

fallas=0
ok() { printf 'OK    %s\n' "$*"; }
falla() {
  printf 'FALLA %s\n' "$*"
  fallas=$((fallas + 1))
}

esperar_sana() {
  servicio="$1"
  limite=$(($(date +%s) + ${2:-120}))
  while [ "$(date +%s)" -lt "$limite" ]; do
    id="$(dc ps -q "$servicio")"
    if [ -n "$id" ] && [ "$(docker inspect -f '{{.State.Health.Status}}' "$id" 2> /dev/null)" = "healthy" ]; then
      return 0
    fi
    sleep 2
  done
  return 1
}

sql_principal() { dc exec -T postgres psql -X -U licencias -d licencias -tAc "$1"; }
sql_replica() { dc exec -T postgres-replica psql -X -U licencias -d licencias -tAc "$1"; }

printf '== Réplica de lectura (021) ==\n'
dc up -d postgres
if esperar_sana postgres 90; then ok 'la principal está sana'; else
  falla 'la principal no quedó sana'
  exit 1
fi

if ENV_ARCHIVO="$ENV_PRUEBA" COMPOSE_PROJECT_NAME="$PROYECTO" sh "$CARPETA/preparar-replica.sh" > "$TEMPORAL/preparar.log" 2>&1; then
  ok 'preparar-replica.sh prepara la principal'
else
  falla 'preparar-replica.sh falló'
  sed 's/^/      /' "$TEMPORAL/preparar.log"
fi

dc up -d --no-deps postgres-replica
if esperar_sana postgres-replica 180; then ok '1. la réplica queda sana'; else
  falla '1. la réplica no quedó sana'
  dc logs --no-color postgres-replica | tail -n 30 | sed 's/^/      /'
fi

if [ "$(sql_replica 'SELECT pg_is_in_recovery()')" = "t" ]; then ok '1. la réplica está en modo recuperación'; else
  falla '1. la réplica no está en modo recuperación'
fi

estado="$(sql_principal "SELECT state FROM pg_stat_replication WHERE usename = 'replicador'")"
if [ "$estado" = "streaming" ]; then ok '2. la principal la ve en streaming'; else
  falla "2. pg_stat_replication dice '$estado' (se esperaba streaming)"
fi

marca="$(hex 8)"
sql_principal "CREATE TABLE IF NOT EXISTS public.prueba_replica (marca text); INSERT INTO public.prueba_replica VALUES ('$marca')" > /dev/null
inicio="$(date +%s)"
visto=""
while [ $(($(date +%s) - inicio)) -lt 5 ]; do
  visto="$(sql_replica "SELECT count(*) FROM public.prueba_replica WHERE marca = '$marca'" 2> /dev/null || true)"
  [ "$visto" = "1" ] && break
  sleep 0.5
done
if [ "$visto" = "1" ]; then ok '3. la fila escrita en la principal aparece en la réplica en menos de 5 s'; else
  falla '3. la fila no apareció en la réplica en 5 s'
fi

if sql_replica "INSERT INTO public.prueba_replica VALUES ('no')" > /dev/null 2>&1; then
  falla '4. la réplica aceptó una escritura'
else
  ok '4. la réplica rechaza escrituras'
fi

if ENV_ARCHIVO="$ENV_PRUEBA" COMPOSE_PROJECT_NAME="$PROYECTO" sh "$CARPETA/preparar-replica.sh" > /dev/null 2>&1 &&
  [ "$(grep -c '^REPLICA_CLAVE=' "$ENV_PRUEBA")" -eq 1 ]; then
  ok '5. preparar-replica.sh es idempotente (una sola REPLICA_CLAVE)'
else
  falla '5. la segunda corrida de preparar-replica.sh falló o duplicó la clave'
fi

limite_wal="$(sql_principal 'SHOW max_slot_wal_keep_size')"
if [ "$limite_wal" = "1GB" ]; then ok '6. la ranura retiene como máximo 1 GB de WAL'; else
  falla "6. max_slot_wal_keep_size = '$limite_wal' (se esperaba 1GB)"
fi

printf '\n'
if [ "$fallas" -gt 0 ]; then
  printf '%s comprobación(es) fallaron\n' "$fallas"
  exit 1
fi
printf 'Todo en verde\n'
