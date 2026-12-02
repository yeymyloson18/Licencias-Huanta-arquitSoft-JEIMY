# Plan de implementación: Cierre del Sprint 3

**Rama**: `020-cierre-sprint3` | **Fecha**: 2026-12-02 | **Especificación**: [spec.md](spec.md)

**Entrada**: especificación de `specs/020-cierre-sprint3/spec.md`.

## Resumen

La 020 cierra el Sprint 3 sobre el sistema ya desplegado en `https://164-90-143-165.sslip.io`.

**Arreglo del primer despliegue** (research R-01 a R-04). `desplegar.sh` gana el paso
`asegurar_base()`:

- `up -d postgres pgbouncer redis` sin `--no-deps`, y luego `esperar_sana` de cada uno;
- va después de fijar la versión y antes de las migraciones;
- si un servicio de base no queda sano, sale con el código nuevo 4;
- un mensaje claro marca el primer despliegue, y sin versión anterior el script ya no intenta
  volver atrás.

Los despliegues siguientes no cambian. `verificar-desplegar.sh`, nuevo, lo prueba con dobles de
`docker` y `curl` (research R-05) y corre en el job `infra-produccion`.

**Documentación**:

- `docs/09-sprint-3/README.md`, con los 4 entregables y las evidencias;
- el ADR-015 de la plataforma;
- el C4 de contenedores con la producción real y un diagrama de despliegue nuevo;
- la sección del despliegue real en `resultados.md`;
- "Sistema en línea" en el README.

No cambian la API, el portal, el contrato ni la base de datos.

## Contexto técnico

**Lenguaje y versión**:

- POSIX `sh` en `desplegar.sh` y `verificar-desplegar.sh`.
- YAML del CI.
- Markdown con Mermaid en la documentación.

**Dependencias principales**:

- Docker Compose v2, en el servidor y en la prueba real del primer despliegue en local.
- `sh`, `sed`, `grep` y `mktemp` en la comprobación.
- No hay dependencias npm nuevas.

**Almacenamiento**: ninguno nuevo.

**Pruebas**:

- `infra/produccion/verificar-desplegar.sh`: 6 casos, con dobles de prueba y sin Docker ni red.
- `infra/produccion/verificar-buzon.sh` (019): sin cambios.
- Prueba real del primer despliegue en local, obligatoria (quickstart §3 y T008): confirma SC-001
  con contenedores de verdad, no solo con dobles.
- Revisión de enlaces y de secretos en la documentación.

**Plataforma**:

- El servidor es un droplet Ubuntu 24.04 de DigitalOcean.
- El CI corre en `ubuntu-latest`.
- En local, Git Bash en Windows.

**Tipo de proyecto**: monorepo web. Solo se tocan `infra/produccion/`, `.github/workflows/ci.yml`,
`.gitignore`, `docs/` y `README.md`.

**Metas de rendimiento**:

- `verificar-desplegar.sh` tarda menos de 30 s.
- El despliegue suma un `up -d` idempotente, de segundos, cuando los servicios ya están sanos.

**Restricciones**:

- Ningún secreto ni valor del `.env` del servidor en el repositorio.
- No se entra al servidor ni se despliega.
- Los códigos de salida 0 a 3 conservan su significado.

**Alcance**:

- **Infraestructura**: 1 función y 2 mensajes en `desplegar.sh`, 1 script nuevo, 1 paso de CI y
  1 línea de `.gitignore`.
- **Documentación**:
  - 1 carpeta nueva con su README;
  - 1 diagrama nuevo y 1 actualizado;
  - 1 ADR;
  - `resultados.md`, el README y el índice de `docs/07-despliegue`.

## Verificación constitucional

*Puerta: antes de la investigación y de nuevo después del diseño.*

| Principio | Cómo se cumple | Estado |
| --- | --- | --- |
| I. Monolito modular y Clean Architecture | No se toca ningún módulo. Los diagramas describen la arquitectura vigente. | ✅ |
| II. Contrato primero | `openapi.yaml` y `packages/contracts` no cambian. | ✅ |
| III. Modelo de datos por módulo | Sin migraciones. | ✅ |
| IV. TypeScript estricto y lenguaje del dominio | No hay código TypeScript nuevo. Los scripts y mensajes están en español. | ✅ |
| V. Toda tarea incluye su prueba | `verificar-desplegar.sh` prueba el cambio de `desplegar.sh` y corre en el CI. La documentación se revisa con la comprobación de enlaces y de secretos. | ✅ |
| VI. Escenarios de calidad | EQ-03: el primer despliegue y la reconstrucción del servidor ya no dependen de pasos a mano, y la actualización de una réplica a la vez se mantiene. EQ-02: la carga contra el servidor queda pendiente y documentada, sin cifras inventadas. | ✅ |
| VII. Protección de datos personales | Los mensajes del script no llevan datos. Las evidencias solo incluyen servicios, estados y la salud pública. Hay una revisión de secretos (research R-09). | ✅ |
| VIII. Flujo Git disciplinado | Rama `020-cierre-sprint3`, un commit por fase y sin push hasta que la usuaria lo apruebe. | ✅ |

**Después del diseño**: sin cambios. El código 4 es nuevo, pero `cd.yml` trata cualquier código
distinto de 0 como fallo, así que no hay que tocarlo.

## Estructura del proyecto

### Documentación (esta funcionalidad)

```text
specs/020-cierre-sprint3/
├── spec.md
├── plan.md                    # este archivo
├── research.md                # R-01 a R-11
├── data-model.md              # estado del despliegue y evidencias
├── quickstart.md              # cómo comprobarlo
├── contracts/
│   ├── desplegar.md           # pasos, mensajes y códigos de desplegar.sh
│   └── docs-sprint3.md        # secciones del README del Sprint 3, diagramas y resultados
├── checklists/requirements.md
└── tasks.md                   # lo genera /speckit-tasks
```

### Infraestructura y documentación que cambian

```text
infra/produccion/
├── desplegar.sh                 # asegurar_base(), mensajes de primer despliegue, código 4
└── verificar-desplegar.sh       # NUEVO: 6 casos con dobles de docker, curl y sleep
.github/workflows/ci.yml         # job infra-produccion: + paso verificar-desplegar.sh
.gitignore                       # + infra/produccion/.version-anterior
docs/
├── 09-sprint-3/README.md        # NUEVO: los 4 entregables y las evidencias
├── 04-modelo-c4/
│   ├── Nivel2-DiagramadeContenedores.md      # producción real + diseño objetivo
│   └── Despliegue-DiagramadeDespliegue.md    # NUEVO
├── 01-analisis-de-sistema/07-decisiones-arquitectonicas.md   # ADR-015
├── 07-despliegue/resultados.md  # despliegue real; pendientes sin cifras
├── 07-despliegue/README.md      # enlace al Sprint 3 y código 4 en la descripción del script
└── 07-despliegue/guia-vps.md    # paso 9: el primer despliegue ya no necesita pasos a mano
README.md                        # sección "Sistema en línea"
```

**Decisión de estructura**: no se agrega ninguna carpeta fuera de `docs/09-sprint-3/`. El script
nuevo vive junto a `desplegar.sh`, como `verificar-buzon.sh`.

## Fases y commits

1. **Especificación**: hecha (`b18c820`).
2. **Plan**: este commit.
3. **Tareas**: `tasks.md`.
4. **Implementación**: un commit por bloque.
   1. Arreglo del primer despliegue: `desplegar.sh`, `verificar-desplegar.sh`, CI y `.gitignore`.
   2. Diagramas C4 y ADR-015.
   3. Documentación del Sprint 3: `docs/09-sprint-3`, `resultados.md`, `README.md`, el README y la
      guía de `docs/07-despliegue`.

Sin push hasta que la usuaria lo apruebe.

## Seguimiento de complejidad

La 020 **no agrega** excepciones nuevas. Documenta en el ADR-015 una excepción que ya existe:

| Excepción | Dónde se justificó y aprobó | Qué hace la 020 |
| --- | --- | --- |
| Sin la réplica síncrona con conmutación (Patroni) que piden las restricciones tecnológicas de la constitución | Plan de la 007, sección de complejidad: un solo droplet de 2 GB por decisión de la usuaria. Patroni necesita al menos 2 nodos de base y 3 de etcd. EQ-03 se cubre con 2 réplicas de la API, reinicio automático y respaldos diarios con restauración probada. | La cita en el ADR-015 y en el diagrama de contenedores como "no desplegado". El ADR-008 sigue siendo el siguiente paso. |
| Sin workers ni cola con outbox | Implementación de las funcionalidades 005 y 006: los avisos los envía la propia API con su intervalo (`AVISOS_INTERVALO_MS`), sin un contenedor aparte. | La anota en el ADR-015 y en las diferencias del diagrama. El ADR-005 se mantiene como diseño objetivo. |

La 020 no cambia ni amplía ninguna de las dos.
