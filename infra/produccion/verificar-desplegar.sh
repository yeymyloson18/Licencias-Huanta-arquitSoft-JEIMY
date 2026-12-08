#!/usr/bin/env sh
# Comprobación de desplegar.sh (020, specs/020-cierre-sprint3/contracts/desplegar.md).
#   sh infra/produccion/verificar-desplegar.sh
# Ejecuta el desplegar.sh real con dobles de prueba de docker, curl y sleep (sin Docker ni red) y
# comprueba 7 casos: primer despliegue y despliegue siguiente sanos, servicio de base enfermo (sale
# con 4), primer despliegue y despliegue siguiente con la prueba de humo fallida (3 y 1) y el buzón
# de demostración con y sin su perfil y la réplica de lectura de la 021 (orden, réplica enferma y clave
# generada sin mostrarse). Mira el orden de las llamadas a docker compose, los códigos
# de salida, los mensajes y la VERSION que queda en el .env.
# Usa un .env de PRUEBA con valores ficticios en un directorio temporal que se borra al salir. Nunca
# lee el .env del servidor ni infra/.env, y nunca imprime los valores. Lo corre el CI (job
# infra-produccion). Sale con 1 si alguna comprobación falla.
set -eu

CARPETA="$(cd "$(dirname "$0")" && pwd)"
DESPLEGAR="$CARPETA/desplegar.sh"
TEMPORAL="$(mktemp -d)"
BIN="$TEMPORAL/bin"
mkdir -p "$BIN"

# desplegar.sh escribe .version-anterior en su carpeta: se guarda el que hubiera y se restaura.
VERSION_ANTERIOR_ARCHIVO="$CARPETA/.version-anterior"
if [ -f "$VERSION_ANTERIOR_ARCHIVO" ]; then
  cp "$VERSION_ANTERIOR_ARCHIVO" "$TEMPORAL/version-anterior.guardada"
fi
limpiar() {
  if [ -f "$TEMPORAL/version-anterior.guardada" ]; then
    cp "$TEMPORAL/version-anterior.guardada" "$VERSION_ANTERIOR_ARCHIVO"
  else
    rm -f "$VERSION_ANTERIOR_ARCHIVO"
  fi
  rm -rf "$TEMPORAL"
}
trap limpiar EXIT INT TERM

fallas=0
ok() { printf 'OK    %s\n' "$*"; }
falla() {
  printf 'FALLA %s\n' "$*"
  fallas=$((fallas + 1))
}
afirmar() {
  # afirmar "<descripción>" <orden...>: OK si la orden sale con 0.
  descripcion="$1"
  shift
  if "$@"; then ok "$descripcion"; else falla "$descripcion"; fi
}

# ---- Dobles de prueba ----
REGISTRO="$TEMPORAL/llamadas.log"

# docker: anota las órdenes de compose (salvo `ps`), responde `ps -q` con un id falso y `inspect` con
# healthy, salvo para el servicio de DOBLE_ENFERMO; `run --rm migrar` sale con DOBLE_MIGRAR y
# `exec -T postgres` (preparar-replica.sh, 021) con DOBLE_EXEC.
cat > "$BIN/docker" <<'EOF'
#!/usr/bin/env sh
if [ "$1" = "inspect" ]; then
  for ultimo in "$@"; do :; done
  if [ "${ultimo#id-}" = "${DOBLE_ENFERMO:-}" ]; then echo starting; else echo healthy; fi
  exit 0
fi
if [ "$1" = "compose" ]; then
  case " $* " in
    *" ps -q "*)
      for ultimo in "$@"; do :; done
      echo "id-$ultimo"
      exit 0
      ;;
  esac
  # Se anota sin "-p <proyecto> --env-file <archivo>" para comparar solo la orden.
  shift
  orden=""
  while [ $# -gt 0 ]; do
    case "$1" in
      -p | --env-file) shift 2 ;;
      *)
        orden="$orden $1"
        shift
        ;;
    esac
  done
  printf '%s\n' "${orden# }" >> "$DOBLE_REGISTRO"
  case "$orden" in
    *"run --rm migrar"*) exit "${DOBLE_MIGRAR:-0}" ;;
    *"exec -T postgres"*) exit "${DOBLE_EXEC:-0}" ;;
  esac
  exit 0
fi
exit 0
EOF

# curl: la prueba de humo falla mientras la VERSION del .env de prueba sea DOBLE_HUMO_FALLA.
cat > "$BIN/curl" <<'EOF'
#!/usr/bin/env sh
version="$(sed -n 's/^VERSION=//p' "$DOBLE_ENV" | tail -n 1)"
if [ -n "${DOBLE_HUMO_FALLA:-}" ] && [ "$version" = "$DOBLE_HUMO_FALLA" ]; then exit 22; fi
exit 0
EOF

# sleep: sin esperas.
printf '#!/usr/bin/env sh\nexit 0\n' > "$BIN/sleep"
chmod +x "$BIN/docker" "$BIN/curl" "$BIN/sleep"

# ---- .env de prueba (valores ficticios) y ejecución ----
ANTERIOR="sha-aaaaaaa"
NUEVA="sha-bbbbbbb"
ENV_PRUEBA="$TEMPORAL/prueba.env"
SALIDA="$TEMPORAL/salida.log"

preparar_env() {
  # preparar_env <versión anterior o vacío> <perfiles o vacío>
  cat > "$ENV_PRUEBA" <<EOF
DOMINIO=localhost
IMAGEN_API=prueba-api
IMAGEN_PORTAL=prueba-portal
POSTGRES_USER=prueba
POSTGRES_PASSWORD=prueba-ficticia
POSTGRES_DB=prueba
EOF
  if [ -n "$1" ]; then printf 'VERSION=%s\n' "$1" >> "$ENV_PRUEBA"; fi
  if [ -n "$2" ]; then printf 'COMPOSE_PROFILES=%s\n' "$2" >> "$ENV_PRUEBA"; fi
  : > "$REGISTRO"
}

codigo=0
desplegar() {
  # desplegar [VARIABLE=valor ...]: corre el desplegar.sh real con los dobles y guarda el código.
  # ESPERA_SANA_S no puede ser 1: si el segundo cambia antes del primer chequeo, la espera vence sin
  # preguntar ni una vez. Solo el caso del servicio enfermo la baja a 2.
  if env PATH="$BIN:$PATH" ENV_ARCHIVO="$ENV_PRUEBA" COMPOSE_PROJECT_NAME=prueba \
    ESPERA_SANA_S=30 SIN_PULL=1 URL_SALUD=https://localhost/api/v1/salud \
    DOBLE_REGISTRO="$REGISTRO" DOBLE_ENV="$ENV_PRUEBA" "$@" \
    sh "$DESPLEGAR" "$NUEVA" > "$SALIDA" 2>&1; then
    codigo=0
  else
    codigo=$?
  fi
}

# Número de la primera línea del registro que contiene el texto (0 si no está).
linea() {
  numero="$(grep -nF -- "$1" "$REGISTRO" | head -n 1 | cut -d: -f1)"
  printf '%s' "${numero:-0}"
}
veces() { grep -cF -- "$1" "$REGISTRO" || true; }
dice() { grep -qF -- "$1" "$SALIDA"; }
version_final() { sed -n 's/^VERSION=//p' "$ENV_PRUEBA" | tail -n 1; }

BASE='up -d postgres pgbouncer redis'
MIGRAR='--profile migrar run --rm migrar'
API_A='up -d --no-deps api-a'
API_B='up -d --no-deps api-b'
CADDY='up -d --no-deps caddy'
BUZON='--profile demostracion up -d --no-deps mailpit'
PRIMER='primer despliegue: no hay versión anterior'

orden_completo() {
  # base (sin --no-deps) < migraciones < api-a < api-b < caddy
  b="$(linea "$BASE")"
  m="$(linea "$MIGRAR")"
  a="$(linea "$API_A")"
  r="$(linea "$API_B")"
  c="$(linea "$CADDY")"
  [ "$b" -gt 0 ] && [ "$b" -lt "$m" ] && [ "$m" -lt "$a" ] && [ "$a" -lt "$r" ] && [ "$r" -lt "$c" ] &&
    ! grep -F -- "$BASE" "$REGISTRO" | grep -qF -- '--no-deps'
}
replicas_sin_dependencias() {
  # Toda orden que nombra una réplica o caddy lleva --no-deps.
  ! grep -E '(^| )(api-a|api-b|caddy)( |$)' "$REGISTRO" | grep -vqF -- '--no-deps'
}
mostrar_si_falla() {
  if [ "$fallas" -gt "$1" ]; then
    printf '      salida de desplegar.sh (código %s):\n' "$codigo"
    sed 's/^/        /' "$SALIDA" | head -n 20
    printf '      órdenes de docker compose:\n'
    sed 's/^/        /' "$REGISTRO" | head -n 20
  fi
}

# ---- 1. Primer despliegue sano ----
printf '\n1. Primer despliegue en un servidor vacío\n'
antes=$fallas
preparar_env "" ""
desplegar
afirmar 'sale con 0' [ "$codigo" -eq 0 ]
afirmar 'asegura postgres, pgbouncer y redis (sin --no-deps) antes de las migraciones y las réplicas' orden_completo
afirmar 'las réplicas y caddy se actualizan con --no-deps' replicas_sin_dependencias
afirmar 'el registro dice que es el primer despliegue' dice "$PRIMER"
afirmar 'deja VERSION en la nueva' [ "$(version_final)" = "$NUEVA" ]
mostrar_si_falla "$antes"

# ---- 2. Despliegue siguiente sano ----
printf '\n2. Despliegue siguiente (con versión anterior)\n'
antes=$fallas
preparar_env "$ANTERIOR" ""
desplegar
afirmar 'sale con 0' [ "$codigo" -eq 0 ]
afirmar 'mismo orden: base, migraciones, api-a, api-b, caddy' orden_completo
afirmar 'las réplicas y caddy se actualizan con --no-deps' replicas_sin_dependencias
afirmar 'cada réplica se actualiza una sola vez' [ "$(veces "$API_A")" -eq 1 ] && [ "$(veces "$API_B")" -eq 1 ]
afirmar 'no dice "primer despliegue"' sh -c '! grep -qF "primer despliegue" "$1"' _ "$SALIDA"
afirmar 'registra la versión actual y la nueva' dice "versión actual: $ANTERIOR; nueva: $NUEVA"
mostrar_si_falla "$antes"

# ---- 3. Servicio de base enfermo ----
printf '\n3. Un servicio de base no queda sano\n'
antes=$fallas
preparar_env "$ANTERIOR" ""
desplegar DOBLE_ENFERMO=redis ESPERA_SANA_S=2
afirmar 'sale con 4' [ "$codigo" -eq 4 ]
afirmar 'no aplica migraciones' [ "$(veces "$MIGRAR")" -eq 0 ]
afirmar 'no toca ninguna réplica ni caddy' [ "$(veces 'api-a')" -eq 0 ] && [ "$(veces 'api-b')" -eq 0 ] && [ "$(veces 'caddy')" -eq 0 ]
afirmar 'VERSION vuelve a la anterior' [ "$(version_final)" = "$ANTERIOR" ]
afirmar 'el registro nombra el servicio enfermo' dice 'redis no quedó sano'
mostrar_si_falla "$antes"

# ---- 4. Primer despliegue con la prueba de humo fallida ----
printf '\n4. Primer despliegue con la prueba de humo fallida\n'
antes=$fallas
preparar_env "" ""
desplegar DOBLE_HUMO_FALLA="$NUEVA"
afirmar 'sale con 3' [ "$codigo" -eq 3 ]
afirmar 'dice que no hay versión anterior a la cual volver' dice 'primer despliegue: no hay versión anterior a la cual volver'
afirmar 'no intenta volver a una versión vacía (una sola ronda de réplicas)' [ "$(veces "$API_A")" -eq 1 ]
afirmar 'no escribe "volviendo a" sin versión' sh -c '! grep -qF "volviendo a" "$1"' _ "$SALIDA"
mostrar_si_falla "$antes"

# ---- 5. Despliegue siguiente con la prueba de humo fallida ----
printf '\n5. Despliegue siguiente con la prueba de humo fallida\n'
antes=$fallas
preparar_env "$ANTERIOR" ""
desplegar DOBLE_HUMO_FALLA="$NUEVA"
afirmar 'sale con 1' [ "$codigo" -eq 1 ]
afirmar 'vuelve a la versión anterior y queda sana' dice "vuelta atrás completa: $ANTERIOR sana"
afirmar 'VERSION final es la anterior' [ "$(version_final)" = "$ANTERIOR" ]
afirmar 'dos rondas de réplicas (nueva y anterior)' [ "$(veces "$API_A")" -eq 2 ]
mostrar_si_falla "$antes"

# ---- 6. Buzón de demostración (019) ----
printf '\n6. Buzón de demostración con y sin el perfil\n'
antes=$fallas
preparar_env "" "demostracion"
desplegar
buzon_antes_de_api_a() {
  z="$(linea "$BUZON")"
  [ "$z" -gt 0 ] && [ "$z" -lt "$(linea "$API_A")" ]
}
afirmar 'con COMPOSE_PROFILES=demostracion levanta mailpit antes de api-a' buzon_antes_de_api_a
afirmar 'y sale con 0' [ "$codigo" -eq 0 ]
preparar_env "$ANTERIOR" ""
desplegar
afirmar 'sin el perfil no toca mailpit' [ "$(veces 'mailpit')" -eq 0 ]
mostrar_si_falla "$antes"

# ---- 7. Réplica de lectura (021) ----
printf '\n7. Réplica de lectura de PostgreSQL\n'
antes=$fallas
PREPARAR='exec -T postgres sh -c'
REPLICA='up -d --no-deps postgres-replica'
preparar_env "$ANTERIOR" ""
desplegar
replica_entre_migraciones_y_api_a() {
  m="$(linea "$MIGRAR")"
  p="$(linea "$PREPARAR")"
  r="$(linea "$REPLICA")"
  [ "$m" -gt 0 ] && [ "$m" -lt "$p" ] && [ "$p" -lt "$r" ] && [ "$r" -lt "$(linea "$API_A")" ]
}
clave_generada() { sed -n 's/^REPLICA_CLAVE=//p' "$ENV_PRUEBA" | tail -n 1; }
afirmar 'prepara la principal y levanta la réplica después de las migraciones y antes de api-a' replica_entre_migraciones_y_api_a
afirmar 'y sale con 0' [ "$codigo" -eq 0 ]
afirmar 'genera REPLICA_CLAVE alfanumérica de 32 caracteres en el .env' sh -c 'printf "%s" "$1" | grep -Eq "^[A-Za-z0-9]{32}$"' _ "$(clave_generada)"
afirmar 'la clave no aparece en el registro ni en las órdenes de docker' sh -c '! grep -qF "$1" "$2" "$3"' _ "$(clave_generada)" "$SALIDA" "$REGISTRO"
afirmar 'dice que la réplica quedó sana' dice 'réplica de lectura sana'
clave_anterior="$(clave_generada)"
: > "$REGISTRO"
desplegar
afirmar 'un segundo despliegue conserva la misma clave (una sola línea)' [ "$(grep -c '^REPLICA_CLAVE=' "$ENV_PRUEBA")" -eq 1 ] && [ "$(clave_generada)" = "$clave_anterior" ]
preparar_env "$ANTERIOR" ""
desplegar DOBLE_ENFERMO=postgres-replica ESPERA_SANA_S=2
afirmar 'réplica enferma: el despliegue sigue y sale con 0' [ "$codigo" -eq 0 ] && [ "$(veces "$API_A")" -eq 1 ]
afirmar 'y avisa que los reportes leen de la principal' dice 'AVISO: la réplica de lectura no quedó sana'
preparar_env "$ANTERIOR" ""
desplegar DOBLE_EXEC=1
afirmar 'si no se puede preparar la principal, avisa, no levanta la réplica y sale con 0' [ "$codigo" -eq 0 ] && [ "$(veces "$REPLICA")" -eq 0 ]
afirmar 'y el aviso lo dice' dice 'AVISO: no se pudo preparar la réplica de lectura'
preparar_env "$ANTERIOR" ""
desplegar DOBLE_ENFERMO=redis ESPERA_SANA_S=2
afirmar 'con un servicio de base enfermo no toca la réplica' [ "$(veces 'postgres-replica')" -eq 0 ]
mostrar_si_falla "$antes"

printf '\n'
if [ "$fallas" -gt 0 ]; then
  printf '%s comprobación(es) fallaron\n' "$fallas"
  exit 1
fi
printf 'Todo en verde\n'
