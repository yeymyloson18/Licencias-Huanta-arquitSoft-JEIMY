# Tareas: Tipo de persona y RUC opcional en la licencia para bodegas (016)

**Entrada**: documentos de diseño de `specs/016-tipo-persona-ruc-bodega/`: plan.md, spec.md,
research.md (R-01 a R-10, con R-05 confirmada), data-model.md, contracts/ y quickstart.md.

**Pruebas**: incluidas, porque la constitución (principio V) exige que toda tarea lleve su prueba.
En cada historia, la prueba se escribe primero y debe fallar antes de implementar.

**Reglas fijas de la usuaria**: commit por fase, sin push; las pruebas usan el proveedor simulado;
nunca se usa ni se imprime la clave de `infra/.env`.

## Formato: `[ID] [P?] [Historia] Descripción`

- **[P]**: se puede hacer en paralelo (otros archivos, sin depender de tareas pendientes).
- **[US1] a [US6]**: historia de usuario de spec.md.
- Rutas desde la raíz del repositorio. Las pruebas de la API están en `apps/api/test/unit/` (Jest) y
  `apps/api/test/integracion/` (Supertest, `*.e2e-spec.ts`); las del portal, junto a cada componente
  (`*.test.tsx`); el E2E, en `tests/e2e/`.

---

## Fase 1: Preparación (contrato primero)

**Propósito**: el contrato y el modelo de datos documentado cambian antes que el código (principios
II y III).

- [X] T001 Aplicar contracts/openapi-cambios.md en `docs/06-contrato-api/openapi.yaml`:
  - `TipoPersona` (`enum: [NATURAL, JURIDICA]`);
  - `SolicitudVerificacionIdentidad` como `oneOf` con discriminador `proposito`
    (`VerificacionParaPresentar` con `codigoReceta` y `tipoPersona`, y `VerificacionParaSubsanar` con
    `numeroExpediente` `^EXP-[0-9]{4}-[0-9]{6}$`, sin licencia ni tipo);
  - `ruc` opcional, con su descripción por tipo de persona y receta;
  - en `NuevaSolicitud`: `identidad.tipoPersona` obligatorio y `razonSocial` obligatoria si es
    `JURIDICA`;
  - `exigeRuc: boolean` (obligatorio) en `RecetaResumen` y en el cuerpo de edición de recetas;
  - `tipoPersona` y `documentoDe` (`TITULAR | REPRESENTANTE_LEGAL`) en el detalle y la fila de la
    bandeja;
  - las respuestas 403 `permiso-no-valido` en `POST /expedientes`, `POST /documentos` y
    `.../subsanar`;
  - la descripción de `tokenIdentidad`, con `prp` y `ref`, y el 401 para un token sin ellos.
- [X] T002 Regenerar los tipos del contrato con `npm run generar -w packages/contracts`
  (`packages/contracts/src/generado/api.d.ts`) y comprobar `npm run typecheck`. Anotar qué archivos
  dejan de compilar: son los que tocan las fases siguientes.
- [X] T003 [P] Documentar el modelo en `docs/05-modelo-de-datos/esquema.sql`,
  `docs/05-modelo-de-datos/modelo-entidad-relacion.md` y `docs/05-modelo-de-datos/datos-semilla.sql`,
  según data-model.md:
  - `catalogo.receta.exige_ruc boolean not null default true`, en `false` solo para `codigo_tupa =
    'PE102739212'`;
  - en `seguridad.verificacion_identidad`: `proposito varchar(10) null check in
    ('PRESENTAR','SUBSANAR')`, `codigo_receta varchar(10) null`, `numero_expediente varchar(20) null`,
    `tipo_persona varchar(8) null check in ('NATURAL','JURIDICA')`, `ruc_hmac` null y el check de
    consistencia;
  - en `tramites.expediente`: `tipo_persona varchar(8) not null`, `documento_de varchar(20) not null
    check in ('TITULAR','REPRESENTANTE_LEGAL')`, `ruc_cifrado` y `ruc_hmac` null, y los checks
    `ruc_hmac is not null or tipo_persona = 'NATURAL'` y `(tipo_persona = 'JURIDICA') = (documento_de
    = 'REPRESENTANTE_LEGAL')`.

**Estado al cierre de la fase 1 (2026-12-01)**:

- `npm run contrato` da válido, con las mismas 6 advertencias que antes.
- **Contrato**:
  - `SolicitudVerificacionIdentidad` es un `oneOf` por `proposito`, con los esquemas
    `VerificacionParaPresentar` y `VerificacionParaSubsanar`;
  - `DatosIdentidad`, con el RUC opcional, sirve para la identidad de la subsanación;
  - `IdentidadSolicitud` (`DatosIdentidad` con `tipoPersona`) sirve para la identidad al presentar.
- **Tipos regenerados**: dejan de compilar los mapeos de recetas del catálogo (falta `exigeRuc`),
  `CamposIdentidad.tsx`, `MesaPartes.tsx`, `Solicitud.tsx` y los datos de prueba del portal. Se
  arreglan en las fases 2 y 3.

---

## Fase 2: Base (bloquea todas las historias)

**Propósito**: datos, reglas puras, permiso y servicio de identificación, que usan todas las
historias.

**⚠️ Ninguna historia empieza antes de terminar esta fase.**

### Datos

- [X] T004 Escribir la migración `apps/api/prisma/migrations/0014_tipo_persona_ruc_opcional/migration.sql`
  y actualizar `apps/api/prisma/schema.prisma`, con las columnas, nulos y checks de T003:
  - `exige_ruc = false` solo en la bodega;
  - en `receta_al_presentar` de los expedientes existentes, `jsonb_set(..., '{exigeRuc}', 'true')`;
  - `tipo_persona` y `documento_de` con un valor provisional (`NATURAL` / `TITULAR`), que corrige
    T005.

  Ampliar `apps/api/test/unit/migraciones.spec.ts` si lista las migraciones.

  La migración debe funcionar también con la versión anterior del servicio
  (`docs/07-despliegue/guia-vps.md`, "agregar antes de quitar"): solo agrega columnas con valor por
  omisión, quita el `not null` de `ruc_cifrado` y `ruc_hmac`, y no borra ni renombra nada.
  Comprobarlo con `infra/produccion/revisar-migraciones.sh`.
- [X] T005 Comando que completa `tipo_persona` (`JURIDICA` si el RUC descifrado empieza con `20`) y
  `documento_de` (`REPRESENTANTE_LEGAL` en esos) en los expedientes que quedaron con los valores
  provisionales de T004:
  - **Lógica**: en
    `apps/api/src/modulos/tramites/infraestructura/completar-tipo-persona.ts`.
  - **Comando**: `apps/api/src/modulos/tramites/presentacion/cli/completar-tipo-persona.ts` y el
    script `"completar-tipo-persona": "node dist/modulos/tramites/presentacion/cli/completar-tipo-persona.js"`
    en `apps/api/package.json`, como `crear-administrador`.
  - **Repetible**: solo revisa los expedientes con `tipo_persona = 'NATURAL'` y RUC no nulo; correrlo
    dos veces no cambia nada.
  - **Salida**: solo cuántos expedientes revisó y cuántos cambió. Nunca el RUC ni el número de
    documento.
  - **Despliegue**: agregar el paso a `docs/07-despliegue/guia-vps.md`: se corre **una vez, después**
    de que `infra/produccion/desplegar.sh` terminó de actualizar todas las réplicas. Así cubre también
    los expedientes que una réplica vieja haya registrado durante el despliegue.
  - **Prueba de integración**: siembra un expediente con RUC 20 y otro con RUC 10, ambos con los
    valores provisionales. Después de correr el comando quedan `JURIDICA`/`REPRESENTANTE_LEGAL` y
    `NATURAL`/`TITULAR`. Una segunda corrida informa 0 cambios.

### Catálogo: dato "exige RUC" (R-01)

- [X] T006 [P] Pruebas primero en `apps/api/test/unit/modulos/catalogo/` (receta y aplicar cambios):
  - `exigeRuc` se lee y se cambia con `CambiosReceta.exigeRuc`;
  - el cambio queda en el historial con "antes" y "después".
- [X] T007 Sumar `exigeRuc` a `apps/api/src/modulos/catalogo/dominio/receta.ts`, `receta-completa.ts`,
  `cambios-receta.ts`, `aplicar-cambios.ts` y `diferencia-receta.ts`, al repositorio
  (`infraestructura/repositorio-catalogo-postgres.ts` y su caché), a `RecetaResumenDto`
  (`aplicacion/listar-recetas.ts`) y a la ficha (`aplicacion/obtener-ficha.ts`). Agregar a
  `apps/api/src/modulos/catalogo/fachada.ts` el método `exigenciasDeReceta(codigo)`, que devuelve
  `{ exigeRuc }` o `null` si la receta no existe o no está activa.

### Seguridad: reglas, permiso y servicio

- [X] T008 [P] Pruebas primero en
  `apps/api/test/unit/modulos/seguridad/dominio/identidad-administrado.spec.ts`, con la tabla de
  reglas de data-model.md:
  - `JURIDICA`: RUC `^20[0-9]{9}$` obligatorio (error en `ruc` si falta o empieza con 10, 15 o 17);
  - `NATURAL` con `exigeRuc = true`: RUC `^(10|15|17)[0-9]{9}$` obligatorio;
  - `NATURAL` con `exigeRuc = false`: RUC opcional, que si se da empieza con 10, 15 o 17 (error en
    `ruc` con un 20);
  - el documento siempre obligatorio;
  - el apoderado, opcional;
  - los espacios del RUC, recortados;
  - los errores llevan solo nombres de campos.
- [X] T009 Implementar en `apps/api/src/modulos/seguridad/dominio/identidad-administrado.ts`:
  - `TipoPersona = 'NATURAL' | 'JURIDICA'`;
  - `IdentidadAdministrado.tipoPersona` y `ruc: string | null`;
  - `crearIdentidadAdministrado(datos, exigencias: { exigeRuc: boolean })` con las reglas de T008
    (R-02, R-05).

  Ajustar `apps/api/src/modulos/seguridad/aplicacion/identidad-comun.ts`: `calcularHuellas` da
  `rucHmac = null` sin RUC (FR-018), y `datosParaServicio` lleva el tipo de persona.
- [X] T010 [P] Crear el puerto
  `apps/api/src/modulos/seguridad/dominio/puertos/exigencias-tramite.ts` (`ExigenciasTramite`, R-03):
  - `paraPresentar(codigoReceta)`, que devuelve `{ exigeRuc }` o `null`;
  - `paraSubsanar(numero, documento)`, que devuelve `{ tipoPersona, exigeRuc }` o `null`.

  Crear el adaptador
  `apps/api/src/modulos/seguridad/infraestructura/exigencias-tramite-fachadas.ts`, que usa
  `FachadaCatalogo.exigenciasDeReceta`. `paraSubsanar` se completa en T040; hasta entonces devuelve
  `null`. Registrarlo en `apps/api/src/modulos/seguridad/seguridad.module.ts`, inyectando
  `FachadaCatalogo` y `FachadaTramites` (`@Global()`), y correr `npm run regla-dependencia`: sin
  ciclos. Comprobar además que la aplicación de prueba arranca
  (`apps/api/test/apoyo/aplicacion-prueba.ts`, con cualquier prueba de integración), sin errores de
  dependencias circulares de Nest.
- [X] T011 Permiso con propósito (R-06):
  - **Dominio**: `apps/api/src/modulos/seguridad/dominio/verificacion-identidad.ts` suma `proposito`,
    `codigoReceta`, `numeroExpediente` y `tipoPersona`, y `rucHmac: Uint8Array | null`.
  - **Repositorio**: guarda y lee las columnas nuevas
    (`infraestructura/repositorio-verificaciones-postgres.ts`).
  - **Token**: `firmarIdentidad(verificacionId, { prp, ref })` en
    `dominio/puertos/emisor-tokens.ts` e `infraestructura/emisor-tokens-jwt.ts`. `verificarIdentidad`
    devuelve `{ verificacionId, prp, ref }`, o `null` si **falta** `prp` o `ref`: un token anterior a
    la 016 se rechaza, sin código especial.
  - **Pruebas**: un token sin `prp` o `ref` devuelve `null`, y uno con ellos devuelve los tres datos.
- [X] T012 Guardas: `apps/api/src/modulos/seguridad/presentacion/solicitante.guard.ts` y
  `token-identidad.guard.ts` dejan en la petición `{ verificacionId, proposito, referencia }`
  (`Solicitante` EN_LINEA ampliado). Con un token sin `prp` o `ref` responden **401**, como un token
  vencido. Prueba de integración en `apps/api/test/integracion/identidad-administrado.e2e-spec.ts`:
  un token firmado con la clave de prueba sin `prp` ni `ref` da 401 en `POST /documentos`,
  `POST /expedientes` y `POST /expedientes/{n}/subsanar`.
- [X] T013 [P] Servicio de identificación (R-10):
  - **Puerto**: `apps/api/src/modulos/seguridad/dominio/puertos/servicio-identificacion.ts` recibe
    `tipoPersona`, y `titular.ruc: string | null`.
  - **Simulado** (`apps/api/src/modulos/seguridad/infraestructura/servicio-identificacion-simulado.ts`):
    - persona natural sin RUC: compara documento y fecha;
    - persona natural con RUC: como hoy;
    - persona jurídica: el RUC debe ser de una empresa ficticia **y el documento, de su representante
      legal inscrito**; si no, `NO_COINCIDE`.
  - **Personas ficticias nuevas**: DNI `40000003` (`2021-03-20`, sin RUC), CE `000654321` (sin RUC)
    y la empresa `20600000001`, cuyo único representante legal inscrito es el DNI `40000004`
    (`2018-07-01`).
  - **Pruebas** en `apps/api/test/unit/modulos/seguridad/infraestructura/`: `40000004` con
    `20600000001` coincide; **`40000001` con `20600000001` da `NO_COINCIDE`**; `40000003` sin RUC
    coincide; `40000001` sin RUC coincide.
- [X] T014 `FachadaSeguridad.confirmarIdentidadEnLinea`
  (`apps/api/src/modulos/seguridad/fachada.ts` y `aplicacion/confirmar-identidad-en-linea.ts`):
  - compara también el tipo de persona y el RUC (nulo con nulo);
  - devuelve `{ tipo: 'CONFIRMADA', proposito, referencia, tipoPersona, conRuc }`, o los resultados
    actuales.

  Ajustar el puerto de Trámites
  `apps/api/src/modulos/tramites/dominio/puertos/verificador-identidad.ts` y su adaptador
  `infraestructura/verificador-identidad-fachada.ts`. Pruebas en
  `apps/api/test/unit/modulos/seguridad/aplicacion/`.

### Trámites: expediente

- [X] T015 Expediente con tipo de persona:
  - **Dominio** (`apps/api/src/modulos/tramites/dominio/expediente.ts`): suma `tipoPersona` y
    `documentoDe` (`'TITULAR' | 'REPRESENTANTE_LEGAL'`, que es `REPRESENTANTE_LEGAL` si y solo si es
    `JURIDICA`), y `ruc: string | null`.
  - **Repositorio** (`infraestructura/repositorio-expedientes-postgres.ts`): guarda `ruc_cifrado` y
    `ruc_hmac` en nulo sin RUC, y `receta_al_presentar` incluye `exigeRuc`.
  - **Esquema de entrada** (`presentacion/esquemas-tramites.ts`): `tipoPersona` obligatorio y `ruc`
    opcional con `^(10|15|17|20)[0-9]{9}$`.
  - **Pruebas**: en `apps/api/test/unit/modulos/tramites/dominio/`.

**Punto de control**: la API compila contra el contrato nuevo; las reglas, el permiso y el servicio
tienen sus pruebas en verde.

**Estado al cierre de la fase 2 (2026-12-01)**:

- **Migración 0014**: pasa `revisar-migraciones.sh` (compatible con la versión anterior).
  `esquema-equivalente.e2e-spec.ts` confirma que la base migrada coincide con
  `docs/05-modelo-de-datos/`.
- **Pruebas**:
  - unitarias de la API: 136 archivos y 1512 pruebas en verde;
  - de integración del esquema, del comando `completar-tipo-persona` y de la identidad: 24 en verde,
    con una base y un Redis temporales en los puertos 5433 y 6382;
  - lint, formato y regla de dependencia (387 módulos, sin ciclos) en verde.
- **Desvíos del plan, a propósito**:
  - **T011 y T012**: `verificarIdentidad` sigue devolviendo solo el id de la verificación, pero
    **solo si** el token trae `prp` y `ref`. Por eso las guardas y `Solicitante` no cambian: un
    permiso anterior a la 016 da 401 solo. El propósito, la referencia, el tipo de persona y si se
    verificó con RUC se leen de la base al confirmar (`PermisoConfirmado`), que es la fuente de
    verdad (R-06).
  - **R-09 (mesa de partes)**: la verificación presencial recibe `exigeRuc` de Trámites, que ya tiene
    la receta elegida, en vez de pedirlo por el puerto de exigencias. Eso adelanta parte de T024.
- **Adelantado para que compile**:
  - parte de T018: verificar para presentar con la receta y el tipo de persona;
  - parte de T019: el expediente guarda el tipo de persona y el RUC nulo;
  - parte de T041: la comprobación del titular al subsanar acepta el RUC ausente.
- **Seguridad, corregido sobre la marcha**: al subsanar, un expediente que no corresponde cuenta como
  intento fallido en el limitador antes de responder. Sin eso se podrían probar números de
  expediente sin límite.

---

## Fase 3: Historia 1 - Una persona natural tramita su bodega sin RUC (P1) 🎯 MVP

**Objetivo**: verificar sin RUC con la bodega y presentarla con ese permiso.

**Prueba independiente**: quickstart, escenario 1.

### Pruebas de la historia 1

- [X] T016 [P] [US1] En `apps/api/test/unit/modulos/seguridad/aplicacion/verificar-identidad-administrado.spec.ts`:
  - **sin RUC con la bodega**: con `proposito: PRESENTAR`, `tipoPersona: NATURAL` y la bodega
    (`exigeRuc = false`), se envía el código, y la verificación queda con `rucHmac = null`,
    `codigoReceta` y `tipoPersona`;
  - **receta inexistente o inactiva**: 422 en `codigoReceta`.
- [X] T017 [P] [US1] En `apps/api/test/integracion/identidad-administrado.e2e-spec.ts` y
  `apoyo-expedientes.e2e-spec.ts`: el DNI `40000003` sin RUC, la bodega, el código y
  `POST /expedientes` dan 201, y el expediente queda con `ruc_hmac` nulo y `tipo_persona = NATURAL`.
  Lo mismo con el CE `000654321`. Con `40000001` y su RUC `10400000011`, también 201.

### Implementación de la historia 1

- [X] T018 [US1] `apps/api/src/modulos/seguridad/aplicacion/verificar-identidad-administrado.ts`:
  - lee el propósito;
  - con `PRESENTAR`, obtiene `exigencias = await exigenciasTramite.paraPresentar(codigoReceta)`
    (`null` da 422 en `codigoReceta`) y aplica `crearIdentidadAdministrado(datos, exigencias)` antes
    del servicio;
  - guarda la verificación con `proposito`, `codigoReceta` y `tipoPersona`;
  - al confirmar el código, firma el permiso con `prp = PRESENTAR` y `ref = codigoReceta`
    (`aplicacion/verificar-otp-administrado.ts`).

  Ajustar el esquema Zod en `apps/api/src/modulos/seguridad/presentacion/esquema-identidad.ts`
  (`oneOf` por `proposito`).
- [X] T019 [US1] `apps/api/src/modulos/tramites/aplicacion/presentar-solicitud.ts`:
  - acepta `identidad.ruc` ausente;
  - pasa `tipoPersona` a la confirmación;
  - guarda `tipoPersona`, `documentoDe` y el RUC nulo;
  - `receta_al_presentar` lleva `exigeRuc`.
- [X] T020 [P] [US1] Portal, en `apps/web/src/componentes/CamposIdentidad.tsx` y
  `apps/web/src/paginas/tramite/Identidad.tsx`:
  - con "Persona natural" y una licencia con `exigeRuc = false`, la etiqueta dice "RUC (opcional)" y
    la ayuda, "La licencia provisional para bodegas no exige RUC (TUPA 2024, pág. 388)";
  - la petición manda `proposito: 'PRESENTAR'`, `codigoReceta` y `tipoPersona`, y `ruc` solo si se
    escribió;
  - `apps/web/src/tramite/ContextoTramite.tsx` guarda `tipoPersona` para presentar.

  Pruebas en `Identidad.test.tsx` y `ContextoTramite.test.tsx`.

**Punto de control**: la bodega se presenta sin RUC de punta a punta.

**Estado al cierre de la historia 1 (2026-12-01)**, con resultados reales:

- **API unitarias**: 137 archivos y 1519 pruebas en verde.
- **API de integración**: corrida completa, 747 de 758 en verde. Luego se corrigió
  `privacidad-tramites` (verificaba sin propósito) y pasa 9 de 9. **Quedan 2 fallos, previstos**, en
  `subsanacion.e2e-spec.ts` (005): verificar para subsanar responde 422 porque
  `ExigenciasTramiteFachadas.paraSubsanar` devuelve `null` hasta T038 y T040 (historia 4). Hasta
  entonces **la subsanación en línea no funciona**.
- **Bodega sin RUC de punta a punta** (`bodega-sin-ruc.e2e-spec.ts`): 4 de 4. El DNI o el carné sin
  RUC presentan la LIC-09, no queda ni RUC cifrado ni su huella, y la receta guardada lleva
  `exigeRuc: false`.
- **Portal**: 62 archivos y 693 pruebas en verde; lint, tipos de todo el repositorio (E2E incluido)
  y formato en verde.
- **Portal, lo hecho en T020**:
  - grupo "Tipo de persona", sin valor por omisión;
  - "RUC (opcional)" con la cita del TUPA cuando la persona natural elige una licencia que no lo
    exige;
  - la petición lleva el propósito, la receta o el expediente, y el tipo de persona;
  - al subsanar no pide el tipo de persona y muestra el RUC como opcional;
  - mesa de partes recibe `exigeRuc` de la licencia elegida.
- **Pendiente por diseño**:
  - hasta la historia 3 (T032), un permiso obtenido sin RUC todavía se acepta al presentar una
    licencia que exige RUC;
  - las etiquetas y reglas propias de la persona jurídica en el portal son de la historia 2 (T026 a
    T028);
  - los recorridos E2E de Playwright no se corrieron: se ajustan en T049.

---

## Fase 4: Historia 2 - El tipo de persona decide qué RUC y qué datos se piden (P1)

**Objetivo**: reglas por tipo de persona en la verificación, la presentación, el portal y mesa de
partes. La persona jurídica se identifica con el RUC 20 y el DNI o CE de su representante legal, y la
empresa es la titular que se muestra.

**Prueba independiente**: quickstart, escenario 2.

### Pruebas de la historia 2

- [X] T021 [P] [US2] En `apps/api/test/integracion/identidad-administrado.e2e-spec.ts`, con la receta
  de riesgo bajo:
  - responden 422 en `ruc`, sin enviar código:
    - `NATURAL` sin RUC;
    - `NATURAL` con `20…`;
    - `JURIDICA` sin RUC;
    - `JURIDICA` con `10…`;
    - `JURIDICA` sin RUC con la bodega;
  - `JURIDICA` con `20600000001` y el DNI `40000004` responde 200;
  - **`JURIDICA` con `20600000001` y el DNI `40000001` responde 422 con el mensaje genérico de "los
    datos no coinciden"**, porque no es su representante legal.
- [X] T022 [P] [US2] En `apps/api/test/integracion/apoyo-expedientes.e2e-spec.ts`,
  `consulta-estado.e2e-spec.ts` y `bandeja-expedientes.e2e-spec.ts`:
  - **presentar como persona jurídica**: sin `razonSocial` da 422 en `razonSocial`; con ella da 201,
    y el expediente queda con `tipo_persona = JURIDICA` y `documento_de = REPRESENTANTE_LEGAL`;
  - **consulta pública**: responde 200 con `20600000001` y con `40000004`;
  - **bandeja y detalle**: muestran la razón social como titular, con `documentoDe =
    REPRESENTANTE_LEGAL`, y nunca el documento.

### Implementación de la historia 2

- [X] T023 [US2] `apps/api/src/modulos/tramites/aplicacion/presentar-solicitud.ts`:
  - `razonSocial` obligatoria si `tipoPersona = JURIDICA` (422 en `razonSocial`);
  - `documentoDe = REPRESENTANTE_LEGAL` en la persona jurídica;
  - `nombreTitular` es el nombre del representante legal.
- [X] T024 [US2] Mesa de partes (R-09): `apps/api/src/modulos/seguridad/aplicacion/verificar-identidad-presencial.ts`
  aplica `crearIdentidadAdministrado` con `exigenciasTramite.paraPresentar(codigoReceta)` y el tipo de
  persona, y usa el servicio con la comprobación del representante legal. Pruebas en
  `apps/api/test/unit/modulos/seguridad/aplicacion/verificar-identidad-presencial.spec.ts`.
- [X] T025 [US2] Lecturas del personal: `tipoPersona` y `documentoDe` en el detalle y la fila de la
  bandeja (`apps/api/src/modulos/tramites/infraestructura/repositorio-expedientes-postgres.ts` y sus
  DTO, y `presentacion/bandeja.controller.ts`), sin el documento. La licencia y el QR siguen usando
  `titularPublico`, que ya prefiere la razón social. Prueba en
  `apps/api/test/unit/compartido/` de que, con razón social, el titular público es la empresa.
- [X] T026 [P] [US2] Portal, en `apps/web/src/componentes/CamposIdentidad.tsx`:
  - **tipo de persona**: un grupo "Tipo de persona" (`fieldset` con `legend`), con "Persona natural"
    y "Persona jurídica", sin valor por omisión;
  - **etiqueta del documento con persona jurídica**: exactamente **"DNI o carné de extranjería del
    representante legal"**;
  - **RUC**: obligatorio con persona jurídica o con una licencia que lo exige;
  - **mensajes**: "El RUC de una persona jurídica empieza con 20", "El RUC de una persona natural
    empieza con 10, 15 o 17" e "Ingresa tu RUC: esta licencia lo exige", con `aria-invalid` y
    `aria-describedby`;
  - **cambio de licencia o tipo**: no borra el RUC escrito.

  Pruebas en `apps/web/src/componentes/CamposIdentidad.test.tsx` (crearlo si no existe), con la
  etiqueta exacta.
- [X] T027 [P] [US2] Portal, en `apps/web/src/componentes/FormularioSolicitud.tsx` y
  `apps/web/src/paginas/tramite/Solicitud.tsx`: con persona jurídica, "Razón social" es obligatoria y
  "Nombre del representante legal" reemplaza a "Nombre del titular". Pruebas en `Solicitud.test.tsx`.
- [X] T028 [P] [US2] Portal del personal:
  - `apps/web/src/paginas/personal/MesaPartes.tsx` y `apps/web/src/tramite/ContextoMesaPartes.tsx`
    suman el tipo de persona, con las mismas reglas y etiquetas que T026 y T027;
  - `apps/web/src/paginas/personal/Expedientes.tsx` y `DetalleExpediente.tsx` muestran la razón social
    como titular y "Representante legal: <nombre>" si `documentoDe = REPRESENTANTE_LEGAL`.

  Pruebas en sus `*.test.tsx`.

**Punto de control**: las combinaciones no válidas se rechazan en el portal y en el servidor
(SC-002), y una empresa se presenta, se ve y se consulta.

**Estado al cierre de la historia 2 (2026-12-01)**, con resultados reales:

- **API unitarias**: 138 archivos y 1547 pruebas en verde.
- **API de integración** (PostgreSQL temporal en 5433 y Redis temporal en 6380): 68 de 69 archivos y
  767 de 769 pruebas. **Los 2 fallos son los previstos** de `subsanacion.e2e-spec.ts` (verificar
  para subsanar responde 422 hasta T038 y T040, historia 4), anotados al cierre de la historia 1; no
  los causa la historia 2.
- **Portal**: 63 archivos y 728 pruebas en verde; lint, tipos de todo el repositorio (E2E incluido) y
  formato en verde.
- **Lo hecho y lo que difiere de las tareas**:
  - **T021**: las 7 combinaciones pasaron desde el primer intento, porque las reglas del dominio y el
    simulado con el caso que no es representante legal llegaron en la fase 2 (T008 y T013). La prueba
    queda como protección.
  - **T022**: presentar como empresa, la consulta pública con el RUC y con el DNI del representante,
    y la bandeja y el detalle van en un archivo propio, `persona-juridica.e2e-spec.ts` (como
    `bodega-sin-ruc.e2e-spec.ts` en la historia 1), en vez de repartirse en tres archivos. Fallaba
    antes de T023 y T025 (201 sin razón social; la fila sin el tipo de persona).
  - **T023**: la razón social obligatoria de la persona jurídica se revisa en el dominio
    (`revisarDatosSolicitud`), así vale igual en línea y en mesa de partes. `documentoDe` ya se
    guardaba desde la fase 2.
  - **T024**: la verificación presencial ya aplicaba las reglas con la receta elegida desde la fase 2;
    se sumaron sus pruebas unitarias de la persona jurídica.
  - **T025**: `razonSocial`, `tipoPersona` y `documentoDe` pasan al esquema `ExpedienteResumen` del
    contrato (el detalle los hereda) y a la fila de la bandeja. El documento nunca sale.
  - **T026**: dos mensajes más que los del contrato del portal, ya anotados en
    `contracts/portal-identidad.md`: el de la persona jurídica sin RUC con una licencia que no lo
    exige, y el del largo. Con persona jurídica el RUC se llama "RUC de la empresa" y la casilla del
    apoderado, "Actúa además un apoderado con carta poder". La prueba de la historia 1 que enviaba el
    formulario vacío ahora escribe un RUC, porque el navegador detiene antes el RUC vacío.
  - **T028**: `ContextoMesaPartes.tsx` no cambió: ya guardaba el tipo de persona con la identidad.

---

## Fase 5: Historia 3 - El permiso solo sirve para lo que se pidió (P1)

**Objetivo**: rechazar en el servidor cada uso indebido de R-07.

**Prueba independiente**: quickstart, escenarios 3 y 6.

### Pruebas de la historia 3

- [X] T029 [P] [US3] En `apps/api/test/integracion/apoyo-expedientes.e2e-spec.ts`:
  - con el permiso sin RUC de la bodega, `POST /expedientes` con la receta de riesgo bajo da 403
    `permiso-no-valido`, sin expediente nuevo ni idempotencia gastada (SC-003);
  - **la receta cambia después de verificar** (caso límite de spec.md): se verifica sin RUC con la
    bodega; antes de presentar, la prueba cambia `exigeRuc` de la bodega a `true` (e invalida la
    caché del catálogo); presentar la bodega da 403 `permiso-no-valido`, sin registro. Al terminar se
    revierte el cambio;
  - con un permiso con RUC, cualquier receta da 201.
- [X] T030 [P] [US3] En `apps/api/test/integracion/documentos.e2e-spec.ts`: con un permiso sin RUC
  cuya receta pasó a `exigeRuc = true` (se cambia en la prueba), `POST /documentos` da 403
  `permiso-no-valido`. Con permisos de presentar o de subsanar válidos, da 201.
- [X] T031 [P] [US3] En `apps/api/test/unit/modulos/tramites/aplicacion/presentar-solicitud.spec.ts`:
  - un permiso con `proposito = SUBSANAR` da `ErrorPermisoNoValido`;
  - uno sin RUC con una receta vigente que exige RUC, también;
  - el tipo de persona del cuerpo distinto del permiso da "no confirmada" (403).

### Implementación de la historia 3

- [X] T032 [US3] Error `permiso-no-valido`:
  - `ErrorPermisoNoValido` en `apps/api/src/modulos/tramites/aplicacion/`;
  - su traducción a 403 en `presentacion/traducir-errores.ts`;
  - el tipo de problema en `apps/api/src/compartido/presentacion/error-problema.ts`.

  `presentar-solicitud.ts` lo lanza si `proposito ≠ PRESENTAR`, o si `!conRuc` y la receta vigente
  presentada (`CatalogoRecetas`) tiene `exigeRuc`, **antes** de registrar nada.
- [X] T033 [US3] `apps/api/src/modulos/tramites/aplicacion/subir-documento.ts`: con un permiso de
  `PRESENTAR` sin RUC, consulta `exigenciasDeReceta(referencia)` por el puerto de catálogo de Trámites
  y lanza `ErrorPermisoNoValido` si ahora exige RUC.
- [X] T034 [US3] Revisar que ningún mensaje de error ni registro incluya el documento, el RUC ni el
  expediente ajeno (principio VII). Ampliar la prueba de mensajes de
  `apps/api/test/integracion/identidad-administrado.e2e-spec.ts` con los casos nuevos.

**Punto de control**: SC-003 y la parte de SC-008 que toca a presentar, en verde.

**Estado al cierre de la historia 3 (2026-12-01)**, con resultados reales:

- **API unitarias**: 138 archivos y 1560 pruebas en verde.
- **API de integración** (PostgreSQL temporal en 5433 y Redis temporal en 6380): 69 de 70 archivos y
  774 de 776 pruebas. **Los 2 fallos son los previstos** de `subsanacion.e2e-spec.ts` (verificar
  para subsanar responde 422 hasta T038 y T040, historia 4); no los causa la historia 3.
  - En la primera corrida completa, `privacidad-006.e2e-spec.ts` falló 7 pruebas por **tiempo
    agotado de su `beforeAll`** (5 s), no por una aserción. Solo pasó 3 veces de 3, y en la segunda
    corrida completa pasó. Es intermitente: el `testTimeout: 15000` del proyecto de integración no
    llega a los hooks de ese archivo, y su recorrido de las tres rutas queda cerca de los 5 s. Cada
    subida en línea ahora hace una lectura más (el permiso), que suma poco. **Corregido antes del
    commit**: el `beforeAll` de ese archivo lleva un tiempo máximo explícito de 15000 ms, igual al
    `testTimeout` del proyecto, sin cambiar lo que prueba. Después pasó 3 veces seguidas (7 de 7
    cada vez) contra la base temporal.
- **Portal**: sin cambios en esta historia; 63 archivos y 728 pruebas en verde. Lint, tipos de todo
  el repositorio (E2E incluido) y formato en verde.
- **Prueba de que la puerta estaba abierta**: antes de T032 y T033, `permiso-proposito.e2e-spec.ts`
  fallaba en 3 casos: el permiso sin RUC de la bodega presentaba la licencia de riesgo bajo (201),
  presentaba la bodega después de que pasó a exigir RUC (201) y subía documentos (201).
- **Lo hecho y lo que difiere de las tareas**:
  - **T029 y T030**: van en un archivo propio, `permiso-proposito.e2e-spec.ts` (como en las
    historias 1 y 2), en vez de `apoyo-expedientes.e2e-spec.ts` y `documentos.e2e-spec.ts`. El
    permiso que falló al presentar no se gasta: sigue sirviendo para la bodega. El apoyo
    `cambiarExigeRuc` cambia la receta y borra la caché; `restaurarRecetas` ahora también devuelve
    `exige_ruc`.
  - **El permiso de subsanar al presentar** se prueba solo en unitarias (T031): verificar para
    subsanar responde 422 hasta la historia 4, así que la integración todavía no puede obtenerlo.
  - **T031**: el tipo de persona del cuerpo distinto del permiso ya lo rechazaba Seguridad por la
    huella; `PresentarSolicitud` lo vuelve a comprobar como defensa.
  - **T033**: Trámites lee el permiso con un método nuevo del puerto `VerificadorIdentidad`
    (`leerPermiso`), sobre `FachadaSeguridad.permisoDeVerificacion`, y la receta con su puerto de
    catálogo (`obtenerRecetaVigente`). Un permiso que ya no existe tampoco sube nada (403). El de
    subsanar sube siempre: lo que exige lo decide el expediente.
  - **T034**: el título del problema `permiso-no-valido` no lleva datos; el filtro de problemas solo
    registra el nombre de los errores 500. Las pruebas de identidad de la historia 2 comprueban
    además que el error no repite el RUC, el documento ni el celular.

---

## Fase 6: Historia 4 - La persona de bodega subsana y consulta sin RUC (P1)

**Objetivo**: verificar para subsanar sin elegir licencia ni tipo de persona; el permiso queda atado
al expediente; la consulta funciona con el DNI.

**Prueba independiente**: quickstart, escenarios 4 y 5.

### Pruebas de la historia 4

- [X] T035 [P] [US4] En `apps/api/test/integracion/subsanacion.e2e-spec.ts`:
  - **bodega sin RUC observada**: `POST /identidad/verificar` con `proposito: SUBSANAR`, el número y
    el DNI `40000003` sin RUC da 200, y después `.../subsanar` da 200;
  - **el mismo permiso en otro expediente observado** da 403, sin revelar nada de él;
  - **el mismo permiso en `POST /expedientes`** da 403 `permiso-no-valido`;
  - **un permiso de `PRESENTAR` en `.../subsanar`** da 403;
  - **verificar con un número inexistente, no observado o con un documento que no es del titular**
    da 422 con el mensaje genérico;
  - **expediente de persona jurídica**: sin RUC da el 422 genérico; con `20600000001` y `40000004`
    da 200 (SC-007, SC-008).
- [X] T036 [P] [US4] En `apps/api/test/integracion/consulta-estado.e2e-spec.ts`: el expediente de la
  bodega sin RUC se consulta con `40000003` (200), y con cualquier RUC da 404 (FR-022).
- [X] T037 [P] [US4] En `apps/api/test/unit/modulos/tramites/aplicacion/subsanar-observacion.spec.ts`:
  - `proposito ≠ SUBSANAR` o `referencia ≠ numero` dan `ErrorNoEsTitular` (403), con el mismo cuerpo;
  - con `ruc` nulo, la comprobación del titular usa solo el documento.

### Implementación de la historia 4

- [X] T038 [US4] `FachadaTramites.exigenciasParaSubsanar(numero, documento)`, en
  `apps/api/src/modulos/tramites/fachada.ts`, con su consulta en el repositorio. Devuelve
  `{ tipoPersona, exigeRuc }` (de `receta_al_presentar`) solo si el expediente existe, está
  `OBSERVADO` y `documento_hmac` coincide con el documento. Si no, devuelve `null`. Pruebas en
  `apps/api/test/unit/modulos/tramites/`.
- [X] T039 [US4] `apps/api/src/modulos/seguridad/aplicacion/verificar-identidad-administrado.ts`:
  - con `SUBSANAR`, obtiene las exigencias con `paraSubsanar(numero, documento)`;
  - **`null` da el mismo 422 de "no coincide"** (`ErrorIdentidadNoCoincide`), contado como intento;
  - aplica el `tipoPersona` del expediente;
  - guarda `proposito = SUBSANAR` y `numeroExpediente`;
  - firma el permiso con `prp = SUBSANAR` y `ref = numero`.

  Pruebas en `verificar-identidad-administrado.spec.ts`.
- [X] T040 [US4] Completar `paraSubsanar` en
  `apps/api/src/modulos/seguridad/infraestructura/exigencias-tramite-fachadas.ts` con la fachada de
  T038. Correr `npm run regla-dependencia`.
- [X] T041 [US4] `apps/api/src/modulos/tramites/aplicacion/subsanar-observacion.ts`:
  - exige `proposito = SUBSANAR` y `referencia = numero`; si no, lanza `ErrorNoEsTitular` (403, sin
    revelar nada);
  - `comprobarTitular` acepta `ruc` nulo y busca solo por documento;
  - el esquema de `presentacion/subsanacion.controller.ts` permite `identidad.ruc` ausente, sin
    `tipoPersona`.
- [X] T042 [P] [US4] Portal, en `apps/web/src/paginas/tramite/Identidad.tsx` con `?subsanar=EXP-…`:
  - no muestra la licencia ni el tipo de persona;
  - el RUC es opcional, con la ayuda "Si presentaste con RUC, escríbelo";
  - la petición manda `proposito: 'SUBSANAR'` y `numeroExpediente`;
  - `apps/web/src/paginas/tramite/Subsanar.tsx` envía la identidad sin `tipoPersona`.

  Pruebas en `Identidad.test.tsx` y `Subsanar.test.tsx`.

**Punto de control**: la bodega sin RUC subsana y consulta solo con el DNI (SC-007), y el permiso de
subsanar no sirve para nada más (SC-008).

**Estado al cierre de la historia 4 (2026-12-01)**, con resultados reales:

- **API unitarias**: 139 archivos y 1574 pruebas en verde.
- **API de integración** (PostgreSQL temporal en 5433 y Redis temporal en 6380): **70 de 70 archivos
  y 786 de 786 pruebas**. Los 2 fallos previstos de `subsanacion.e2e-spec.ts` desde la historia 1 ya
  pasan.
- **Portal**: 63 archivos y 731 pruebas en verde. Lint, tipos de todo el repositorio (E2E incluido),
  formato y `npm run regla-dependencia` (388 módulos, sin violaciones) en verde.
- **Lo hecho y lo que difiere de las tareas**:
  - **Las 2 pruebas previstas de la 005** se adaptaron al flujo de la 016, sin cambiar lo que
    prueban: el titular confirma su identidad para subsanar **ese** expediente
    (`proposito: SUBSANAR`) y envía la identidad sin tipo de persona. "Con la identidad de otra
    persona" ahora usa el permiso que esa persona obtuvo para **su** expediente observado, porque con
    la 016 nadie obtiene un permiso de subsanar para un expediente ajeno.
  - **T035**: además de los casos de la tarea, verifica que el permiso de subsanar lleva
    `prp = SUBSANAR` y `ref = número`. Apoyos nuevos: `verificarParaSubsanar`,
    `confirmarParaSubsanar` y `sinTipoPersona`; `sembrarExpediente` admite `tipoDocumento`.
  - **T038**: la regla (solo `OBSERVADO`) vive en el caso de uso `ExigenciasParaSubsanar`; el
    repositorio (`datosDelTitular`) solo busca por número, tipo y huella del documento. Una receta
    guardada antes de la 016, sin `exigeRuc`, cuenta como que exige RUC.
  - **T039**: la mayor parte llegó en la fase 2. Faltaba que, al subsanar, un error en `ruc` (falta
    el RUC que exige el expediente, o no corresponde a su tipo de persona) se responda con el 422
    genérico y cuente como intento, para no revelar nada del expediente
    (`contracts/portal-identidad.md`). Los errores de otros campos se siguen señalando.
  - **T041**: el esquema de la subsanación ya aceptaba la identidad sin `tipoPersona` ni RUC.
    `SubsanarObservacion` depende ahora solo de lo que usa del repositorio.
  - **T042**: el portal ya lo hacía desde la historia 1 (T020); se sumaron sus pruebas en
    `Identidad.test.tsx`. `Subsanar.test.tsx` ya comprobaba el envío sin `tipoPersona`.

---

## Fase 7: Historia 5 - El catálogo dice qué licencias exigen RUC (P2)

**Objetivo**: el administrador ve y cambia "exige RUC", y el comportamiento lo sigue sin tocar el
código.

**Prueba independiente**: quickstart, escenario 7.

- [X] T043 [P] [US5] En `apps/api/test/integracion/catalogo-admin.e2e-spec.ts` y `catalogo.e2e-spec.ts`:
  - **catálogo inicial**: la bodega con `exigeRuc = false` y las demás recetas con `true`;
  - **cambio del administrador**: si cambia la receta de riesgo bajo a `false`, `NATURAL` sin RUC con
    esa receta pasa a responder 200 en `POST /identidad/verificar` (SC-004);
  - **historial**: muestra el cambio;
  - **reversión**: después se revierte.

  Comprobar que la caché del catálogo se invalida, como en `cache-catalogo.e2e-spec.ts`.
- [X] T044 [US5] Controlador y esquema de edición de recetas en
  `apps/api/src/modulos/catalogo/presentacion/catalogo-admin.controller.ts` (y su esquema): aceptan
  `exigeRuc`.
- [X] T045 [P] [US5] Portal del administrador, en `apps/web/src/paginas/admin/EditarReceta.tsx`: una
  casilla "Exige RUC" con su ayuda ("Si no se marca, la persona natural puede tramitar sin RUC"), y
  el historial muestra el cambio. Pruebas en `EditarReceta.test.tsx`.

**Punto de control**: la regla vive en el catálogo (FR-007 a FR-009, EQ-06).

**Estado al cierre de la historia 5 (2026-12-01)**, con resultados reales:

- **API unitarias**: 139 archivos y 1574 pruebas en verde.
- **API de integración** (PostgreSQL temporal en 5433 y Redis temporal en 6380): 70 de 70 archivos y
  789 de 789 pruebas.
- **Portal**: 734 pruebas en verde. Lint, tipos de todo el repositorio (E2E incluido) y formato en
  verde.
- **Lo hecho y lo que difiere de las tareas**:
  - **T043**: las pruebas van en `catalogo-admin.e2e-spec.ts` (no en `catalogo.e2e-spec.ts`: el
    catálogo inicial ya se comprueba en `bodega-sin-ruc.e2e-spec.ts` desde la historia 1). Pasaron
    desde el primer intento, porque la edición de `exigeRuc` llegó en la fase 2 (T007 y T009). La
    caché se comprueba con la ficha pública, que muestra el cambio en seguida.
  - **T044**: ya estaba hecha en la fase 2 (esquema, controlador, historial y caché).
  - **El historial**: no hay una pantalla de historial de recetas en el portal; el cambio queda en
    el registro `catalogo.cambio_receta` con el usuario, el antes y el después, y la prueba lo
    comprueba ahí. Por eso T045 solo suma la casilla.
  - **T045**: la casilla "Exige RUC" con su ayuda ("Si no se marca, la persona natural puede
    tramitar sin RUC. La persona jurídica siempre da su RUC."). Envía solo `exigeRuc` cuando cambia.

---

## Fase 8: Historia 6 - La decisión queda registrada (P3)

**Objetivo**: la decisión y su fuente quedan en la documentación.

- [X] T046 [P] [US6] En `docs/01-analisis-de-sistema/09-validacion-del-tupa.md`, sección "Decisiones
  de la 016":
  - la bodega no exige RUC (pág. 388), como dato `exigeRuc` de la receta;
  - la persona jurídica se identifica con el RUC 20 y el DNI o CE del representante legal
    (pág. 368), y el servicio comprueba que lo sea;
  - el tipo de persona;
  - el permiso por propósito.

  Actualizar el estado de D2 y agregar en la ficha de requisitos de la bodega "RUC: no lo exige".
- [X] T047 [P] [US6] Actualizar RF06 en `docs/01-analisis-de-sistema/03-requisitos-funcionales.md` y
  la nota de identidad del ADR-007 en `docs/01-analisis-de-sistema/07-decisiones-arquitectonicas.md`:
  el tipo de persona, el RUC según la receta y el permiso por propósito.
- [X] T048 [P] [US6] Sumar las personas ficticias nuevas, incluida la que no es representante legal,
  a la tabla de `specs/004-solicitud-consulta/quickstart.md`, con un enlace al quickstart de la 016.

**Estado al cierre de la historia 6 (2026-12-01)**: solo documentación, sin cambios de código.

- **T046**: sección "Decisiones de la 016" en la validación del TUPA (la bodega sin RUC, pág. 388; la
  persona jurídica con el representante legal, pág. 368; el tipo de persona; el permiso por
  propósito); D2 queda "precisado por la 016", y la ficha de la bodega dice "RUC: no lo exige".
- **T047**: RF06 y la nota de identidad del ADR-007 describen el tipo de persona, el RUC según la
  receta y el permiso por propósito.
- **T048**: las cuatro personas ficticias de la 016 en la tabla del quickstart de la 004, con el
  enlace al de la 016.
- **Puertas**: formato y lint en verde. La integración completa (70 de 70 archivos y 789 de 789) y
  las unitarias se corrieron al cierre de la historia 5; esta historia no cambia código.

---

## Fase 9: Cierre y transversales

- [X] T049 Ajustar los recorridos E2E actuales con el tipo de persona: `tests/e2e/apoyo/recorridos.ts`
  (`tipoPersona: 'NATURAL'` para `40000001`), `tests/e2e/ruta-a.spec.ts` y `ruta-b.spec.ts`.
  SC-005: lo que hoy funciona con RUC sigue igual.
- [X] T050 E2E nuevo, `tests/e2e/bodega-sin-ruc.spec.ts`:
  - la bodega sin RUC con el DNI `40000003` se presenta;
  - un evaluador la observa;
  - se subsana desde el enlace sin RUC;
  - se consulta con el DNI.

  Medir SC-001: el recorrido de la bodega tiene las mismas pantallas que `ruta-a.spec.ts`
  (identidad, código, solicitud y comprobante), sin ninguna extra.

  Más un caso de persona jurídica en el portal: la etiqueta "DNI o carné de extranjería del
  representante legal" está visible, y `40000001` con `20600000001` muestra el error genérico.
- [X] T051 Lighthouse de `/tramite/identidad` en claro y en oscuro: accesibilidad 100 (SC-006),
  anotado en `docs/08-sprint-2/evidencias/` según el informe del sprint. Usar el compose aislado de la
  015 si la memoria no alcanza.
- [X] T052 Puertas:
  - `npm run formato`, `npm run lint` y `npm run typecheck`;
  - `npm test -w apps/web`;
  - `npm run cobertura` (80 % en dominio y aplicación);
  - `npm run regla-dependencia`;
  - la validación del contrato.

  Anotar los resultados reales en este archivo.
- [X] T053 Correr el quickstart de la 016 completo y anotar el resultado. Actualizar
  `docs/08-sprint-2/README.md` con una subsección de la 016 y el README, si describe la identidad.

**Estado del cierre (2026-12-01)**, con resultados reales:

- **Antes de las E2E y Lighthouse**: `infra/.env` tenía `IDENTIFICACION_MODO=demostracion`. Se
  comentó solo esa línea, se reconstruyeron la API y el portal (`up -d --build api web`) y se
  comprobó que la API quedó en `tabla`, sin el aviso de demostración. Al terminar, el archivo se
  restauró desde un respaldo exacto (idéntico byte por byte) y la API volvió a `demostracion`, con su
  aviso en el registro. El respaldo, que tiene claves, se borró.
- **T049 y T050 (E2E, Playwright, celular y escritorio)**: rutas A y B, 4 de 4 (SC-005: lo que
  funcionaba con RUC sigue igual). `bodega-sin-ruc.spec.ts`, 4 de 4 tras corregir un selector
  ambiguo de la propia prueba: presenta con `40000003` sin RUC, el evaluador la observa, se subsana
  desde el enlace de la consulta sin RUC ni tipo de persona y se consulta con el DNI. SC-001: las
  mismas pantallas que la ruta A (paso 1, paso 2, solicitud y comprobante), sin ninguna extra. La
  persona jurídica muestra la etiqueta del representante legal y `40000001` con `20600000001` da el
  error genérico. Suite completa: 49 aprobadas, 27 omitidas a propósito (24 capturas, que solo corren
  con `CAPTURAS=…`, y 3 de diseño propias de un solo tamaño) y 4 fallidas: las 2 de la bodega
  (corregidas, 4 de 4 al repetir) y las 2 del chat de orientación, que exige correr **sin** la clave
  del proveedor de IA, y `infra/.env` la tiene. No es de la 016 y no se tocó la clave. Una primera
  corrida falló entera porque faltaba el `ffmpeg` de Playwright (`npx playwright install ffmpeg`).
- **T051 (Lighthouse 12.8.2)**: `/tramite/identidad?licencia=LIC-09`, accesibilidad **100** en claro
  y en oscuro, en la carga y con la persona jurídica elegida
  (`docs/08-sprint-2/evidencias/lighthouse-identidad-016.md`). SC-006 se cumple.
- **T052 (puertas)**: formato, lint y tipos (E2E incluido) en verde; portal, 734 pruebas en verde;
  cobertura de dominio 99.4 % de líneas y 98.5 % de ramas, y de aplicación 99.6 % y 95.3 %, sin
  ningún archivo bajo el 80 %; regla de dependencia sin violaciones (388 módulos); contrato válido
  (`redocly lint`, con 6 avisos). API: 1574 unitarias e integración 789 de 789, del cierre de la
  historia 5 (después solo cambiaron documentación y E2E).
- **T053 (quickstart)**: contra el compose de desarrollo, los escenarios 1, 2 y 3 en modo `tabla`
  (8 de 8 respuestas esperadas: la bodega sin RUC verifica; las 4 combinaciones no válidas dan 422;
  la persona jurídica válida, 200; el permiso sin RUC con la de riesgo bajo, 403
  `permiso-no-valido`) y el 9 en modo `demostracion` (3 de 3: un DNI inventado, 200; `40000099`,
  422; `49999999`, 503). Los escenarios 4 y 5 los cubre el E2E de la bodega; el 6 y el 7, la
  integración (`identidad-administrado` y `catalogo-admin`); el 8, el E2E y Lighthouse. Se
  actualizaron el informe del Sprint 2 (sección 11) y el README (identidad y personas ficticias).

---

## Fase 10: Historia 7 - Modo de demostración del servicio de identificación (P2)

**Objetivo**: con `IDENTIFICACION_MODO=demostracion`, el simulado acepta cualquier identidad con el
formato correcto, salvo los documentos reservados; por defecto (`tabla`) nada cambia.

**Prueba independiente**: escenario 9 del quickstart.

**Depende de**: fases 1 y 2 y la historia 1 (el simulado ya distingue tipo de persona). No depende de
las historias 2 a 6.

### Pruebas de la historia 7 (escribirlas primero y comprobar que fallan)

- [X] T054 [P] [US7] En `apps/api/test/unit/modulos/seguridad/infraestructura/servicio-identificacion-simulado.spec.ts`,
  modo de demostración: un DNI inventado sin RUC coincide; un CE inventado coincide; una persona
  natural con un RUC 10 inventado coincide; una persona jurídica inventada (RUC 20 y documento
  inventados) coincide; `40000099` no coincide (titular y apoderado); `49999999` no está disponible;
  por defecto sigue siendo el modo de tabla (un DNI inventado no coincide).
- [X] T055 [P] [US7] En `apps/api/test/unit/compartido/configuracion.spec.ts`: `IDENTIFICACION_MODO`
  vale `tabla` por defecto, acepta `demostracion` (también en producción) y rechaza un valor
  desconocido nombrando la variable y no el valor.

### Implementación de la historia 7

- [X] T056 [US7] `apps/api/src/compartido/infraestructura/configuracion.ts`: `IDENTIFICACION_MODO`
  con zod (`tabla` | `demostracion`, por defecto `tabla`) y `identificacionModo` en `Configuracion`.
- [X] T057 [US7] `apps/api/src/modulos/seguridad/infraestructura/servicio-identificacion-simulado.ts`:
  el modo en el constructor, `DOCUMENTO_NO_COINCIDE = '40000099'` y la comparación de demostración.
  El puerto no cambia.
- [X] T058 [US7] `apps/api/src/modulos/seguridad/seguridad.module.ts`: el proveedor de
  `SERVICIO_IDENTIFICACION` lee el modo de `CONFIGURACION` y, en demostración, registra el aviso sin
  datos personales.
- [X] T059 [P] [US7] `infra/docker-compose.yml` e `infra/produccion/docker-compose.yml`:
  `IDENTIFICACION_MODO: ${IDENTIFICACION_MODO:-tabla}`.
- [X] T060 [P] [US7] Documentación: escenario 9 del quickstart de la 016, sección en
  `docs/07-despliegue/guia-vps.md` (cómo activarlo) y research R-11 (por qué existe).
- [X] T061 [US7] Correr `npm test -w apps/api`, `npm run lint`, `npm run typecheck` y
  `npm run formato`. **Resultado (2026-12-01)**: lint, typecheck y formato en verde; unitarias 137
  archivos y 1533 de 1533 pruebas; integración (PostgreSQL temporal en 5433 y Redis temporal en 6380)
  67 de 68 archivos y 756 de 758 pruebas. Los 2 fallos son los previstos de `subsanacion.e2e-spec.ts`
  hasta T038 y T040 (historia 4), anotados al cierre de la historia 1; no los causa la historia 7.

---

## Dependencias y orden

### Entre fases

- **Fase 1** primero (contrato y modelo documentado).
- **Fase 2** depende de la 1 y **bloquea todas las historias**.
- **Historias 1, 2 y 5**: solo dependen de la fase 2.
- **Historia 3**: depende de la 1, porque usa el permiso sin RUC de la bodega.
- **Historia 4**: depende de la 1 (expediente de bodega sin RUC) y comparte archivos con la 3
  (`verificar-identidad-administrado.ts`). Va después de la 3.
- **Historia 6**: independiente; se puede hacer en cualquier momento después de la fase 2.
- **Fase 9**: al final.

### Dentro de cada historia

- Las pruebas primero, y deben fallar.
- Después, dominio, aplicación, presentación y portal.
- Las tareas que tocan el mismo archivo van en orden: T018 → T039 en
  `verificar-identidad-administrado.ts`; T019 → T023 → T032 en `presentar-solicitud.ts`; T020 → T026
  → T042 en `CamposIdentidad.tsx` e `Identidad.tsx`.

### Oportunidades en paralelo

- **Fase 1**: T003, junto con T001 y T002.
- **Fase 2**: T006, T008, T010 y T013 (archivos distintos). T007, después de T006; T009, después de
  T008.
- **Historia 1**: T016, T017 y T020 en paralelo.
- **Historia 2**: T021, T022 y T026 a T028 en paralelo.
- **Historia 3**: T029 a T031 en paralelo.
- **Historia 4**: T035 a T037 y T042 en paralelo.
- **Historias 5 y 6**: T043, T045 y T046 a T048 en paralelo con otras historias.

## Ejemplo en paralelo: historia 2

```text
T021 pruebas de verificación por tipo de persona (identidad-administrado.e2e-spec.ts)
T022 pruebas de presentar, consultar y bandeja de la persona jurídica
T026 CamposIdentidad.tsx: tipo de persona y etiqueta del representante legal
T027 FormularioSolicitud.tsx: razón social obligatoria
T028 MesaPartes, Expedientes y DetalleExpediente
```

## Estrategia

### Primero lo mínimo (MVP)

Fases 1 y 2, más la historia 1: la bodega se presenta sin RUC. Validar con el escenario 1 del
quickstart.

### Entrega por partes, con un commit por fase y sin push

1. Fases 1 y 2: la base.
2. Historia 1 (MVP).
3. Historia 2: tipo de persona y persona jurídica.
4. Historia 3: los usos indebidos del permiso.
5. Historia 4: subsanar y consultar sin RUC.
6. Historia 5: la edición del catálogo.
7. Historia 6: la documentación del TUPA.
8. Fase 9: E2E, Lighthouse y puertas.

## Notas

- **Permisos anteriores a la 016**: se rechazan con 401 por falta de `prp` o `ref` (T011 y T012). No
  hay código para aceptarlos.
- **El RUC de los expedientes existentes** se descifra solo en el script de T005, y nunca se
  imprime.
- **El simulado** lleva el caso que **no** es representante legal (`40000001` con `20600000001`).
  Las pruebas de T013, T021 y T050 lo usan.
