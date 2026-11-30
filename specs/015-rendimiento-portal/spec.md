# Especificación de funcionalidad: Recuperar el rendimiento del portal después del diseño con CoreUI

**Rama de la funcionalidad**: `015-rendimiento-portal`

**Creada**: 2026-11-30

**Estado**: Borrador

**Entrada**: Descripción del usuario: el documento completo `docs/sdd/015-rendimiento-portal.md`
("Funcionalidad 015: Recuperar el rendimiento del portal después del diseño con CoreUI (013)").
Resumen: cierre del Sprint 2, punto 4 de la revisión final. La 013 dejó documentado que no cumplió
su SC-003 (rendimiento ≥ la línea base): la accesibilidad sigue en 100, pero el rendimiento bajó de
1 a 4 puntos (portada 97 → 95, bandeja 98 → 95, tablero 98 → 94). Las causas medidas son los estilos
nuevos, que bloquean el primer pintado (25.4 KB transferidos frente a 5.4 KB antes, más los del área
del personal en sus pantallas), y el script de modo inicial, que también lo bloquea para evitar el
destello del modo oscuro (FCP de la portada de 1.7 a 1.9 s). El objetivo es volver a la línea base
de rendimiento, o lo más cerca posible, **sin perder nada** de lo que logró la 013.

## Contexto y alcance

La funcionalidad 013 cambió el aspecto del portal: área de administración para el personal, portal
ligero para el ciudadano y modo claro u oscuro. Cumplió accesibilidad y contraste, pero el portal
tarda un poco más en mostrar el primer contenido. Esta funcionalidad recupera ese tiempo.

**Solo cambia cómo se entregan y cargan los estilos y los archivos del portal web.** No cambian:

- el aspecto visual (las pantallas se ven igual que en las capturas "después" de la 013);
- las rutas, la sesión, los roles ni lo que ve cada rol;
- las llamadas a la API, el contrato ni el backend;
- la política de seguridad de contenido (CSP): no se agregan estilos ni scripts en línea;
- el comportamiento del modo claro u oscuro, sin destello al cargar;
- la accesibilidad.

**Datos de referencia** (medidos en la 013 con el método descrito en Supuestos):

| Pantalla | Línea base, antes de la 013 | Hoy, claro / oscuro |
| --- | --- | --- |
| Portada | 97 | 95 / 94 |
| Asistente | 98 | 98 / 97 |
| Consulta | 98 | 98 / 98 |
| Ingresar | 99 | 98 / 97 |
| Bandeja del evaluador | 98 | 95 / 94 |
| Tablero de la jefatura | 98 | 94 / 94 |

Fuente: `docs/08-sprint-2/evidencias/diseno-013/despues.md` y `docs/08-sprint-2/README.md` §10.

## Clarificaciones

### Sesión 2026-11-30

Respondidas con `docs/sdd/015-rendimiento-portal.md`. Lo que no estaba ahí se resolvió con la regla
de la usuaria: elegir la opción que mantiene accesibilidad 100, sin destello, la misma CSP y el
mismo aspecto visual.

- P: ¿Cómo se cargan los estilos del área del personal sin que se vea sin estilo? → R: El área del
  personal no se muestra hasta que sus estilos están aplicados. Mientras tanto se ve lo mismo que hoy
  durante la carga del módulo; nunca una versión sin estilo (FR-007).
- P: ¿Los estilos críticos del primer pintado pueden ir en línea en la página? → R: No. Van en un
  archivo externo del mismo origen; la CSP prohíbe los estilos en línea y no cambia (FR-008).
- P: ¿Qué cuenta como "sin cambios visibles" en las capturas? → R: Una comparación automática de
  píxeles con las capturas "después" de la 013. Menos del 1 % de píxeles distintos pasa. Si es más,
  se revisa a ojo y solo se acepta si la diferencia no se nota (por ejemplo, el antialiasing del
  texto); se anota (SC-005).
- P: ¿Se puede quitar o diferir el script de modo inicial para ganar rendimiento? → R: No. Sigue
  siendo un archivo externo que corre antes del primer pintado, porque si se difiere vuelve el
  destello. Solo puede achicarse y cargarse lo antes posible en el `<head>` (FR-005).

## Escenarios de usuario y pruebas *(obligatorio)*

### Historia de usuario 1 - El ciudadano ve el portal público tan rápido como antes (Prioridad: P1)

Una persona abre el portal desde su celular, con una conexión móvil lenta, para consultar una
licencia, usar el asistente, consultar su trámite o, si es personal municipal, ingresar. El primer
contenido debe aparecer tan pronto como antes del diseño nuevo, con el mismo aspecto y sin saltos.

**Por qué esta prioridad**: es la entrada de casi todos los ciudadanos, muchas veces con datos
móviles. Es donde más se perdió (la portada bajó de 97 a 94) y donde más personas lo notan.

**Prueba independiente**: medir las pantallas públicas (portada, asistente, consulta e ingresar) en
modo claro y oscuro con el método de la 013 y comparar con la línea base. Comparar las capturas con
las de la 013.

**Escenarios de aceptación**:

1. **Dado** el portal público, **cuando** se mide la portada en un celular de 360×740 con red móvil
   simulada, **entonces** su puntaje de rendimiento es al menos 97, en claro y en oscuro.
2. **Dado** el asistente, la consulta y el ingreso, **cuando** se miden igual, **entonces** llegan al
   menos a 98, 98 y 99, en claro y en oscuro.
3. **Dado** cualquiera de esas pantallas, **cuando** termina de cargar, **entonces** se ve igual que
   en las capturas "después" de la 013, salvo diferencias de píxeles irrelevantes.
4. **Dado** cualquiera de esas pantallas, **cuando** carga, **entonces** el contenido no salta de
   lugar (desplazamiento acumulado de 0.02 o menos).

---

### Historia de usuario 2 - El personal trabaja en su área sin esperas extra (Prioridad: P2)

Un evaluador abre su bandeja de expedientes y la jefatura su tablero. Las pantallas del personal
cargan sus estilos y su código propios, pero no deben tardar más que antes del diseño nuevo.

**Por qué esta prioridad**: el personal usa estas pantallas todo el día, aunque es menos gente que la
del portal público y suele tener mejor conexión. Son las que más bajaron (de 98 a 94).

**Prueba independiente**: medir la bandeja y el tablero con sesión iniciada, en claro y en oscuro,
con el método de la 013, y comparar con la línea base.

**Escenarios de aceptación**:

1. **Dado** un evaluador con sesión, **cuando** se mide su bandeja, **entonces** el puntaje de
   rendimiento es al menos 98, en claro y en oscuro.
2. **Dado** la jefatura con sesión, **cuando** se mide su tablero, **entonces** el puntaje es al menos
   98, en claro y en oscuro.
3. **Dado** una pantalla pública, **cuando** carga, **entonces** no descarga los estilos ni el código
   propios del área del personal.

---

### Historia de usuario 3 - Nada de lo logrado se pierde (Prioridad: P1)

Quien usa el portal con lector de pantalla, con modo oscuro o con su modo elegido distinto al del
dispositivo sigue teniendo lo mismo que le dio la 013.

**Por qué esta prioridad**: recuperar velocidad a costa de accesibilidad, de seguridad o del modo
oscuro sería un retroceso. Es una condición para aceptar cualquier mejora de las historias 1 y 2.

**Prueba independiente**: las pruebas actuales del portal, las de estilos y contraste, el E2E
(incluido el caso sin destello) y la medida de accesibilidad con el chat abierto.

**Escenarios de aceptación**:

1. **Dado** cada pantalla medida y el chat "Pregúntanos" abierto, **cuando** se mide la
   accesibilidad en claro y en oscuro, **entonces** el puntaje es 100.
2. **Dado** una persona que eligió el modo contrario al de su dispositivo, **cuando** abre el portal,
   **entonces** el primer cuadro ya sale en el modo elegido (sin destello).
3. **Dado** el portal desplegado, **cuando** se revisan sus cabeceras y su contenido, **entonces** la
   política de seguridad es la misma y no hay estilos ni scripts en línea nuevos.
4. **Dado** cualquier recorrido del E2E, **cuando** se ejecuta, **entonces** no hay violaciones de la
   política de seguridad.

---

### Historia de usuario 4 - El resultado queda medido y documentado con honestidad (Prioridad: P2)

El equipo y los evaluadores del curso pueden ver cuánto se recuperó, con las mismas condiciones de
medida antes y después, y por qué no más si alguna pantalla no llega.

**Por qué esta prioridad**: el pendiente nació de una medida documentada; su cierre también tiene que
estarlo. Sin el mismo método, la comparación no vale.

**Prueba independiente**: existen las evidencias "antes" y "después" de la 015 con el mismo formato
que las de la 013, y el informe del sprint dice el estado final del pendiente.

**Escenarios de aceptación**:

1. **Dado** el código al empezar, **cuando** se mide con el método de la 013, **entonces** el
   resultado queda guardado como "antes" de la 015, antes de cambiar nada.
2. **Dado** cada cambio que se evalúa, **cuando** se mide por separado, **entonces** solo se conserva
   si mejora sin romper lo de la historia 3; si empeora o no cambia, se descarta y se anota.
3. **Dado** el cierre, **cuando** se lee el informe del sprint (§10), **entonces** dice si el
   pendiente de rendimiento quedó resuelto o cuánto falta y por qué.

---

### Casos límite

- **Una pantalla no llega a su meta** aunque se hayan probado todas las ideas: se documenta cuánto se
  recuperó, qué se probó y por qué no se llegó; no se fuerza la meta empeorando otra cosa.
- **Una mejora sube el rendimiento pero cambia el aspecto** (por ejemplo, un parpadeo de estilos o un
  salto al llegar los estilos diferidos): no se acepta.
- **Una mejora sube el rendimiento pero vuelve el destello del modo oscuro**: no se acepta. El E2E lo
  detecta.
- **El área del personal llega con sus estilos después del primer pintado**: el menú lateral y la
  barra no pueden verse sin estilo ni saltar al llegar los estilos.
- **Navegación interna** del portal público al área del personal (por ejemplo, después de ingresar):
  el área del personal se ve completa, aunque sus estilos se carguen en ese momento.
- **Recarga con la caché llena**: no debe ser más lenta que con la caché vacía. Lo que se cachea por
  más tiempo debe cambiar de nombre cuando cambia su contenido.
- **Variación entre corridas**: la medida usa la mediana de 3 corridas. Si una corrida no da puntaje,
  se anota como en la 013.
- **Memoria limitada en la computadora que mide**: se mide una pantalla a la vez y se apaga lo que no
  se usa, sin cambiar las condiciones de la medida.

## Requisitos *(obligatorio)*

### Requisitos funcionales

- **FR-001**: Antes de cambiar nada, el equipo DEBE medir el rendimiento y la accesibilidad actuales
  de las 6 pantallas, en claro y en oscuro, con el método de la 013, y guardarlo como "antes" de la
  015.
- **FR-002**: Cada cambio que se evalúe DEBE medirse por separado frente a la medida anterior, y solo
  se conserva si mejora el rendimiento sin romper ningún otro requisito. Los descartados se anotan
  con su medida.
- **FR-003**: El portal público (portada, asistente, consulta, trámite e ingreso) NO DEBE descargar
  los estilos ni el código propios del área del personal.
- **FR-004**: Los estilos que el portal público necesita para su primer pintado DEBEN ser solo los
  que usa. Lo que no se usa en ninguna pantalla no se entrega.
- **FR-005**: El mecanismo que aplica el modo elegido antes del primer pintado DEBE seguir evitando
  el destello y DEBE ser lo más liviano y temprano posible. Sigue siendo un archivo externo que corre
  antes del primer pintado: no se quita ni se difiere.
- **FR-006**: El aspecto de cada pantalla, en claro y en oscuro, DEBE ser el mismo que en las
  capturas "después" de la 013, salvo diferencias de píxeles irrelevantes.
- **FR-007**: El área del personal DEBE verse completa desde su primer pintado: sin menú, barra o
  contenido sin estilo, y sin saltos cuando llegan sus estilos. No se muestra hasta que sus estilos
  están aplicados.
- **FR-008**: La política de seguridad de contenido NO DEBE cambiar, y NO DEBEN agregarse estilos ni
  scripts en línea. Si se separan estilos críticos, van en un archivo externo del mismo origen.
- **FR-009**: Los archivos de estilo y código que tienen la huella de su contenido en el nombre DEBEN
  servirse comprimidos y con caché larga. Los que no la tienen (la página y el script de modo
  inicial) DEBEN seguir sin caché larga, para que un cambio llegue de inmediato.
- **FR-010**: Las rutas, la sesión, los roles, la API, el contrato y el backend NO DEBEN cambiar.
- **FR-011**: Todas las pruebas actuales del portal, de estilos y contraste, y del E2E (incluido el
  caso sin destello y el de la política de seguridad) DEBEN seguir en verde. La medida de
  accesibilidad del chat abierto, en claro y en oscuro, DEBE seguir en 1.
- **FR-012**: Si se crea una lógica nueva de carga de estilos o de archivos, DEBE tener su prueba
  (constitución, principio V).
- **FR-013**: Al terminar, el equipo DEBE dejar:
  - las evidencias "después" de la 015, con la tabla antes y después en el mismo formato que la 013;
  - el informe del sprint (§10) actualizado con el estado del pendiente de rendimiento;
  - una nota en el ADR-012 si cambió cómo se carga CoreUI.

### Entidades clave

- **Medida de rendimiento**: una pantalla, un modo (claro u oscuro), las corridas, la mediana del
  rendimiento y de la accesibilidad, las auditorías fallidas y el peso descargado. Se guarda en las
  evidencias de la funcionalidad.
- **Pantalla medida**: portada, asistente, consulta, ingresar (públicas, sin sesión), y bandeja del
  evaluador y tablero de la jefatura (del personal, con sesión).
- **Cambio evaluado**: una idea de mejora, su medida y si se conservó o se descartó, con el motivo.

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: Puntaje de rendimiento móvil (mediana de 3 corridas), en claro y en oscuro: portada
  ≥ 97, asistente ≥ 98, consulta ≥ 98, ingresar ≥ 99, bandeja ≥ 98 y tablero ≥ 98. Si alguna no
  llega, se documenta cuánto se recuperó desde la medida "antes" de la 015 y por qué no más.
- **SC-002**: Puntaje de accesibilidad de 100 en las 6 pantallas, en claro y en oscuro, y 1 en la
  medida del chat abierto en los dos modos.
- **SC-003**: Con una elección de modo contraria al dispositivo, ningún cuadro anterior al primer
  contenido sale en el modo del dispositivo. La prueba E2E existente sigue en verde.
- **SC-004**: Desplazamiento acumulado del diseño de 0.02 o menos en todas las pantallas medidas.
- **SC-005**: Las capturas de las 6 pantallas, en celular y escritorio y en los dos modos, no
  muestran cambios visibles frente a las de la 013. En la comparación automática, cada captura tiene
  menos del 1 % de píxeles distintos. Las que superan ese umbral se revisan a ojo y se aceptan solo
  si la diferencia no se nota, y queda anotado.
- **SC-006**: Cero estilos o scripts en línea nuevos y la misma política de seguridad, comprobado en
  las cabeceras servidas y con cero violaciones en el E2E.
- **SC-007**: El portal público descarga menos estilos para su primer pintado que hoy (25.4 KB
  transferidos), y ningún byte de los estilos o del código propios del área del personal.

## Supuestos

- **Método de medida**: el de la 013 (`docs/08-sprint-2/evidencias/diseno-013/despues.md`):
  - Lighthouse 12.2.1 en modo móvil 360×740 con red simulada;
  - mediana de 3 corridas por pantalla, caché vacía en cada navegación;
  - compose aislado `licencias-medida`, recreado desde cero, sin el proveedor de IA y sin tocar los
    datos de desarrollo;
  - el modo oscuro emula la preferencia del dispositivo sin elección guardada.

  Las metas comparan con la línea base de la 013, tomada antes de CoreUI.
- **Pantallas del personal**: se miden con la sesión del rol correspondiente (evaluador para la
  bandeja, jefatura para el tablero), como en la 013.
- **Computadora con poca memoria**: se mide una pantalla a la vez y se apagan los contenedores que no
  se usan; eso no cambia las condiciones de la medida.
- **Ideas a evaluar**: son una guía para el plan, no requisitos; cada una se conserva solo si su
  medida lo justifica. Por ejemplo:
  - recortar los estilos de CoreUI que no se usan;
  - separar los estilos críticos de la portada de los diferidos del área del personal;
  - reducir el script de modo inicial;
  - revisar la compresión y la caché;
  - revisar el código inicial por ruta.
- **Variación de la medida**: diferencias de 1 punto entre corridas son normales en Lighthouse; por
  eso se usa la mediana y el mismo método antes y después.
- **Constitución**: la vigente es la **1.1.0** (la descripción menciona la 1.0.0). Aplican en
  particular el principio V (toda tarea con su prueba) y el VIII (PR con los checks en verde).
- **Fuera de alcance**:
  - cambiar el aspecto;
  - cambiar la CSP para permitir contenido en línea con hash;
  - optimizar la API o el backend;
  - cambiar la herramienta de medida.
