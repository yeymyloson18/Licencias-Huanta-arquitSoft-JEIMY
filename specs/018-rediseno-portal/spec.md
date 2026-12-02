# Especificación de funcionalidad: Rediseño visual del portal con la identidad de Huanta

**Rama de la funcionalidad**: `018-rediseno-portal`

**Creada**: 2026-12-01

**Estado**: Borrador

**Entrada**: Descripción de la usuaria: el documento completo `docs/sdd/018-rediseno-portal.md`
("Funcionalidad 018: rediseño visual del portal con la identidad de Huanta"), con la maqueta aprobada
`docs/sdd/018-recursos/maqueta-018.html` y los recursos `escudo-huanta.png` y `plaza-huanta.jpg`.

## Contexto y alcance

El portal funciona, pero su aspecto es genérico: no muestra que es de la Municipalidad Provincial de
Huanta, la portada no ayuda a elegir una licencia y varias pantallas (presentar, consultar, bandeja)
dan la información como texto plano cuando la persona necesita ver de un vistazo en qué paso está,
cuánto falta o qué está por vencer. La usuaria aprobó una maqueta con la identidad de Huanta (escudo,
foto de la plaza y paleta esmeralda y celeste) y pide aplicarla **tal como está**, en colores, orden y
textos.

**Cambia**: solo el aspecto y la presentación del portal (público y del personal): cabecera, portada,
lista y detalle de licencias, presentar solicitud, consultar, acceso del personal, área del personal y
pie de página, en modo claro y oscuro.

**No cambia**: el servidor, el contrato de la API, la base de datos, las reglas de negocio, las
direcciones de las pantallas, la sesión, los roles y lo que cada rol puede hacer. Los números de la
maqueta (tasas, contadores, expedientes, nombres) son ejemplos: el portal muestra siempre los datos
reales.

## Clarificaciones

### Sesión 2026-12-01

- P: El catálogo de la API no tiene descripción corta ni aviso de condiciones y la API no cambia. ¿De
  dónde salen esos textos? → R: Son textos fijos del portal, uno por código de licencia, copiados de
  la maqueta. Una licencia sin texto propio no muestra descripción ni aviso.
- P: Hoy "Datos" y "Documentos" están en una sola pantalla. ¿Cómo los marca el indicador? → R: Se
  separan en dos pasos dentro de la misma pantalla, con "Continuar" entre los datos y los documentos;
  la dirección no cambia y lo escrito se conserva al ir y volver entre los dos pasos.

### Cambio posterior al PR #50 (2026-12-02)

- Antes de fusionar, la usuaria pidió que la cabecera pública lleve los enlaces "Licencias" y
  "Consultar", a la izquierda del selector de modo, marcando la página actual y sin desborde a 360 px
  (en el celular, en una segunda fila). Reemplaza lo de la maqueta ("sin enlaces Licencias ni
  Consultar"). Antes de la 018 la cabecera tampoco los tenía: estaban como botones de la portada.

## Escenarios de usuario y pruebas *(obligatorio)*

### Historia de usuario 1 - La portada muestra la identidad de Huanta y las licencias (Prioridad: P1)

Una vecina entra al portal desde su celular. Ve el escudo y el nombre de la Municipalidad, la foto de
la plaza con el título "Licencias de funcionamiento", dos accesos ("¿Qué licencia necesito?" y
"Consultar mi trámite") y, debajo, "Elige tu licencia" con una tarjeta por cada licencia, con su tasa
y su plazo. Abajo, el pie con la dirección y el horario.

**Por qué esta prioridad**: es la primera pantalla que ve todo administrado y la que más pesa en la
imagen de la Municipalidad; la cabecera y el pie, además, aparecen en todas las pantallas.

**Prueba independiente**: abrir la portada en celular y escritorio, en claro y en oscuro, y comprobar
la cabecera, la portada con la foto, los dos accesos, las tarjetas de las licencias vigentes y el pie.

**Escenarios de aceptación**:

1. **Dado** que entro a cualquier pantalla pública del portal, **cuando** se carga, **entonces** veo arriba el
   escudo, "MUNICIPALIDAD PROVINCIAL DE" en pequeño sobre "HUANTA" en grande, el selector de modo con
   los enlaces "Licencias" y "Consultar", el selector de modo con el sol y la luna y, a su derecha,
   el botón "Acceso del personal".
2. **Dado** que estoy en la portada, **cuando** se carga, **entonces** veo la foto de la plaza con un
   velo suave, un recuadro oscuro detrás del texto blanco, el título "Licencias de funcionamiento", el subtítulo "Conozca
   la tasa y el plazo de cada licencia según el TUPA 2024." y solo dos tarjetas: "¿Qué licencia
   necesito?", que lleva al asistente, y "Consultar mi trámite", que lleva a la consulta.
3. **Dado** que el catálogo vigente tiene 9 licencias, **cuando** bajo a "Elige tu licencia",
   **entonces** veo 9 tarjetas, cada una con su ícono, nombre, descripción corta, la tasa (una
   etiqueta verde "Gratis" si es gratuita, ámbar con el monto si no) y el plazo, con los valores
   reales del catálogo.
4. **Dado** que estoy en la lista, **cuando** elijo una tarjeta, **entonces** se abre el detalle de esa
   licencia.
5. **Dado** que estoy en cualquier pantalla, **cuando** llego al final, **entonces** veo el pie con
   "Huanta, Ayacucho · Lun a vie, 8:00 a 16:30" y "TUPA 2024 · Proyecto académico – UNSCH".
6. **Dado** que uso un celular de 360 px de ancho, **cuando** abro la portada, **entonces** las tarjetas
   quedan en una columna y la cabecera no se desborda.

---

### Historia de usuario 2 - El detalle de la licencia se entiende de un vistazo (Prioridad: P1)

Quien eligió una licencia ve su ícono, nombre, código TUPA y página; cuatro recuadros con la tasa, el
plazo, la calificación y la vigencia; los requisitos con marcas de verificación; el aviso de
condiciones cuando la licencia lo tiene; y los botones "Presentar solicitud" y "Ver otras licencias".

**Por qué esta prioridad**: es donde la persona decide si puede tramitar y qué tiene que llevar.

**Prueba independiente**: abrir el detalle de la licencia para bodegas y el de una licencia de riesgo
alto y comparar los recuadros, los requisitos y el aviso con el catálogo.

**Escenarios de aceptación**:

1. **Dado** que abro el detalle de una licencia, **cuando** se carga, **entonces** veo su ícono, nombre,
   código TUPA y página, y los recuadros de tasa, plazo, calificación y vigencia con los datos reales.
2. **Dado** que la licencia tiene requisitos, **cuando** veo el detalle, **entonces** cada requisito
   aparece con una marca de verificación, y los requisitos con condición la muestran.
3. **Dado** que la licencia tiene un aviso de condiciones (por ejemplo, la bodega: hasta 50 m², en el
   1.er o 2.º piso de la vivienda, con acceso directo a la calle), **cuando** veo el detalle,
   **entonces** el aviso aparece destacado; si no lo tiene, no aparece ningún aviso vacío.
4. **Dado** que estoy en el detalle, **cuando** elijo "Presentar solicitud", **entonces** empiezo la
   solicitud de esa licencia; **cuando** elijo "Ver otras licencias", **entonces** vuelvo a la lista.

---

### Historia de usuario 3 - Presentar la solicitud guía paso a paso (Prioridad: P1)

Quien presenta ve un indicador de 5 pasos (Identidad, Código, Datos, Documentos, Listo) que marca el
paso en que está y los que ya completó. Elige el tipo de persona con dos opciones grandes (persona
natural o persona jurídica). En el paso del código escribe los 6 dígitos en 6 casillas, o los pega de
una vez, ve cuánto falta para que el código venza y puede pedir otro.

**Por qué esta prioridad**: es el trámite principal del portal; hoy la persona no sabe cuántos pasos
le faltan y el código se escribe en un campo sin guía.

**Prueba independiente**: presentar una solicitud completa de la bodega y comprobar en cada pantalla
el paso marcado, las opciones de tipo de persona y las casillas del código, también con lector de
pantalla y solo con teclado.

**Escenarios de aceptación**:

1. **Dado** que empiezo a presentar, **cuando** estoy confirmando mi identidad, **entonces** el
   indicador marca "Identidad" como paso actual y los demás como pendientes; **cuando** avanzo,
   **entonces** los pasos anteriores aparecen como completados.
2. **Dado** que estoy en el paso de identidad, **cuando** elijo el tipo de persona, **entonces** lo hago
   con dos opciones grandes seleccionables, una sola a la vez, que también se eligen con el teclado y
   se anuncian con lector de pantalla; los campos y las reglas de la 016 no cambian.
3. **Dado** que estoy en el paso del código, **cuando** escribo un dígito, **entonces** la casilla
   resaltada avanza a la siguiente; **cuando** borro, retrocede a la anterior.
4. **Dado** que copié el código del mensaje, **cuando** lo pego en cualquier casilla, **entonces** se
   llenan las 6 casillas.
5. **Dado** que uso un lector de pantalla, **cuando** llego al código, **entonces** se anuncia como un
   solo campo de 6 dígitos y escucho los dígitos que escribo, y el celular puede sugerir el código
   recibido.
6. **Dado** que estoy en el paso del código, **cuando** pasa el tiempo, **entonces** veo cuánto falta
   para que venza y, cuando se puede, el botón para pedir otro, con los mismos tiempos y límites de
   hoy.
7. **Dado** que llené los datos de la solicitud, **cuando** elijo "Continuar", **entonces** el
   indicador marca "Datos" como completado y "Documentos" como actual; si falta un dato obligatorio,
   no avanzo y veo qué falta; **cuando** vuelvo a los datos, **entonces** sigue lo que escribí.

---

### Historia de usuario 4 - La consulta muestra el trámite como línea de tiempo (Prioridad: P2)

Quien consulta su expediente ve el estado como una línea de tiempo: en verde lo que ya pasó, en
esmeralda lo actual y en gris lo que falta.

**Por qué esta prioridad**: responde de un vistazo la pregunta más frecuente ("¿en qué va mi
trámite?"); la consulta ya funciona, así que mejora la presentación y no la habilita.

**Prueba independiente**: consultar un expediente pagado y en evaluación y comprobar los colores y el
orden de cada etapa con su historial.

**Escenarios de aceptación**:

1. **Dado** que consulto un expediente con historial, **cuando** veo el resultado, **entonces** cada
   etapa cumplida aparece en verde con su fecha, la actual en esmeralda y las que faltan en gris.
2. **Dado** que el expediente está observado, rechazado o finalizado, **cuando** lo consulto,
   **entonces** la línea de tiempo lo refleja sin inventar etapas que ya no ocurrirán.
3. **Dado** que uso un lector de pantalla, **cuando** recorro la línea de tiempo, **entonces** escucho
   el estado de cada etapa (hecha, actual, pendiente), no solo su color.
4. **Dado** que consulto, **cuando** veo el resultado, **entonces** el resto de la información (siguiente
   paso, esquela, observaciones, enlace para subsanar, licencia) sigue visible como hoy.

---

### Historia de usuario 5 - El acceso del personal usa el mismo estilo (Prioridad: P2)

Un trabajador de la Municipalidad entra con su correo institucional y su clave y luego escribe el
código de doble factor en 6 casillas, igual que el código del administrado.

**Por qué esta prioridad**: la usan todos los días todos los trabajadores; el cambio es de aspecto.

**Prueba independiente**: ingresar como evaluador con clave y doble factor, pegando el código y
escribiéndolo dígito por dígito.

**Escenarios de aceptación**:

1. **Dado** que elijo "Acceso del personal", **cuando** se abre, **entonces** veo "Ingreso del
   personal", "Solo para trabajadores de la Municipalidad", el correo institucional, la clave con el
   botón para mostrarla y "Continuar".
2. **Dado** que mi clave es correcta, **cuando** paso al doble factor, **entonces** escribo o pego el
   código en 6 casillas con el mismo comportamiento que en la historia 3.
3. **Dado** que me equivoco, **cuando** envío, **entonces** veo los mismos mensajes y límites de hoy.

---

### Historia de usuario 6 - El área del personal muestra lo urgente primero (Prioridad: P2)

Cada trabajador ve un menú lateral según su rol, con sus iniciales y su nombre y la opción activa
resaltada; arriba, contadores de lo pendiente; y en la bandeja, un semáforo según el plazo. Las
pantallas de mesa de partes, caja, inspecciones, tablero de jefatura y panel del administrador usan el
estilo de tarjetas de la maqueta.

**Por qué esta prioridad**: ayuda a cumplir los plazos, pero el área del personal ya funciona.

**Prueba independiente**: ingresar con cada rol y comprobar el menú, los contadores, el semáforo de la
bandeja y el estilo de las pantallas de ese rol.

**Escenarios de aceptación**:

1. **Dado** que ingresé, **cuando** veo el menú lateral, **entonces** muestra mis iniciales y mi nombre,
   solo las opciones de mi rol y la opción activa resaltada.
2. **Dado** que soy evaluador, **cuando** abro la bandeja, **entonces** veo arriba los contadores (por
   ejemplo, por evaluar, por vencer y vencidos) con los totales reales, no los de una sola página.
3. **Dado** que estoy en la bandeja, **cuando** veo cada expediente, **entonces** su semáforo es rojo si
   el plazo venció, ámbar si vence en 2 días hábiles o menos y verde si está en plazo, con un texto
   ("Vencido hace 1 día", "Vence mañana", "2 días hábiles") que no depende solo del color.
4. **Dado** que tengo otro rol (mesa de partes, caja, inspector, jefatura, administrador), **cuando**
   abro mis pantallas, **entonces** tienen el estilo de tarjetas de la maqueta y hacen lo mismo que hoy.
5. **Dado** que uso un celular, **cuando** abro el área del personal, **entonces** el menú no tapa el
   contenido y se puede abrir y cerrar.

---

### Historia de usuario 7 - La decisión y la evidencia quedan registradas (Prioridad: P3)

El equipo deja escrita la identidad visual (paleta, escudo, imágenes y decisiones de accesibilidad) y
muestra en el informe del Sprint 2 cómo estaba y cómo quedó, con la evidencia de Lighthouse.

**Por qué esta prioridad**: no cambia lo que ve el usuario, pero la defensa del proyecto lo exige.

**Prueba independiente**: leer el registro de la decisión y la sección del informe y comprobar que
están la paleta, las capturas antes y después y los puntajes de Lighthouse.

**Escenarios de aceptación**:

1. **Dado** que se terminó el rediseño, **cuando** reviso las decisiones de arquitectura, **entonces**
   hay una nueva sobre la identidad visual del portal.
2. **Dado** que reviso el informe del Sprint 2, **cuando** llego a la 018, **entonces** veo capturas
   antes y después y los puntajes medidos, con su evidencia guardada.

---

### Casos límite

- **El catálogo cambia**: si hay más o menos de 9 licencias vigentes, la portada muestra las que haya;
  una licencia sin ícono propio usa un ícono genérico, y una sin descripción corta no deja un hueco.
- **Licencia gratuita**: la etiqueta dice "Gratis" (verde), nunca "S/ 0.00".
- **Sin plazo o vigencia**: el plazo o la vigencia que el catálogo no define se muestra como hoy
  (por ejemplo, "Indeterminada"), sin recuadro vacío.
- **Falla la carga del catálogo**: la portada sigue mostrando la cabecera, la foto, los dos accesos y
  el pie, con el mensaje de error de hoy en lugar de las tarjetas.
- **La foto no carga o tarda**: el título y los accesos se leen igual sobre el color de fondo
  esmeralda, sin saltos de diseño cuando la foto llega.
- **Código pegado con espacios o guiones** ("123 456"): se toman solo los 6 dígitos; si lo pegado no
  tiene 6 dígitos, no se llena a medias sin aviso.
- **Código de menos de 6 dígitos**: no se envía; se indica qué falta, como hoy.
- **Modo oscuro**: elegido por la persona, se respeta en todas las pantallas sin destello del modo
  claro al cargar (lo que ya logró la 015).
- **Nombre largo del trabajador o de la licencia**: no desborda la tarjeta ni el menú; se corta o pasa
  a otra línea.
- **Expediente sin plazo** (por ejemplo, ya finalizado): la bandeja no le pone semáforo.
- **Sesión iniciada**: en la cabecera pública, el botón "Acceso del personal" sigue llevando a la
  pantalla de trabajo del usuario, como hoy.
- **Ancho de 360 px**: ninguna pantalla tiene desplazamiento horizontal.

## Requisitos *(obligatorio)*

### Requisitos funcionales

**Generales**

- **FR-001**: El portal DEBE aplicar la maqueta aprobada en colores, orden y textos; donde la maqueta
  muestra números o nombres de ejemplo, DEBE mostrar los datos reales.
- **FR-002**: El rediseño NO DEBE cambiar el servidor, el contrato de la API, la base de datos, las
  reglas de negocio, las direcciones de las pantallas, la sesión ni los permisos de cada rol.
- **FR-003**: Los colores nuevos DEBEN definirse una sola vez como parte del tema del portal, con su
  versión para modo claro y para modo oscuro, y usarse desde ahí en todas las pantallas.
- **FR-004**: Los íconos DEBEN venir de la librería de íconos que el portal ya usa; ningún recurso
  (íconos, fuentes, estilos o imágenes) se DEBE cargar desde un servidor externo.

**Cabecera y pie**

- **FR-005**: Todas las pantallas públicas (portada, licencias, asistente, trámite, consulta,
  verificación e ingresar) DEBEN tener la cabecera de la maqueta: fondo celeste esmeralda claro
  con una línea inferior esmeralda; a la izquierda, el escudo y "MUNICIPALIDAD PROVINCIAL DE" (pequeño)
  sobre "HUANTA" (grande, esmeralda); a la derecha, el selector de modo claro u oscuro que ya existe
  (sol y luna, sin modo sistema) y, a su derecha, el botón "Acceso del personal" en celeste claro, que
  lleva a ingresar; también en el celular dice "Acceso del personal", sin abreviar. En `/ingresar`
  ese botón no se muestra y, con sesión iniciada, en su lugar va "Ir a mi trabajo". A la izquierda
  del selector de modo, la cabecera DEBE tener los enlaces "Licencias" (a "Elige tu licencia" de la
  portada, también desde otra página) y "Consultar" (a la consulta), con el texto de la cabecera y el
  de la página actual marcado; en el celular, si no caben, pasan a una segunda fila sin desbordar.
  (Cambio de la usuaria antes de fusionar el PR #50; la maqueta no los tenía.) El área del personal lleva el escudo y "HUANTA" en la
  marca de su menú lateral y su propia barra (selector de modo y desplegable del usuario), sin el
  botón "Acceso del personal".
- **FR-006**: El escudo y el nombre de la cabecera DEBEN llevar a la portada.
- **FR-007**: Todas las pantallas DEBEN tener el pie esmeralda oscuro con "Huanta, Ayacucho · Lun a
  vie, 8:00 a 16:30" y "TUPA 2024 · Proyecto académico – UNSCH".

**Portada y licencias**

- **FR-008**: La portada DEBE mostrar la foto de la plaza con un velo esmeralda suave (40 % o menos)
  y, solo detrás del título "Licencias de funcionamiento" y del subtítulo, un recuadro oscuro
  semitransparente con bordes redondeados que asegure el contraste AA; el subtítulo "Conozca la tasa y el plazo de cada licencia según el
  TUPA 2024." y solo dos tarjetas: "¿Qué licencia necesito?" (3 preguntas), que lleva al asistente, y
  "Consultar mi trámite" (N.º de expediente + DNI), que lleva a la consulta.
- **FR-009**: Debajo, con el título "Elige tu licencia", la portada DEBE mostrar una tarjeta por cada
  licencia del catálogo vigente, con ícono propio, nombre, descripción corta, la tasa en una etiqueta
  (verde "Gratis" si es gratuita; ámbar con el monto si no) y el plazo. Al elegirla se abre su detalle.
- **FR-010**: Las descripciones cortas de las tarjetas y el aviso de condiciones del detalle DEBEN
  ser textos fijos del portal, uno por código de licencia, copiados de la maqueta. Una licencia sin
  texto propio no muestra descripción ni aviso, sin dejar huecos.

**Detalle de la licencia**

- **FR-011**: El detalle DEBE mostrar el ícono, el nombre, el código TUPA y la página; cuatro
  recuadros (tasa, plazo, calificación y vigencia); los requisitos con marcas de verificación y su
  condición cuando la tengan; el aviso de condiciones cuando exista; y los botones "Presentar
  solicitud" (principal) y "Ver otras licencias".

**Presentar solicitud**

- **FR-012**: Las pantallas de presentar DEBEN mostrar un indicador de 5 pasos (Identidad, Código,
  Datos, Documentos, Listo) que marque el paso actual y los completados, y que un lector de pantalla
  anuncie ("paso 2 de 5, actual"). En la pantalla de la solicitud, "Datos" y "Documentos" DEBEN ser
  dos pasos: primero los datos, "Continuar" (que revisa los datos antes de avanzar) y luego los
  documentos, con un botón para volver a los datos sin perder lo escrito. La dirección de la pantalla
  no cambia y el envío sigue siendo uno solo, al final.
- **FR-013**: El tipo de persona DEBE elegirse con dos opciones grandes seleccionables ("Persona
  natural" y "Persona jurídica (empresa)"), de las que solo una puede estar elegida, que se manejen
  con el teclado y se anuncien con lector de pantalla como un grupo de opciones. Los campos, mensajes
  y reglas de la 016 no cambian.
- **FR-014**: Los códigos de 6 dígitos (el del administrado y el de doble factor del personal) DEBEN
  escribirse en 6 casillas que pasen el foco a la siguiente al escribir y a la anterior al borrar,
  acepten pegar el código completo en cualquier casilla, permitan que el celular sugiera el código
  recibido y se anuncien con lector de pantalla como un solo campo de 6 dígitos (las casillas son solo el
  dibujo de ese campo).
- **FR-015**: El paso del código DEBE mostrar el celular enmascarado, cuánto falta para que el código
  venza y el botón para pedir otro, con los mismos tiempos y límites de hoy.

**Consulta**

- **FR-016**: La consulta DEBE mostrar el estado del expediente como una línea de tiempo: las etapas
  cumplidas en verde con su fecha, la actual en esmeralda y las pendientes en gris. Cada etapa DEBE
  decir su estado en texto, no solo con el color. El resto de la información de la consulta se
  mantiene.

**Acceso y área del personal**

- **FR-017**: El acceso del personal DEBE mostrar el formulario de correo institucional y clave de la
  maqueta y luego el código de doble factor con las casillas de FR-014.
- **FR-018**: El área del personal DEBE tener un menú lateral con las opciones del rol, las iniciales y
  el nombre del usuario y la opción activa resaltada.
- **FR-019**: La bandeja DEBE mostrar arriba contadores de lo pendiente (por ejemplo, por evaluar, por
  vencer y vencidos) calculados con los totales reales, nunca con los de una sola página; un contador
  que no se pueda calcular con lo que ya da la API no se muestra.
- **FR-020**: La bandeja DEBE mostrar un semáforo por expediente según su plazo: rojo si venció, ámbar
  si vence en 2 días hábiles o menos (el mismo umbral de las alertas de la 006) y verde si está en
  plazo, siempre con un texto que diga lo mismo. Un expediente sin plazo no lleva semáforo.
- **FR-021**: Las pantallas de mesa de partes, caja, inspecciones, tablero de jefatura y panel del
  administrador DEBEN usar el estilo de tarjetas de la maqueta, sin cambiar lo que hacen.

**Calidad**

- **FR-022**: Todas las pantallas DEBEN tener modo oscuro completo con la misma estructura y la paleta
  esmeralda adaptada, y contraste AA en claro y en oscuro.
- **FR-023**: Todas las pantallas DEBEN funcionar desde 360 px de ancho, sin desplazamiento
  horizontal; en celular las tarjetas pasan a una columna y la cabecera no se desborda.
- **FR-024**: El escudo y la foto DEBEN servirse en un formato de imagen moderno y liviano (escudo de
  20 KB o menos y foto de 80 KB o menos), con su ancho y alto declarados. El escudo DEBE tener el texto
  alternativo "Escudo de la Municipalidad Provincial de Huanta"; la foto es decorativa y no se anuncia.
  La foto de la portada DEBE cargarse con prioridad. Los originales de `docs/sdd/018-recursos/` no se
  cargan en el portal.
- **FR-025**: Todas las pruebas existentes (portal, API y de extremo a extremo) DEBEN seguir pasando;
  las de extremo a extremo se ajustan solo donde cambie lo que buscan en pantalla, y se agregan
  pruebas de los componentes nuevos: cabecera, tarjetas de licencias, indicador de pasos, casillas del
  código, línea de tiempo y semáforo.
- **FR-026**: El equipo DEBE registrar una decisión de arquitectura nueva sobre la identidad visual del
  portal (paleta, escudo, imágenes y decisiones de accesibilidad) y una sección en el informe del
  Sprint 2 con capturas antes y después y la evidencia de Lighthouse en
  `docs/08-sprint-2/evidencias/`.

### Entidades clave

No hay datos nuevos. El rediseño muestra los que ya existen:

- **Licencia del catálogo**: nombre, tasa, plazo, código y página del TUPA, calificación, vigencia y
  requisitos con su condición.
- **Expediente**: estado, historial con fechas, siguiente paso y, para el personal, plazo y días
  hábiles restantes.
- **Usuario del personal**: nombre y roles, de los que salen las iniciales y las opciones del menú.
- **Identidad visual** (no es un dato guardado): la paleta para claro y oscuro, el escudo y la foto de
  la plaza.

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: Accesibilidad de 100 en Lighthouse, en claro y en oscuro, en 7 pantallas: portada,
  detalle de licencia, identidad, consulta, ingresar, bandeja y tablero.
- **SC-002**: Rendimiento móvil de 95 o más en la portada, en claro y en oscuro, ya con la foto.
- **SC-003**: El escudo servido pesa 20 KB o menos y la foto 80 KB o menos.
- **SC-004**: Ninguna pantalla tiene desplazamiento horizontal a 360 px de ancho, en celular y en
  escritorio, en claro y en oscuro.
- **SC-005**: El portal no hace ninguna petición a servidores externos para íconos, fuentes, estilos o
  imágenes.
- **SC-006**: El 100 % de las pruebas existentes del portal, de la API y de extremo a extremo pasan, y
  cada componente nuevo (cabecera, tarjetas, indicador de pasos, casillas del código, línea de tiempo
  y semáforo) tiene sus propias pruebas.
- **SC-007**: Cero cambios en el servidor, el contrato de la API y la base de datos (comprobable en el
  historial de cambios de la funcionalidad).
- **SC-008**: Una persona completa la presentación de la bodega y el ingreso del personal escribiendo
  o pegando el código de 6 dígitos, solo con el teclado y con lector de pantalla.
- **SC-009**: La usuaria revisa las capturas en celular y escritorio, en claro y en oscuro, y confirma
  que coinciden con la maqueta en colores, orden y textos.

## Supuestos

- **La maqueta manda**: los textos, colores y el orden de la maqueta aprobada son los requisitos;
  donde la maqueta no dice nada (por ejemplo, la paleta exacta del modo oscuro), se adapta la paleta
  esmeralda cumpliendo el contraste AA.
- **"3 preguntas"** de la tarjeta del asistente es texto de la maqueta y corresponde al asistente de
  hoy, que tiene 3 preguntas; si el asistente cambiara su número de preguntas, se actualiza ese texto.
- **"Por vencer"** es lo mismo que en las alertas de la 006: 2 días hábiles o menos.
- **Las etapas pendientes de la línea de tiempo** se deducen de la ruta del expediente y su estado,
  sin fechas; las cumplidas salen del historial que la consulta ya devuelve.
- **El selector de modo** es el de la 013 (claro y oscuro, sin modo sistema) y la elección de la
  persona se sigue recordando como hoy.
- **Con sesión iniciada**, la cabecera pública sigue llevando al trabajador a su pantalla de trabajo,
  como desde la 011.
- **Las direcciones de las pantallas no cambian**, así que los enlaces guardados, los mensajes con
  enlaces y las pruebas que navegan por dirección siguen sirviendo.
- **El rendimiento**: la 015 dejó la portada en 97; la meta de esta funcionalidad es 95 o más porque
  la foto de fondo agrega peso, como pide la usuaria.
- **Pruebas de integración de la API**: no se esperan cambios en la API; si hiciera falta correrlas,
  se usan PostgreSQL temporal en 5433 y Redis temporal en 6380.
- **Forma de trabajo**: Spec Kit (specify, clarify, plan, tasks, analyze e implement por fases), un
  commit por fase o historia y sin push hasta que la usuaria lo apruebe.
