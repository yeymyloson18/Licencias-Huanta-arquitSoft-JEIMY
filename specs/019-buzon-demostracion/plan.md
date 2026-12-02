# Plan de implementación: Buzón de demostración protegido en producción

**Rama**: `019-buzon-demostracion` | **Fecha**: 2026-12-02 | **Especificación**: [spec.md](spec.md)

**Entrada**: especificación de `specs/019-buzon-demostracion/spec.md`.

## Resumen

Hoy la API no arranca en el servidor: en producción se rechazan los tres modos de envío del código.
La 019 permite el buzón de pruebas, Mailpit, que ya usa el desarrollo, como **buzón de demostración**
en producción. Lo permite solo con una activación explícita (`BUZON_DEMOSTRACION=si`) y con un aviso
en el registro.

En la infraestructura, el buzón:
- se agrega como servicio del perfil de Compose `demostracion`;
- no publica puertos, tiene tope de memoria y guarda los mensajes solo en memoria;
- se ve en `/buzon/` a través de Caddy, con usuario y clave (`basic_auth` con bcrypt) y cabeceras
  propias, sin tocar la CSP estricta del resto.

Además:
- `desplegar.sh` respeta el perfil;
- el compose pasa a la API las variables que hoy no le llegan;
- un script nuevo comprueba todo en local;
- la guía del servidor explica cómo encender y apagar el buzón y Swagger.

No cambian el dominio, los casos de uso, el contrato ni la base de datos.

## Contexto técnico

**Lenguaje y versión**:
- TypeScript estricto (Node 24) en la API.
- POSIX `sh` en los scripts de infraestructura.
- Caddyfile y YAML de Compose.

**Dependencias principales**:
- NestJS y zod, en la configuración de la API.
- Caddy 2.8 (imagen del portal) y Mailpit v1.33.0, la misma versión fija del desarrollo.
- Docker Compose v2.
- No hay dependencias npm nuevas.

**Almacenamiento**: ninguno nuevo. Mailpit guarda en `tmpfs` y no usa volúmenes.

**Pruebas**:
- Jest, proyecto `unit`, en `configuracion.spec.ts`.
- `infra/produccion/verificar-buzon.sh`:
  - el nivel estático corre en el CI;
  - el nivel que levanta el compose corre en local;
  - usa `docker compose config`, `caddy validate`, curl y `docker compose ps`.
- Prueba manual en Chrome para la CSP de `/buzon/`.

**Plataforma**: droplet Ubuntu de 2 GB (DigitalOcean) con Docker; en local, Docker Desktop en Windows.

**Tipo de proyecto**: monorepo web (`apps/api`, `apps/web`, `infra/`). Solo se tocan la configuración
de la API, `infra/produccion/`, el CI y la documentación.

**Metas de rendimiento**: sin cambios. El buzón suma 64 MB como tope y el total sigue dentro de los
~1.5 GB de la 007.

**Restricciones**:
- Solo se publican los puertos 80 y 443.
- TLS 1.3.
- La CSP estricta del portal no cambia.
- Ningún secreto en el repositorio.
- Sin datos personales en los registros.

**Alcance**:
- 1 variable nueva de la API, 1 campo y 1 función.
- 1 servicio de Compose y 1 ruta de Caddy.
- 1 script nuevo y 1 job de CI.
- Guía, `.env.ejemplo`, ADR e informe.

## Verificación constitucional

*Puerta: antes de la investigación y de nuevo después del diseño.*

| Principio | Cómo se cumple | Estado |
| --- | --- | --- |
| I. Monolito modular y Clean Architecture | Solo `compartido/infraestructura/configuracion.ts` y `compartido.module.ts`. Ningún módulo, dominio ni caso de uso cambia, y la regla de dependencia sigue en verde. | ✅ |
| II. Contrato primero | `openapi.yaml` y `packages/contracts` no cambian. | ✅ |
| III. Modelo de datos por módulo | Sin migraciones ni tablas. | ✅ |
| IV. TypeScript estricto y lenguaje del dominio | `buzonDemostracion` y `avisoBuzonDemostracion` en español, con tipos estrictos y sin `any`. | ✅ |
| V. Toda tarea incluye su prueba | Pruebas Jest de la configuración. `verificar-buzon.sh` prueba el compose, Caddy, el acceso y los puertos, y su parte estática corre en el CI. | ✅ |
| VI. Escenarios de calidad | EQ-04 (ver abajo). EQ-03 sin efecto, porque las 2 réplicas siguen igual y la memoria está dentro del tope. Los demás no cambian. | ✅ |
| VII. Protección de datos personales | El aviso es un texto fijo, sin datos. El buzón sí contiene códigos y los avisos al administrado. Es un riesgo aceptado y acotado: ver *Seguimiento de complejidad*. | ✅ con justificación |
| VIII. Flujo Git disciplinado | Rama `019-buzon-demostracion`, un commit por fase y sin push hasta que la usuaria lo apruebe. | ✅ |

**EQ-04 (Seguridad)**. Cómo se mide:
- pruebas de la configuración;
- `caddy validate`;
- `/buzon/` responde 401 sin credenciales y 200 con ellas;
- solo Caddy publica puertos;
- las cabeceras del resto del sitio no cambian.

`calidad-produccion.yml` (ZAP, testssl) no cambia. ZAP no entra a `/buzon/`, que responde 401.

**Después del diseño**: sin cambios en la tabla. El diseño no toca módulos, contrato ni datos.

## Estructura del proyecto

### Documentación (esta funcionalidad)

```text
specs/019-buzon-demostracion/
├── spec.md
├── plan.md                      # este archivo
├── research.md                  # R-01 a R-10
├── data-model.md                # variables y reglas de la configuración
├── quickstart.md                # cómo comprobarlo
├── contracts/
│   └── produccion-buzon.md      # servicios, rutas, cabeceras, registro y despliegue
├── checklists/requirements.md
└── tasks.md                     # lo genera /speckit-tasks
```

### Código e infraestructura

```text
apps/api/
├── src/compartido/infraestructura/configuracion.ts   # BUZON_DEMOSTRACION, reglas, buzonDemostracion, avisoBuzonDemostracion
├── src/compartido/compartido.module.ts               # escribe el aviso al crear CONFIGURACION
└── test/unit/compartido/configuracion.spec.ts        # casos nuevos (FR-001 a FR-005)

infra/produccion/
├── docker-compose.yml     # servicio mailpit (perfil demostracion); variables nuevas de la API y de caddy
├── Caddyfile              # ruta @buzon con basic_auth, cabeceras propias y reverse_proxy
├── desplegar.sh           # levanta mailpit si el perfil está en el .env
├── .env.ejemplo           # nombres de las variables nuevas (sin valores)
└── verificar-buzon.sh     # NUEVO: comprobación estática y, con --levantar, en vivo

.github/workflows/ci.yml   # job infra-produccion (verificar-buzon.sh, nivel estático)

docs/
├── 07-despliegue/guia-vps.md                          # paso 7, Swagger y apagado
├── 01-analisis-de-sistema/07-decisiones-arquitectonicas.md   # ADR-014 corto
└── 07-despliegue/resultados.md                        # resultado de verificar-buzon.sh --levantar
```

**Decisión de estructura**:
- No se agregan carpetas nuevas. Todo vive donde ya está la configuración y la producción de la 007.
- El script nuevo va junto a `verificar-puertos.sh`, `respaldo.sh` y los demás.
- `cd.yml` no copia `verificar-buzon.sh` al servidor, porque es para local y CI.

## Fases de implementación (para /speckit-tasks)

1. **Fase 1: configuración de la API (historia 1)**. Primero las pruebas: casos nuevos de
   `configuracion.spec.ts` (que fallan), luego el esquema, las reglas, el campo, la función y el aviso
   en `compartido.module.ts`. Se cierra con la suite unitaria y de integración de la API en verde.
   Commit.
2. **Fase 2: infraestructura (historias 2 y 3)**:
   - `verificar-buzon.sh` estático, que primero falla;
   - el servicio `mailpit`;
   - las variables de la API y de `caddy`, con los valores por defecto escapados;
   - la ruta `@buzon` en el Caddyfile;
   - `desplegar.sh` y `.env.ejemplo`;
   - el job del CI;
   - después, `--levantar`: 401 y 200, cabeceras, puertos y aviso;
   - la prueba manual de la CSP en Chrome, ajustando R-06 si hace falta.

   Commit.
3. **Fase 3: documentación y cierre**:
   - la guía (paso 7, Swagger y apagado);
   - el ADR-014;
   - las notas de research que hayan cambiado;
   - la comprobación final de que no cambian el contrato, el modelo ni el dominio;
   - el CI completo.

   Commit.

## Seguimiento de complejidad

| Excepción | Por qué hace falta | Alternativa más simple descartada |
| --- | --- | --- |
| El buzón guarda en claro los códigos y los avisos al administrado en producción (principio VII y ADR-007) | Sin proveedor de SMS, es la única forma de mantener el doble factor completo en la defensa (decisión de la usuaria, research R-01) | Quitar el doble factor o mostrar el código en pantalla: debilitan ADR-007 para todos. Acotamos el riesgo así: activación explícita, aviso al arrancar, usuario y clave con bcrypt, sin puertos, solo en memoria, máximo 200 mensajes, `no-store` y `noindex`, solo datos de prueba, y guía para apagarlo después de la defensa. |
