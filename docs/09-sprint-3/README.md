# Informe del Sprint 3: Sistema de Licencias de Funcionamiento de Huanta

Este informe responde los 4 entregables del Sprint 3 de la guía del curso y reúne sus evidencias.
El sistema está **desplegado y funcionando** desde el 2 de diciembre de 2026, con la versión
`sha-4b8bcf7`. Todo lo que se enlaza está en este repositorio. Ningún secreto ni valor del `.env` del
servidor aparece aquí: las variables y los secretos se nombran, nunca se escriben.

| N.° | Entregable de la guía | Sección |
| --- | --- | --- |
| 1 | Proyecto integrado y desplegado | [§1](#1-proyecto-integrado-y-desplegado) |
| 2 | Plataforma de despliegue | [§2](#2-plataforma-de-despliegue) |
| 3 | Documentación técnica actualizada | [§3](#3-documentación-técnica-actualizada) |
| 4 | Repositorio Git actualizado | [§4](#4-repositorio-git-actualizado) |
| — | Evidencias del despliegue | [§5](#5-evidencias) |

## 1. Proyecto integrado y desplegado

**Dirección pública: https://licenciashuanta.lol**

Desde el 2026-12-09 (funcionalidad 023) el dominio propio tiene su DNS en Cloudflare, con proxy y
CDN. Cloudflare atiende con TLS 1.3 y se conecta al servidor en modo Full (strict) con el
certificado de Let's Encrypt de Caddy. Del 2 al 9 de diciembre la dirección fue
`https://164-90-143-165.sslip.io`.

| Qué | Dirección | Acceso |
| --- | --- | --- |
| Portal del administrado | `/` | Público: asistente de ruta, chat de orientación, solicitud, consulta y verificación de licencias |
| Portal del personal y del administrador | `/ingresar` | Correo, clave y código de un solo uso. Los usuarios de demostración se crean con `sembrar-demostracion.js` ([guía, paso 10](../07-despliegue/guia-vps.md#10-primer-administrador-y-datos-de-demostración-servidor)); sus claves las entrega el equipo |
| Buzón de demostración | `/buzon/` | Con usuario y clave que entrega el equipo (ADR-014). Ahí llegan los códigos de un solo uso y los avisos, porque no hay proveedor de SMS |
| Documentación interactiva de la API (Swagger) | `/api/docs` | Solo si `DOCS_API=true` en el servidor; apagada por defecto. Cómo encenderla y apagarla: [guía, paso 10](../07-despliegue/guia-vps.md#documentación-interactiva-de-la-api-para-la-demostración-008) |
| Salud del sistema | `/api/v1/salud` | Público |

El servidor está en **modo de demostración** para la defensa:

- `IDENTIFICACION_MODO=demostracion`: acepta cualquier DNI, carné o RUC con formato válido, porque no
  hay acceso a RENIEC ni a SUNAT.
- Los códigos van al buzón de demostración (`BUZON_DEMOSTRACION=si`).
- Los datos que se ven son de prueba.

### Recorrido de punta a punta que se demuestra

| Paso | Quién | Dónde | Qué pasa |
| --- | --- | --- | --- |
| 1 | Administrado | `/asistente` | Responde unas preguntas y el asistente le indica la licencia (receta del TUPA), sus requisitos, la tasa y el plazo. Puede preguntar en el chat "Pregúntanos" |
| 2 | Administrado | `/tramite/identidad` | Confirma su identidad con documento y celular. El código de 6 dígitos se lee en `/buzon/` |
| 3 | Administrado | `/tramite/solicitud` y `/tramite/comprobante/:numero` | Presenta la solicitud con sus documentos y recibe el número de expediente |
| 4 | Mesa de partes | `/personal/expedientes` | Ingresa con su clave y el código del buzón; ve el expediente en la bandeja (también registra solicitudes presenciales en `/personal/mesa-partes/nueva`) |
| 5 | Evaluador | `/personal/expedientes/:numero` | Evalúa el expediente; si procede, se emite la esquela de pago |
| 6 | Caja | `/personal/caja` | Registra el pago de la esquela con el número de recibo |
| 7 | Inspector | `/personal/inspecciones` | Registra el resultado de la ITSE (si la licencia la requiere) |
| 8 | Sistema | — | Con el pago y la ITSE conformes, emite la licencia con su código QR y avisa al administrado (aviso en el buzón) |
| 9 | Administrado o cualquiera | `/consulta` y `/verificar/:codigo` | Consulta su expediente con número y documento; cualquiera verifica la licencia escaneando el QR |
| 10 | Jefatura y administrador | `/personal/tablero`, `/personal/alertas`, `/admin` | Tablero de tiempos e ingresos, alertas de plazos, usuarios, catálogo, feriados y auditoría |

## 2. Plataforma de despliegue

| Dato | Valor |
| --- | --- |
| Proveedor y servicio | **DigitalOcean**, un **Droplet** (máquina virtual) |
| Nombre | `licencias-huanta` |
| Tamaño | Basic `s-1vcpu-2gb`: 2 GB de memoria, 1 vCPU, 50 GB SSD |
| Región | NYC3 (Nueva York) |
| Sistema operativo | Ubuntu 24.04 LTS |
| Ejecución | Docker Compose (`infra/produccion/docker-compose.yml`) |
| Cortafuegos | Dos barreras: el cortafuegos de DigitalOcean y `ufw` en el servidor. Solo 22 (SSH), 80 y 443 (TCP) y 443 (UDP, HTTP/3) |
| Imágenes | GitHub Container Registry: `ghcr.io/yeymyloson18/licencias-huanta-api` y `ghcr.io/yeymyloson18/licencias-huanta-portal` |
| Costo | **USD 12.00 al mes** (precio público del plan, [página de precios de DigitalOcean](https://www.digitalocean.com/pricing/droplets), consultada el 2026-12-02). Sin respaldos de pago ni Spaces |

### Componentes desplegados

Los límites salen del compose. El uso real lo midió la usuaria en el servidor con `docker stats` el
2 de diciembre de 2026.

| Servicio | Imagen | Función | Límite de memoria | Uso real | Publica puertos |
| --- | --- | --- | --- | --- | --- |
| `caddy` | `ghcr.io/yeymyloson18/licencias-huanta-portal:<versión>` | Sirve el portal, termina HTTPS (Let's Encrypt, TLS 1.3, HTTP/3), reparte `/api/` entre las réplicas y protege `/buzon/` | 384 MB (antes 128 MB; ver resultados) | 12.8 MiB | **Sí: 80, 443 (TCP) y 443 (UDP)** |
| `api-a` | `ghcr.io/yeymyloson18/licencias-huanta-api:<versión>` | API NestJS (monolito modular), sin estado; envía los avisos con su tarea periódica | 384 MB | 63.8 MiB | No |
| `api-b` | `ghcr.io/yeymyloson18/licencias-huanta-api:<versión>` | Segunda réplica: actualizar una a la vez y seguir atendiendo si una cae | 384 MB | 61.8 MiB | No |
| `pgbouncer` | `edoburu/pgbouncer:v1.23.1-p3` | Reparte y limita las conexiones a PostgreSQL (modo transacción) | 32 MB | 1.6 MiB | No |
| `postgres` | `postgres:16-alpine` | Base de datos, con volumen y respaldo diario | 512 MB | 40.6 MiB | No |
| `redis` | `redis:7-alpine` | Caché del catálogo, contadores de intentos y límites | 96 MB | 3.5 MiB | No |
| `mailpit` (perfil `demostracion`) | `axllent/mailpit:v1.33.0` | Buzón de demostración: códigos y avisos, solo en memoria, máximo 200 | 64 MB | 8.0 MiB | No |

- En total suman 1,856 MB de límites (Caddy subió de 128 a 384 MB el 2026-12-08) y unos 192 MiB de uso real, en un servidor de 2 GB.
- `migrar`, con la imagen de la API, 256 MB y el perfil `migrar`, no es un componente permanente:
  aplica las migraciones en cada despliegue y termina.

### Justificación

La decisión está en el **[ADR-015](../01-analisis-de-sistema/07-decisiones-arquitectonicas.md#adr-015-despliegue-en-un-droplet-de-digitalocean-con-docker-compose)**.
El diseño detallado está en la funcionalidad 007
([`specs/007-tablero-despliegue/research.md`](../../specs/007-tablero-despliegue/research.md),
R-05 a R-10 y R-14).

- **Requisitos que cubre**: un solo droplet cumple lo que pide el sistema.
  - HTTPS con TLS 1.3 (ADR-007).
  - Dos réplicas para actualizar sin corte y tolerar la caída de una (DA02, DA06, EQ-03).
  - PostgreSQL y Redis.
  - Despliegue repetible desde el repositorio.
- **Costo**: USD 12 al mes, que cabe en el presupuesto del curso y en la operación de una sola
  persona (DA07, RC10).
- **Alternativas descartadas**:
  - PaaS: la base y Redis administrados cuestan aparte y no muestran la infraestructura.
  - Kubernetes administrado: el costo y la operación se multiplican.
  - Centro de datos municipal: no hay acceso durante el curso.
- **Lo que queda pendiente, con su decisión**:
  - La réplica síncrona con Patroni (ADR-008): excepción aprobada en el plan de la 007.
  - Los workers aparte (ADR-005).
  - La CDN con dominio propio (ADR-010).

## 3. Documentación técnica actualizada

### Arquitectura implementada

- **Estilo**: monolito modular (ADR-001). Son 10 módulos en un solo proceso, cada uno con su esquema
  en PostgreSQL.
- **Enfoque**: Clean Architecture (ADR-003). Cada módulo tiene dominio, aplicación, infraestructura y
  presentación, y la regla de dependencia se verifica en cada PR.
- **Motor único y catálogo de recetas** (ADR-002): las 9 licencias del TUPA son datos.
- **Contrato primero**: [`docs/06-contrato-api/openapi.yaml`](../06-contrato-api/openapi.yaml). El
  portal usa tipos generados desde el contrato.
- **Escalamiento**: la API no tiene estado, así que corre como dos réplicas detrás de Caddy, con
  comprobación de salud (ADR-005).
- **Seguridad** (ADR-007):
  - doble factor del personal y verificación de identidad del administrado;
  - roles y límite de intentos;
  - datos personales cifrados (AES-256-GCM) y buscables por HMAC;
  - CSP estricta, HSTS y TLS 1.3;
  - solo Caddy publica puertos.

### Diagramas C4

| Nivel | Documento |
| --- | --- |
| 1. Contexto | [Nivel1-DiagramadeContextodelSistema.md](../04-modelo-c4/Nivel1-DiagramadeContextodelSistema.md) |
| 2. Contenedores (**actualizado**: producción real y diseño objetivo) | [Nivel2-DiagramadeContenedores.md](../04-modelo-c4/Nivel2-DiagramadeContenedores.md) |
| 3. Componentes | [Nivel3-Diagrama-de-Componentes.md](../04-modelo-c4/Nivel3-Diagrama-de-Componentes.md) |
| 4. Código | [Nivel4-DiagramadeCodigo.md](../04-modelo-c4/Nivel4-DiagramadeCodigo.md) |
| Despliegue (**nuevo**) | [Despliegue-DiagramadeDespliegue.md](../04-modelo-c4/Despliegue-DiagramadeDespliegue.md) |

### Integración continua (CI)

[`ci.yml`](../../.github/workflows/ci.yml) corre en cada pull request y en cada push a `main`:

| Job | Qué comprueba | Obligatorio para fusionar |
| --- | --- | --- |
| `compilacion` | Tipos generados desde el contrato, TypeScript estricto, lint, formato y build | Sí |
| `pruebas` | Pruebas de todos los paquetes: Jest y Supertest de la API (con PostgreSQL y Redis y las migraciones aplicadas) y las del portal | Sí |
| `cobertura` | 80 % o más en `dominio/` y `aplicacion/` | Sí |
| `regla-dependencia` | dependency-cruiser: Clean Architecture y fronteras entre módulos | Sí |
| `contrato` | `openapi.yaml` válido (Redocly) | Sí |
| `infra-produccion` | Compose y Caddyfile de producción con y sin el buzón (`verificar-buzon.sh`) y el orden de `desplegar.sh` en el primer despliegue y los siguientes (`verificar-desplegar.sh`) | No (informativo) |

Flujos aparte:

| Flujo | Qué hace |
| --- | --- |
| [`e2e.yml`](../../.github/workflows/e2e.yml) | Playwright |
| [`postman.yml`](../../.github/workflows/postman.yml) | Newman |
| [`k6.yml`](../../.github/workflows/k6.yml) | Carga contra el servidor |
| [`carga-sprint2.yml`](../../.github/workflows/carga-sprint2.yml) | Carga de hasta 2,000 usuarios en el runner |
| [`calidad-produccion.yml`](../../.github/workflows/calidad-produccion.yml) | TLS, ZAP y Lighthouse contra el servidor |

### Entrega continua (CD)

[`cd.yml`](../../.github/workflows/cd.yml) corre cuando el CI de `main` termina en verde, o a mano:

1. Construye las imágenes de la API y del portal y las publica en GHCR con la etiqueta
   `sha-<commit>`.
2. Si el servidor está configurado, carga la llave SSH y la **huella fijada** del servidor. No
   acepta huellas desconocidas.
3. Copia `infra/produccion/` al servidor por SSH.
4. Inicia sesión en GHCR en el servidor con el token del job, que caduca al terminar, y ejecuta
   `./desplegar.sh sha-<commit>`.
   [`desplegar.sh`](../../infra/produccion/desplegar.sh) hace lo siguiente:
   1. Guarda la versión actual. Si no hay, lo registra como **primer despliegue**.
   2. Fija la nueva y baja las imágenes.
   3. **Asegura arriba y sanos `postgres`, `pgbouncer` y `redis`** (020).
   4. Aplica las migraciones.
   5. Levanta el buzón si está el perfil `demostracion`.
   6. Actualiza `api-a` y luego `api-b`, esperando a que cada una esté sana.
   7. Actualiza `caddy`.
   8. Hace la prueba de humo contra `/api/v1/salud`.
5. Cierra la sesión del registro en el servidor.

**Vuelta atrás**: si la prueba de humo falla, `desplegar.sh` vuelve a fijar la versión anterior y
repite la actualización. Las migraciones siguen la regla "agregar antes de quitar"
([`revisar-migraciones.sh`](../../infra/produccion/revisar-migraciones.sh)), así que la versión
anterior funciona con el esquema nuevo.

| Código | Significado |
| --- | --- |
| 0 | Versión nueva sana |
| 1 | Falló la prueba de humo y se volvió a la versión anterior, que quedó sana |
| 2 | Fallaron las migraciones; no se tocó ninguna réplica |
| 3 | Falló también la vuelta atrás, o era el primer despliegue y no había versión anterior: revisar a mano |
| 4 | Un servicio de base no quedó sano; no se aplicaron migraciones ni se tocó ninguna réplica (020) |

**Secretos de GitHub**: se nombran, nunca se escriben.

- `SSH_LLAVE`
- `SSH_HUELLA_SERVIDOR`
- `SERVIDOR_IP`
- `SERVIDOR_USUARIO`
- `GITHUB_TOKEN`, que es automático

**Variables del `.env` del servidor**: solo los nombres, tomados de
[`infra/produccion/.env.ejemplo`](../../infra/produccion/.env.ejemplo). Los valores viven solo en el
servidor.

| Grupo | Variables |
| --- | --- |
| Dirección | `DOMINIO` |
| Imágenes y versión | `IMAGEN_API`, `IMAGEN_PORTAL`, `VERSION` |
| Base de datos | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` |
| Secretos de la aplicación | `JWT_SECRETO`, `CLAVE_CIFRADO_DATOS`, `CLAVE_HMAC_DATOS` |
| Opcionales | `TRUST_PROXY_SALTOS`, `RELOJ_PLAZOS_INTERVALO_MS`, `AVISOS_INTERVALO_MS`, `PGBOUNCER_POOL`, `PUERTO_HTTP`, `PUERTO_HTTPS` |
| Demostración (019) | `COMPOSE_PROFILES`, `ENVIO_OTP`, `ENVIO_AVISOS`, `BUZON_DEMOSTRACION`, `BUZON_USUARIO`, `BUZON_CLAVE_HASH`, `IDENTIFICACION_MODO`, `DOCS_API` |
| Chat de orientación (012) | `ORIENTACION_API_URL`, `ORIENTACION_MODELO`, `ORIENTACION_API_KEY` |

**Paso a paso del servidor**: [`docs/07-despliegue/guia-vps.md`](../07-despliegue/guia-vps.md).
Cubre la llave SSH, los cortafuegos, Docker, el usuario de despliegue, el `.env`, los secretos de
GitHub, el primer despliegue, los datos de demostración, el respaldo, los puertos y la memoria. El
resto de la carpeta [`docs/07-despliegue/`](../07-despliegue/README.md) trata el dominio con
Cloudflare, el respaldo y la restauración, y los resultados.

## 4. Repositorio Git actualizado

Repositorio: `yeymyloson18/Licencias-Huanta-arquitSoft-JEIMY`, rama principal `main`, protegida.

- Cada funcionalidad entra por PR con el CI en verde.
- Hay una carpeta de especificación por funcionalidad, de la 001 a la 020.

| Carpeta | Qué contiene |
| --- | --- |
| [`apps/api/`](../../apps/api/) | API NestJS: `src/modulos/` (10 módulos × 4 capas), `src/scripts/` (`crear-administrador`, `sembrar-demostracion`), `prisma/` (migraciones), `Dockerfile` |
| [`apps/web/`](../../apps/web/) | Portal React + Vite, `Dockerfile` (imagen de Caddy con el portal compilado) |
| [`packages/contracts/`](../../packages/contracts/) | Tipos generados desde el contrato |
| [`docs/`](../) | Análisis, arquitectura, diseño, C4, modelo de datos, contrato, despliegue, Sprint 2 y este Sprint 3 |
| [`specs/`](../../specs/) | Especificaciones SDD (Spec Kit) de cada funcionalidad: especificación, plan, investigación, contratos, tareas y guía de validación |
| [`infra/`](../../infra/) | `docker-compose.yml` (desarrollo) e [`infra/produccion/`](../../infra/produccion/) (compose de producción, `Caddyfile`, `.env.ejemplo` y scripts) |
| [`.github/workflows/`](../../.github/workflows/) | CI, CD, E2E, Postman, k6, carga y calidad en producción |
| [`tests/`](../../tests/) | Postman, carga (k6), E2E (Playwright), análisis y evaluación del chat de orientación |

### Scripts para reproducir la solución

| Script | Dónde corre | Uso |
| --- | --- | --- |
| [`desplegar.sh`](../../infra/produccion/desplegar.sh) | Servidor (lo llama el CD) | `./desplegar.sh sha-<commit>`: base, migraciones, una réplica a la vez, humo y vuelta atrás |
| [`respaldo.sh`](../../infra/produccion/respaldo.sh) | Servidor (cron diario, `0 3 * * *`) | `./respaldo.sh`: `pg_dump` y los documentos, con días de retención |
| [`restaurar.sh`](../../infra/produccion/restaurar.sh) | Servidor | `./restaurar.sh <licencias-AAAAMMDD-HHMM.dump>`: restaura en una base aparte y compara conteos ([respaldo-restauracion.md](../07-despliegue/respaldo-restauracion.md)) |
| [`verificar-puertos.sh`](../../infra/produccion/verificar-puertos.sh) | Su computadora, desde fuera | `./verificar-puertos.sh 164.90.143.165`: solo responden 22, 80 y 443 |
| [`verificar-buzon.sh`](../../infra/produccion/verificar-buzon.sh) | Local y CI | `sh infra/produccion/verificar-buzon.sh [--levantar]`: compose, Caddyfile y buzón de demostración (019) |
| [`verificar-desplegar.sh`](../../infra/produccion/verificar-desplegar.sh) | Local y CI | `sh infra/produccion/verificar-desplegar.sh`: los 6 casos de `desplegar.sh` con dobles de prueba (020) |
| [`revisar-migraciones.sh`](../../infra/produccion/revisar-migraciones.sh) | Local | Regla "agregar antes de quitar" de las migraciones |
| [`sembrar-demostracion.ts`](../../apps/api/src/scripts/sembrar-demostracion.ts) | Servidor | `docker compose exec api-a node dist/scripts/sembrar-demostracion.js`: un usuario por rol con clave aleatoria (se muestra una vez) y 3 expedientes con titulares ficticios |

Para levantar el sistema en local, siga el [README principal](../../README.md#cómo-levantar-el-sistema).

## 5. Evidencias

### Corridas del despliegue continuo

| Corrida | Resultado | Detalle |
| --- | --- | --- |
| [46944928904](https://github.com/yeymyloson18/Licencias-Huanta-arquitSoft-JEIMY/actions/runs/46944928904) | ❌ Falló (primer despliegue) | Ver abajo |
| [46956857828](https://github.com/yeymyloson18/Licencias-Huanta-arquitSoft-JEIMY/actions/runs/46956857828) | ✅ En verde | `OK: sha-4b8bcf7 desplegada y sana` |

#### Detalle de la corrida fallida

- **Causa**: el servidor estaba vacío. `desplegar.sh` levantaba las réplicas con `up -d --no-deps`, y
  las migraciones solo arrancan `postgres`. Por eso `pgbouncer` y `redis`, de los que depende la API,
  nunca se encendieron, y `api-a` no llegó a estar sana. Tampoco había versión anterior a la cual
  volver.
- **Arreglo de ese día**: se resolvió a mano con `docker compose --profile demostracion up -d`.
- **Arreglo definitivo (020)**: `desplegar.sh` asegura arriba y sanos los servicios de base antes de
  las migraciones, sale con 4 si uno no queda sano, y dice con claridad cuándo es el primer
  despliegue. Se prueba en el CI con `verificar-desplegar.sh`. Se comprobó en local con un primer
  despliegue real en un proyecto vacío: salida 0 y los 3 servicios de base sanos antes de
  `migrar`. Un despliegue siguiente no los reinició.

### Salud pública

Consultada el **2026-12-02 a las 20:50:30 UTC** con
`curl https://164-90-143-165.sslip.io/api/v1/salud` (HTTP 200, certificado válido):

```json
{"estado":"OK","baseDeDatos":"OK","cache":"OK","version":"1.0.0"}
```

### Contenedores sanos

Salida de `docker compose ps --format "table {{.Service}}\t{{.Status}}"`, tomada por la usuaria en
el servidor el 2 de diciembre de 2026:

```text
SERVICE     STATUS
api-a       Up About an hour (healthy)
api-b       Up About an hour (healthy)
caddy       Up About an hour (healthy)
mailpit     Up 2 hours (healthy)
pgbouncer   Up About an hour (healthy)
postgres    Up 2 hours (healthy)
redis       Up About an hour (healthy)
```

Los 7 servicios están sanos. En el servidor, la columna de imagen de `api-a`, `api-b` y `caddy`
muestra su identificador `sha256:` y no la etiqueta. Docker lo hace cuando la etiqueta pasó a otra
imagen más nueva, así que no se copia aquí. El uso de memoria está en la
[tabla de componentes](#componentes-desplegados).

### Mediciones en el servidor

Los resultados están en [`docs/07-despliegue/resultados.md`](../07-despliegue/resultados.md).
Resumen de lo medido el 2026-12-08 contra la dirección pública:

| Medición | Resultado |
| --- | --- |
| TLS (testssl) | Solo TLS 1.3, HSTS de 1 año y todas las cabeceras de seguridad |
| OWASP ZAP baseline | 0 alertas altas y 0 medias; 64 reglas aprobadas |
| Lighthouse móvil | Accesibilidad 100 en inicio, asistente y consulta |
| k6, 1,000 usuarios, 2 réplicas | p95 1.94 s y 0 % de errores, después de subir la memoria de Caddy de 128 a 384 MB (antes: 6.77 % de errores) |
| k6, 1,000 usuarios, 1 réplica | p95 3.99 s y 0 % de errores: la segunda réplica reduce la espera a la mitad |
| k6, picos hasta 1,000 usuarios | p95 1.2 s y 0 % de errores |

Quedan pendientes, sin cifras inventadas: la revisión de puertos desde fuera con
`verificar-puertos.sh`, la caída de una réplica y la restauración de un respaldo en el servidor.
