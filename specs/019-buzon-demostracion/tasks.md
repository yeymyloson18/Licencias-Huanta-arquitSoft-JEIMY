# Tareas: Buzón de demostración protegido en producción (019)

**Entrada**: los documentos de diseño de `specs/019-buzon-demostracion/`:
- plan.md y spec.md, sin aclaraciones;
- research.md, con las decisiones R-01 a R-10;
- data-model.md, contracts/produccion-buzon.md y quickstart.md.

**Pruebas**: incluidas, porque el principio V de la constitución lo exige y la entrada las pide. Cada
prueba se escribe primero y debe fallar antes de implementar.

**Reglas fijas de la usuaria**:
- un commit por fase, sin push hasta que ella lo apruebe y sin abrir PR;
- solo cambian la configuración, la infraestructura y la documentación. El dominio, los casos de
  uso, `docs/06-contrato-api/`, `packages/contracts/`, `docs/05-modelo-de-datos/` y Prisma no cambian;
- nunca se muestra ni se usa la clave de `infra/.env`. Las comprobaciones del compose de producción
  usan su propio `.env` de prueba, con valores ficticios generados en el scratchpad o en un
  directorio temporal, nunca en el repositorio;
- ningún secreto en el repositorio. El único hash que se sube es el valor por defecto que nadie puede
  usar: su clave se genera al azar y se descarta sin imprimirla;
- la integración de la API, si se corre, va contra PostgreSQL temporal en 5433 y Redis temporal en
  6380.

## Formato: `[ID] [P?] [Historia] Descripción`

- **[P]**: se puede hacer en paralelo (otros archivos y sin depender de tareas pendientes).
- **[US1] a [US3]**: la historia de usuario de spec.md.
- Las rutas son desde la raíz del repositorio.

---

## Fase 1: Preparación y base de la comprobación

**Propósito**: guardar cómo está hoy y dejar el script de comprobación que usan las historias 2 y 3.

- [X] T001 Guardar la línea base en el scratchpad, sin tocar el repositorio:
  - las cabeceras globales y las de `/api/docs*` de `infra/produccion/Caddyfile`, copiadas tal cual,
    para compararlas en SC-006;
  - la salida de `docker compose -f infra/produccion/docker-compose.yml --env-file <env de prueba> config --services`;
  - el resultado de `cd apps/api && npx jest --selectProjects unit`.
- [X] T002 Crear `infra/produccion/verificar-buzon.sh`, POSIX `sh` con `set -eu` y comentarios en
  español como los demás scripts, con el **nivel estático**:
  - genera en un directorio temporal (`mktemp -d`, que se borra con `trap`) un `.env` de prueba con
    valores ficticios aleatorios (`DOMINIO=localhost`, imágenes locales y secretos con
    `openssl rand`);
  - comprueba `docker compose config -q` sin el perfil y con `COMPOSE_PROFILES=demostracion`;
  - con `docker compose config --format json`, comprueba que `mailpit` no tenga `ports` y que solo
    `caddy` publique puertos;
  - corre `caddy validate --adapter caddyfile` en un contenedor `caddy:2.8-alpine`, con el Caddyfile
    del repositorio montado y las variables del compose resuelto, con y sin `BUZON_USUARIO` y
    `BUZON_CLAVE_HASH`;
  - imprime `OK <comprobación>` o `FALLA <comprobación>` por cada una y sale con 1 si alguna falla;
  - nunca imprime valores del `.env`.

  En este punto debe **fallar** en "mailpit existe con el perfil" y en "mailpit sin puertos", porque
  todavía no existe.
- [X] T003 Commit de la fase: `chore(019): línea base y comprobación estática del buzón`.

---

## Fase 2: Historia de usuario 1 — La API arranca con el buzón solo si se activa (Prioridad: P1) 🎯 MVP

**Objetivo**: FR-001 a FR-005. En producción, `buzon` solo con `BUZON_DEMOSTRACION=si`, `simulado`
nunca, y un aviso al arrancar sin datos personales.

**Prueba independiente**: `cd apps/api && npx jest --selectProjects unit test/unit/compartido/configuracion.spec.ts`
con la tabla de reglas de data-model.md.

### Pruebas primero

- [X] T004 [US1] En `apps/api/test/unit/compartido/configuracion.spec.ts`, agregar los casos nuevos
  (deben fallar antes de T006 a T008):
  - `BUZON_DEMOSTRACION` sin valor devuelve `buzonDemostracion: false` (por defecto `no`);
  - `BUZON_DEMOSTRACION: 'quizas'` impide el arranque y el mensaje contiene `BUZON_DEMOSTRACION`
    (FR-001);
  - en producción, sin `BUZON_DEMOSTRACION` y con `BUZON_DEMOSTRACION: 'no'`, `ENVIO_OTP: 'buzon'` y
    `ENVIO_AVISOS: 'buzon'` siguen rechazados con "El buzón de pruebas no se permite en producción"
    (FR-002). La prueba existente "rechaza el buzón de pruebas…" se mantiene;
  - en producción con `BUZON_DEMOSTRACION: 'si'`:
    - `ENVIO_OTP: 'buzon'` y `ENVIO_AVISOS: 'buzon'` se aceptan con `buzonDemostracion: true`;
    - solo `ENVIO_OTP: 'buzon'` (avisos `simulado`) se acepta con `true`;
    - solo `ENVIO_AVISOS: 'buzon'` (con `ENVIO_OTP` válido) se acepta con `true`;
  - en producción, `ENVIO_OTP: 'simulado'` con `BUZON_DEMOSTRACION: 'si'` sigue rechazado y nombra
    `ENVIO_OTP` (FR-003);
  - en producción, `ENVIO_OTP: 'sms'` con `BUZON_DEMOSTRACION: 'si'` sigue rechazado por falta de
    proveedor y sin `buzonDemostracion` (caso límite "activación sin uso");
  - en desarrollo y en pruebas, con `buzon` o `simulado` y `BUZON_DEMOSTRACION` en `si` o `no`, se
    acepta como hoy con `buzonDemostracion: false` (FR-004);
  - `avisoBuzonDemostracion` devuelve exactamente
    `'buzón de demostración activo: los códigos no se envían por SMS'` cuando `buzonDemostracion` es
    `true`, y `null` cuando es `false`. El texto no contiene dígitos, `@` ni valores de las variables
    (FR-005);
  - el `toEqual` de la configuración completa que ya existe incluye `buzonDemostracion: false`.
- [X] T005 [P] [US1] Crear `apps/api/test/unit/compartido/crear-configuracion.spec.ts` para la
  función nueva `crearConfiguracion(env)` de `configuracion.ts`, que es la fábrica de `CONFIGURACION`,
  extraída para probarla sin Nest. Con `jest.spyOn(Logger.prototype, 'warn')`, comprobar que:
  - escribe el aviso una sola vez, con el contexto `Configuracion`, cuando `buzonDemostracion` es
    verdadero;
  - no escribe nada cuando es falso;
  - devuelve la misma configuración que `cargarConfiguracion`.

### Implementación

- [X] T006 [US1] En `apps/api/src/compartido/infraestructura/configuracion.ts`, agregar al esquema
  zod `BUZON_DEMOSTRACION: z.enum(['si', 'no']).default('no')`, con un comentario de la 019
  (research R-02).
- [X] T007 [US1] En el mismo archivo, cambiar las reglas de producción. Las dos condiciones de
  `buzon`, para `ENVIO_OTP` y para `ENVIO_AVISOS`, solo rechazan si `datos.BUZON_DEMOSTRACION !== 'si'`,
  con los mismos mensajes de hoy. La de `simulado` no cambia. Agregar `buzonDemostracion: boolean` a
  `Configuracion`, con su JSDoc, y devolverlo según data-model.md: `NODE_ENV === 'production'`,
  `BUZON_DEMOSTRACION === 'si'`, y `ENVIO_OTP === 'buzon'` o `ENVIO_AVISOS === 'buzon'`.
- [X] T008 [US1] En el mismo archivo, exportar:
  - `MENSAJE_BUZON_DEMOSTRACION`;
  - `avisoBuzonDemostracion(configuracion: Pick<Configuracion, 'buzonDemostracion'>): string | null`;
  - `crearConfiguracion(env)`, que llama a `cargarConfiguracion` y, si hay aviso, escribe
    `new Logger('Configuracion').warn(aviso)`.

  En `apps/api/src/compartido/compartido.module.ts`, cambiar la fábrica de `CONFIGURACION` a
  `() => crearConfiguracion(process.env)`.
- [X] T009 [US1] Revisar con grep si otros archivos crean `Configuracion` a mano y necesitan el
  campo nuevo (`apps/api/test/apoyo/`, por ejemplo), y agregarlo. Correr
  `npm run typecheck`, `npm run lint`, `cd apps/api && npx jest --selectProjects unit` y
  `npm run regla-dependencia`. Todo en verde.
- [X] T010 [US1] Correr la integración de la API contra PostgreSQL temporal en 5433 y Redis temporal
  en 6380 (`prisma migrate deploy` y luego `npx jest --selectProjects integracion --runInBand`).
  Debe seguir en verde, y al final se quitan los contenedores temporales.
- [X] T011 [US1] Marcar las tareas y hacer el commit
  `feat(019): activación explícita del buzón de demostración en producción`.

**Punto de control**: la regla y el aviso de la API están probados. La API ya podría arrancar en
producción con el buzón activado.

---

## Fase 3: Historia de usuario 2 — Buzón protegido en `/buzon/` (Prioridad: P1)

**Objetivo**: FR-006 a FR-008 y FR-010 a FR-013. Mailpit sin puertos, solo en memoria y con tope;
Caddy con usuario y clave, con cabeceras propias en `/buzon` y las de hoy en el resto.

**Prueba independiente**: `sh infra/produccion/verificar-buzon.sh` (estático) y
`sh infra/produccion/verificar-buzon.sh --levantar` (401 y 200, cabeceras, puertos y aviso).

### Pruebas primero

- [X] T012 [US2] Ampliar el nivel `--levantar` de `infra/produccion/verificar-buzon.sh`:
  - construye en local las imágenes de la API (`apps/api/Dockerfile`) y del portal
    (`apps/web/Dockerfile`, `target produccion`) con etiquetas locales;
  - levanta el compose de producción con el `.env` de prueba (`DOMINIO=localhost`, `PUERTO_HTTP` y
    `PUERTO_HTTPS` altos y libres, `COMPOSE_PROFILES=demostracion`, `ENVIO_OTP=buzon`,
    `ENVIO_AVISOS=buzon` y `BUZON_DEMOSTRACION=si`), con un usuario de prueba y el hash de una clave
    aleatoria generada en el momento con `caddy hash-password`;
  - aplica las migraciones con el perfil `migrar`;
  - espera a que esté sano y comprueba con `curl -k`:
    - `/buzon/` responde 401 sin credenciales, con `WWW-Authenticate: Basic`;
    - responde 401 con credenciales malas;
    - responde 200 con las correctas;
    - lleva la CSP de research R-06, `X-Frame-Options: SAMEORIGIN`,
      `X-Robots-Tag: noindex, nofollow` y `Cache-Control: no-store`, y no lleva
      `Cross-Origin-Embedder-Policy`;
    - `/` y `/api/v1/salud` llevan las mismas cabeceras de la línea base de T001 (SC-006);
  - `docker compose ps --format json` muestra puertos solo en `caddy` (SC-004);
  - `docker compose logs api-a` tiene el aviso exactamente una vez;
  - con `--dejar`, no baja nada e imprime la dirección, el usuario y la clave de prueba, que son
    ficticios y de un solo uso. Si no, baja todo con `down -v` del proyecto de prueba (nombre propio,
    `-p licencias-verificacion`, para no tocar otros contenedores).

  Debe fallar antes de T013 a T016.

### Implementación

- [X] T013 [US2] En `infra/produccion/docker-compose.yml`, agregar el servicio `mailpit` (research
  R-04 y el contrato):
  - `image: axllent/mailpit:v1.33.0` y `profiles: ['demostracion']`;
  - `restart: unless-stopped`, **sin `ports`**;
  - `environment`: `MP_WEBROOT: /buzon/`, `MP_MAX_MESSAGES: 200` y `MP_DISABLE_VERSION_CHECK: 'true'`;
  - `tmpfs: ['/tmp:size=32m']`;
  - `healthcheck` con `['CMD', '/mailpit', 'readyz']`;
  - `deploy.resources.limits.memory: 64m`;
  - un comentario que explique por qué existe (019) y que solo vive con el perfil.
- [X] T014 [US2] En el ancla `x-api` del mismo archivo, agregar a `environment`, con un comentario
  de la 019:
  - `ENVIO_AVISOS: ${ENVIO_AVISOS:-simulado}`;
  - `SMTP_BUZON_URL: ${SMTP_BUZON_URL:-smtp://mailpit:1025}`;
  - `BUZON_DEMOSTRACION: ${BUZON_DEMOSTRACION:-no}`;
  - `DOCS_API: ${DOCS_API:-}`.

  Sin `depends_on` hacia `mailpit` (research R-07).
- [X] T015 [US2] En el servicio `caddy` del mismo archivo, agregar `BUZON_USUARIO: ${BUZON_USUARIO:-sin-buzon}`
  y `BUZON_CLAVE_HASH`:
  - su valor por defecto es el hash bcrypt de una clave aleatoria de 48 bytes, generada con
    `docker run --rm caddy:2.8-alpine caddy hash-password --plaintext "$(openssl rand -base64 48)"`
    dentro de una sola orden que no la imprime ni la guarda;
  - los `$` del hash se escapan como `$$`;
  - un comentario explica que nadie conoce esa clave y que `/buzon` siempre responde 401 sin el
    `.env`;
  - se comprueba con `docker compose config` que el valor resuelto empieza con `$2a$` (research
    R-05).
- [X] T016 [US2] En `infra/produccion/Caddyfile`, antes de `handle /api/docs*`, agregar:
  - `@buzon path /buzon /buzon/*`;
  - `handle @buzon`, con:
    - `basic_auth { {$BUZON_USUARIO} {$BUZON_CLAVE_HASH} }`;
    - un `header` que pone la CSP de research R-06, `X-Frame-Options "SAMEORIGIN"`,
      `X-Robots-Tag "noindex, nofollow"` y `Cache-Control "no-store"`, y quita
      `-Cross-Origin-Embedder-Policy`;
    - `reverse_proxy mailpit:8025 { header_down -Content-Security-Policy header_down -X-Frame-Options }`;
  - comentarios de la 019 como los de `/api/docs`.

  No tocar el bloque `header` global ni las demás rutas.
- [X] T017 [US2] Correr `sh infra/produccion/verificar-buzon.sh` (estático) y
  `sh infra/produccion/verificar-buzon.sh --levantar`. Las dos en verde. Anotar en research R-05 lo
  que haya resultado distinto de lo previsto.
- [X] T018 [US2] Hacer la prueba manual en Chrome (quickstart §4):
  - levantar con `--levantar --dejar`;
  - pedir un código entrando como personal y otro verificando una identidad de demostración;
  - abrir `/buzon/` con las credenciales de prueba;
  - comprobar que se ve el mensaje (iframe), que la lista se actualiza sola (WebSocket) y que la
    consola no tiene violaciones de CSP;
  - completar los dos flujos midiendo el tiempo (SC-005, menos de 2 minutos cada uno).

  Si la CSP necesita otra fuente, ajustarla en el Caddyfile y en `verificar-buzon.sh`, y anotarlo
  en research R-06. Probar también el caso "buzón apagado con credenciales correctas": parar
  `mailpit`, ver 502 sin cuerpo y confirmar que el resto del sitio sigue bien (FR-013). Al terminar,
  bajar el proyecto de prueba.
- [X] T019 [US2] Marcar las tareas y hacer el commit
  `feat(019): buzón de demostración protegido en producción`.

**Punto de control**: el buzón funciona en la producción levantada en local, protegido y sin puertos.

---

## Fase 4: Historia de usuario 3 — Encender y apagar siguiendo la guía (Prioridad: P2)

**Objetivo**: FR-009, FR-014 y FR-015. El despliegue respeta el perfil, y la guía explica el
encendido, el apagado y Swagger.

**Prueba independiente**: seguir la guía con el compose de producción en local. `desplegar.sh`
levanta `mailpit` solo con el perfil.

- [X] T020 [US3] En `infra/produccion/desplegar.sh`, agregar la función `perfil_demostracion()`, que
  lee `COMPOSE_PROFILES` con `leer_variable` y responde verdadero si contiene `demostracion`. En
  `actualizar()`, antes del bucle de las réplicas, si el perfil está, correr
  `dc --profile demostracion up -d --no-deps mailpit` y `esperar_sana mailpit`, con `registrar`. Sin
  el perfil, no se toca `mailpit`. No cambian los códigos de salida, el humo ni la vuelta atrás.
  Actualizar el comentario de cabecera.
- [X] T021 [US3] Probar `desplegar.sh` en local contra el proyecto de prueba de
  `verificar-buzon.sh` (`--levantar --dejar`):
  - con `SIN_PULL=1`, `CURL_INSEGURO=1`, `URL_SALUD=https://localhost:<puerto>/api/v1/salud`,
    `ENV_ARCHIVO` apuntando al `.env` de prueba y `COMPOSE_PROJECT_NAME=licencias-verificacion`;
  - con el perfil, `mailpit` queda arriba y sano;
  - sin el perfil (quitado del `.env` de prueba y `mailpit` parado antes), `mailpit` no se crea.

  Si conviene, agregar este caso como opción `--desplegar` de `verificar-buzon.sh`. Bajar todo al
  terminar.
- [X] T022 [P] [US3] En `infra/produccion/.env.ejemplo`, agregar los nombres sin valores, con
  comentarios:
  - una sección "Demostración (019)" con `COMPOSE_PROFILES`, `ENVIO_AVISOS`, `BUZON_DEMOSTRACION`,
    `BUZON_USUARIO` y `BUZON_CLAVE_HASH` (con la nota de las comillas simples), `DOCS_API` y
    `IDENTIFICACION_MODO`;
  - las tres `ORIENTACION_*`, si faltan;
  - `ENVIO_OTP`, que ya está, se mueve a esa sección.
- [X] T023 [US3] En `docs/07-despliegue/guia-vps.md`, en el paso 7, agregar un bloque "Demostración
  para la defensa (019)" con las líneas del `.env`:
  - `COMPOSE_PROFILES=demostracion`, `ENVIO_OTP=buzon`, `ENVIO_AVISOS=buzon`,
    `BUZON_DEMOSTRACION=si`, `BUZON_USUARIO=...`, `BUZON_CLAVE_HASH='...'` (entre comillas simples),
    `IDENTIFICACION_MODO=demostracion` y las tres `ORIENTACION_*`;
  - el comando interactivo `docker run --rm -it caddy:2.8-alpine caddy hash-password`, que pide la
    clave sin dejarla en el historial;
  - una advertencia: encender los dos juntos, el perfil y `ENVIO_OTP=buzon`;
  - cómo entrar a `https://<DOMINIO>/buzon/`.
- [X] T024 [US3] En la misma guía, agregar dos secciones:
  - **"Documentación interactiva de la API para la demostración"**: `DOCS_API=true` en `.env`,
    `docker compose up -d api-a api-b`, abrir `/api/docs`, y para apagarla borrar la línea y repetir;
  - **"Apagar el buzón después de la defensa"**: los pasos de research R-09, con
    `docker compose --profile demostracion rm -sf mailpit`, y la consecuencia escrita claro: sin un
    proveedor de SMS, la API de producción no arranca sin el buzón. Hay dos caminos: dejar el
    sistema apagado (`docker compose down`, sin `-v`), o mantener la demostración y cambiar la clave
    del buzón.

  Actualizar el índice de la guía si lo tiene.
- [X] T025 [US3] Marcar las tareas y hacer el commit
  `feat(019): despliegue y guía del buzón de demostración`.

---

## Fase 5: Cierre

- [X] T026 [P] En `.github/workflows/ci.yml`, agregar el job `infra-produccion`:
  - `ubuntu-latest`, `timeout-minutes: 10`;
  - checkout y `sh infra/produccion/verificar-buzon.sh`, solo el nivel estático;
  - sin secretos.
- [X] T027 [P] En `docs/01-analisis-de-sistema/07-decisiones-arquitectonicas.md`, agregar la fila y
  la sección **ADR-014: Buzón de demostración protegido en producción**:
  - contexto;
  - las alternativas de research R-01;
  - la decisión;
  - consecuencias:
    - ✅ el doble factor completo en la defensa;
    - ✅ sin puertos nuevos;
    - ⚠️ los códigos en claro dentro del servidor mientras dure;
    - ⚠️ sin SMS la API no arranca al apagarlo.

  Agregar también una línea en ADR-007 que remita al ADR-014.
- [X] T028 [P] En `docs/07-despliegue/resultados.md`, agregar la sección "Buzón de demostración
  (019)" con lo que salió de `verificar-buzon.sh` (estático y `--levantar`), de la prueba manual y
  de los tiempos de SC-005, tal como salieron.
- [X] T029 Comprobar los límites (FR-017):
  - `git diff main --stat -- docs/06-contrato-api docs/05-modelo-de-datos packages/contracts apps/api/prisma apps/api/src/modulos`
    vacío;
  - `npm run formato`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run regla-dependencia`
    y `npm run contrato` en verde;
  - si se tocó algo que use `infra/docker-compose.yml` de desarrollo, que no debería, correr las E2E
    con la regla de `infra/.env`.
- [X] T030 Revisar que spec.md, plan.md, research.md, el contrato y quickstart.md coincidan con lo
  implementado, y anotar los cambios. Marcar las tareas y hacer el commit
  `docs(019): ADR-014, resultados y cierre del buzón de demostración`.

---

## Dependencias y orden

- **Fase 1** primero: el script base lo usan las historias 2 y 3.
- **US1 (fase 2)** no depende de la infraestructura. Es el MVP: sin ella, la API no arranca con el
  buzón.
- **US2 (fase 3)** depende de US1, porque `--levantar` necesita que la API acepte el buzón en
  producción, y de la fase 1.
- **US3 (fase 4)** depende de US2: despliega y documenta el servicio y las variables que agrega US2.
- **Cierre (fase 5)** después de todo. T026, T027 y T028 van en paralelo.

## Paralelo dentro de cada historia

- **US1**: T005 en paralelo con T004, porque son otros casos. T006 a T008 son el mismo archivo, en
  orden.
- **US2**: T013 a T015 tocan el mismo `docker-compose.yml`, en orden. T016 (Caddyfile) puede ir en
  paralelo con T013 a T015.
- **US3**: T022 (`.env.ejemplo`) en paralelo con T020 y T023.

## Estrategia

1. **MVP**: fases 1 y 2. La API acepta el buzón en producción solo con la activación y lo avisa. Se
   puede revisar con las pruebas unitarias.
2. **Fase 3**: el buzón protegido funciona en la producción levantada en local. Es lo que necesita
   la defensa.
3. **Fase 4**: el despliegue y la guía lo dejan reproducible en el servidor.
4. **Fase 5**: el CI vigila la infraestructura y la decisión queda registrada.

Hay un commit por fase (T003, T011, T019, T025 y T030), sin push hasta que la usuaria lo apruebe.

## Resultado de la implementación (2026-12-02)

**Pruebas**:
- API: unitarias **1,589** (antes 1,574) e integración **790**, en verde.
- Portal: **1,032**, sin cambios.
- `verificar-buzon.sh`: el nivel estático da **10 de 10** y `--levantar` da **56 de 56**.
- Prueba en el navegador: sin violaciones de CSP.
- `desplegar.sh`: probado con y sin el perfil.
- Formato, lint, tipos, regla de dependencia y contrato: en verde. El contrato tiene las mismas 6
  advertencias de antes.
- Límites: `git diff main` está vacío en el contrato, el modelo de datos, `packages/contracts`,
  Prisma, `apps/api/src/modulos`, `apps/web` e `infra/docker-compose.yml` de desarrollo.

**Diferencias con lo planeado**:
- **Cabeceras de Caddy (research R-05)**:
  - El bloque global borraba `Server`, y por eso Caddy lo aplicaba al final, pisando las cabeceras
    de `/buzon` y también la CSP de `/api/docs`, que estaba rota desde la 008.
  - Se dividió en dos bloques, comunes y estrictas, todos con `defer`.
  - El portal y la API conservan exactamente sus cabeceras. `/api/docs` recibe por fin su CSP.
  - Se actualizó la prueba de la 008 que lee el Caddyfile (`cabeceras-config.spec.ts`).
- **T018**: en lugar de Chrome a mano, se usó Playwright con Chromium headless sobre la producción
  levantada en local. El tiempo de una persona en la defensa (SC-005) queda pendiente para el
  servidor (`docs/07-despliegue/resultados.md`).
- **Mensajes de solo texto**: los códigos de la API lo son, y Mailpit los muestra sin iframe.
  `frame-src` y `frame-ancestors 'self'` quedan para los mensajes HTML.
- **Hallazgos del análisis incorporados**:
  - C1: con el buzón apagado, el código falla con 503 sin datos internos ni personales;
  - U1: el portal conserva sus 9 cabeceras, comprobadas en vivo;
  - U2: `/api/docs/` con `DOCS_API=true`;
  - I1: el aviso es por réplica;
  - I2: el plan tiene las 5 fases;
  - A1: FR-011 remite a R-06.
- **Corrección en spec.md**: los avisos al buzón con el código simulado no se aceptan, porque el
  código no tiene otro modo válido en producción.
- **Agregado**: `verificar-puertos.sh` también comprueba que 1025 y 8025 estén cerrados, y
  `.gitignore` ignora `.verificacion-buzon.env`.

