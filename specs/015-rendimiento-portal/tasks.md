# Tareas: Recuperar el rendimiento del portal después del diseño con CoreUI (015)

**Entrada**: documentos de `specs/015-rendimiento-portal/` (plan.md, spec.md, research.md,
data-model.md, contracts/carga-portal.md y quickstart.md).

**Pruebas**: obligatorias (constitución, principio V; FR-012). Las pruebas van antes de su
implementación y deben fallar primero.

**Regla de cada idea** (research R-10): se implementa con su prueba, se mide **por separado** en
las pantallas que afecta (claro y oscuro, 3 corridas) y se anota en
`docs/08-sprint-2/evidencias/rendimiento-015/ideas.md`. Se **conserva** solo si:

- sube la mediana en al menos una pantalla y ninguna baja más de 1 punto;
- la accesibilidad sigue en 100 y el CLS en 0.02 o menos;
- el caso sin destello y la CSP siguen en verde.

Si no se conserva, **se revierten el código y su prueba** y queda anotada con su medida.

**Nombres de los casos E2E** (análisis I1): los de `tests/e2e/rendimiento.spec.ts` se llaman **R1 a
R5**. Las letras **(a) a (g)** son siempre las de `tests/e2e/diseno.spec.ts`, de la 013.

**Formato**: `[ID] [P?] [Historia] Descripción`. `[P]` = puede ir en paralelo (archivos distintos,
sin dependencias pendientes).

## Fase 1: Preparación (medir antes de cambiar)

- [X] T001 `tests/e2e/apoyo/lighthouse-medida.mjs` (research R-01):
  - opción `--pantallas portada,asistente,...` para medir solo esas, una a la vez, con el mismo
    método; sin la opción mide las 6, como hoy;
  - **análisis C1**: columnas nuevas con la mediana de **CLS**, **FCP** y **LCP** de cada pantalla y
    modo (`cumulative-layout-shift`, `first-contentful-paint` y `largest-contentful-paint`). Sin
    ellas, SC-004 no se puede verificar en todas las pantallas.

  Comprobar con una corrida de `--pantallas portada --corridas 1` que la salida tiene solo esa fila
  por modo y trae las columnas nuevas.
- [X] T002 **Línea base de la 015** (FR-001), antes de cambiar código del portal, según el
      quickstart (pasos 0 y 1):
  - bajar el compose de desarrollo;
  - recrear el aislado desde cero;
  - medir las 6 pantallas × 2 modos con 3 corridas;
  - guardar `docs/08-sprint-2/evidencias/rendimiento-015/antes.md`, con la fecha y el tamaño de la
    compilación (`npm run build -w apps/web`).

  Se anota tal como sale.
- [X] T003 [P] `docs/08-sprint-2/evidencias/rendimiento-015/ideas.md`: tabla vacía con las
      columnas de data-model.md (idea, pantallas, antes, después, decisión y motivo).

**Punto de control**: la línea base de la 015 está guardada. Desde aquí, cada cambio se compara
con ella.

**Estado al cierre de la fase 1 (2026-11-30)**:

- **T001**: `lighthouse-medida.mjs --pantallas` mide solo las pantallas indicadas, y el informe
  agrega la mediana de CLS, FCP y LCP. Probado con `--pantallas portada --corridas 1`.
- **T002**: `antes.md`, con la medida real:

  | Pantalla | Claro | Oscuro |
  | --- | --- | --- |
  | Portada | 97 | 97 |
  | Asistente | 98 | 97 |
  | Consulta | 98 | 97 |
  | Ingresar | 98 | 98 |
  | Bandeja | 95 | 95 |
  | Tablero | 95 | 94 |

  Accesibilidad 100 en todo; CLS ≤ 0.008. Es la **misma compilación** que la medida 4 de la 013, que
  dio la portada en 95/94: la diferencia es variación entre medidas. Se compara contra esta, tomada
  con los otros composes detenidos.
- **T003**: `ideas.md`, con la regla de research R-10 y la tabla vacía.

---

## Fase 2: Base (pruebas de carga y de aspecto que usan todas las historias)

- [X] T004 [P] **Prueba primero** `tests/e2e/rendimiento.spec.ts` (contracts/carga-portal.md):
  - **R1, red**: en `/`, `/asistente`, `/consulta` e `/ingresar`, ninguno de los JS descargados
    contiene texto exclusivo de las pantallas del personal. Se usan cadenas que solo existen en
    ellas, comprobadas en el código: "Corregir recibo" (`Auditoria.tsx`), "Asignar clave temporal"
    (`FichaUsuario.tsx` y `FormularioUsuario.tsx`), "Registra el pago de una esquela" (`Caja.tsx`) y
    "Expedientes por estado" (`Tablero.tsx`). Si alguna cadena cambia, se busca otra que exista solo en
    esa pantalla (análisis A1). Hoy **falla**: todas van en el paquete principal.

    **Análisis C2 (SC-007)**: en esas rutas tampoco se pide ningún CSS aparte del principal
    (`index-*.css`), y ningún CSS descargado contiene reglas propias del área del personal
    (`.sidebar`, `.breadcrumb`, `.diseno-personal`);
  - **R2, chat**: en `/`, ningún JS descargado contiene "Escriba su pregunta" hasta tocar
    "Pregúntanos". Después de tocarlo, el diálogo se abre con el foco en el campo. Hoy **falla**;
  - **R3, cabeceras**:
    - CSS y JS de `/assets/` con `Content-Encoding: gzip` y `Cache-Control` de un año e `immutable`;
    - `/` y `/modo-inicial.js` con `no-cache`;
    - `Content-Security-Policy` igual a la de la 013 (texto exacto);
  - **R4, sin estilos ni scripts en línea**: el HTML de `/` no tiene `<style>` ni `<script>` sin
    `src`, ni atributos `style=`.
- [X] T005 [P] `tests/e2e/capturas.spec.ts`: modo `CAPTURAS=comparar` (research R-08):
  - mismas pantallas, proyectos y modos que "después" de la 013, sin escribir capturas nuevas;
  - `toHaveScreenshot` con `snapshotPathTemplate` hacia
    `docs/08-sprint-2/evidencias/diseno-013/despues/<modo>/<proyecto>-<pantalla>.png`;
  - `maxDiffPixelRatio: 0.01`, página completa;
  - no corre en CI.

  Correrlo una vez contra el código actual y anotar qué capturas ya superan el 1 % (por ejemplo,
  por las fechas de los datos de demostración): son la referencia para la revisión a ojo.

**Punto de control**: la prueba de carga falla donde se espera y la comparación de capturas ya
corre.

**Estado al cierre de la fase 2 (2026-11-30)**, contra el portal actual en el compose aislado:

- **T004 (`rendimiento.spec.ts`)**, proyecto celular: 3 pasan y 6 fallan, como se esperaba.
  - **R1 falla** en las 4 rutas públicas: el JS descargado contiene los textos de las pantallas del
    personal. Lo corrige la idea 1.
  - **R2 falla**: el JS de la portada contiene el diálogo del chat antes de tocar "Pregúntanos". Lo
    corrige la idea 2.
  - **R3, archivos con huella, falla por un hallazgo real**: nginx manda **dos** `Cache-Control` en
    `/assets/` (`max-age=31536000` de `expires 1y` y el de `add_header`). La caché larga funciona,
    pero la cabecera está duplicada. Lo corrige T016.
  - **Pasan** R3 en `/` y en `/modo-inicial.js` (`no-cache`, la CSP de la 013) y R4 (sin contenido en
    línea).
- **T005 (`CAPTURAS=comparar`)**: 23 de 24 capturas pasan, con menos del 1 % de píxeles distintos
  (12 de escritorio y 11 de celular).
  - Las de celular necesitaron `scale: 'device'`: las referencias de la 013 están a 720 px de ancho.
  - **No pasa**: el panel del administrador en celular y en claro (más alta: 7 920 frente a 6 184 px).
    En la revisión a ojo es una diferencia de **datos**: el compose recreado tiene más actividad
    (33 sesiones frente a 3, y 10 eventos en "Últimos eventos" frente a 6). El diseño es igual. Se
    acepta según la aclaración de la 015 y queda como referencia para las comparaciones siguientes.
  - `playwright.config.ts` fija `updateSnapshots: 'none'`, para que nunca se sobrescriban las capturas
    de la 013.

---

## Fase 3: Historia de usuario 1 - El ciudadano ve el portal público tan rápido como antes (Prioridad: P1) 🎯 MVP

**Objetivo**: portada ≥ 97, asistente ≥ 98, consulta ≥ 98 e ingresar ≥ 99, en claro y en oscuro.

**Prueba independiente**: medida parcial de las 4 pantallas públicas y `rendimiento.spec.ts` R1,
R2 y R3 en verde.

### Idea 1: pantallas del personal fuera del paquete público (research R-02)

- [X] T006 [US1] **Prueba primero** (Jest): `apps/web/src/Aplicacion.carga.test.tsx`.
  - Montar `/personal/caja` con sesión de CAJA y comprobar que la pantalla aparece con `findBy…`.
  - **Técnica (análisis A2)**: `paginas/cargadores.ts` exporta una función de carga por pantalla
    (por ejemplo, `cargarCaja = () => import('./personal/Caja')`), y `Aplicacion.tsx` la usa con
    `React.lazy`. La prueba envuelve el módulo con `jest.mock('./paginas/cargadores', …)`,
    reemplazando cada función por un `jest.fn` que llama a la real, y comprueba:
    - montar `/` no llama a ningún cargador del personal;
    - montar `/personal/caja` llama a `cargarCaja` una vez y la pantalla aparece.
  - Lo mismo para `/admin` (`cargarPanel`) y `/perfil` (`cargarMiPerfil`).
- [X] T007 [US1] `apps/web/src/Aplicacion.tsx`: las pantallas de `/admin/*`, `/personal/*`,
      `/perfil` y `/cambiar-clave` con `React.lazy`, en un cargador por pantalla
      (`paginas/cargadores.ts`). Sin cambiar las rutas, `RutaProtegida` ni los `Suspense` actuales:
  - en el área del personal, dentro del de `DisenoPersonal`;
  - `/cambiar-clave`, con un `Suspense` en el diseño público.

  Las pruebas existentes que montan pantallas del personal siguen en verde: si alguna usaba
  `getBy…` justo después de montar, pasa a `findBy…` con su justificación. `jest.setup.ts` precarga
  los módulos diferidos nuevos, como hizo la 013 con `DisenoPersonal`. Deben pasar T004 R1 y T006.
- [X] T008 [US1] Medir la idea 1 (portada, asistente, consulta e ingresar, en los dos modos) y
      anotar en `ideas.md` si se conserva o se descarta.

### Idea 2: el chat se carga al abrirlo (research R-03)

- [X] T009 [US1] **Prueba primero** (Jest), en `componentes/orientacion/BotonPreguntanos.test.tsx`:
  - al tocar "Pregúntanos", el diálogo aparece (con `findBy…`) y el foco va al campo;
  - mientras el módulo carga, el botón tiene `aria-busy="true"`;
  - al pasar el puntero o al enfocar el botón, se pide el módulo (espiar el cargador).

  Las pruebas de la 012 (`BotonPreguntanos`, `ChatOrientacion` y `MontajeOrientacion`) se mantienen
  sin borrar afirmaciones; si alguna espera el diálogo de inmediato, pasa a `findBy…` con su
  justificación.
- [X] T010 [US1] `componentes/orientacion/BotonPreguntanos.tsx`: `ChatOrientacion` con
      `React.lazy`, precargado al pasar el puntero o al enfocar. El `<dialog>` nativo, su lógica, la
      conversación en memoria y los textos no cambian. Deben pasar T004 R2, T009 y el E2E del chat
      (`orientacion.spec.ts`).
- [X] T011 [US1] Medir la idea 2 (portada, asistente y consulta; ingresar no tiene chat) y la
      accesibilidad del chat abierto en los dos modos (`lighthouse-chat.mjs`, que debe seguir en 1).
      Anotar en `ideas.md`.

### Idea 3: CSS del portal público solo con lo que usa (research R-04)

- [X] T012 [US1] Inventario, en `ideas.md`: por cada módulo de CoreUI de `tema.scss`, de
      `_utilidades.scss` y de `_puente.scss`, en qué pantallas públicas y del personal aparecen sus
      clases (búsqueda en `apps/web/src`). Lista de lo que pasa a `tema-personal.scss` y de lo que no
      usa nadie.
- [X] T013 [US1] **Prueba primero**, ampliando `apps/web/src/estilos/tema.test.ts`:
  - `tema.scss` compilado **no** contiene las reglas que pasan al área del personal (por ejemplo,
    `.pagination` y `.page-link`, si el inventario lo confirma);
  - `tema-personal.scss` compilado **sí** las contiene;
  - siguen las comprobaciones actuales: los dos bloques oscuros, los colores y nada externo.
- [X] T014 [US1] Mover y recortar según el inventario, en `tema.scss`, `tema-personal.scss`,
      `_utilidades.scss`, `_puente.scss` y `_modo-oscuro.scss`:
  - los `@extend` del puente que apuntan a módulos movidos pasan a `tema-personal.scss`;
  - sin cambiar ninguna clase en las pantallas.

  Deben pasar T013, `contraste.test.ts` y todas las pruebas del portal.
- [X] T015 [US1] Medir la idea 3 (las 4 pantallas públicas y, por el CSS movido, la bandeja y el
      tablero) y correr `CAPTURAS=comparar` en las pantallas afectadas. Anotar en `ideas.md`.

### Idea 4: compresión (research R-06)

- [X] T016 [US1] `apps/web/nginx.conf`: `gzip_comp_level 6` y `gzip_vary on`, con los mismos tipos.
      La política de caché no cambia, pero en `/assets/` se quita `expires 1y`, que agrega un
      **segundo** `Cache-Control: max-age=31536000` además del de `add_header` (encontrado por T004
      R3). Debe pasar T004 R3.
- [X] T017 [US1] Medir la idea 4 (portada y bandeja) y anotar en `ideas.md` el peso transferido
      antes y después.

### Idea 5: `modo-inicial.js` mínimo y temprano (research R-05)

- [X] T018 [US1] `apps/web/public/modo-inicial.js` en menos de 300 bytes, sin comentarios largos
      (la explicación pasa a `index.html` y a la documentación). En `apps/web/index.html`, el
      `<script src="/modo-inicial.js">` va como **primer** hijo del `<head>`, antes de los `<meta>`.
      Siguen sin `async` ni `defer`. Deben pasar `sesion/modo-inicial.test.ts` y
      `diseno.spec.ts` (d), sin destello.
- [X] T019 [US1] Medir la idea 5 (portada e ingresar) y anotar en `ideas.md`.
- [X] T020 [US1] Evaluar **fuentes** (research R-07): confirmar que la compilación no descarga
      fuentes y anotarlo en `ideas.md` como "sin efecto".

**Punto de control**: las ideas conservadas pasan todas las pruebas, y la medida parcial de las
pantallas públicas está anotada.

**Estado al cierre de la fase 3 (2026-11-30)**: detalle y medidas en
`docs/08-sprint-2/evidencias/rendimiento-015/ideas.md`, tal como salieron.

| Idea | Decisión | Medida (claro/oscuro) |
| --- | --- | --- |
| 1. Pantallas del personal fuera del paquete público | **Conservada** | Públicas: de 97/97, 98/97, 98/97 y 98/98 a 98/98 en las cuatro. JS principal: 133.15 → 101.44 KB gzip. |
| 2. El chat al abrirlo | **Descartada y revertida** | Ninguna mediana sube (el módulo pesaba 1.88 KB gzip). Se revirtieron el código, la prueba Jest y el caso R2 de `rendimiento.spec.ts`. |
| 3. CSS público solo con lo que usa | **Conservada, con salvedad** | Públicas sin cambio (98). La bandeja (96/95) y el tablero (95/95) suben frente a `antes.md`, pero no se puede separar de la idea 1. Cumple SC-007: CSS público de 25.4 → 21.2 KB transferidos. |
| 4. Compresión de nginx | **Conservada** | Portada 99/99, bandeja 97/97. Transferido en la portada: CSS 16.7 KB, JS 111.8 KB. Arregla además el `Cache-Control` duplicado (R3 en verde). |
| 5. `modo-inicial.js` mínimo y temprano | **Conservada, sin efecto medible propio** | Portada 99/99 (sin cambio); ingresar 99/99, sin poder separarlo de la idea 4. El script baja de 992 a 294 bytes. |
| Fuentes | **Sin efecto** | No se descargan fuentes. |

- **Diferencias con las tareas**:
  - T018: el script va justo después de `<meta charset>`, no como primer hijo del `<head>`, porque
    el charset debe declararse primero;
  - la idea 2 se descartó, así que el contrato (`contracts/carga-portal.md`, "el módulo del chat
    hasta tocar Pregúntanos") queda por corregir en T031: el chat sigue en el paquete principal.
- **Pruebas**:
  - Jest 688/688; `tema.test.ts` comprueba el reparto del CSS;
  - E2E completo 47 en verde: `rendimiento.spec.ts` (R1, R3 y R4) y `diseno.spec.ts`, sin destello y
    sin violaciones de la CSP;
  - capturas: 21 de 24 con menos del 1 %; las del panel difieren por los datos (revisadas a ojo).
- **Compilación**:
  - CSS público: 103.65 KB (16.33 KB gzip);
  - JS principal: 330.83 KB (101.44 KB gzip);
  - área del personal: 47.25 KB de CSS y 46.82 KB de JS.

---

## Fase 4: Historia de usuario 2 - El personal trabaja en su área sin esperas extra (Prioridad: P2)

**Objetivo**: bandeja ≥ 98 y tablero ≥ 98, en claro y en oscuro, y el área del personal completa
desde su primer pintado.

**Prueba independiente**: medida parcial de la bandeja y el tablero; `rendimiento.spec.ts` R5 en
verde.

- [X] T021 [US2] **Prueba primero** `tests/e2e/rendimiento.spec.ts` R5 (FR-007): al entrar a
      `/personal/tablero` con sesión, en el primer cuadro con contenido del área del personal el menú
      lateral ya tiene su ancho final, sin cambios de diseño (`layout-shift`) por la llegada de su
      CSS. Se mide con un `PerformanceObserver` desde el script de inicio de la página.
- [X] T022 [US2] **Sin cascada al entrar al área del personal**: al resolverse una ruta del
      personal, se piden **a la vez** el módulo del diseño (`DisenoPersonal`) y el de la pantalla, no
      uno después del otro. Se hace en `paginas/cargadores.ts`: el cargador de cada pantalla también
      inicia la carga del diseño.
  - **Prueba (Jest)**: al montar `/personal/tablero`, los dos cargadores se llaman antes de que se
    resuelva ninguno.
- [X] T023 [US2] Medir la bandeja y el tablero (en los dos modos) con las ideas conservadas hasta
      aquí y anotar en `ideas.md`. Si alguna no llega a 98, anotar qué falta (por ejemplo, el CSS del
      área del personal o el JS de la pantalla) y evaluar el recorte de `tema-personal.scss` con la
      misma regla.

**Punto de control**: las pantallas del personal se ven completas desde el primer cuadro, y su
medida está anotada.

**Estado al cierre de la fase 4 (2026-11-30)**: detalle en
`docs/08-sprint-2/evidencias/rendimiento-015/ideas.md`, tal como salió.

- **Medida de partida de la fase**: bandeja 96/96 y tablero 96/96.
- **T021 (R5)**: la prueba ya pasaba antes de cualquier cambio. Vite aplica el CSS de un módulo
  diferido antes de montarlo, así que queda como protección (FR-007).
- **T022 (sin cascada)**: **descartada**. El tablero bajó a 95/95 y el LCP empeoró. Se revirtieron el
  código y sus pruebas; la de la cascada sí fallaba sin el cambio.
- **T023 (sin el módulo `nav` en `tema-personal.scss`)**: **conservada**. Bandeja 96/97 y tablero
  96/96; CSS del área de 7.50 a 6.61 KB gzip. Capturas iguales (el panel difiere solo por los datos).
- **Meta de 98**: ni la bandeja ni el tablero llegan. Falta una descarga menos antes del primer
  contenido: el paquete principal, el diseño del área y la pantalla van en serie (FCP de unos 2.1 s
  frente a 1.66 s en las públicas). Meter el área en el paquete principal lo evitaría, pero va
  contra FR-003 y SC-007. Queda como pendiente.
- **Pruebas**: Jest 688/688; E2E completo 49 en verde (R5, sin destello, CSP); lint, tipos, formato y
  build en verde.

---

## Fase 5: Historia de usuario 3 - Nada de lo logrado se pierde (Prioridad: P1)

**Objetivo**: accesibilidad 100, sin destello, la misma CSP y el mismo aspecto, con todas las ideas
conservadas juntas.

**Prueba independiente**: todas las pruebas y la comparación de capturas.

- [X] T024 [US3] **Puertas del portal** con todas las ideas conservadas, antes de la medida final:
  - portal (Jest, todas), incluidos `tema.test.ts` y `contraste.test.ts`;
  - lint, tipos, formato y build.

  Anotar el tamaño final del CSS y del JS frente a T002. Es la única corrida completa de las
  puertas del portal: T032 solo repite lo que cambia la documentación (análisis D1).
- [X] T025 [US3] E2E completo contra el compose aislado recreado:
  - `diseno.spec.ts`, incluidos sus casos (d), sin destello en los 4 casos, y (e), sin violaciones de
    la CSP;
  - `rendimiento.spec.ts`, R1 a R5;
  - el resto de los recorridos.
- [X] T026 [US3] `CAPTURAS=comparar` en las 24 capturas (SC-005): las que superen el 1 % se revisan
      a ojo y se anotan en `ideas.md`, con el motivo si se aceptan. Si alguna muestra un cambio
      visible, se corrige o se descarta la idea que lo causó.
- [X] T027 [US3] Lighthouse del chat abierto (`lighthouse-chat.mjs --modo claro|oscuro`):
      accesibilidad 1 en los dos (SC-002).

**Punto de control**: nada de lo que logró la 013 se perdió.

**Estado al cierre de la fase 5 (2026-11-30)**, con todas las ideas conservadas (1, 3, 4, 5 y 7), en
el compose aislado recreado desde cero:

- **T024**: Jest 688/688 en 62 archivos, con `tema.test.ts` y `contraste.test.ts`; lint, tipos,
  formato y build en verde.
- **Compilación frente a T002**:

  | Archivo | T002 (gzip) | Ahora (gzip) |
  | --- | --- | --- |
  | CSS público | 19.76 KB | 16.33 KB |
  | JS principal | 133.15 KB | 101.45 KB |
  | CSS del área del personal | 6.11 KB | 6.61 KB (con tablas y paginación) |
  | JS del área del personal | 15.62 KB | 15.63 KB |
- **T025**: E2E completo, 49 en verde y 27 omitidos (capturas y casos de un solo proyecto):
  `diseno.spec.ts` (sin destello en los 4 casos, sin violaciones de la CSP),
  `rendimiento.spec.ts` (R1, R3, R4 y R5) y los demás recorridos.
- **T026**: 18 de 24 capturas pasan con menos del 1 %. Las 6 que no, revisadas a ojo, difieren por
  los **datos**, no por el diseño:
  - la bandeja (4 capturas) tiene 7 expedientes en vez de 3, porque el E2E completo corrió antes y
    registra expedientes nuevos (la tabla es más larga);
  - el panel en celular (2 capturas) tiene más eventos y sesiones.

  Insignias, paginación, menú lateral, colores y tipografía son los mismos.
- **T027**: Lighthouse del chat abierto, accesibilidad **1 en claro y 1 en oscuro** (y 1 en la
  portada).

---

## Fase 6: Historia de usuario 4 - El resultado queda medido y documentado con honestidad (Prioridad: P2)

**Objetivo**: evidencias "después" con el mismo método y el estado del pendiente en el informe.

- [X] T028 [US4] **Medida final completa** (quickstart, paso 5): compose aislado recreado desde cero,
      las 6 pantallas × 2 modos con 3 corridas. Guardar
      `docs/08-sprint-2/evidencias/rendimiento-015/despues.md` con:
  - la tabla en el mismo formato que `diseno-013/despues.md`;
  - la comparación pantalla por pantalla con la línea base de la 013 y con `antes.md` de la 015;
  - el peso descargado;
  - el criterio de SC-001 a SC-007 con su resultado, con SC-004 tomado de la columna CLS de cada
    pantalla y modo (T001).

  Se anota tal como sale. Si una pantalla no llega, se dice cuánto se recuperó y por qué no más.
- [X] T029 [P] [US4] `docs/08-sprint-2/README.md` §10: actualizar la tabla antes y después y marcar
      el pendiente de rendimiento como resuelto, o decir lo que queda y por qué.
- [X] T030 [P] [US4] ADR-012 en `docs/01-analisis-de-sistema/07-decisiones-arquitectonicas.md`: una
      nota si cambió cómo se carga CoreUI o el portal (CSS repartido entre el portal público y el área
      del personal, pantallas con carga diferida, chat al abrirlo). Actualizar la consecuencia de
      rendimiento con los números finales.
- [X] T031 [P] [US4] `README.md` (sección "Diseño del portal") y `contracts/carga-portal.md`: reflejar
      lo que quedó, por ejemplo qué descarga cada ruta.

**Estado al cierre de la fase 6 (2026-11-30)**:

- **T028**: `despues.md`, con la medida final real (compose recreado, 3 corridas, claro y oscuro):

  | Pantalla | Meta | Resultado (claro / oscuro) |
  | --- | --- | --- |
  | Portada | 97 | 98 / 98 |
  | Asistente | 98 | 98 / 99 |
  | Consulta | 98 | 99 / 99 |
  | Ingresar | 99 | 99 / 99 |
  | Bandeja | 98 | **97 / 97** |
  | Tablero | 98 | **96 / 96** |

  - **SC-001**: se cumple en 4 de 6 pantallas. La bandeja y el tablero no llegan: recuperaron 2
    puntos, y la causa está anotada (descargas en serie del área del personal).
  - **SC-002 a SC-007**: se cumplen. Accesibilidad 100, chat 1, sin destello, CLS 0, capturas
    revisadas, misma CSP y CSS público de 16.7 KB transferidos.
- **T029**: informe del sprint §10, con la subsección "Rendimiento recuperado (015)" y el pendiente
  de rendimiento marcado como recuperado en parte.
- **T030**: nota en el ADR-012 sobre cómo se carga CoreUI ahora, con los números finales.
- **T031**:
  - `README.md`: sección "Rendimiento del portal (funcionalidad 015)";
  - `contracts/carga-portal.md`: corregido con lo que quedó. El chat sigue en el paquete principal
    (idea 2 descartada), y el diseño del área y la pantalla se descargan en serie (idea 6
    descartada).

---

## Fase 7: Cierre

- [X] T032 **Cierre** (análisis D1: no repite T024):
  - `npm run formato`, porque la fase 6 cambia documentación;
  - si después de T024 cambió algo de código, lint, tipos y `npm test -w apps/web` otra vez;
  - las de la API, una sola vez, que deben seguir igual: `npm run cobertura` y
    `npm run regla-dependencia`.

  Bajar el compose aislado (`down -v`). Marcar las tareas con `[X]` y hacer el commit de cierre, sin
  push.

---

**Estado al cierre de la fase 7 (2026-11-30)**:

- **Formato**: en verde. Después de T024 solo cambió documentación (fase 6), así que no hizo falta
  repetir lint, tipos ni pruebas del portal.
- **API**, una sola vez: `npm run cobertura` da 1463/1463 en 135 archivos, y la regla de dependencia
  no tiene violaciones (383 módulos). La 015 no toca la API. Los dos archivos que difieren de `main`
  local (`apps/api/test/apoyo/`) vienen del commit `ae61945` (#46), fusionado desde `origin/main`.
- **Compose aislado**: abajo (`down -v`), y los composes de desarrollo y `viejo` encendidos otra vez.
- **Resultado de la 015**:
  - las 4 pantallas públicas alcanzan o superan su línea base;
  - la bandeja (97) y el tablero (96) quedan 1 y 2 puntos por debajo de 98, y queda registrado;
  - sin pérdidas: accesibilidad 100, sin destello, la misma CSP y el mismo aspecto.

## Dependencias y orden de ejecución

- **Fase 1** (T001 a T003): sin dependencias. **T002 va antes de cualquier cambio del portal.**
- **Fase 2** (T004 y T005): depende de T001 y T002 (medida y compose listos).
- **Fase 3**: las ideas van en orden (1 → 2 → 3 → 4 → 5), porque cada una se mide sobre las
  conservadas antes. Dentro de cada idea: la prueba, la implementación y la medida.
- **Fase 4**: depende de la idea 1 (T007), porque T022 usa los cargadores.
- **Fase 5**: depende de las fases 3 y 4.
- **Fase 6**: depende de la fase 5.
- **Fase 7**: al final.

### Oportunidades en paralelo

- T003 en paralelo con T001 y T002.
- T004 y T005 en paralelo (archivos distintos).
- T029, T030 y T031 en paralelo.
- Las medidas **no** van en paralelo: se mide una pantalla a la vez, por la memoria.

## Estrategia de implementación

1. **MVP (historias 1 y 3)**: las ideas 1 y 2 (JS público) y la verificación de la fase 5 bastan para
   ver si el portal público vuelve a su línea base sin perder nada.
2. **Después**: las ideas 3 a 5 (CSS, compresión y script) y la historia 2 (área del personal).
3. **Al final**: la historia 4 (medida y documentación), siempre con los resultados reales.
