# Tareas: Cierre del Sprint 3 (020)

**Entrada**: los documentos de diseño de `specs/020-cierre-sprint3/`:

- plan.md y spec.md, sin aclaraciones;
- research.md, con las decisiones R-01 a R-11;
- data-model.md, contracts/desplegar.md, contracts/docs-sprint3.md y quickstart.md.

**Pruebas**: incluidas para el único cambio de comportamiento, `desplegar.sh`, porque el principio V
de la constitución lo exige. La prueba se escribe primero y debe fallar antes del arreglo. La
documentación se comprueba con la revisión de enlaces, de servicios y de secretos.

**Reglas fijas de la usuaria**:

- **Commits**: un commit por fase, sin push hasta que ella lo apruebe y sin abrir PR.
- **Sin cambios en el sistema**: `apps/`, `packages/`, `docs/06-contrato-api/`,
  `docs/05-modelo-de-datos/` y Prisma no cambian.
- **Sin secretos**: ningún secreto ni valor del `.env` del servidor en el repositorio. Nunca se usa
  ni se muestra la clave de `infra/.env`. Las pruebas usan un `.env` de prueba ficticio en un
  directorio temporal.
- **Servidor**: no se entra al servidor ni se despliega. Lo único que se consulta del sistema en
  línea es `GET /api/v1/salud`, que es pública.

## Formato: `[ID] [P?] [Historia] Descripción`

- **[P]**: se puede hacer en paralelo (otros archivos y sin depender de tareas pendientes).
- **[US1] a [US4]**: la historia de usuario de spec.md.
- Las rutas son desde la raíz del repositorio.

---

## Fase 1: Preparación

**Propósito**: guardar cómo está hoy, para comparar al final.

- [X] T001 Guardar la línea base en el scratchpad, sin tocar el repositorio:
  - la salida de `sh infra/produccion/verificar-buzon.sh`, que debe salir con 0;
  - la lista de servicios de `docker compose -f infra/produccion/docker-compose.yml --env-file <env de prueba ficticio> --profile demostracion config --services`;
  - una copia de `infra/produccion/desplegar.sh` para comparar los códigos 0 a 3 al final.

---

## Fase 2: Historia de usuario 1: el primer despliegue en un servidor vacío sale en verde (Prioridad: P1) 🎯 MVP

**Meta**: que `desplegar.sh` levante y espere los servicios de base, distinga el primer despliegue y
no cambie los despliegues siguientes (FR-001 a FR-006).

**Prueba independiente**: `sh infra/produccion/verificar-desplegar.sh` termina con los 6 casos `OK` y
sale con 0.

### Prueba (se escribe primero y debe fallar)

- [X] T002 [US1] Crear `infra/produccion/verificar-desplegar.sh`, en POSIX `sh` con `set -eu` y
  comentarios en español, con el formato de salida de `verificar-buzon.sh` (`OK …` / `FALLA …`):
  - **Directorio temporal**: `mktemp -d`, que se borra con `trap`. Dentro:
    - un `bin/` antepuesto al `PATH`;
    - el `.env` de prueba ficticio (`DOMINIO=localhost`, `IMAGEN_API` e `IMAGEN_PORTAL` falsas y
      secretos de prueba), con o sin `VERSION` y con o sin `COMPOSE_PROFILES=demostracion` según
      el caso;
    - el registro de llamadas.
  - **Doble de `docker`**:
    - anota cada llamada completa en el registro;
    - con `compose … ps -q <servicio>` imprime `id-<servicio>`;
    - con `inspect … id-<servicio>` imprime `healthy`, salvo para el servicio de `DOBLE_ENFERMO`,
      que imprime `starting`;
    - con `compose … run --rm migrar` sale con el valor de `DOBLE_MIGRAR` (por defecto 0);
    - con `pull` y `up`, sale con 0.
  - **Doble de `curl`**: sale con 0 salvo que la `VERSION` del `.env` de prueba sea la de
    `DOBLE_HUMO_FALLA`.
  - **Doble de `sleep`**: no hace nada.
  - **Cómo se llama a `desplegar.sh`**: con `ENV_ARCHIVO=<env de prueba>`, `ESPERA_SANA_S=1`,
    `SIN_PULL=1` y `URL_SALUD=https://localhost/api/v1/salud`.
  - **`.version-anterior`**: guarda el `infra/produccion/.version-anterior` si existía y lo restaura
    al salir; si no existía, lo borra.
  - **Los 6 casos de research R-05**, cada uno con el código de salida esperado, el orden de las
    llamadas (por número de línea en el registro) y los mensajes de contracts/desplegar.md:
    1. Primer despliegue sano: sale con 0.
       - `up -d postgres pgbouncer redis` sin `--no-deps` va antes de `run --rm migrar`.
       - `run --rm migrar` va antes de `up -d --no-deps api-a`, `api-b` y `caddy`.
       - Está el mensaje `primer despliegue: no hay versión anterior`.
    2. Despliegue siguiente sano (`VERSION=sha-aaaaaaa`): sale con 0.
       - El mismo orden.
       - Las réplicas solo con `--no-deps`.
       - No está el mensaje de primer despliegue.
    3. Servicio de base enfermo (`DOBLE_ENFERMO=redis`, con versión anterior): sale con 4.
       - No hay `run --rm migrar` ni `up` de las réplicas.
       - `VERSION` del `.env` vuelve a `sha-aaaaaaa`.
       - Está el mensaje `redis no quedó sano`.
    4. Primer despliegue con humo fallido: sale con 3.
       - Está el mensaje `primer despliegue: no hay versión anterior a la cual volver`.
       - `up -d --no-deps api-a` aparece una sola vez.
       - No está `volviendo a `.
    5. Despliegue siguiente con humo fallido: sale con 1.
       - Está `vuelta atrás completa`.
       - `VERSION` final es `sha-aaaaaaa`.
    6. Perfil de demostración:
       - con `COMPOSE_PROFILES=demostracion`, `--profile demostracion up -d --no-deps mailpit` va
         antes de `api-a`;
       - sin el perfil, `mailpit` no aparece.
  - Sale con 1 si algún caso falla y nunca imprime valores del `.env`.

  Debe **fallar** con el script de hoy en los casos 1 (no hay `up` de la base ni mensaje), 3 (no
  sale con 4) y 4 (no hay mensaje).
- [X] T003 [US1] Ejecutar `sh infra/produccion/verificar-desplegar.sh` y anotar en el scratchpad qué
  casos fallan antes del arreglo. Deben ser los esperados en T002, y los casos 2, 5 y 6 deben pasar.

### Arreglo

- [X] T004 [US1] En `infra/produccion/desplegar.sh`, según contracts/desplegar.md y research R-02 a
  R-04:
  - agregar `asegurar_base()`:
    - registra `asegurando los servicios de base (postgres, pgbouncer, redis)`;
    - corre `dc up -d postgres pgbouncer redis`, sin `--no-deps`;
    - corre `esperar_sana` de cada uno; si uno falla, registra `ERROR: <servicio> no quedó sano; no
      se aplicaron migraciones ni se tocó ninguna réplica` y devuelve 1;
    - al terminar, registra `servicios de base sanos`.
  - llamarla después de `fijar_version` y del `pull`, antes de `aplicando migraciones`. Si falla:
    `fijar_version "$ANTERIOR"` y `exit 4`;
  - al inicio, si `ANTERIOR` está vacía, registrar `primer despliegue: no hay versión anterior; si
    la versión nueva falla no habrá vuelta atrás` y `nueva: <nueva>`. Si no, el mensaje de hoy;
  - si falla el humo y `ANTERIOR` está vacía, no escribir `volviendo a`: registrar `ERROR: primer
    despliegue: no hay versión anterior a la cual volver; revise 'docker compose ps' y los
    registros` y `exit 3`. El resto de la vuelta atrás queda igual;
  - actualizar el comentario de cabecera con el paso nuevo y el código 4.
- [X] T005 [P] [US1] Agregar `infra/produccion/.version-anterior` a `.gitignore`, con un comentario
  `# 020`.
- [X] T006 [US1] En `.github/workflows/ci.yml`, job `infra-produccion`:
  - agregar el paso `Primer despliegue y despliegues siguientes (desplegar.sh)` con
    `run: sh infra/produccion/verificar-desplegar.sh`, después del paso de la 019;
  - actualizar el comentario del job.
- [X] T007 [US1] Volver a ejecutar `sh infra/produccion/verificar-desplegar.sh`, que debe dar 6 de 6
  `OK` y salida 0, y `sh infra/produccion/verificar-buzon.sh`, que debe salir con 0.
  - Comprobar que `git status` no muestra `.version-anterior`.
  - Comprobar con `git diff` que los códigos 0 a 3 y los pasos 5 a 9 de contracts/desplegar.md no
    cambiaron.
- [X] T008 [US1] Hacer el primer despliegue real en local según el §3 de quickstart.md, con el
  proyecto `licencias-verificacion` vacío. Es obligatorio porque confirma SC-001.
  - Comprobar el mensaje de primer despliegue, que `postgres`, `pgbouncer` y `redis` estén sanos
    antes de `migrar`, y la salida 0.
  - Bajarlo todo con `down -v` y borrar las imágenes y el `.env` de prueba.
  - Si falla por memoria, cerrar otros programas y reintentar. La fase no se cierra sin esta
    prueba en verde.
- [X] T009 [US1] Commit de la fase: `fix(020): el primer despliegue levanta los servicios de base`.

**Punto de control**: el arreglo funciona y está probado de forma independiente.

---

## Fase 3: Historia de usuario 3: diagramas de producción y decisión de la plataforma (Prioridad: P2)

**Meta**: que los diagramas C4 muestren lo que corre y que la plataforma tenga su decisión
registrada (FR-013, FR-014, research R-07 y R-08). Esta fase va antes de la historia 2 porque el
README del Sprint 3 enlaza estos documentos.

**Prueba independiente**: los servicios del diagrama de contenedores coinciden con
`config --services` (salvo `migrar`), y los Mermaid se muestran como diagramas.

- [X] T010 [P] [US3] En `docs/04-modelo-c4/Nivel2-DiagramadeContenedores.md`, después de "Qué
  muestra", agregar la sección "Contenedores desplegados en producción (Sprint 3)":
  - **Diagrama**: un `flowchart` Mermaid con:
    - las 3 personas;
    - Caddy (portal y proxy, HTTPS con TLS 1.3, puertos 80 y 443);
    - `api-a` y `api-b` (NestJS, sin estado);
    - PgBouncer, PostgreSQL 16 y Redis 7;
    - Mailpit, opcional, con borde y flecha punteados y el perfil `demostracion`;
    - el volumen de archivos de trámites;
    - el proveedor de IA como sistema externo;
    - la validación DNI/RUC, punteada, con la nota "no se usa en el servidor: `IDENTIFICACION_MODO=demostracion`" (FR-013: no aparece como activo nada que no corra).
  - **Tabla de contenedores**: con los valores de la tabla de contracts/docs-sprint3.md.
  - **Diferencias con el diseño**: los workers y la cola, la réplica con Patroni, el almacén de
    objetos (hoy es un volumen) y el SMS (hoy va al buzón de demostración), con sus ADR (005, 008 y
    014).
  - **Diseño objetivo**: renombrar la sección del diagrama actual a "Diseño objetivo (Fase 2)", sin
    borrar nada.
- [X] T011 [P] [US3] Crear `docs/04-modelo-c4/Despliegue-DiagramadeDespliegue.md` con el formato de
  los demás:
  - un título "C4 – Diagrama de despliegue" y "Qué muestra";
  - un `flowchart` Mermaid con `subgraph` anidados:
    - Usuario (navegador);
    - DigitalOcean NYC3, con el cortafuegos de la nube (22, 80, 443/TCP y 443/UDP) y el droplet
      `licencias-huanta` (2 GB, 1 CPU, 50 GB, Ubuntu 24.04 LTS, `ufw`);
    - dentro del droplet, Docker Compose con los 7 contenedores y los volúmenes;
    - GitHub, con Actions (CI y CD) y GHCR (`licencias-huanta-api` y `-portal`);
    - las flechas HTTPS 443/80 del navegador a Caddy, SSH 22 del CD al droplet, `pull` del droplet
      a GHCR, `push` del CD a GHCR y HTTPS de la API al proveedor de IA;
  - una tabla de nodos;
  - una tabla de conexiones con su puerto y protocolo;
  - el enlace a `docs/07-despliegue/guia-vps.md`.
- [X] T012 [P] [US3] En `docs/01-analisis-de-sistema/07-decisiones-arquitectonicas.md`, agregar el
  ADR-015 "Despliegue en un droplet de DigitalOcean con Docker Compose" (DA02, DA06, DA07 · RC10):
  - una fila en la tabla del inicio;
  - una sección con Contexto, Decisión, Alternativas descartadas (PaaS como Render o Railway,
    Kubernetes administrado y el centro de datos municipal), Consecuencias (un solo servidor, sin
    Patroni ni workers por ahora, costo) y Enlaces (la 007, la guía y el diagrama de despliegue).
  - En Consecuencias, citar que la falta de Patroni es la excepción ya justificada y aprobada en la
    sección de complejidad del plan de la 007, y que los workers no existen como contenedor aparte
    (plan de la 020, "Seguimiento de complejidad").
- [X] T013 [US3] Consultar el precio público del plan Basic de 2 GB / 1 CPU / 50 GB en
  `https://www.digitalocean.com/pricing/droplets` y anotarlo en el ADR-015 con la fecha de
  consulta. Si no se puede consultar, dejar el enlace sin cifra (research R-07).
- [X] T014 [US3] Comprobar:
  - que los servicios de los diagramas coinciden con `config --services` (con el `.env` de prueba y
    `--profile demostracion`, salvo `migrar`);
  - que los bloques Mermaid nuevos no tienen errores de sintaxis: se validan con
    `npx -y @mermaid-js/mermaid-cli` si está disponible, o se revisan a mano contra los otros
    diagramas que ya se muestran.
- [X] T015 [US3] Commit de la fase: `docs(020): diagramas C4 de producción y ADR-015 de la plataforma`.

**Punto de control**: los diagramas y la decisión están listos para enlazarlos.

---

## Fase 4: Historias de usuario 2 y 4: el documento del Sprint 3, los resultados y el README (Prioridad: P1 y P3)

**Meta**: que el docente evalúe el Sprint 3 desde un solo documento, con resultados honestos y el
sistema enlazado desde el README (FR-007 a FR-012, FR-015, FR-016 y FR-018).

**Prueba independiente**: todos los enlaces relativos del README del Sprint 3 existen; están las 5
secciones del contrato; la revisión de secretos da 0.

- [X] T016 [US2] Pedir a la usuaria, al empezar la fase, la salida de
  `docker compose -p licencias ps --format 'table {{.Service}}	{{.Status}}'` en el servidor (FR-012).
  - Si la entrega, usarla en T017.
  - Si no, seguir sin esperar: T017 usa la lista esperada, marcada "por confirmar en el servidor".

  Además, consultar la salud pública con `curl -s https://164-90-143-165.sslip.io/api/v1/salud`
  y anotar el JSON y la fecha y hora UTC en el scratchpad.
  - Si no responde, usar la respuesta de la entrada con fecha 2026-12-02 y decirlo en el documento.
  - No se consulta ninguna otra ruta del servidor.
- [X] T017 [US2] Crear `docs/09-sprint-3/README.md` según contracts/docs-sprint3.md:
  - **0. Encabezado**: la fecha, la versión `sha-4b8bcf7` y la tabla de entregables.
  - **1. Proyecto desplegado**:
    - la URL;
    - el acceso al portal, a `/buzon/` (credenciales que entrega el equipo, sin escribirlas) y a
      `/api/docs` (solo con `DOCS_API=true`, enlace a la guía);
    - el recorrido de punta a punta de research R-10, en pasos numerados con el rol de cada uno.
  - **2. Plataforma**:
    - DigitalOcean Droplet, 2 GB / 1 CPU / 50 GB, NYC3 y Ubuntu 24.04 LTS;
    - los 2 cortafuegos;
    - la tabla de los 7 componentes y la nota de `migrar`;
    - la justificación con enlace al ADR-015 y la 007;
    - el costo de T013.
  - **3. Documentación técnica**:
    - la arquitectura implementada;
    - los enlaces a los C4 (Niveles 1 a 4 y despliegue);
    - el CI, una tabla con los 6 jobs de `ci.yml` y los flujos aparte;
    - el CD, en pasos numerados de `cd.yml` y `desplegar.sh`, con el paso nuevo de los servicios de
      base;
    - los secretos solo por nombre;
    - las variables del servidor solo por nombre, agrupadas como en `infra/produccion/.env.ejemplo`;
    - la vuelta atrás y los códigos de salida 0 a 4;
    - el enlace a `docs/07-despliegue/guia-vps.md`.
  - **4. Repositorio**: el mapa de carpetas y la tabla de scripts con el comando de uso de cada uno.
  - **5. Evidencias**:
    - la corrida fallida 46944928904, con su causa (research R-01) y el arreglo de la Fase 2;
    - la corrida verde 46956857828, con `OK: sha-4b8bcf7 desplegada y sana`;
    - la salud de T016;
    - los contenedores sanos: el comando de research R-09 y la lista esperada de 7 servicios,
      marcada "por confirmar en el servidor" salvo que la usuaria entregue la salida;
    - el enlace a `docs/07-despliegue/resultados.md`.
- [X] T018 [P] [US4] En `docs/07-despliegue/resultados.md`:
  - agregar al inicio la sección "Despliegue real (020)", con la fecha 2026-12-02, la versión
    `sha-4b8bcf7`, las 2 corridas y la salud de T016;
  - agregar la lista "Pendiente de medir en el servidor", con k6 (`k6.yml`), testssl
    (`calidad-produccion.yml`, job `tls`) y `verificar-puertos.sh` desde afuera, cada uno con su
    comando o flujo y sin cifras;
  - no cambiar los "pendiente" de las tablas.
- [X] T019 [P] [US4] En `README.md`, agregar después de "Descripción" la sección "Sistema en línea",
  de 3 a 5 líneas:
  - la URL;
  - una línea sobre el modo de demostración;
  - el enlace a `docs/09-sprint-3/README.md`.
- [X] T020 [P] [US2] En `docs/07-despliegue/README.md`:
  - agregar una fila con el enlace a `../09-sprint-3/README.md`;
  - nombrar `verificar-desplegar.sh` entre los scripts de comprobación.
- [X] T021 [P] [US2] En `docs/07-despliegue/guia-vps.md`, paso 9:
  - decir que el primer despliegue levanta solo los servicios de base y que el registro dice
    "primer despliegue" (020);
  - agregar a "si falla" el código 4 y qué revisar (`docker compose ps` y `logs` del servicio
    nombrado).
- [X] T022 [US2] Comprobaciones de la documentación (quickstart §4 a §6):
  - **Enlaces**: un script de Node en el scratchpad que lee los enlaces relativos de
    `docs/09-sprint-3/README.md`, `docs/04-modelo-c4/Despliegue-DiagramadeDespliegue.md` y la
    sección nueva del `README.md` y comprueba que cada archivo existe. El resultado debe ser 0 rotos.
  - **Secretos**: la búsqueda de patrones de research R-09 en los archivos cambiados. Debe dar 0
    valores reales; solo el hash por defecto de la 019 ya existente.
  - **Sin cambios en el sistema**: `git diff main --stat -- apps packages docs/06-contrato-api docs/05-modelo-de-datos` debe estar vacío.
- [X] T023 [US2] Commit de la fase: `docs(020): documentación del Sprint 3, resultados y sistema en línea`.

**Punto de control**: los 4 entregables y las evidencias están en un solo documento.

---

## Fase 5: Cierre

- [X] T024 Correr la comprobación final:
  - `sh infra/produccion/verificar-desplegar.sh` y `sh infra/produccion/verificar-buzon.sh`;
  - `npm run formato:revisar` o su equivalente del repositorio, si cubre Markdown o YAML.
- [X] T025 Marcar las tareas con `[X]` y agregar a este archivo la sección "Resultado de la
  implementación", con lo comprobado y lo no ejecutado: T008 si no se corrió, y la lista de
  contenedores por confirmar.
- [X] T026 Commit de la fase: `docs(020): resultado de la implementación`. Sin push.

---

## Dependencias y orden

- **Fase 1**: antes de todo.
- **Fase 2 (US1)**: T002 → T003 → T004 → (T005 y T006 en paralelo) → T007 → T008 → T009.
- **Fase 3 (US3)**: depende solo de la Fase 1. T010, T011 y T012 en paralelo; T013 después de T012;
  T014 después de T010 y T011.
- **Fase 4 (US2 y US4)**: depende de la Fase 2, porque el README del Sprint 3 describe el arreglo y
  el código 4, y de la Fase 3, porque enlaza los diagramas y el ADR-015. T016 antes de T017 y T018;
  T018 a T021 en paralelo; T022 al final.
- **Fase 5**: al final.

## Ejemplos de trabajo en paralelo

```text
Fase 3: T010 (Nivel 2) | T011 (despliegue) | T012 (ADR-015)
Fase 4: T018 (resultados) | T019 (README) | T020 (README de despliegue) | T021 (guía)
```

## Estrategia

- **MVP**: la Fase 2 sola ya corrige el fallo real y se puede fusionar por sí misma.
- **Después**: los diagramas (Fase 3) y el documento del Sprint 3 (Fase 4), que es el entregable que
  se califica.
- **Commits**: uno por fase (T009, T015, T023 y T026), sin push ni PR hasta que la usuaria lo apruebe.

---

## Resultado de la implementación

**Fecha**: 2026-12-02. Commits:

| Commit | Contenido |
| --- | --- |
| `1fe5cc6` | Arreglo de `desplegar.sh` |
| `d1a33d3` | Diagramas y ADR-015 |
| `baa9ddd` | Documentación del Sprint 3 |
| (este) | Resultado de la implementación |

Sin push.

### Comprobado

- **`verificar-desplegar.sh` antes del arreglo** (T003):
  - fallaron los casos 1, 3 y 4, como se esperaba;
  - el caso 2 también falló en el orden, porque el paso de los servicios de base no existía;
  - los casos 5 y 6 pasaron.
- **Ajuste de la prueba**: la primera corrida dio un falso fallo en el caso 5 con
  `ESPERA_SANA_S=1`. Si el segundo cambia antes del primer chequeo, `esperar_sana` vence sin
  preguntar. La prueba usa 30 s y solo el caso del servicio enfermo usa 2 s. El script real no
  cambia: su valor por defecto es 120 s.
- **`verificar-desplegar.sh` después del arreglo**: 6 casos y 27 comprobaciones `OK`, con salida 0,
  en tres corridas. Tarda unos 25 s en Git Bash.
- **`verificar-buzon.sh`** (019): sigue en verde.
- **`npm run formato`**: en verde.
- **T008, primer despliegue real en local**: con las imágenes de producción construidas en local y
  un proyecto vacío, `desplegar.sh local` salió con 0.
  - Registró `primer despliegue`.
  - `postgres`, `pgbouncer` y `redis` quedaron sanos antes de `migrar`.
  - Levantó el buzón, `api-a`, `api-b` y `caddy`, y pasó el humo.
  - Un despliegue siguiente sobre el mismo proyecto también salió con 0. `StartedAt` de los tres
    servicios de base no cambió: no se reiniciaron.
  - Al terminar se bajó todo con `down -v` y se borraron las imágenes y el `.env` de prueba.
- **Diagramas**:
  - los 4 bloques Mermaid de los Niveles 1 y 2 y del despliegue se leen y se dibujan con mermaid 11
    en Chromium;
  - se revisaron las capturas y, por eso, el diagrama de despliegue ganó el nodo `sshd +
    desplegar.sh`;
  - los 7 servicios de la tabla del Nivel 2 coinciden con `config --services`.
- **Enlaces**: 109 enlaces relativos con sus anclas, 0 rotos. El revisor se probó con un enlace roto
  a propósito.
- **Secretos**: 0 valores reales en los archivos cambiados. Solo aparecen las coincidencias que ya
  estaban en la guía (comandos `openssl rand` y marcadores) y la clave ficticia del `.env` de prueba.
- **Sin cambios en el sistema**: `git diff main --stat -- apps packages docs/06-contrato-api
  docs/05-modelo-de-datos` está vacío.
- **Evidencias del servidor**:
  - la salud se consultó en público el 2026-12-02 a las 20:50:30 UTC: HTTP 200 y certificado
    válido;
  - los 7 contenedores `healthy` y la memoria salen de la salida que entregó la usuaria.

### Correcciones durante la implementación

- **Validación DNI/RUC**: no es un servicio externo en ningún modo. `IDENTIFICACION_MODO` es `tabla`
  o `demostracion`, y los dos usan el servicio simulado de la API. El diagrama la muestra como
  "sistema externo - no conectado".
- **PgBouncer**: escucha en el 5432 (`LISTEN_PORT`), no en el 6432. Se corrigió la tabla de
  conexiones.

### Hallazgos bajos del análisis

- **U1**: se validó con el Chromium de Playwright y el paquete `mermaid` en el scratchpad (144 MB),
  sin descargar otro Chromium.
- **U2**: la guía (paso 9) explica qué hacer con `VERSION=` vacía después de un código 2 o 4 en el
  primer despliegue.
- **I2**: hubo 4 commits de implementación, no los 3 del plan. El cuarto es este resultado.
- **I3**: `desplegar.sh` ganó 1 función, los mensajes de contracts/desplegar.md y el código de salida 4.
- **A1**: el "menos de 5 minutos" de SC-004 queda para la revisión humana.
- **G3**: el verde del job `infra-produccion` en GitHub se confirma al subir la rama. En local pasan
  los dos scripts que corre.

### Pendiente fuera de esta funcionalidad

- k6 contra el servidor, testssl y `verificar-puertos.sh` desde fuera (`resultados.md`).
- Llevar el arreglo de `desplegar.sh` al servidor: llega en el próximo despliegue, cuando la rama se
  fusione en `main`.
