# Funcionalidad 019: buzón de demostración protegido en producción

## Por qué

En el Sprint 3 el sistema se despliega en el droplet de DigitalOcean (`https://164-90-143-165.sslip.io`, guía `docs/07-despliegue/guia-vps.md`). Hoy, con `NODE_ENV=production`, la configuración (`apps/api/src/compartido/infraestructura/configuracion.ts`) rechaza los tres valores de `ENVIO_OTP`: `simulado` y `buzon` están prohibidos en producción y `sms` no tiene proveedor. Por eso **la API no arrancaría en el servidor**, y sin código nadie podría completar el doble factor (personal) ni la verificación de identidad (administrado).

No hay proveedor de SMS contratado (la cuenta de prueba de Twilio solo admite plantillas fijas). La usuaria eligió esta solución para la defensa: **mantener el doble factor completo** y que el código llegue a un **buzón de demostración protegido** dentro del servidor.

## Qué se pide

1. **Activación explícita.** Una variable nueva `BUZON_DEMOSTRACION` (`si` / `no`, por defecto `no`), validada con zod. En producción, `ENVIO_OTP=buzon` y `ENVIO_AVISOS=buzon` solo se permiten si `BUZON_DEMOSTRACION=si`. Sin esa variable, todo sigue prohibido como hoy. `simulado` sigue prohibido en producción siempre.
2. **Aviso al arrancar.** Con el buzón de demostración activo en producción, la API escribe en el registro, una sola vez y sin datos personales: "buzón de demostración activo: los códigos no se envían por SMS".
3. **Mailpit en producción, sin puertos publicados.** En `infra/produccion/docker-compose.yml`, un servicio `mailpit` con versión fija, dentro del perfil de Compose `demostracion` (se enciende con `COMPOSE_PROFILES=demostracion` en el `.env` del servidor), en la red interna, sin `ports`, con límite de memoria (64 MB), mensajes solo en memoria, un máximo de mensajes (por ejemplo 200) y su interfaz bajo la ruta `/buzon/`. La API usa `SMTP_BUZON_URL=smtp://mailpit:1025`. Ajusta `desplegar.sh` si hace falta para que respete el perfil.
4. **Acceso protegido por Caddy.** En `infra/produccion/Caddyfile`, una ruta `/buzon/*` que pide **usuario y clave** (`basic_auth` con hash bcrypt) leídos de variables del `.env` del servidor (`BUZON_USUARIO` y `BUZON_CLAVE_HASH`), y luego hace `reverse_proxy` a `mailpit:8025`. Esa ruta lleva su propia CSP (la interfaz de Mailpit la necesita), `X-Robots-Tag: noindex` y `Cache-Control: no-store`; el resto del portal conserva la CSP estricta. Si el perfil no está encendido, `/buzon` no debe exponer nada.
5. **Swagger para la defensa.** Documenta en la guía cómo encender `DOCS_API` (ya existe) para mostrar `/api/docs` durante la demostración y cómo apagarlo después.
6. **Sin cambios** en el dominio, los casos de uso, el contrato OpenAPI ni la base de datos: solo configuración, infraestructura y documentación (regla de dependencia intacta).

## Pruebas

- `configuracion`: en producción, `buzon` sin `BUZON_DEMOSTRACION` se rechaza; con `BUZON_DEMOSTRACION=si` se acepta y avisa; `simulado` se rechaza siempre; desarrollo no cambia.
- `docker compose -f infra/produccion/docker-compose.yml config` válido con y sin el perfil, y `caddy validate` del Caddyfile (en contenedor) en verde.
- Si `infra/produccion/verificar-local.sh` (o similar) levanta el compose de producción en local, comprueba que `/buzon/` responde 401 sin credenciales y 200 con ellas, y que Mailpit no publica puertos.
- Todo el CI actual en verde.

## Documentación

- `docs/07-despliegue/guia-vps.md`: en el paso 7, las líneas nuevas del `.env` (`COMPOSE_PROFILES=demostracion`, `ENVIO_OTP=buzon`, `ENVIO_AVISOS=buzon`, `BUZON_DEMOSTRACION=si`, `BUZON_USUARIO`, `BUZON_CLAVE_HASH`, `IDENTIFICACION_MODO=demostracion`, y las tres `ORIENTACION_*` del chat), el comando para generar el hash con `docker run --rm caddy:2 caddy hash-password` y cómo apagar el buzón después de la defensa.
- Research con la decisión y sus alternativas (quitar el doble factor, mostrar el código en pantalla, Twilio, correo real), y un ADR corto o una nota en el ADR de seguridad.

## Forma de trabajo

Rama `019-buzon-demostracion`. Spec Kit abreviado por ser una funcionalidad pequeña: specify, plan, tasks e implement (sin clarify salvo que haga falta), con un commit por fase y sin push hasta que la usuaria lo apruebe.
