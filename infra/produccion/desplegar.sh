#!/usr/bin/env sh
# Despliegue sin cortes con vuelta atrás (007, research §R-06; contracts/produccion.md).
#   ./desplegar.sh sha-abc1234
# Pasos: guarda la versión actual, baja las imágenes nuevas, asegura arriba y sanos los servicios de
# base (postgres, pgbouncer y redis), aplica las migraciones con la conexión directa, actualiza api-a
# y luego api-b esperando a que cada una esté sana (Caddy deja de enviar tráfico a la que se
# reinicia), actualiza Caddy y hace la prueba de humo. Si la prueba falla, vuelve a la versión
# anterior.
# 020 (specs/020-cierre-sprint3/research.md R-01 a R-04): en un servidor vacío las réplicas, que se
# levantan con --no-deps, no encendían pgbouncer ni redis. Ahora los servicios de base se levantan
# antes, con sus dependencias (en los despliegues siguientes `up -d` no reinicia lo que ya corre
# igual). Sin versión anterior (primer despliegue) el registro lo dice y no hay vuelta atrás.
# 019: si COMPOSE_PROFILES del .env incluye "demostracion", levanta antes el buzón de demostración
# (mailpit); si no, no lo crea ni lo para.
# 021: después de las migraciones prepara y levanta la réplica de lectura (preparar-replica.sh); si
# falla, solo avisa: la API lee de la base principal.
# Códigos: 0 versión nueva sana · 1 humo falló y se volvió atrás · 2 fallaron las migraciones (no se
# tocó nada) · 3 falló también la vuelta atrás, o no había versión anterior (hay que revisar a mano)
# · 4 un servicio de base no quedó sano (no se aplicaron migraciones ni se tocó ninguna réplica).
# Nunca imprime secretos ni datos personales.
set -eu

CARPETA="$(cd "$(dirname "$0")" && pwd)"
cd "$CARPETA"
NUEVA="${1:?Uso: ./desplegar.sh <version>}"
ENV_ARCHIVO="${ENV_ARCHIVO:-.env}"
PROYECTO="${COMPOSE_PROJECT_NAME:-licencias}"
URL_SALUD="${URL_SALUD:-}"
ESPERA_SANA_S="${ESPERA_SANA_S:-120}"

registrar() { printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"; }

dc() { docker compose -p "$PROYECTO" --env-file "$ENV_ARCHIVO" "$@"; }

leer_variable() { sed -n "s/^$1=//p" "$ENV_ARCHIVO" | tail -n 1; }

# 019 (research R-07): el buzón de demostración vive en el perfil "demostracion".
perfil_demostracion() {
  case ",$(leer_variable COMPOSE_PROFILES | tr -d "\"' ")," in
    *,demostracion,*) return 0 ;;
    *) return 1 ;;
  esac
}

fijar_version() {
  if grep -q '^VERSION=' "$ENV_ARCHIVO"; then
    sed -i "s/^VERSION=.*/VERSION=$1/" "$ENV_ARCHIVO"
  else
    printf 'VERSION=%s\n' "$1" >> "$ENV_ARCHIVO"
  fi
}

esperar_sana() {
  servicio="$1"
  limite=$(( $(date +%s) + ESPERA_SANA_S ))
  while [ "$(date +%s)" -lt "$limite" ]; do
    id="$(dc ps -q "$servicio")"
    if [ -n "$id" ] && [ "$(docker inspect -f '{{.State.Health.Status}}' "$id" 2>/dev/null)" = "healthy" ]; then
      return 0
    fi
    sleep 2
  done
  return 1
}

# 020 (research R-02): postgres, pgbouncer y redis arriba y sanos antes de migrar y de las réplicas.
# Va después de fijar_version porque el compose exige VERSION para leerse.
asegurar_base() {
  registrar "asegurando los servicios de base (postgres, pgbouncer, redis)"
  dc up -d postgres pgbouncer redis
  for servicio in postgres pgbouncer redis; do
    if ! esperar_sana "$servicio"; then
      registrar "ERROR: $servicio no quedó sano; no se aplicaron migraciones ni se tocó ninguna réplica"
      return 1
    fi
  done
  registrar "servicios de base sanos"
}

# 021 (research R-04 y R-05): réplica de lectura de PostgreSQL para los reportes. No es crítica: si
# no se puede preparar o no queda sana, el despliegue sigue y la API lee de la base principal.
preparar_replica() {
  if ! ENV_ARCHIVO="$ENV_ARCHIVO" COMPOSE_PROJECT_NAME="$PROYECTO" sh "$CARPETA/preparar-replica.sh"; then
    registrar "AVISO: no se pudo preparar la réplica de lectura; los reportes leen de la base principal"
    return 0
  fi
  registrar "levantando la réplica de lectura"
  dc up -d --no-deps postgres-replica
  if esperar_sana postgres-replica; then
    registrar "réplica de lectura sana"
  else
    registrar "AVISO: la réplica de lectura no quedó sana; los reportes leen de la base principal"
  fi
}

actualizar() {
  if perfil_demostracion; then
    registrar "levantando el buzón de demostración"
    dc --profile demostracion up -d --no-deps mailpit
    esperar_sana mailpit || return 1
  fi
  for servicio in api-a api-b; do
    registrar "actualizando $servicio"
    dc up -d --no-deps "$servicio"
    esperar_sana "$servicio" || return 1
    registrar "$servicio sana"
  done
  dc up -d --no-deps caddy
  esperar_sana caddy
}

humo() {
  dominio="$(leer_variable DOMINIO)"
  url="${URL_SALUD:-https://$dominio/api/v1/salud}"
  intento=1
  while [ "$intento" -le 10 ]; do
    if curl -fsS --max-time 5 ${CURL_INSEGURO:+-k} "$url" > /dev/null 2>&1; then
      return 0
    fi
    intento=$((intento + 1))
    sleep 3
  done
  return 1
}

ANTERIOR="$(leer_variable VERSION)"
printf '%s\n' "$ANTERIOR" > .version-anterior
if [ -z "$ANTERIOR" ]; then
  registrar "primer despliegue: no hay versión anterior; si la versión nueva falla no habrá vuelta atrás"
  registrar "nueva: $NUEVA"
else
  registrar "versión actual: $ANTERIOR; nueva: $NUEVA"
fi

fijar_version "$NUEVA"
if [ "${SIN_PULL:-}" != "1" ]; then
  dc pull api-a api-b caddy
fi

if ! asegurar_base; then
  fijar_version "$ANTERIOR"
  exit 4
fi

registrar "aplicando migraciones"
if ! dc --profile migrar run --rm migrar; then
  fijar_version "$ANTERIOR"
  registrar "ERROR: fallaron las migraciones; no se tocó ninguna réplica"
  exit 2
fi

preparar_replica

if actualizar && humo; then
  registrar "OK: $NUEVA desplegada y sana"
  exit 0
fi

if [ -z "$ANTERIOR" ]; then
  registrar "ERROR: la versión $NUEVA no pasó la prueba de humo"
  registrar "ERROR: primer despliegue: no hay versión anterior a la cual volver; revise 'docker compose ps' y los registros"
  exit 3
fi
registrar "ERROR: la versión $NUEVA no pasó la prueba de humo; volviendo a $ANTERIOR"
fijar_version "$ANTERIOR"
if actualizar && humo; then
  registrar "vuelta atrás completa: $ANTERIOR sana"
  exit 1
fi
registrar "ERROR: también falló la vuelta atrás; revise 'docker compose ps' y los registros"
exit 3
