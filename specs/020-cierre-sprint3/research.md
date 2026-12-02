# Investigación: Cierre del Sprint 3

**Funcionalidad**: `020-cierre-sprint3` | **Fecha**: 2026-12-02 | **Especificación**: [spec.md](spec.md)

No quedaron marcas de aclaración en la especificación. Esta investigación fija cómo se hace cada
punto abierto.

## R-01. Por qué falló el primer despliegue

**Hallazgo**: la causa está en `infra/produccion/desplegar.sh`.

- `migrar` corre con `run --rm`, que solo arranca su dependencia `postgres`.
- `actualizar()` levanta `api-a` y `api-b` con `up -d --no-deps`. En un servidor vacío nadie
  enciende `pgbouncer` ni `redis`.
- La API depende de los dos (`depends_on` con `service_healthy`), pero `--no-deps` ignora esa
  dependencia. Por eso `api-a` nunca queda sana y `esperar_sana` vence.
- La vuelta atrás tampoco funciona: `.env` no tenía `VERSION`, así que `ANTERIOR` estaba vacía. El
  script terminaba en el código 3 con un mensaje genérico.

`--no-deps` sí es correcto para las réplicas en los despliegues siguientes: evita que Compose recree
la base o la caché al actualizar una réplica.

## R-02. Asegurar los servicios de base

**Decisión**:

- Agregar un paso `asegurar_base()` que ejecuta `dc up -d postgres pgbouncer redis`, sin
  `--no-deps`, y luego `esperar_sana` para cada uno.
- Va **después** de `fijar_version` y del `pull`, y **antes** de las migraciones.

**Razones**:

- `docker compose up -d` es idempotente: si un servicio ya corre con la misma configuración e imagen
  ("Running"), no lo recrea. En los despliegues siguientes no hay reinicio ni corte.
- Si alguien cambió la configuración de un servicio de base en el `.env`, Compose lo recrea. Hoy ese
  cambio quedaría sin aplicar, así que el comportamiento nuevo es el esperado.
- El orden importa: el compose interpola `${VERSION:?}` en todo el archivo, incluso para
  `postgres`. En un primer despliegue, `VERSION` no existe hasta `fijar_version`. Si el paso fuera
  antes, `docker compose` fallaría al leer el archivo.
- No se usa `--wait` de Compose: la espera se hace con `esperar_sana`, igual que para las réplicas.
  Así el tope (`ESPERA_SANA_S`) y el registro son los mismos.

**Alternativas descartadas**:

- **Quitar `--no-deps` de las réplicas**: con las dependencias, Compose podría recrear `pgbouncer` o
  `redis` en medio de la actualización de una réplica, y se perdería el "una a la vez" sin corte.
- **`dc up -d` de todo el compose al inicio**: levantaría las réplicas con la versión nueva antes de
  las migraciones, todas a la vez.
- **Un paso aparte en `cd.yml`**: el arreglo debe valer también para el despliegue a mano con
  `./desplegar.sh`.

## R-03. Fallo de un servicio de base y código de salida

**Decisión**: si un servicio de base no queda sano a tiempo, el script hace esto:

- vuelve a fijar la `VERSION` anterior;
- registra `ERROR: <servicio> no quedó sano; no se aplicaron migraciones ni se tocó ninguna réplica`;
- sale con el código nuevo **4**.

**Razones**:

- Es un fallo de otra naturaleza que el de las migraciones (código 2): la base o la caché no están
  disponibles, no el esquema.
- Un código propio permite distinguirlo en el registro del CD.
- `cd.yml` trata cualquier código distinto de 0 como fallo, así que no hay que cambiarlo.

**Códigos de salida** (los de hoy no cambian):

| Código | Significado |
| --- | --- |
| 0 | versión nueva sana |
| 1 | falló el humo y se volvió atrás |
| 2 | fallaron las migraciones |
| 3 | falló también la vuelta atrás, o no había versión a la cual volver |
| 4 | nuevo: un servicio de base no quedó sano |

## R-04. Mensajes del primer despliegue

**Decisión**:

- **Al inicio**, si `ANTERIOR` está vacía: `primer despliegue: no hay versión anterior; si la versión
  nueva falla no habrá vuelta atrás`. Este mensaje reemplaza al de hoy, `versión actual: ninguna`.
- **Si falla el humo** sin versión anterior, el registro dice: `ERROR: primer despliegue: no hay
  versión anterior a la cual volver; revise 'docker compose ps' y los registros`. El script sale con
  3, como hoy, y no intenta `actualizar` con una versión vacía.
- Se elimina el mensaje engañoso `volviendo a ` con la versión vacía: cuando no hay versión anterior,
  ese mensaje no se escribe.

**Razón**: FR-003 pide claridad. El mensaje de hoy (`volviendo a ` seguido de nada) confunde a quien
lee el registro.

## R-05. Comprobación automática de `desplegar.sh`

**Decisión**: un script nuevo, `infra/produccion/verificar-desplegar.sh`.

- Ejecuta `desplegar.sh` con **dobles de prueba** de `docker`, `curl` y `sleep` en un directorio
  temporal antepuesto al `PATH`.
- El doble de `docker` anota cada llamada en un registro y responde así:
  - a `compose ... ps -q <servicio>`, con un id falso;
  - a `inspect`, con `healthy`, salvo para el servicio que se marque como enfermo;
  - a `run --rm migrar`, con éxito o fallo, según una variable.
- El doble de `curl` responde bien o mal según la `VERSION` del `.env` de prueba. Así se simula que
  la versión nueva falla y la anterior funciona.
- El `.env` es de prueba, con valores ficticios, en un directorio temporal.

Casos que comprueba:

1. **Primer despliegue sano**:
   - `up -d postgres pgbouncer redis` (sin `--no-deps`) va antes de `run --rm migrar`, y este antes
     de `up -d --no-deps api-a`, `api-b` y `caddy`;
   - aparece el mensaje de primer despliegue;
   - sale con 0.
2. **Despliegue siguiente sano**:
   - el mismo orden;
   - las réplicas siempre con `--no-deps`;
   - no aparece el mensaje de primer despliegue;
   - sale con 0.
3. **Servicio de base enfermo**:
   - sale con 4;
   - no hay `run --rm migrar` ni `up` de las réplicas;
   - `VERSION` vuelve a la anterior.
4. **Primer despliegue con humo fallido**:
   - sale con 3;
   - aparece el mensaje "no hay versión anterior";
   - una sola ronda de `up` de las réplicas.
5. **Despliegue siguiente con humo fallido**:
   - sale con 1;
   - vuelve a la versión anterior;
   - `VERSION` final es la anterior.
6. **Demostración encendida** (`COMPOSE_PROFILES=demostracion`): `--profile demostracion up -d
   --no-deps mailpit` va antes de `api-a`. Sin el perfil, no aparece.

**Razones**:

- No necesita Docker ni red, así que corre en segundos en el job `infra-produccion` del CI.
- Prueba el script real, sin una copia.
- El doble de `sleep` evita esperas. `ESPERA_SANA_S=1` acota el caso del servicio enfermo.
- `verificar-local.sh` no existe (supuesto de la especificación) y `verificar-buzon.sh` es de la 019,
  con otro propósito. Un script propio deja cada comprobación con un solo motivo.

**Alternativas descartadas**:

- **Levantar el compose real vacío en el CI**: construir dos imágenes y levantar 6 servicios tarda
  minutos y no prueba nada más del orden.
- **Agregar los casos a `verificar-buzon.sh`**: mezclaría dos funcionalidades.

**Prueba real obligatoria en local** (análisis G1: SC-001 pide un despliegue de verdad):

- No pertenece al CI y no es una opción de `verificar-desplegar.sh`: son los pasos del quickstart §3.
- Corre el primer despliegue con las imágenes locales de `verificar-buzon.sh --levantar` en un
  proyecto vacío, sin contenedores.
- Requiere que el humo apunte a `https://localhost:18443` (`URL_SALUD`, `CURL_INSEGURO=1`).
- Es la tarea T008. Si la memoria de la computadora no alcanza, se cierran otros programas y se
  reintenta. No se da por hecha sin correrla.

## R-06. `.version-anterior` en el repositorio

**Hallazgo**: `desplegar.sh` escribe `.version-anterior` en su propia carpeta. Al probarlo en local,
el archivo queda en `infra/produccion/` y aparecería en `git status`.

**Decisión**:

- Agregar `infra/produccion/.version-anterior` a `.gitignore`.
- `verificar-desplegar.sh` guarda el archivo si existía y lo restaura al salir. Si no existía, lo
  borra.

## R-07. Justificación de la plataforma

**Hallazgo**: no hay una decisión de arquitectura propia para elegir DigitalOcean. La elección está
en la 007:

- `specs/007-tablero-despliegue/research.md`: R-05 (Caddy), R-06 (réplicas), R-08 (sslip.io) y R-14
  (cortafuegos);
- `docs/07-despliegue/README.md`;
- el ADR-010 (Cloudflare), que cita el cortafuegos de DigitalOcean.

**Decisión**: agregar un **ADR-015 "Despliegue en un droplet de DigitalOcean con Docker Compose"**,
corto, en `docs/01-analisis-de-sistema/07-decisiones-arquitectonicas.md`:

- **Contexto**: RC10 (nube o centro de datos municipal), presupuesto del curso y equipo de una
  persona.
- **Decisión**: un droplet de 2 GB con Compose, Caddy como entrada y dos réplicas.
- **Consecuencias**: un solo servidor, sin la réplica de base de datos con conmutación del ADR-008
  ni los workers del ADR-005.
- **Alternativas**: PaaS (Render o Railway), Kubernetes administrado y el centro de datos municipal.
- **Enlaces**: la 007 y la guía del servidor.

El README del Sprint 3 la cita.

**Razón**: el entregable "plataforma de despliegue" pide una justificación. Una decisión registrada
es más fuerte que una explicación suelta, y el registro ya tiene el formato.

**Costo**:

- Se toma el **precio público mensual** del plan Basic de 2 GB / 1 CPU / 50 GB de la página de
  precios de DigitalOcean (`https://www.digitalocean.com/pricing/droplets`).
- Se anota con la fecha de consulta. Se espera USD 12 al mes; si la página da otra cifra, se usa esa.
- Sin respaldos de pago ni Spaces, que no se contrataron.
- Si la página no se puede consultar al implementar, se escribe "precio público del plan Basic de
  2 GB" con el enlace, sin cifra.

## R-08. Diagramas C4

**Decisión**:

- **Nivel 2**: se conserva el diagrama de diseño actual, renombrado "diseño objetivo". Encima se
  agrega una sección **"Contenedores desplegados en producción (Sprint 3)"** con un `flowchart`
  Mermaid nuevo:
  - Caddy, que sirve el portal y hace de proxy;
  - `api-a` y `api-b`;
  - PgBouncer, PostgreSQL 16 y Redis 7;
  - Mailpit, opcional y con línea punteada;
  - el proveedor de IA, como sistema externo;
  - las personas.

  Lleva su tabla de contenedores y una nota de diferencias con el diseño: los workers y la cola, la
  réplica de base de datos con Patroni, el almacén de objetos (los archivos viven en un volumen) y el
  SMS (no hay proveedor; va al buzón de demostración).
- **Diagrama de despliegue**: un archivo nuevo, `docs/04-modelo-c4/Despliegue-DiagramadeDespliegue.md`,
  en Mermaid `flowchart`, con nodos anidados en `subgraph`:
  - el navegador del usuario;
  - DigitalOcean (región NYC3), con su cortafuegos, el droplet (Ubuntu 24.04, `ufw`) y Docker Compose
    con sus 7 contenedores y volúmenes;
  - GitHub, con Actions (CI y CD) y GHCR.

  Las flechas muestran solo los puertos públicos (443 y 80), el SSH del CD (22) y el `pull` de
  imágenes.

**Razones**:

- El curso pide diagramas "actualizados" sin perder el diseño, que sigue siendo la meta de la Fase 2.
- Mermaid `flowchart` es el formato de los otros 4 diagramas y GitHub lo muestra. `C4Deployment` de
  Mermaid es experimental y GitHub no siempre lo muestra bien.

**Alternativas descartadas**:

- **Reemplazar el Nivel 2**: borraría el diseño que justifica los ADR-005 y ADR-008.
- **PlantUML C4**: otro formato, que GitHub no muestra sin una imagen.

## R-09. Evidencias sin secretos

**Decisión**:

- **Corridas del CD**: se citan con sus enlaces públicos y los datos de la entrada de la usuaria:
  - la fallida, 46944928904, con su causa (R-01) y el arreglo de esta funcionalidad;
  - la verde, 46956857828, con el mensaje `OK: sha-4b8bcf7 desplegada y sana`.

  `gh` no está instalado en la computadora de la usuaria, así que no se consultan más datos de las
  corridas.
- **Salud**:
  - se consulta `GET https://164-90-143-165.sslip.io/api/v1/salud` con `curl` al implementar;
  - es el endpoint público del propio sistema, sin datos personales;
  - se anota la respuesta y la fecha y hora (UTC);
  - si no responde, se anota la respuesta de la entrada con su fecha, 2026-12-02.
- **Contenedores sanos**:
  - se documenta el comando `docker compose -p licencias ps --format 'table {{.Service}}\t{{.Status}}'`,
    que solo muestra el servicio y el estado, para que la usuaria lo corra en el servidor;
  - se anota la lista que ella entregue;
  - mientras no la entregue, queda la lista esperada de 7 servicios, marcada **"por confirmar en el
    servidor"**;
  - el implementador no entra al servidor.
- **Revisión final**: una búsqueda en los documentos nuevos y cambiados de patrones de claves
  (`$2a$`, `$2b$`, `PASSWORD=`, `_CLAVE=`, `TOKEN=`, `KEY=`, `-----BEGIN`) y de `NOMBRE=valor`, que
  debe dar 0 resultados con valor.

## R-10. Documento del Sprint 3

**Decisión**:

- `docs/09-sprint-3/README.md`, con una sección por cada entregable y una de evidencias, igual que
  `docs/08-sprint-2/README.md`. El orden de las secciones lo fija
  [contracts/docs-sprint3.md](contracts/docs-sprint3.md).
- No se duplica la guía del servidor: se enlaza.
- **Secretos del CD**: solo por nombre (`SSH_LLAVE`, `SSH_HUELLA_SERVIDOR`, `SERVIDOR_IP`,
  `SERVIDOR_USUARIO`; `GITHUB_TOKEN` es automático).
- **Variables del servidor**: solo por nombre, tomadas de `infra/produccion/.env.ejemplo`.
- **Controles del CI**: los 6 jobs de `ci.yml` (`compilacion`, `pruebas`, `cobertura`,
  `regla-dependencia`, `contrato` e `infra-produccion`), con los flujos aparte (`e2e`, `postman`,
  `k6`, `carga-sprint2`, `calidad-produccion`) y el que despliega (`cd`).
- **Recorrido de punta a punta** que se demuestra:
  1. el administrado usa el asistente y confirma su identidad con el código del buzón;
  2. presenta la solicitud;
  3. la mesa de partes la recibe;
  4. la evalúa;
  5. se emite la esquela;
  6. la caja registra el pago;
  7. se registra la ITSE;
  8. se emite la licencia con QR;
  9. se verifica el QR en público.

  Está basado en los usuarios de `sembrar-demostracion.js`, sin escribir sus claves.

## R-11. `resultados.md` y el README

**Decisión**:

- **`docs/07-despliegue/resultados.md`**: una sección nueva al inicio, "Despliegue real (020)", con la
  fecha, la versión `sha-4b8bcf7`, las dos corridas y la salud.
  - Las tablas de puertos, TLS, ZAP, Lighthouse y k6 siguen en **pendiente**.
  - Se agrega una nota que nombra las 3 pendientes que pide la entrada (k6 contra el servidor,
    testssl y `verificar-puertos.sh`) y el comando o flujo de cada una.
  - No se inventa ninguna cifra.
- **README principal**: una sección "Sistema en línea", después de "Descripción", con la URL y el
  enlace a `docs/09-sprint-3/README.md`. Son 3 a 5 líneas.
