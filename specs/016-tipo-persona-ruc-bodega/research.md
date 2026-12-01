# Investigación: Tipo de persona y RUC opcional en la licencia para bodegas (016)

Decisiones de diseño, con su motivo y las alternativas descartadas. Cada una se apoya en el código
actual (004, 005 y 009) y en la constitución 1.1.0.

## R-01. "Exige RUC" es un dato de la receta

- **Decisión**: la receta suma `exigeRuc` (sí o no, obligatorio, por omisión sí). Se guarda en
  `catalogo.receta.exige_ruc`, se edita con el mismo flujo de cambios de receta de la 009
  (`CambiosReceta.exigeRuc`), queda en `cambio_receta` y se publica en `RecetaResumen`. El portal lo
  lee de la lista de licencias que ya carga. La migración marca `false` solo en la receta de la
  licencia provisional para bodegas, con código TUPA `PE102739212`, y `true` en las demás, incluidos
  los trámites conectados.
- **Motivo**: FR-007 a FR-009 y EQ-06: un cambio del TUPA se resuelve editando la receta. La receta
  ya guarda todo lo que sale del TUPA (tasa, plazo e ITSE).
- **Alternativas**:
  - una lista de códigos en la configuración, descartada porque es una regla fija fuera del
    catálogo;
  - deducirlo de `tipo = BODEGA`, descartada porque FR-009 lo prohíbe.

## R-02. Las reglas del tipo de persona viven en el dominio de Seguridad

- **Decisión**: `identidad-administrado.ts` suma `TipoPersona = 'NATURAL' | 'JURIDICA'`.
  `crearIdentidadAdministrado(datos, exigencias)` sigue siendo una función pura y valida:
  - **persona jurídica**: el RUC empieza con 20 y es obligatorio, y el representante legal es
    obligatorio (R-05);
  - **persona natural**: si da RUC, empieza con 10, 15 o 17; es obligatorio solo si
    `exigencias.exigeRuc`.

  Si falla, se lanza `ErrorIdentidadInvalida` con los nombres de los campos (FR-006), **antes** de
  consultar el servicio.
- **Motivo**: son reglas de formato de la identidad, como las que ya valida ese archivo. Se prueban
  sin base de datos (principio V).
- **Alternativa**: validar solo en el esquema Zod del controlador, descartada porque la regla
  depende de la receta y no se probaría en el dominio.

## R-03. Cómo sabe Seguridad qué exige el trámite

- **Decisión**: un **puerto propio** de Seguridad, `ExigenciasTramite`, en
  `seguridad/dominio/puertos/`:
  - `paraPresentar(codigoReceta)` devuelve `{ exigeRuc }`, o `null` si la receta no existe o no está
    activa;
  - `paraSubsanar(numero, documento)` devuelve `{ tipoPersona, exigeRuc }`, o `null` (R-04).

  Su adaptador, `ExigenciasTramiteFachadas` en `seguridad/infraestructura/`, llama a `FachadaCatalogo`
  y a `FachadaTramites`.
- **Motivo**:
  - el principio I permite usar otro módulo con "un puerto propio cuyo adaptador llama a esa
    fachada";
  - los dos módulos son `@Global()`, así que Seguridad los inyecta sin importarlos;
  - `FachadaTramites` no depende de `FachadaSeguridad`, así que no hay ciclo de inyección;
  - `catalogo/fachada.ts` y `tramites/fachada.ts` solo importan su propio interior, así que tampoco
    hay ciclo de archivos (lo comprueba dependency-cruiser).
- **Alternativas**:
  - **decidir solo al presentar**: descartada. El código se enviaría en vano, y la historia 2
    (escenario 3) pide rechazar en la verificación. La comprobación al presentar **se mantiene igual**
    como defensa (R-07).
  - **que el portal mande `exigeRuc`**: descartada, porque no es un dato confiable.

## R-04. Verificar para subsanar

- **Decisión**: `POST /identidad/verificar` lleva `proposito` (`PRESENTAR` o `SUBSANAR`) y una
  referencia:
  - `PRESENTAR` lleva `codigoReceta` y `tipoPersona`;
  - `SUBSANAR` lleva `numeroExpediente`, sin licencia ni tipo de persona.

  Para subsanar, `FachadaTramites.exigenciasParaSubsanar(numero, documento)` responde solo si el
  expediente existe, está `OBSERVADO` y el documento es el del titular. Devuelve:
  - el tipo de persona guardado;
  - `exigeRuc` de la **receta guardada al presentar** (`receta_al_presentar`).

  Si no, responde `null`, y la verificación responde **422 con el mismo mensaje de "los datos no
  coinciden"** (FR-007): no revela si el expediente existe, de quién es ni en qué estado está.
- **Motivo**: las aclaraciones del 2026-12-01 y FR-019 a FR-021. Comprobar al titular en la
  verificación evita enviar un código a quien no puede subsanar. La comprobación de `subsanar` sigue
  (403 si no es el titular) como defensa.
- **Alternativa**: verificar para subsanar sin referencia y comprobar todo al subsanar, como en la
  005. Descartada, porque el permiso no quedaría atado al expediente.

## R-05. La persona jurídica y su representante legal (confirmada el 2026-12-01)

- **Decisión** (confirmada por la usuaria):
  - **Qué identifica a cada uno**: en la persona jurídica, el **RUC 20 identifica a la empresa**. El
    documento que se pide es el **DNI o el carné de extranjería del representante legal** (TUPA 2024,
    pág. 368: "RUC y DNI o carné de extranjería del representante legal, si es persona jurídica").
  - **El apoderado**: el bloque `representante` sigue siendo el del **apoderado** con carta poder, y
    es opcional, como hoy.
  - **El formulario**: con "Persona jurídica", la etiqueta del documento dice exactamente **"DNI o
    carné de extranjería del representante legal"**.
  - **El servicio de identificación** comprueba que ese documento **es representante legal de ese
    RUC** (R-10). Si no lo es, responde "no coincide" (422 genérico).
  - **El expediente** guarda que el documento es del representante legal (`documento_de =
    'REPRESENTANTE_LEGAL'`, R-08).
  - **La titular mostrada es la empresa**: en la persona jurídica, la **razón social es
    obligatoria**. `titularPublico` (`compartido/dominio/titular-publico.ts`) ya prefiere la razón
    social; la bandeja y el detalle del personal la muestran como titular. `nombreTitular` lleva el
    nombre del representante legal, y el formulario lo etiqueta así.
  - **La consulta pública** funciona con el RUC de la empresa **o** con el DNI o CE del
    representante legal: el expediente guarda las dos huellas.
- **Motivo**: una empresa no tiene DNI. El expediente exige un documento (no admite nulo) y la
  consulta lo usa. Pedir un bloque aparte para la misma persona duplicaría datos.
- **Alternativa descartada**: documento del titular **más** un bloque obligatorio del representante
  legal.

## R-06. El permiso recuerda para qué se pidió

- **Decisión**:
  - **La verificación guarda el propósito y el resto de lo que se eligió.** `seguridad.verificacion_identidad`
    suma `proposito`, `codigo_receta` (al presentar), `numero_expediente` (al subsanar) y
    `tipo_persona`. `ruc_hmac` pasa a admitir nulo: sin RUC no se guarda huella (FR-018).
  - **"Se verificó con RUC" se deduce** de que `ruc_hmac` no sea nulo.
  - **El token del permiso** (JWT de 30 minutos, `jti` = id de la verificación) suma dos reclamos
    sin datos personales: `prp` (propósito) y `ref` (código de receta o número de expediente).
  - **La fachada informa lo que hay en el permiso.** `FachadaSeguridad.confirmarIdentidadEnLinea`
    devuelve también `{ proposito, referencia, tipoPersona, conRuc }`, y Trámites decide con eso.
- **Motivo**: FR-010 y FR-021. Los reclamos permiten rechazar en la guarda, sin consultar la base,
  el uso para otro propósito. La base sigue siendo la fuente de verdad del tipo de persona y del RUC.
- **Alternativa**: guardar todo solo en el token. Descartada: el tipo de persona y el RUC ya se
  comparan por huellas en la base (research R-05 de la 004).

## R-07. Dónde se rechaza cada uso indebido

| Uso | Dónde | Respuesta |
| --- | --- | --- |
| Permiso sin `prp` o sin `ref` (emitido antes de la 016) | `SolicitanteGuard` y `EmisorTokensIdentidad.verificarIdentidad` | **401**, como un token vencido |
| Permiso de `SUBSANAR` al presentar una solicitud nueva | `PresentarSolicitud` exige `prp=PRESENTAR` | 403 `permiso-no-valido` |
| Permiso de `PRESENTAR` al subsanar | `POST /expedientes/{n}/subsanar` exige `prp=SUBSANAR` | 403 `permiso-no-valido` |
| Permiso de `SUBSANAR` del expediente A en el expediente B | `subsanar` compara `ref` con el número | 403, sin revelar nada de B |
| Permiso sin RUC al presentar una receta que, **vigente**, exige RUC | `PresentarSolicitud` | 403 `permiso-no-valido`, sin registrar nada |
| Permiso sin RUC al subir documentos, si la receta del permiso ahora exige RUC | `SubirDocumento` | 403 `permiso-no-valido` |
| Tipo de persona o RUC del cuerpo distintos de los del permiso | `ConfirmarIdentidadEnLinea`, por huellas | 403, como hoy |

- **Motivo**: la usuaria pidió cerrar la ventana de transición, sin código para tratar los permisos
  antiguos. Exigir los reclamos nuevos los rechaza solos con 401, y la persona vuelve a verificar. El
  resto usa las respuestas que ya existen.
- **Subida de documentos**: acepta los dos propósitos, porque se sube antes de presentar y antes de
  subsanar. Cada documento queda atado a su verificación (como en la 004), así que un documento subido
  con un permiso de subsanar solo se puede usar en ese expediente. La comprobación con la receta
  **presentada** se hace al presentar.

## R-08. El expediente guarda el tipo de persona y si tuvo RUC

- **Decisión**: `tramites.expediente` suma `tipo_persona` (obligatorio) y `documento_de`
  (`TITULAR` o `REPRESENTANTE_LEGAL`, R-05). `ruc_cifrado` y `ruc_hmac` admiten nulo, y "con RUC" se
  deduce de `ruc_hmac`. En la persona jurídica, `razon_social` es obligatoria. `receta_al_presentar` incluye `exigeRuc`.
- **Expedientes que ya existen**: la migración pone `JURIDICA` si el RUC empieza con 20 y `NATURAL`
  si no. `documento_de` queda en `REPRESENTANTE_LEGAL` para los jurídicos y en `TITULAR` para los
  demás. Como el RUC está cifrado, el prefijo se calcula con un script de migración en la aplicación,
  no en SQL. A su `receta_al_presentar` le agrega `exigeRuc: true`, porque todos se presentaron con
  RUC.
- **Consulta pública**: no cambia. `buscarParaConsulta` busca por la huella del documento **o** por
  la del RUC; con `ruc_hmac` nulo, la búsqueda por RUC simplemente no coincide (FR-022).
- **Alternativa**: guardar "con RUC" en una columna aparte. Descartada, porque se deduce del dato.

## R-09. Mesa de partes

- **Decisión**: la presentación presencial manda `tipoPersona`. `VerificarIdentidadPresencial` aplica
  las mismas reglas de R-02, con las exigencias de la receta elegida (`paraPresentar`). La subsanación
  presencial no cambia: la registra el personal, sin permiso.
- **Motivo**: FR-013.

## R-10. Servicio de identificación sin RUC

- **Decisión**: el puerto `ServicioIdentificacion` recibe el tipo de persona, y
  `DatosIdentificacion.titular.ruc` pasa a ser `string | null`. Compara así:
  - **persona natural con RUC**: el documento, la fecha de emisión y que el RUC sea de esa persona,
    como hoy;
  - **persona natural sin RUC**: solo el documento y la fecha de emisión;
  - **persona jurídica**: que el RUC 20 esté activo **y que el documento sea de un representante
    legal inscrito de ese RUC**; si no lo es, devuelve `NO_COINCIDE`;
  - **el apoderado**, si lo hay: se compara como hoy.

  El simulado suma estas personas ficticias:

  | Persona | Documento | Fecha de emisión | RUC |
  | --- | --- | --- | --- |
  | Bodeguera sin RUC | DNI `40000003` | `2021-03-20` | ninguno (`null`) |
  | Extranjero sin RUC | CE `000654321` | — | ninguno |
  | Representante legal de la empresa ficticia | DNI `40000004` | `2018-07-01` | `20600000001` (inscrito como su representante legal) |
  | Persona que **no** es representante legal de esa empresa | DNI `40000001` | `2020-01-15` | con `20600000001`: **se rechaza** (`NO_COINCIDE`) |

  La empresa ficticia `20600000001` tiene un solo representante legal inscrito: `40000004`.

  El documento `40000001`, que tiene RUC, **también coincide sin RUC**: el servicio real valida la
  persona aunque tenga RUC. Los números nuevos se anotan en el quickstart de la 016 y en el de la 004.
- **Motivo**: FR-014. Las pruebas usan el proveedor simulado.

## R-11. Modo de demostración del servicio de identificación (historia 7)

- **Decisión**: el simulado tiene un segundo modo, `IDENTIFICACION_MODO=demostracion`, que responde
  `COINCIDE` a cualquier dato que ya pasó la validación de formato del dominio. Se mantienen dos
  documentos reservados para mostrar los errores: `49999999` (`NO_DISPONIBLE`) y `40000099`
  (`NO_COINCIDE`). Por defecto, en el código y en los dos compose, el modo es `tabla` (R-10). Se
  permite en producción porque la defensa del Sprint 3 se hace en el servidor, y la API avisa en el
  registro al arrancar.
- **Motivo**: no hay acceso a RENIEC ni a SUNAT. La PIDE (Plataforma de Interoperabilidad del Estado)
  solo atiende a entidades públicas, y este proyecto no tiene acceso a ella. Con la tabla, quien
  prueba el sistema con sus propios datos ve siempre "los datos no coinciden" y no puede recorrer el
  trámite hasta la licencia.
- **Por qué es seguro cambiarlo después**: el modo es una opción del adaptador simulado en
  infraestructura. El puerto `ServicioIdentificacion`, los casos de uso y el dominio no cambian.
  Cuando se contrate el servicio real, su adaptador se conecta en el proveedor de
  `SERVICIO_IDENTIFICACION` de `seguridad.module.ts` sin tocar el resto.
- **Alternativas descartadas**:
  - ampliar la tabla de personas ficticias: sigue sin servir para datos inventados en una demostración;
  - un adaptador aparte: duplicaría los documentos reservados y el tiempo de espera del simulado.
- **Riesgo**: en este modo cualquiera puede confirmar una identidad inventada. Por eso no es el valor
  por defecto en ninguna parte y se activa a propósito, solo para demostrar.

## Escenarios de calidad afectados

- **EQ-04 (seguridad)**:
  - el permiso no se reutiliza para otro propósito ni para otro expediente;
  - los permisos anteriores a la 016 se rechazan;
  - sin RUC no queda huella de RUC.

  Se comprueba con pruebas de integración (Supertest) y con la prueba de OWASP ZAP del CI, que no
  cambia.
- **EQ-05 (usabilidad desde el celular)**: el formulario de identidad mantiene accesibilidad 100,
  medida con Lighthouse en `/tramite/identidad`, en claro y en oscuro.
- **EQ-06 (cambio del TUPA)**: cambiar `exigeRuc` en una receta cambia el comportamiento sin tocar el
  código (SC-004), con una prueba de integración.
- **EQ-01, EQ-02, EQ-03 y EQ-07**: no cambian (una lectura más de la receta o del expediente por
  verificación, en la misma base).
