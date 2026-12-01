# Especificación de funcionalidad: Tipo de persona y RUC opcional en la licencia para bodegas

**Rama de la funcionalidad**: `016-tipo-persona-ruc-bodega`

**Creada**: 2026-11-30

**Estado**: Borrador

**Entrada**: Descripción del usuario: "En la verificación de identidad del administrado, la persona
elige si es persona natural o persona jurídica. Persona jurídica: RUC obligatorio que empieza con 20
y datos del representante legal. Persona natural: RUC obligatorio (10, 15 o 17), salvo en la licencia
provisional para bodegas, donde el RUC es opcional porque el TUPA 2024 (pág. 388) no lo pide; basta
el DNI con fecha de emisión o el carné de extranjería. Si el RUC no corresponde al tipo de persona
elegido, se rechaza. Que una licencia exija o no RUC es un dato del catálogo, no una regla fija en el
código. El permiso de identidad debe recordar la licencia elegida: un permiso obtenido sin RUC solo
sirve para presentar una licencia que no lo exige, y esto se comprueba en el servidor. Actualizar el
contrato, el servicio de identificación simulado, el portal y las pruebas. Registrar la decisión en
`docs/01-analisis-de-sistema/09-validacion-del-tupa.md`."

## Contexto y alcance

Hoy toda persona que presenta una solicitud en línea tiene que dar un RUC, que empiece con 10, 15, 17
o 20, además de su DNI con fecha de emisión o su carné de extranjería. El representante es opcional
para todos. Eso tiene tres problemas:

- **La bodega**: el TUPA 2024 (pág. 388) pide para la licencia provisional de bodegas solo la
  solicitud con declaración jurada y la declaración de condiciones de seguridad. No pide RUC. Muchas
  bodegas familiares no lo tienen, y hoy no pueden tramitar en línea.
- **El tipo de persona no se distingue**: una empresa (RUC 20) puede presentar sin indicar que el
  documento es de su representante legal, y una persona natural puede dar un RUC de empresa.
- **El permiso no sabe para qué licencia se pidió**: si se permitiera verificar sin RUC, ese permiso
  serviría para presentar cualquier licencia.

**Cambia**: la verificación de identidad en línea (para presentar y para subsanar), la presentación
en línea y en mesa de partes, la subsanación en línea, el expediente (guarda el tipo de persona y si
se dio RUC), la receta del catálogo (un dato nuevo), el contrato, el servicio de identificación
simulado, el formulario del portal y la documentación del TUPA.

**No cambia**: el código de un solo uso, su duración y sus límites; la protección de los datos
personales (solo se guardan huellas); la consulta pública (número de expediente y DNI, carné de
extranjería o RUC); el resto del trámite después de presentar.

## Clarificaciones

### Sesión 2026-12-01

- P: En la subsanación de la 005 (`/tramite/identidad?subsanar=EXP-…`) la persona confirma su
  identidad sin elegir licencia. ¿De dónde salen la licencia, el tipo de persona y si se exige RUC? →
  R: Del expediente: su licencia (la receta guardada al presentar), el tipo de persona con que se
  presentó y si esa receta exigía RUC. La persona no elige licencia ni tipo de persona al subsanar.
- P: ¿Puede subsanar una persona de bodega que presentó sin RUC? → R: Sí, con su DNI con fecha de
  emisión o su carné de extranjería, sin RUC.
- P: ¿Para qué sirve el permiso obtenido para subsanar? → R: Solo para subsanar ese expediente: no
  sirve para presentar una solicitud nueva ni para otro expediente, y se comprueba en el servidor.
- P: ¿La consulta pública sigue funcionando para quien no dio RUC? → R: Sí: se consulta con el número
  de expediente y el DNI o carné de extranjería del titular, como hoy; el RUC sigue siendo otra forma
  de consultar solo para quien lo dio.

## Escenarios de usuario y pruebas *(obligatorio)*

### Historia de usuario 1 - Una persona natural tramita su bodega sin RUC (Prioridad: P1)

Una vecina con una bodega familiar elige "Persona natural" y la licencia provisional para bodegas. No
tiene RUC: deja el campo vacío, da su DNI con fecha de emisión y su celular, recibe el código, lo
confirma y presenta la solicitud.

**Por qué esta prioridad**: es el cambio que pide el TUPA y el que abre el trámite en línea a quien
hoy no puede usarlo.

**Prueba independiente**: verificar la identidad sin RUC con la licencia de bodega y presentar la
solicitud de bodega con ese permiso.

**Escenarios de aceptación**:

1. **Dado** que elegí persona natural y la licencia para bodegas, **cuando** envío mi DNI con su fecha
   de emisión, sin RUC, **entonces** recibo el código en mi celular.
2. **Dado** que elegí persona natural y la licencia para bodegas, **cuando** envío mi carné de
   extranjería, sin RUC, **entonces** recibo el código.
3. **Dado** que confirmé mi identidad sin RUC para la bodega, **cuando** presento la solicitud de la
   bodega, **entonces** se registra el expediente.
4. **Dado** que elegí persona natural y la licencia para bodegas, **cuando** sí doy un RUC válido de
   persona natural, **entonces** también se acepta, y el RUC se comprueba como siempre.

---

### Historia de usuario 2 - El tipo de persona decide qué RUC y qué datos se piden (Prioridad: P1)

Quien presenta elige si es persona natural o jurídica. Una empresa da su RUC que empieza con 20 y los
datos de su representante legal. Una persona natural da un RUC que empieza con 10, 15 o 17 cuando la
licencia lo exige. Si el RUC no corresponde al tipo elegido, se rechaza con un mensaje claro.

**Por qué esta prioridad**: el TUPA pide los datos del representante legal a la persona jurídica, y
sin el tipo de persona no se puede saber si el RUC dado tiene sentido.

**Prueba independiente**: verificar la identidad con cada combinación de tipo de persona y RUC, en el
portal y en el servidor.

**Escenarios de aceptación**:

1. **Dado** que elegí persona jurídica, **cuando** doy un RUC que empieza con 20 y el DNI o carné de
   extranjería de su representante legal, **entonces** recibo el código.
2. **Dado** que elegí persona jurídica, **cuando** dejo el RUC vacío, doy un RUC que empieza con 10,
   15 o 17, o no doy la razón social, **entonces** se rechaza y se señala el campo.
   Si el documento no es de un representante legal de ese RUC, se rechaza con el mensaje genérico de
   "los datos no coinciden".
3. **Dado** que elegí persona natural y una licencia que exige RUC, **cuando** dejo el RUC vacío o doy
   uno que empieza con 20, **entonces** se rechaza y se señala el campo RUC.
4. **Dado** que elegí persona jurídica y la licencia para bodegas, **cuando** dejo el RUC vacío,
   **entonces** se rechaza: la persona jurídica siempre da RUC.
5. **Dado** que soy persona natural y me representa un apoderado, **cuando** doy su documento,
   **entonces** se acepta como hoy (el representante sigue siendo opcional para la persona natural).

---

### Historia de usuario 3 - El permiso solo sirve para lo que se pidió (Prioridad: P1)

Si alguien confirma su identidad sin RUC para la bodega e intenta usar ese permiso para presentar una
licencia que exige RUC, el servidor lo rechaza, aunque el portal haya sido saltado.

**Por qué esta prioridad**: sin esta comprobación, el RUC opcional de la bodega abriría un atajo para
presentar cualquier licencia sin RUC.

**Prueba independiente**: pedir directamente al servidor una presentación de una licencia que exige
RUC con un permiso obtenido sin RUC.

**Escenarios de aceptación**:

1. **Dado** un permiso obtenido sin RUC, **cuando** se presenta una licencia que exige RUC,
   **entonces** se rechaza como permiso no válido para esa solicitud, y no se registra nada.
2. **Dado** un permiso obtenido con RUC, **cuando** se presenta cualquier licencia (exija RUC o no),
   **entonces** se acepta, si el resto de los datos coincide.
3. **Dado** un permiso obtenido sin RUC, **cuando** se intenta subir documentos y la licencia del
   permiso exige RUC según la receta vigente, **entonces** también se rechaza.
4. **Dado** un permiso obtenido para subsanar el expediente A, **cuando** se intenta presentar una
   solicitud nueva o subsanar el expediente B, **entonces** se rechaza, sin revelar nada del
   expediente B.
5. **Dado** un permiso obtenido para presentar una solicitud, **cuando** se intenta subsanar con él
   un expediente, **entonces** se rechaza: para subsanar se confirma la identidad desde el enlace de
   subsanación.

---

### Historia de usuario 4 - La persona de bodega subsana y consulta sin RUC (Prioridad: P1)

La vecina que presentó su bodega sin RUC recibe una observación. Entra por el enlace de subsanación,
confirma su identidad con su DNI, sin elegir licencia ni tipo de persona, adjunta lo que falta y
después consulta el estado de su expediente con el número y su DNI.

**Por qué esta prioridad**: si presentar sin RUC fuera posible pero subsanar o consultar no, el
trámite de la bodega quedaría a medias.

**Prueba independiente**: presentar una bodega sin RUC, observarla, subsanarla con el DNI desde el
enlace de subsanación y consultarla con el DNI.

**Escenarios de aceptación**:

1. **Dado** un expediente de bodega presentado sin RUC y observado, **cuando** entro por el enlace de
   subsanación, **entonces** el formulario no me pide licencia ni tipo de persona, y el RUC no es
   obligatorio.
2. **Dado** ese expediente, **cuando** confirmo mi identidad con mi DNI y su fecha de emisión, sin RUC,
   **entonces** recibo el código y puedo subsanar.
3. **Dado** un expediente presentado por una persona jurídica o con una licencia que exige RUC,
   **cuando** subsano, **entonces** el RUC (y, para la persona jurídica, el documento del
   representante legal) es obligatorio, según lo que guarda el expediente.
4. **Dado** que confirmo con un documento que no es del titular del expediente, **cuando** intento
   subsanar, **entonces** se rechaza sin revelar de quién es el expediente, como hoy.
5. **Dado** un expediente presentado sin RUC, **cuando** consulto su estado con el número y el DNI o
   carné de extranjería del titular, **entonces** veo el estado, como cualquier otro expediente.

---

### Historia de usuario 5 - El catálogo dice qué licencias exigen RUC (Prioridad: P2)

El administrador del catálogo ve en cada receta si exige RUC. Las nueve licencias actuales lo exigen,
salvo la provisional para bodegas. Si mañana el TUPA cambia, se cambia la receta, no el programa.

**Por qué esta prioridad**: mantiene la regla en el catálogo, como el resto de los requisitos del
TUPA; sin esto, la excepción de la bodega quedaría escrita en el código.

**Prueba independiente**: cambiar el dato en una receta y comprobar que la verificación y la
presentación siguen la receta.

**Escenarios de aceptación**:

1. **Dado** el catálogo inicial, **cuando** lo consulto, **entonces** la licencia provisional para
   bodegas no exige RUC y las otras ocho sí.
2. **Dado** que el administrador marca una receta como "no exige RUC", **cuando** una persona natural
   la elige, **entonces** puede verificar su identidad sin RUC.
3. **Dado** el portal público, **cuando** elijo una licencia, **entonces** el formulario indica si el
   RUC es obligatorio u opcional para ella.

---

### Historia de usuario 6 - La decisión queda registrada (Prioridad: P3)

El documento de validación del TUPA registra que la bodega no exige RUC, con la página del TUPA, y
cómo se aplica el tipo de persona.

**Por qué esta prioridad**: el método del proyecto exige que cada regla del catálogo se pueda citar.

**Prueba independiente**: leer el documento y encontrar la decisión con su fuente.

**Escenarios de aceptación**:

1. **Dado** el documento de validación del TUPA, **cuando** lo leo, **entonces** encuentro la
   decisión (con la pág. 388), la regla del tipo de persona y el estado de la diferencia D2.

---

### Historia de usuario 7 - Modo de demostración del servicio de identificación (Prioridad: P2)

Quien demuestra el sistema (por ejemplo, en la defensa del Sprint 3 en el servidor) puede activar un
modo en el que el servicio de identificación simulado acepta cualquier dato que ya pasó la validación
de formato, para tramitar con un DNI, un carné de extranjería o un RUC inventados sin conocer la tabla
de personas ficticias. Dos documentos reservados siguen mostrando los errores.

**Por qué esta prioridad**: no hay acceso a RENIEC ni a SUNAT (la PIDE es solo para entidades
públicas); sin este modo, quien prueba con sus propios datos ve siempre "los datos no coinciden" y no
puede recorrer el trámite hasta la licencia.

**Prueba independiente**: con `IDENTIFICACION_MODO=demostracion`, verificar la identidad de la bodega
con un DNI inventado sin RUC responde 200; con el documento `40000099`, "los datos no coinciden"; con
`49999999`, "servicio no disponible". Sin la variable, el comportamiento es el de la tabla.

**Escenarios de aceptación**:

1. **Dado** el modo de demostración, **cuando** una persona natural verifica la bodega con un DNI de 8
   dígitos inventado y una fecha de emisión válida, sin RUC, **entonces** la identidad coincide y
   recibe el código.
2. **Dado** el modo de demostración, **cuando** una persona jurídica verifica con un RUC 20 inventado y
   cualquier documento de representante legal, **entonces** la identidad coincide.
3. **Dado** el modo de demostración, **cuando** se usa el documento `40000099`, **entonces** responde
   "los datos no coinciden"; con `49999999`, "servicio no disponible".
4. **Dado** el modo de demostración, **cuando** una persona natural da un RUC 20, o no da RUC en una
   licencia que lo exige, **entonces** se rechaza igual que en el modo de tabla (las reglas de la 016
   no cambian).
5. **Dado** que no se indica el modo, **cuando** arranca la API, **entonces** usa la tabla de personas
   ficticias, como hoy.
6. **Dado** el modo de demostración, **cuando** arranca la API, **entonces** el registro avisa
   "identificación en modo de demostración: no se verifica con RENIEC ni SUNAT", sin datos personales.

---

### Casos límite

- **Licencia sin elegir**: para presentar no se puede verificar la identidad sin elegir una licencia
  (ya hoy el formulario la pide); el servidor la exige. **Para subsanar no se elige**: la licencia,
  el tipo de persona y si se exige RUC se toman del expediente.
- **Expediente de subsanación inexistente, ajeno o que no está observado**: la verificación o la
  subsanación se rechazan sin revelar el estado ni el titular, como hoy.
- **Permiso emitido antes de la 016**: se rechaza como no válido (401), igual que un permiso vencido;
  la persona vuelve a confirmar su identidad.
- **Expedientes presentados antes de la 016**: todos tienen RUC; su tipo de persona se deduce del RUC
  (20, jurídica; 10, 15 o 17, natural) y se tratan como "con RUC".
- **Licencia inexistente o no vigente**: se rechaza la verificación, como un dato no válido.
- **Persona natural con RUC 20**: se rechaza, aunque la licencia no exija RUC.
- **RUC con espacios**: se quitan antes de validar, como hoy.
- **RUC de la persona que no coincide con su documento** en el servicio de identificación: se rechaza
  con el mismo mensaje para cualquier dato, como hoy (no se revela cuál falló).
- **Sin RUC**: el servicio de identificación comprueba solo el documento (y su fecha de emisión) y el
  del representante, si lo hay.
- **La receta cambia entre la verificación y la presentación** (pasa a exigir RUC): manda la receta
  vigente al presentar; un permiso sin RUC ya no sirve y la persona verifica otra vez con RUC.
- **La receta cambia después de presentar**: no afecta la subsanación; manda lo que guarda el
  expediente (la receta guardada al presentar), como el resto de la 005.
- **Mesa de partes**: el personal registra la solicitud con las mismas reglas de tipo de persona y RUC
  según la receta.
- **Datos personales**: al no haber RUC no se guarda ninguna huella de RUC; nada en los registros
  revela si la persona dio o no RUC más allá de lo necesario para la comprobación.
- **Modo de demostración con un valor desconocido** (`IDENTIFICACION_MODO=otro`): la API no arranca y
  el error nombra la variable, no su valor.
- **Modo de demostración y documentos reservados**: `49999999` (no disponible) se comprueba antes que
  `40000099` (no coincide); los dos valen para el titular y para el apoderado.

## Requisitos *(obligatorio)*

### Requisitos funcionales

- **FR-001**: La verificación de identidad en línea **para presentar** MUST pedir el tipo de persona:
  natural o jurídica. La verificación **para subsanar** MUST NOT pedirlo: se toma del expediente
  (FR-019).
- **FR-002**: La verificación para presentar MUST pedir la licencia que se va a solicitar. La
  verificación para subsanar MUST NOT pedir licencia ni tipo de persona: lleva el número del
  expediente, y la licencia, el tipo de persona y si se exige RUC se toman del expediente (FR-019).
- **FR-003**: Para la persona jurídica, el RUC MUST ser obligatorio y empezar con 20. El documento que
  se pide MUST ser el DNI con fecha de emisión o el carné de extranjería **del representante legal**
  (TUPA pág. 368), y el servicio de identificación MUST comprobar que es representante legal de ese
  RUC. La razón social MUST ser obligatoria y es la titular que se muestra. El expediente MUST guardar
  que el documento es del representante legal. El apoderado sigue siendo opcional.
- **FR-004**: Para la persona natural, el RUC MUST empezar con 10, 15 o 17 si se da. Es obligatorio si
  la licencia elegida exige RUC y opcional si no.
- **FR-005**: Quien presenta MUST dar siempre un DNI con fecha de emisión o un carné de extranjería,
  con cualquier tipo de persona: el suyo, si es persona natural, o el de su representante legal, si es
  persona jurídica (FR-003).
- **FR-006**: Si el RUC no corresponde al tipo de persona elegido, la verificación MUST rechazarse
  señalando el campo RUC, antes de consultar el servicio de identificación.
- **FR-007**: Cada receta del catálogo MUST tener el dato "exige RUC" (sí o no). El catálogo inicial
  MUST marcar "no" solo en la licencia provisional para bodegas (TUPA pág. 388) y "sí" en las demás.
- **FR-008**: El administrador MUST poder cambiar el dato "exige RUC" de una receta con el mismo
  flujo de edición de recetas, y el cambio queda en el historial de la receta.
- **FR-009**: Ninguna parte del sistema MUST decidir si se exige RUC por el código o el nombre de una
  licencia: solo por el dato de la receta.
- **FR-010**: El permiso de identidad MUST recordar la licencia elegida, el tipo de persona y si se
  verificó con RUC.
- **FR-011**: Al presentar en línea, el servidor MUST rechazar un permiso obtenido sin RUC si la
  licencia que se presenta exige RUC según la receta vigente, sin registrar nada. Al subir documentos,
  MUST rechazarlo si la licencia del permiso exige RUC según la receta vigente.
- **FR-012**: La presentación en línea MUST comprobar que el tipo de persona y el RUC del cuerpo
  coinciden con los del permiso, como ya se hace con el documento.
- **FR-013**: La presentación en mesa de partes MUST aplicar las mismas reglas de FR-003 a FR-006
  según la receta elegida.
- **FR-014**: El servicio de identificación MUST poder verificar a una persona sin RUC: comprueba el
  documento y la fecha de emisión (y los del representante, si los hay). Para la persona jurídica MUST
  comprobar que el documento es de un representante legal de ese RUC. El servicio simulado MUST
  incluir personas ficticias sin RUC, una persona jurídica con su representante legal y una persona
  que no es representante legal de esa empresa (se rechaza).
- **FR-015**: El portal MUST mostrar la elección del tipo de persona al presentar y, según el tipo y la
  licencia elegida, el RUC como obligatorio u opcional. Para la persona jurídica, la etiqueta del
  documento MUST decir "DNI o carné de extranjería del representante legal", la razón social MUST ser
  obligatoria y el nombre pedido es el del representante legal. El apoderado sigue siendo opcional
  para los dos tipos. Los errores se señalan en el campo, con la accesibilidad actual.
- **FR-016**: El contrato de la API MUST describir el tipo de persona, el RUC opcional, la licencia en
  la verificación y el dato "exige RUC" en la receta, antes de cambiar el código.
- **FR-017**: El documento de validación del TUPA MUST registrar la decisión, su página y cómo cambia
  la diferencia D2.
- **FR-018**: Sin RUC, el sistema MUST NOT guardar huella de RUC; con RUC, sigue guardando solo su
  huella, como hoy.
- **FR-019**: El expediente MUST guardar el tipo de persona y si se presentó con RUC. En la
  subsanación, las reglas de FR-003 a FR-006 se aplican con el tipo de persona del expediente y con
  el dato "exige RUC" de la receta guardada en el expediente, no con la receta vigente.
- **FR-020**: Una persona que presentó sin RUC MUST poder subsanar en línea confirmando su identidad
  con su DNI con fecha de emisión o su carné de extranjería, sin RUC.
- **FR-021**: El permiso obtenido para subsanar MUST recordar el número del expediente y MUST servir
  solo para subsanar ese expediente. El servidor MUST rechazarlo para presentar una solicitud nueva,
  para subir documentos de otra solicitud o para subsanar otro expediente, sin revelar nada de ese
  otro expediente. Un permiso obtenido para presentar MUST NOT servir para subsanar.
- **FR-022**: La consulta pública MUST seguir funcionando con el número de expediente y el DNI o carné
  de extranjería del titular, también para los expedientes presentados sin RUC; con RUC sigue
  pudiendo consultarse también por el RUC.
- **FR-023**: La configuración MUST tener la variable `IDENTIFICACION_MODO`, validada al arrancar, con
  los valores `tabla` (por defecto, el comportamiento de la tabla de personas ficticias) y
  `demostracion`. Cualquier otro valor MUST impedir el arranque nombrando la variable.
- **FR-024**: En `demostracion`, el servicio de identificación simulado MUST responder "coincide" a
  cualquier dato que ya pasó la validación de formato: cualquier DNI de 8 dígitos con fecha de
  emisión, cualquier carné de extranjería, cualquier RUC con el prefijo que corresponde al tipo de
  persona y, en la persona jurídica, cualquier RUC 20 con cualquier documento de representante legal.
  Las reglas de FR-001 a FR-022 MUST NOT cambiar. Los documentos reservados MUST mantenerse:
  `49999999` responde "no disponible" y `40000099`, "no coincide".
- **FR-025**: El modo MUST ser una opción del adaptador simulado en infraestructura: el puerto del
  servicio de identificación, los casos de uso y el dominio MUST NOT cambiar.
- **FR-026**: Al arrancar en `demostracion`, la API MUST registrar el aviso "identificación en modo de
  demostración: no se verifica con RENIEC ni SUNAT", sin datos personales. El modo se permite también
  en producción (la defensa del Sprint 3 se hace en el servidor), pero el valor por defecto MUST ser
  `tabla` en el código y en los dos compose.

### Entidades clave

- **Tipo de persona**: natural o jurídica. Decide qué prefijos de RUC valen, de quién es el documento
  (de la persona natural o del representante legal de la empresa) y si la razón social es
  obligatoria.
- **Identidad del administrado**: tipo de persona, documento (DNI con fecha de emisión o CE de la
  persona natural, o del representante legal si es persona jurídica), RUC (opcional según licencia y
  tipo), celular y apoderado (opcional).
- **Receta**: suma el dato "exige RUC" (sí o no), con su historial.
- **Permiso de identidad**: suma su propósito (presentar o subsanar), la licencia elegida (al
  presentar) o el número del expediente (al subsanar), el tipo de persona y si se verificó con RUC.
- **Expediente**: suma el tipo de persona y si se presentó con RUC (sin RUC, no guarda huella de
  RUC).

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: Una persona natural sin RUC completa la verificación y presenta la licencia provisional
  para bodegas en línea, con los mismos pasos que hoy (identidad, código, solicitud y comprobante),
  sin ninguno extra.
- **SC-002**: El 100 % de las combinaciones no válidas de tipo de persona y RUC se rechazan, tanto en
  el portal como en el servidor:
  - persona jurídica sin RUC, con RUC 10, 15 o 17, o sin razón social;
  - persona jurídica cuyo documento no es de un representante legal de ese RUC (en el servidor, con el
    mensaje genérico de "los datos no coinciden");
  - persona natural con RUC 20, o sin RUC en una licencia que lo exige.
- **SC-003**: El 100 % de los intentos de presentar una licencia que exige RUC, o de subir documentos
  cuando la licencia del permiso exige RUC, con un permiso obtenido sin RUC, se rechazan en el
  servidor, sin registrar nada.
- **SC-004**: Cambiar el dato "exige RUC" de una receta cambia el comportamiento sin tocar el
  programa (comprobado con una receta de prueba).
- **SC-005**: Las presentaciones que hoy funcionan con RUC siguen funcionando igual (las pruebas
  actuales del trámite pasan, ajustadas solo para indicar el tipo de persona).
- **SC-006**: El formulario de identidad mantiene accesibilidad 100 en claro y en oscuro.
- **SC-007**: Una persona que presentó la bodega sin RUC subsana en línea y consulta su expediente
  usando solo su DNI (o carné de extranjería), en el 100 % de las pruebas del recorrido.
- **SC-008**: El 100 % de los intentos de usar un permiso de subsanación para otro expediente o para
  presentar, o un permiso de presentación para subsanar, se rechazan en el servidor.
- **SC-009**: En el modo de demostración, un DNI inventado y una persona jurídica inventada coinciden,
  `40000099` no coincide y `49999999` no está disponible, en el 100 % de las pruebas; sin la variable,
  las pruebas actuales (incluido el E2E que espera "no coinciden") pasan sin cambios.

## Supuestos

- **Tipo de persona por omisión**: ninguno; la persona lo elige siempre (no se deduce del RUC, porque
  sin RUC no hay de dónde deducirlo).
- **Prefijos del RUC**: 10 (persona natural), 15 y 17 (personas naturales no domiciliadas o con otro
  documento) y 20 (persona jurídica), como ya valida el sistema.
- **Apoderado (carta poder)**: sigue siendo opcional para los dos tipos de persona, como hoy.
- **La persona jurídica siempre da RUC**, aunque la licencia no lo exija: la excepción del TUPA es
  para la persona natural de la bodega.
- **La licencia elegida en la verificación** es la misma que el formulario ya pide hoy; ahora llega
  al servidor y queda en el permiso.
- **Mesa de partes** aplica las mismas reglas, porque el personal registra lo que trae el
  administrado.
- **El servicio real de identificación** sigue sin contratar: se adapta el puerto y el simulado; el
  real deberá aceptar la consulta sin RUC cuando se contrate.
- **Datos existentes**: las recetas ya publicadas reciben el dato "exige RUC" con una migración (sí,
  salvo la bodega); los expedientes ya presentados reciben el tipo de persona deducido de su RUC y
  quedan "con RUC"; los permisos emitidos antes de la 016 (sin licencia o expediente, sin tipo de
  persona ni marca de verificación con RUC) **se rechazan como no válidos (401)** y la persona vuelve a
  verificar su identidad; no se agrega código para tratarlos como verificados con RUC (duran 30
  minutos, así que el efecto se limita a quien estaba a mitad del trámite al desplegar).
- Las pruebas usan el proveedor simulado.
- **Modo de demostración (historia 7)**: existe porque no hay acceso a RENIEC ni a SUNAT; cuando se
  contrate el servicio real, su adaptador reemplaza al simulado sin tocar el resto. El modo acepta
  identidades inventadas, así que solo se activa a propósito para demostrar.
