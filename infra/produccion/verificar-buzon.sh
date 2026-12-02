#!/usr/bin/env sh
# Comprobación del buzón de demostración (019, specs/019-buzon-demostracion/contracts/produccion-buzon.md).
#   sh infra/produccion/verificar-buzon.sh       nivel estático: compose y Caddyfile válidos, con y sin
#                                                el perfil "demostracion", y solo Caddy publica puertos
#                                                (lo corre el CI).
#   sh infra/produccion/verificar-buzon.sh --levantar
#                                                además construye las imágenes de producción, levanta el
#                                                compose en local (DOMINIO=localhost, puertos 18080 y
#                                                18443) con el buzón encendido y comprueba el acceso
#                                                (401/200), las cabeceras, los puertos, el aviso de la
#                                                API, que un código llegue al buzón y qué pasa con el
#                                                buzón apagado. Al terminar baja todo (down -v).
#   ... --levantar --dejar                       no baja nada e imprime la dirección y las credenciales
#                                                de PRUEBA (ficticias, solo de esta corrida).
# Usa un .env de PRUEBA con valores ficticios aleatorios en un directorio temporal que se borra al
# salir. Nunca lee el .env del servidor ni infra/.env, y nunca imprime los valores.
# Sale con 1 si alguna comprobación falla.
set -eu

LEVANTAR=0
DEJAR=0
for argumento in "$@"; do
  case "$argumento" in
    --levantar) LEVANTAR=1 ;;
    --dejar) DEJAR=1 ;;
    *)
      printf 'Uso: %s [--levantar [--dejar]]\n' "$0" >&2
      exit 2
      ;;
  esac
done

CARPETA="$(cd "$(dirname "$0")" && pwd)"
COMPOSE="$CARPETA/docker-compose.yml"
CADDYFILE="$CARPETA/Caddyfile"
IMAGEN_CADDY="caddy:2.8-alpine"
PROYECTO="licencias-verificacion"

RAIZ="$(cd "$CARPETA/../.." && pwd)"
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
      // `compose config` vuelve a escapar cada "$" como "$$"; el contenedor recibe el valor real.
      const valor = String(servicios[servicio]?.environment?.[variable] ?? "");
      process.stdout.write(valor.replaceAll("$$", "$"));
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

if [ "$LEVANTAR" = 1 ]; then
  printf '== Producción levantada en local ==\n'
  PUERTO="${PUERTO_HTTPS_PRUEBA:-18443}"
  BASE="https://localhost:$PUERTO"
  # Las mismas cabeceras que el Caddyfile pone hoy (contrato de la 007) y las del buzón (019).
  CSP_PORTAL="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
  CSP_DOCS="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
  CSP_BUZON="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-src 'self'; media-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'"

  bajar() {
    if [ "$DEJAR" = 1 ]; then
      cp "$ENV_CON" "$RAIZ/.verificacion-buzon.env"
      printf '\nSigue levantado: %s/buzon/ con el usuario %s y la clave %s (de PRUEBA).\n' \
        "$BASE" "$BUZON_USUARIO_PRUEBA" "$BUZON_CLAVE_PRUEBA"
      printf 'El .env de prueba quedó en .verificacion-buzon.env (ignorado por git). Para bajarlo:\n'
      printf '  docker compose -p %s -f infra/produccion/docker-compose.yml --env-file .verificacion-buzon.env --profile demostracion --profile migrar down -v && rm .verificacion-buzon.env\n' "$PROYECTO"
    else
      # Un --profile explícito reemplaza a COMPOSE_PROFILES: se nombran los dos perfiles.
      dc_con --profile demostracion --profile migrar down -v --remove-orphans > /dev/null 2>&1 || true
    fi
  }

  printf 'Construyendo las imágenes de producción (puede tardar)...\n'
  docker build -q -f "$RAIZ/apps/api/Dockerfile" --target final -t "$PROYECTO-api:local" "$RAIZ" > /dev/null
  docker build -q -f "$RAIZ/apps/web/Dockerfile" --target produccion --build-arg DOCS_API=false \
    -t "$PROYECTO-portal:local" "$RAIZ" > /dev/null
  ok 'imágenes de la API y del portal construidas'

  dc_con --profile demostracion --profile migrar down -v --remove-orphans > /dev/null 2>&1 || true
  if dc_con up -d postgres redis pgbouncer > /dev/null 2>&1 &&
    dc_con --profile migrar run --rm migrar > "$TEMPORAL/salida" 2>&1; then
    ok 'migraciones aplicadas'
  else
    falla 'no se pudieron aplicar las migraciones'
    sed 's/^/      /' "$TEMPORAL/salida" | tail -n 20
  fi
  dc_con up -d > /dev/null 2>&1 || true

  sano=0
  intento=0
  while [ "$intento" -lt 60 ]; do
    if curl -ksf --max-time 3 "$BASE/api/v1/salud" > /dev/null 2>&1; then
      sano=1
      break
    fi
    intento=$((intento + 1))
    sleep 3
  done
  if [ "$sano" = 1 ]; then ok 'el sistema responde en /api/v1/salud'; else
    falla 'el sistema no respondió en 3 minutos'
    dc_con ps > "$TEMPORAL/salida" 2>&1 || true
    sed 's/^/      /' "$TEMPORAL/salida"
  fi

  estado() { curl -ks -o /dev/null -w '%{http_code}' "$@"; }
  cabeceras() { curl -ks -o /dev/null -D - "$@" | tr -d '\r'; }
  cabecera() {
    # cabecera <nombre> <archivo>: el valor de la cabecera (el nombre sin distinguir mayúsculas).
    awk -v nombre="$1" 'tolower($0) ~ "^" tolower(nombre) ":" { sub(/^[^:]*:[ ]*/, ""); print; exit }' "$2"
  }
  esperar_igual() {
    # esperar_igual <descripción> <obtenido> <esperado>
    if [ "$2" = "$3" ]; then ok "$1"; else falla "$1 (obtenido: '$2')"; fi
  }
  CREDENCIALES="$BUZON_USUARIO_PRUEBA:$BUZON_CLAVE_PRUEBA"

  # ---- Acceso al buzón (FR-010, SC-003) ----
  esperar_igual '/buzon/ sin credenciales responde 401' "$(estado "$BASE/buzon/")" 401
  cabeceras "$BASE/buzon/" > "$TEMPORAL/h-401"
  case "$(cabecera WWW-Authenticate "$TEMPORAL/h-401")" in
    Basic*) ok '/buzon/ pide usuario y clave (WWW-Authenticate: Basic)' ;;
    *) falla '/buzon/ debe responder WWW-Authenticate: Basic' ;;
  esac
  esperar_igual '/buzon/ con credenciales equivocadas responde 401' \
    "$(estado -u "$BUZON_USUARIO_PRUEBA:otra-clave" "$BASE/buzon/")" 401
  esperar_igual '/buzon (sin barra) sin credenciales responde 401' "$(estado "$BASE/buzon")" 401
  esperar_igual '/buzon/api/v1/messages sin credenciales responde 401' \
    "$(estado "$BASE/buzon/api/v1/messages")" 401
  esperar_igual '/buzon/ con las credenciales correctas responde 200' \
    "$(estado -u "$CREDENCIALES" "$BASE/buzon/")" 200

  # ---- Cabeceras del buzón (FR-011) ----
  cabeceras -u "$CREDENCIALES" "$BASE/buzon/" > "$TEMPORAL/h-buzon"
  esperar_igual '/buzon/ lleva su propia CSP' "$(cabecera Content-Security-Policy "$TEMPORAL/h-buzon")" "$CSP_BUZON"
  esperar_igual '/buzon/ lleva una sola CSP' "$(grep -ci '^content-security-policy:' "$TEMPORAL/h-buzon")" 1
  esperar_igual '/buzon/ lleva X-Frame-Options SAMEORIGIN' "$(cabecera X-Frame-Options "$TEMPORAL/h-buzon")" SAMEORIGIN
  esperar_igual '/buzon/ lleva una sola X-Frame-Options' "$(grep -ci '^x-frame-options:' "$TEMPORAL/h-buzon")" 1
  esperar_igual '/buzon/ lleva X-Robots-Tag noindex' "$(cabecera X-Robots-Tag "$TEMPORAL/h-buzon")" 'noindex, nofollow'
  esperar_igual '/buzon/ lleva Cache-Control no-store' "$(cabecera Cache-Control "$TEMPORAL/h-buzon")" no-store
  esperar_igual '/buzon/ no lleva Cross-Origin-Embedder-Policy' "$(cabecera Cross-Origin-Embedder-Policy "$TEMPORAL/h-buzon")" ''
  esperar_igual '/buzon/ conserva HSTS' "$(cabecera Strict-Transport-Security "$TEMPORAL/h-buzon")" 'max-age=31536000'
  esperar_igual '/buzon/ conserva Referrer-Policy' "$(cabecera Referrer-Policy "$TEMPORAL/h-buzon")" no-referrer

  # ---- El resto del sitio conserva sus cabeceras (FR-012, SC-006) ----
  cabeceras "$BASE/" > "$TEMPORAL/h-portal"
  esperar_igual 'el portal conserva su CSP estricta' "$(cabecera Content-Security-Policy "$TEMPORAL/h-portal")" "$CSP_PORTAL"
  esperar_igual 'el portal conserva X-Frame-Options DENY' "$(cabecera X-Frame-Options "$TEMPORAL/h-portal")" DENY
  esperar_igual 'el portal conserva Cross-Origin-Embedder-Policy' "$(cabecera Cross-Origin-Embedder-Policy "$TEMPORAL/h-portal")" require-corp
  esperar_igual 'el portal no lleva X-Robots-Tag' "$(cabecera X-Robots-Tag "$TEMPORAL/h-portal")" ''
  for par in 'Strict-Transport-Security|max-age=31536000' 'X-Content-Type-Options|nosniff'     'Referrer-Policy|no-referrer'     'Permissions-Policy|camera=(), microphone=(), geolocation=(), payment=(), usb=()'     'Cross-Origin-Opener-Policy|same-origin' 'Cross-Origin-Resource-Policy|same-origin'     'Server|' 'X-Powered-By|'; do
    nombre="${par%%|*}"
    esperar_igual "el portal conserva $nombre" "$(cabecera "$nombre" "$TEMPORAL/h-portal")" "${par#*|}"
  done
  cabeceras "$BASE/api/v1/salud" > "$TEMPORAL/h-api"
  esperar_igual 'la API conserva la CSP estricta' "$(cabecera Content-Security-Policy "$TEMPORAL/h-api")" "$CSP_PORTAL"
  esperar_igual 'la documentación (DOCS_API=true) responde 200' "$(estado "$BASE/api/docs/")" 200
  cabeceras "$BASE/api/docs/" > "$TEMPORAL/h-docs"
  esperar_igual 'la documentación conserva su CSP' "$(cabecera Content-Security-Policy "$TEMPORAL/h-docs")" "$CSP_DOCS"

  # ---- Puertos publicados (FR-007, SC-004) ----
  docker ps --filter "label=com.docker.compose.project=$PROYECTO" \
    --format '{{.Label "com.docker.compose.service"}} {{.Ports}}' > "$TEMPORAL/puertos"
  publicados="$(awk '/->/ { print $1 }' "$TEMPORAL/puertos" | sort -u | tr '\n' ' ' | sed 's/ $//')"
  esperar_igual 'solo caddy publica puertos con el buzón encendido' "$publicados" caddy
  if grep -q '^mailpit ' "$TEMPORAL/puertos"; then ok 'mailpit está encendido'; else falla 'mailpit no está encendido'; fi

  # ---- Aviso de la API (FR-005) ----
  for replica in api-a api-b; do
    veces="$(dc_con logs "$replica" 2> /dev/null | grep -c 'buzón de demostración activo: los códigos no se envían por SMS' || true)"
    esperar_igual "$replica escribe el aviso del buzón una sola vez" "$veces" 1
  done

  # ---- Un código llega al buzón (historia 2) ----
  # Datos FICTICIOS de prueba: la bodega (LIC-09) sin RUC, en el modo de demostración de la
  # identificación.
  SOLICITUD='{"proposito":"PRESENTAR","codigoReceta":"LIC-09","tipoPersona":"NATURAL","tipoDocumento":"DNI","numeroDocumento":"40000003","fechaEmision":"2021-03-20","celular":"987000003"}'
  pedir_codigo() {
    curl -ks -o "$TEMPORAL/respuesta" -w '%{http_code}' -H 'Content-Type: application/json' \
      -d "$SOLICITUD" "$BASE/api/v1/identidad/verificar"
  }
  codigo_pedido="$(pedir_codigo)"
  esperar_igual 'pedir un código para presentar responde 200' "$codigo_pedido" 200
  if [ "$codigo_pedido" != 200 ]; then
    # Solo el título y el detalle del problema (RFC 9457); nunca los datos enviados.
    node -e 'const r=JSON.parse(require("fs").readFileSync(0,"utf8"));console.log("      "+r.title+": "+(r.detail??""))' < "$TEMPORAL/respuesta" || true
  fi
  mensajes=0
  intento=0
  while [ "$intento" -lt 10 ]; do
    mensajes="$(curl -ks -u "$CREDENCIALES" "$BASE/buzon/api/v1/messages" |
      node -e 'let t="";process.stdin.on("data",(d)=>{t+=d}).on("end",()=>{try{console.log(JSON.parse(t).total??0)}catch{console.log(0)}})')"
    [ "$mensajes" -gt 0 ] && break
    intento=$((intento + 1))
    sleep 1
  done
  if [ "$mensajes" -gt 0 ]; then ok 'el código llegó al buzón'; else falla 'el código no llegó al buzón'; fi

  # ---- Buzón apagado (FR-013 y caso límite) ----
  dc_con stop mailpit > /dev/null 2>&1
  esperar_igual 'buzón apagado: /buzon/ sin credenciales sigue en 401' "$(estado "$BASE/buzon/")" 401
  esperar_igual 'buzón apagado: con credenciales responde 502' "$(estado -u "$CREDENCIALES" "$BASE/buzon/")" 502
  curl -ks -u "$CREDENCIALES" "$BASE/buzon/" > "$TEMPORAL/cuerpo-502"
  esperar_igual 'buzón apagado: el 502 no tiene cuerpo' "$(wc -c < "$TEMPORAL/cuerpo-502" | tr -d ' ')" 0
  esperar_igual 'buzón apagado: el portal sigue respondiendo' "$(estado "$BASE/")" 200
  codigo_apagado="$(pedir_codigo)"
  case "$codigo_apagado" in
    200) falla 'buzón apagado: pedir un código no debe responder 200' ;;
    *) ok "buzón apagado: pedir un código falla ($codigo_apagado)" ;;
  esac
  if grep -qiE 'mailpit|smtp|ECONNREFUSED|ENOTFOUND|stack|987000003|40000003' "$TEMPORAL/respuesta"; then
    falla 'buzón apagado: la respuesta muestra datos internos o personales'
  else
    ok 'buzón apagado: la respuesta no muestra datos internos ni personales'
  fi
  if dc_con logs api-a api-b 2> /dev/null | grep -qE '987000003|40000003'; then
    falla 'el registro de la API muestra datos personales'
  else
    ok 'el registro de la API no muestra el celular ni el documento'
  fi
  dc_con start mailpit > /dev/null 2>&1 || true

  bajar
fi

if [ "$fallas" -gt 0 ]; then
  printf '\n%s comprobación(es) fallaron\n' "$fallas"
  exit 1
fi
printf '\nTodo en verde\n'
