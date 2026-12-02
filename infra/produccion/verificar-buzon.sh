#!/usr/bin/env sh
# Comprobación del buzón de demostración (019, specs/019-buzon-demostracion/contracts/produccion-buzon.md).
#   sh infra/produccion/verificar-buzon.sh       nivel estático: compose y Caddyfile válidos, con y sin
#                                                el perfil "demostracion", y solo Caddy publica puertos
#                                                (lo corre el CI).
# Usa un .env de PRUEBA con valores ficticios aleatorios en un directorio temporal que se borra al
# salir. Nunca lee el .env del servidor ni infra/.env, y nunca imprime los valores.
# Sale con 1 si alguna comprobación falla.
set -eu

CARPETA="$(cd "$(dirname "$0")" && pwd)"
COMPOSE="$CARPETA/docker-compose.yml"
CADDYFILE="$CARPETA/Caddyfile"
IMAGEN_CADDY="caddy:2.8-alpine"
PROYECTO="licencias-verificacion"

TEMPORAL="$(mktemp -d)"
trap 'rm -rf "$TEMPORAL"' EXIT INT TERM

fallas=0
ok() { printf 'OK    %s\n' "$*"; }
falla() {
  printf 'FALLA %s\n' "$*"
  fallas=$((fallas + 1))
}
comprobar() {
  # comprobar "<descripción>" <orden...>: OK si la orden sale con 0.
  descripcion="$1"
  shift
  if "$@" > "$TEMPORAL/salida" 2>&1; then ok "$descripcion"; else
    falla "$descripcion"
    sed 's/^/      /' "$TEMPORAL/salida" | head -n 20
  fi
}

hex() { head -c "$1" /dev/urandom | od -An -tx1 | tr -d ' \n'; }
base64_32() { head -c 32 /dev/urandom | base64 | tr -d '\n'; }

# ---- .env de prueba (valores ficticios) ----
ENV_SIN="$TEMPORAL/sin-buzon.env"
ENV_CON="$TEMPORAL/con-buzon.env"
cat > "$ENV_SIN" <<EOF
DOMINIO=localhost
IMAGEN_API=$PROYECTO-api
IMAGEN_PORTAL=$PROYECTO-portal
VERSION=local
POSTGRES_USER=licencias
POSTGRES_PASSWORD=$(hex 24)
POSTGRES_DB=licencias
JWT_SECRETO=$(hex 48)
CLAVE_CIFRADO_DATOS=$(base64_32)
CLAVE_HMAC_DATOS=$(base64_32)
PUERTO_HTTP=${PUERTO_HTTP_PRUEBA:-18080}
PUERTO_HTTPS=${PUERTO_HTTPS_PRUEBA:-18443}
EOF
cp "$ENV_SIN" "$ENV_CON"
BUZON_USUARIO_PRUEBA="prueba-$(hex 4)"
BUZON_CLAVE_PRUEBA="$(hex 24)"
BUZON_HASH_PRUEBA="$(docker run --rm "$IMAGEN_CADDY" caddy hash-password --plaintext "$BUZON_CLAVE_PRUEBA")"
cat >> "$ENV_CON" <<EOF
COMPOSE_PROFILES=demostracion
ENVIO_OTP=buzon
ENVIO_AVISOS=buzon
BUZON_DEMOSTRACION=si
BUZON_USUARIO=$BUZON_USUARIO_PRUEBA
BUZON_CLAVE_HASH='$BUZON_HASH_PRUEBA'
IDENTIFICACION_MODO=demostracion
DOCS_API=true
EOF

dc_con() { docker compose -p "$PROYECTO" -f "$COMPOSE" --env-file "$ENV_CON" "$@"; }
dc_sin() { docker compose -p "$PROYECTO" -f "$COMPOSE" --env-file "$ENV_SIN" "$@"; }

# Lee del compose resuelto (JSON por la entrada) lo que se pide en $1 con un poco de Node.
leer_json() {
  node -e '
    const datos = JSON.parse(require("fs").readFileSync(0, "utf8"));
    const servicios = datos.services ?? {};
    const pedido = process.argv[1];
    if (pedido === "servicios") console.log(Object.keys(servicios).sort().join(" "));
    if (pedido === "con-puertos") {
      console.log(Object.entries(servicios)
        .filter(([, s]) => (s.ports ?? []).length > 0).map(([n]) => n).sort().join(" "));
    }
    if (pedido.startsWith("entorno:")) {
      const [, servicio, variable] = pedido.split(":");
      process.stdout.write(String(servicios[servicio]?.environment?.[variable] ?? ""));
    }
  ' "$1"
}

printf '== Compose de producción ==\n'
comprobar 'compose válido sin el perfil demostracion' dc_sin config -q
comprobar 'compose válido con el perfil demostracion' dc_con config -q

dc_sin config --format json > "$TEMPORAL/sin.json"
dc_con config --format json > "$TEMPORAL/con.json"

servicios_sin="$(leer_json servicios < "$TEMPORAL/sin.json")"
servicios_con="$(leer_json servicios < "$TEMPORAL/con.json")"
case " $servicios_sin " in
  *" mailpit "*) falla "sin el perfil no debe existir mailpit (servicios: $servicios_sin)" ;;
  *) ok 'sin el perfil no se levanta mailpit' ;;
esac
case " $servicios_con " in
  *" mailpit "*) ok 'con el perfil existe mailpit' ;;
  *) falla "con el perfil debe existir mailpit (servicios: $servicios_con)" ;;
esac

for caso in sin con; do
  publicados="$(leer_json con-puertos < "$TEMPORAL/$caso.json")"
  if [ "$publicados" = "caddy" ]; then ok "$caso el perfil, solo caddy publica puertos"; else
    falla "$caso el perfil, publican puertos: '$publicados' (solo debe ser caddy)"
  fi
done

hash_por_defecto="$(leer_json entorno:caddy:BUZON_CLAVE_HASH < "$TEMPORAL/sin.json")"
case "$hash_por_defecto" in
  '$2a$'* | '$2b$'* | '$2y$'*) ok 'sin .env del buzón, caddy recibe un hash bcrypt por defecto' ;;
  *) falla 'sin .env del buzón, caddy debe recibir un hash bcrypt por defecto' ;;
esac
hash_con="$(leer_json entorno:caddy:BUZON_CLAVE_HASH < "$TEMPORAL/con.json")"
if [ "$hash_con" = "$BUZON_HASH_PRUEBA" ]; then ok 'el hash del .env llega intacto a caddy (sin interpolar los $)'; else
  falla 'el hash del .env no llega intacto a caddy (¿faltan las comillas simples?)'
fi

printf '== Caddyfile ==\n'
validar_caddy() {
  # $1 = JSON del compose resuelto. El Caddyfile entra por la entrada estándar (sin montar rutas).
  usuario="$(leer_json entorno:caddy:BUZON_USUARIO < "$1")"
  hash="$(leer_json entorno:caddy:BUZON_CLAVE_HASH < "$1")"
  docker run --rm -i -e DOMINIO=localhost -e "BUZON_USUARIO=$usuario" -e "BUZON_CLAVE_HASH=$hash" \
    "$IMAGEN_CADDY" sh -c 'cat > /tmp/Caddyfile && caddy validate --config /tmp/Caddyfile --adapter caddyfile' \
    < "$CADDYFILE"
}
comprobar 'caddy validate sin las credenciales del buzón (valores por defecto)' validar_caddy "$TEMPORAL/sin.json"
comprobar 'caddy validate con las credenciales del buzón' validar_caddy "$TEMPORAL/con.json"

if [ "$fallas" -gt 0 ]; then
  printf '\n%s comprobación(es) fallaron\n' "$fallas"
  exit 1
fi
printf '\nTodo en verde\n'
