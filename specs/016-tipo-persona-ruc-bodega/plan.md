# Plan de implementación: Tipo de persona y RUC opcional en la licencia para bodegas

**Rama**: `016-tipo-persona-ruc-bodega` | **Fecha**: 2026-12-01 | **Especificación**: [spec.md](spec.md)

**Entrada**: especificación de `specs/016-tipo-persona-ruc-bodega/spec.md`, con las aclaraciones del
2026-12-01 y una decisión de la usuaria: los permisos emitidos antes de la 016 se rechazan con 401.

## Resumen

Hoy todo administrado da un RUC (10, 15, 17 o 20) y su documento. La 016 cambia cuatro cosas:

- **Tipo de persona**: la persona elige si es natural o jurídica.
  - Persona jurídica: RUC 20 obligatorio. El documento es el DNI o CE del representante legal de
    ese RUC, y el servicio lo comprueba. La razón social es obligatoria y es la titular que se
    muestra.
  - Persona natural: RUC 10, 15 o 17. Es obligatorio salvo que la receta diga que no se exige; en el
    catálogo inicial, solo la bodega (TUPA pág. 388).
- **El permiso de identidad recuerda su propósito**: presentar una receta o subsanar un expediente,
  el tipo de persona y si se verificó con RUC. El servidor lo rechaza para cualquier otro uso.
- **Subsanación**: toma la licencia, el tipo de persona y si se exige RUC del expediente. Una persona
  de bodega sin RUC subsana y consulta solo con su DNI.
- **Permisos anteriores a la 016**: responden 401 y la persona vuelve a verificar.

**Enfoque**:

1. **Contrato primero**: cambia `openapi.yaml`.
2. **Reglas puras** en el dominio de Seguridad.
3. **Lo que exige cada trámite** se lee por un puerto de Seguridad cuyo adaptador llama a las fachadas
   de Catálogo y Trámites.
4. **Migración** de los tres esquemas.
5. **Portal**.
6. **Documentación del TUPA**.

Las decisiones están en [research.md](research.md), R-01 a R-10.

## Contexto técnico

**Lenguaje y versión**: TypeScript 5 estricto. NestJS 11 en `apps/api` y React 19 + Vite 6 en
`apps/web`.

**Dependencias principales**: las actuales: Prisma con PostgreSQL 16, Zod para la validación de
entrada, `@nestjs/jwt` para el permiso y React Router 7. **No se agregan dependencias.**

**Almacenamiento**: PostgreSQL. Una migración versionada
(`apps/api/prisma/migrations/0014_tipo_persona_ruc_opcional`) toca tres esquemas:

- `catalogo.receta.exige_ruc`;
- `seguridad.verificacion_identidad`: propósito, referencia, tipo de persona y `ruc_hmac` que admite
  nulo;
- `tramites.expediente`: `tipo_persona`, y el RUC cifrado y su huella admiten nulo.

Un script de la aplicación completa `tipo_persona` en los expedientes existentes, descifrando el
prefijo del RUC (data-model.md).

**Pruebas**:

- **Jest (API)**:
  - el dominio de la identidad, con las reglas por tipo de persona y receta;
  - los casos de uso: verificar para presentar y para subsanar, confirmar en línea, presentar, subir
    documentos y subsanar;
  - el simulado, con las personas nuevas.
- **Supertest (integración)**:
  - cada fila de R-07, incluido el 401 de un permiso sin `prp` ni `ref`;
  - la receta que cambia `exigeRuc` (SC-004);
  - la consulta con el DNI;
  - las respuestas, validadas contra el contrato.
- **Jest + Testing Library (portal)**:
  - `CamposIdentidad` e `Identidad`: el tipo de persona, el RUC opcional u obligatorio y el modo
    subsanar;
  - `MesaPartes`.
- **Playwright**: un recorrido de la bodega sin RUC (presentar, observar, subsanar y consultar), más
  los recorridos actuales ajustados con el tipo de persona.
- **Lighthouse**: `/tramite/identidad`, en claro y en oscuro.

**Plataforma**: el monolito actual (API y portal) en el compose.

**Tipo de proyecto**: aplicación web (monorepo `apps/api` + `apps/web`).

**Metas**:

- 100 % de rechazos en las combinaciones no válidas y en los usos indebidos del permiso (SC-002,
  SC-003 y SC-008);
- accesibilidad 100 (SC-006);
- cobertura de 80 % o más en dominio y aplicación.

**Restricciones**:

- sin datos personales en la URL, en los registros ni en los errores;
- el mismo mensaje cuando la identidad no coincide (FR-007), también al subsanar un expediente ajeno;
- sin huella de RUC si no se dio;
- sin código para aceptar permisos antiguos.

**Escala**: 9 licencias y 3 trámites conectados en el catálogo. Una lectura más (de la receta o del
expediente) por cada verificación.

## Verificación constitucional

*Puerta: antes de la investigación (fase 0) y de nuevo después del diseño (fase 1).*

| Principio o puerta | Cómo se cumple | Estado |
| --- | --- | --- |
| I. Monolito modular con Clean Architecture | Las reglas del tipo de persona están en `seguridad/dominio/` y son puras. Seguridad lee lo que exige cada trámite con un **puerto propio** (`ExigenciasTramite`) cuyo adaptador llama a `FachadaCatalogo` y a `FachadaTramites`, ambas `@Global()` y sin dependencia de vuelta (R-03). Trámites sigue usando `FachadaSeguridad`. dependency-cruiser comprueba que no haya ciclos. | ✅ |
| II. Contrato primero | `openapi.yaml` cambia antes que el código (contracts/openapi-cambios.md). Las pruebas de integración validan las respuestas contra el contrato. | ✅ |
| III. Modelo de datos por módulo | Cada módulo cambia solo su esquema. Entre módulos se usan `codigo_receta` y `numero_expediente` sin FK (MD2). El RUC sigue cifrado y se busca por su huella. Migración versionada y `docs/05-modelo-de-datos/` actualizado. | ✅ |
| IV. TypeScript estricto y lenguaje del dominio | `TipoPersona`, `PropositoPermiso`, `ExigenciasTramite` y `exigeRuc`, con los términos del TUPA. | ✅ |
| V. Toda tarea con su prueba | Cada cambio lleva su prueba (ver Pruebas); cobertura de 80 % en dominio y aplicación. | ✅ |
| VI. Escenarios de calidad | **EQ-04**: permiso por propósito, rechazo de los permisos antiguos, sin huella de RUC (Supertest y ZAP del CI). **EQ-05**: Lighthouse del formulario, accesibilidad 100. **EQ-06**: la regla está en la receta (SC-004). EQ-01, 02, 03 y 07 no cambian. | ✅ |
| VII. Datos personales | El RUC, el documento y el expediente al subsanar van en el **cuerpo**, nunca en la URL (`numeroExpediente` no es un dato personal). El token solo lleva `prp` y `ref`, que no son personales. Los errores repiten nombres de campos, no valores. Un expediente ajeno al subsanar responde lo mismo que un dato que no coincide. | ✅ |
| VIII. Flujo Git | Rama `016-tipo-persona-ruc-bodega`, commits convencionales y sin push sin pedido. | ✅ |
| Puertas de CI | Compilación, Jest, cobertura, regla de dependencia y validación del contrato. | ✅ |

**Resultado**: pasa, sin violaciones que justificar. **Revisión después del diseño**: pasa igual.
El único punto a vigilar es el ciclo entre módulos (R-03), y lo comprueba `npm run regla-dependencia`
en la primera tarea que agregue el adaptador.

## Estructura del proyecto

### Documentación (esta funcionalidad)

```text
specs/016-tipo-persona-ruc-bodega/
├── plan.md              # Este archivo
├── research.md          # Fase 0: R-01 a R-10
├── data-model.md        # Fase 1: reglas, columnas y migración
├── quickstart.md        # Fase 1: personas ficticias y escenarios
├── contracts/
│   ├── openapi-cambios.md   # Cambios del contrato
│   └── portal-identidad.md  # Formulario de identidad y mesa de partes
├── checklists/
│   └── requirements.md
└── tasks.md             # Fase 2 (/speckit-tasks)
```

### Código fuente (raíz del repositorio)

```text
docs/06-contrato-api/openapi.yaml                 # primero (II)
docs/05-modelo-de-datos/                          # esquema.sql, MER y semilla
docs/01-analisis-de-sistema/09-validacion-del-tupa.md   # la decisión, pág. 388 y D2

apps/api/prisma/
├── schema.prisma
├── migrations/0014_tipo_persona_ruc_opcional/    # columnas, checks y exige_ruc de la bodega
└── (script de la aplicación)                     # tipo_persona de los expedientes existentes

apps/api/src/modulos/
├── seguridad/
│   ├── dominio/identidad-administrado.ts         # TipoPersona y reglas (R-02, R-05)
│   ├── dominio/verificacion-identidad.ts         # propósito, referencia, tipo y RUC opcional
│   ├── dominio/puertos/exigencias-tramite.ts     # puerto nuevo (R-03)
│   ├── dominio/puertos/servicio-identificacion.ts   # ruc: string | null (R-10)
│   ├── dominio/puertos/emisor-tokens.ts          # prp y ref en el permiso (R-06)
│   ├── aplicacion/verificar-identidad-administrado.ts, identidad-comun.ts,
│   │   confirmar-identidad-en-linea.ts, verificar-identidad-presencial.ts
│   ├── infraestructura/exigencias-tramite-fachadas.ts   # adaptador nuevo
│   ├── infraestructura/servicio-identificacion-simulado.ts  # personas nuevas
│   ├── infraestructura/emisor-tokens-jwt.ts, repositorio-verificaciones-postgres.ts
│   ├── presentacion/esquema-identidad.ts, solicitante.guard.ts, token-identidad.guard.ts
│   └── fachada.ts                                # resultado ampliado de confirmarIdentidadEnLinea
├── catalogo/                                     # exigeRuc: receta, cambios, DTO, fachada
└── tramites/
    ├── aplicacion/presentar-solicitud.ts, subsanar-observacion.ts, (subida de documentos)
    ├── presentacion/esquemas-tramites.ts         # tipoPersona y ruc opcional
    ├── infraestructura/repositorio-expedientes-postgres.ts
    └── fachada.ts                                # exigenciasParaSubsanar (nuevo)

apps/web/src/
├── componentes/CamposIdentidad.tsx               # tipo de persona y RUC opcional u obligatorio
├── paginas/tramite/Identidad.tsx                 # presentar y subsanar
├── paginas/personal/MesaPartes.tsx
└── tramite/                                      # lo que se envía al presentar

tests/e2e/                                        # recorrido de la bodega sin RUC
```

**Decisión de estructura**: el monorepo actual. Cambian tres módulos de la API (Seguridad, Catálogo y
Trámites), el portal y la documentación. No hay módulos nuevos.

## Seguimiento de la complejidad

Sin violaciones de la constitución que justificar.

## Decisión confirmada

**R-05**, confirmada por la usuaria el 2026-12-01:

- **El documento**: en la persona jurídica, el documento es el DNI o CE del representante legal
  (TUPA pág. 368). El formulario lo etiqueta "DNI o carné de extranjería del representante legal".
- **El servicio**: comprueba que ese documento sea representante legal de ese RUC; el simulado
  incluye un caso que no lo es y se rechaza.
- **El expediente**: guarda `documento_de = REPRESENTANTE_LEGAL`, y la titular que se muestra es la
  empresa (razón social).
- **La consulta**: funciona con el RUC o con el DNI del representante legal.
- **El apoderado**: el bloque `representante` sigue siendo el apoderado opcional.

## Historia 7: modo de demostración del servicio de identificación (P2)

Agregada después de la historia 1 (`docs/sdd/016-modo-demostracion.md`). No hay acceso a RENIEC ni a
SUNAT (la PIDE es solo para entidades públicas), así que en una demostración nadie puede tramitar con
sus propios datos. Ver research **R-11**.

- **Configuración**: `IDENTIFICACION_MODO` en `compartido/infraestructura/configuracion.ts`, validada
  con zod: `tabla` (por defecto) o `demostracion`. Un valor desconocido no deja arrancar y el error
  nombra la variable. Se permite en producción (la defensa del Sprint 3 es en el servidor).
- **Adaptador**: `ServicioIdentificacionSimulado` recibe el modo en el constructor. En `tabla` no
  cambia nada. En `demostracion` responde `COINCIDE` a cualquier dato con el formato correcto (DNI
  con fecha de emisión, CE, RUC con el prefijo del tipo de persona) salvo los reservados `49999999`
  (`NO_DISPONIBLE`) y `40000099` (`NO_COINCIDE`). El puerto `ServicioIdentificacion`, los casos de
  uso y el dominio no cambian: el RUC sigue siendo obligatorio u opcional según la receta y el tipo
  de persona, y el permiso sigue atado a la licencia.
- **Aviso al arrancar**: el proveedor de `SERVICIO_IDENTIFICACION` en `seguridad.module.ts` registra
  "identificación en modo de demostración: no se verifica con RENIEC ni SUNAT", sin datos personales.
- **Compose**: `IDENTIFICACION_MODO: ${IDENTIFICACION_MODO:-tabla}` en `infra/docker-compose.yml` e
  `infra/produccion/docker-compose.yml`. El valor por defecto no cambia, para que el CI y el E2E que
  esperan "no coinciden" sigan pasando.
- **Pruebas**: unitarias del simulado en modo de demostración y de la configuración.
- **Documentación**: quickstart de la 016 y `docs/07-despliegue/guia-vps.md` (cómo activarlo),
  research R-11 (por qué existe).
