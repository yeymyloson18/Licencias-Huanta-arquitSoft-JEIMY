# Modelo de datos: Buzón de demostración protegido en producción (019)

**Sin cambios en la base de datos**:
- no hay migraciones;
- los esquemas de Prisma no cambian;
- el contrato OpenAPI no cambia.

Lo que cambia es la **configuración**: variables de entorno y los objetos que las representan.

## Configuración de la API (`apps/api/src/compartido/infraestructura/configuracion.ts`)

### Variable nueva

| Variable | Valores | Por defecto | Regla |
| --- | --- | --- | --- |
| `BUZON_DEMOSTRACION` | `si`, `no` | `no` | Otro valor impide el arranque y nombra la variable (FR-001) |

### Reglas en producción (`NODE_ENV=production`)

| `ENVIO_OTP` | `ENVIO_AVISOS` | `BUZON_DEMOSTRACION` | Resultado |
| --- | --- | --- | --- |
| `simulado` | cualquiera | cualquiera | Rechazo: "El envío simulado del código no se permite en producción" (FR-003) |
| `sms` | cualquiera | cualquiera | Rechazo: "No hay proveedor de SMS configurado" (como hoy) |
| `buzon` | cualquiera | `no` | Rechazo de `ENVIO_OTP`: "El buzón de pruebas no se permite en producción" (FR-002) |
| cualquiera | `buzon` | `no` | Rechazo de `ENVIO_AVISOS`, con el mismo mensaje (FR-002) |
| `buzon` | `buzon` o `simulado` | `si` | Arranca; `buzonDemostracion = true` y aviso (FR-005) |

En desarrollo y en pruebas, `BUZON_DEMOSTRACION` no cambia nada y `buzonDemostracion` siempre es
`false` (FR-004).

### Campo nuevo en `Configuracion`

| Campo | Tipo | Valor |
| --- | --- | --- |
| `buzonDemostracion` | `boolean` | `true` solo si se cumplen las tres condiciones: `NODE_ENV=production`, `BUZON_DEMOSTRACION=si`, y `ENVIO_OTP=buzon` o `ENVIO_AVISOS=buzon` |

### Función nueva

`avisoBuzonDemostracion(configuracion)` devuelve:
- el texto fijo "buzón de demostración activo: los códigos no se envían por SMS", si
  `buzonDemostracion` es `true`;
- `null`, en otro caso.

El texto no tiene datos variables.

## Variables del servidor (`infra/produccion/.env`, nunca en el repositorio)

| Variable | Quién la usa | Ejemplo en la guía | Por defecto si falta |
| --- | --- | --- | --- |
| `COMPOSE_PROFILES` | Compose y `desplegar.sh` | `demostracion` | Sin buzón |
| `ENVIO_OTP` | API | `buzon` | `simulado` (en producción se rechaza) |
| `ENVIO_AVISOS` | API | `buzon` | `simulado` |
| `BUZON_DEMOSTRACION` | API | `si` | `no` |
| `SMTP_BUZON_URL` | API | (no hace falta) | `smtp://mailpit:1025` |
| `DOCS_API` | API | `true` solo durante la demostración | Vacío: apagado |
| `BUZON_USUARIO` | Caddy | `equipo` | `sin-buzon` |
| `BUZON_CLAVE_HASH` | Caddy | `'$2a$14$...'` (entre comillas simples) | Hash de una clave aleatoria que nadie conoce |
| `IDENTIFICACION_MODO` | API (016) | `demostracion` | `tabla` |
| `ORIENTACION_API_URL`, `ORIENTACION_MODELO`, `ORIENTACION_API_KEY` | API (012) | Los del proveedor | Vacías: chat desactivado |

## Buzón de demostración (servicio `mailpit`)

- **Ciclo de vida**: existe solo con el perfil `demostracion`.
- **Mensajes**: solo en memoria (`tmpfs`), con un máximo de 200. Al pasarse, se borran los más
  antiguos.
- **Reinicio**: vacía el buzón.
- **Estados**:
  - **apagado**: el perfil no está y el contenedor no existe;
  - **encendido**: el contenedor está sano, sin puertos publicados.
- **Transiciones**:
  - se enciende con el perfil en `.env` y `docker compose up -d` o `desplegar.sh`;
  - se apaga con `docker compose --profile demostracion rm -sf mailpit` y quitando el perfil.
