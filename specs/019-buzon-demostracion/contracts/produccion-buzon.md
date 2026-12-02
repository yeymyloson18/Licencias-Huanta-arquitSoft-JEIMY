# Contrato: buzón de demostración en producción (019)

Este contrato fija lo que debe cumplir `infra/produccion/` con el buzón de demostración, y lo comprueba
`infra/produccion/verificar-buzon.sh`. Completa `specs/007-tablero-despliegue/contracts/produccion.md`,
que sigue vigente.

## Servicios

- **`mailpit`**:
  - Imagen: `axllent/mailpit:v1.33.0`, con versión fija.
  - Perfil: `demostracion`.
  - Puertos: **ninguno** publicado.
  - Memoria: tope de `64m`.
  - Almacenamiento: `/tmp` en `tmpfs`, sin volúmenes.
  - Variables: `MP_WEBROOT=/buzon/`, `MP_MAX_MESSAGES=200` y `MP_DISABLE_VERSION_CHECK=true`.
  - Salud: `/mailpit readyz`.
- **`api-a` y `api-b`**: reciben además `ENVIO_AVISOS`, `SMTP_BUZON_URL`, `BUZON_DEMOSTRACION` y
  `DOCS_API`, con los valores por defecto del modelo de datos. No tienen `depends_on` hacia
  `mailpit`.
- **`caddy`**: recibe `BUZON_USUARIO` y `BUZON_CLAVE_HASH`, con valores por defecto que nunca dejan
  entrar.
- **Puertos publicados**: solo los de Caddy, con y sin el perfil: 80, 443 y 443/udp.

## Rutas de Caddy

| Ruta | Sin credenciales | Credenciales malas | Credenciales correctas, buzón encendido | Credenciales correctas, buzón apagado |
| --- | --- | --- | --- | --- |
| `/buzon` y `/buzon/*` | 401 con `WWW-Authenticate: Basic` | 401 | 200: interfaz de Mailpit | 502 sin cuerpo |
| Resto (`/`, `/api/*`, `/api/docs*`, `/assets/*`) | Igual que hoy | — | — | — |

## Cabeceras

**En `/buzon` y `/buzon/*`**, reemplazan a las globales donde se indica:

- `Content-Security-Policy`: la de research R-06. Solo manda la de Caddy, porque se quita la de
  Mailpit.
- `X-Frame-Options: SAMEORIGIN`.
- `X-Robots-Tag: noindex, nofollow`.
- `Cache-Control: no-store`.
- Sin `Cross-Origin-Embedder-Policy`.
- Se mantienen las globales: `Strict-Transport-Security`, `X-Content-Type-Options`,
  `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` y
  `Cross-Origin-Resource-Policy`.

**En el resto del sitio**: exactamente las de hoy (SC-006).

**En `/api/docs*`**: su propia CSP, la de la 008 con estilos en línea, más `X-Frame-Options: DENY` y
COEP. Antes de la 019, el bloque global la pisaba con la estricta (research R-05).

## Registro de la API

- **Con `buzonDemostracion`**: cada réplica escribe una vez, en nivel de advertencia y con el
  contexto `Configuracion`:
  `buzón de demostración activo: los códigos no se envían por SMS`.
- **Sin `buzonDemostracion`**: no escribe nada nuevo.

## `desplegar.sh`

- **Con `demostracion` en `COMPOSE_PROFILES`** del archivo de variables: levanta `mailpit` antes de
  actualizar las réplicas.
- **Sin él**: no lo crea ni lo para.
- **No cambian**: los códigos de salida, la prueba de humo y la vuelta atrás.
