# Investigación: Recuperar el rendimiento del portal (015)

Decisiones de la fase 0. Cada una responde a una idea de la guía "Cómo construirlo" de
`docs/sdd/015-rendimiento-portal.md`. Ninguna se da por buena antes de medirla: R-10 dice cómo se
decide.

## Punto de partida (medido en la 013, medida 4)

| Dato | Valor |
| --- | --- |
| CSS transferido, portal público | 25.4 KB (122.1 KB sin comprimir), bloquea el pintado |
| CSS transferido, área del personal | 34.0 KB (159.2 KB) |
| JS transferido, portal público | 158.6 KB (460.4 KB) |
| JS transferido, área del personal | 176.7 KB (506.1 KB) |
| FCP de la portada | 1.9 s; LCP 2.2 s; TBT 60 a 160 ms; CLS 0 |
| `modo-inicial.js` | menos de 1 KB, bloquea el pintado (a propósito) |

Hechos del código:

- **El contenido lo pinta React**: `index.html` solo tiene `#raiz`. El primer pintado con contenido
  espera al CSS **y** al JS principal.
- **`Aplicacion.tsx` importa todas las pantallas de forma estática** (unas 30, incluidas las del
  administrador, la caja, las inspecciones y el tablero). Solo `DisenoPersonal` se carga con
  `React.lazy`.
- **El chat** (`BotonPreguntanos`, `ChatOrientacion` y sus módulos) va en el paquete principal.
- **`tema.scss`** carga para todos `tables`, `pagination`, `badge`, `card`, `forms/*`, `buttons`,
  `alert`, `close`, `transitions`, `header`, `footer`, ayudantes y la API de utilidades, además del
  bloque oscuro del sistema, `global.css`, el puente y los diseños.
- **Compresión**: nginx usa `gzip on` con el nivel por defecto (1). Caddy, en producción, usa
  `encode zstd gzip`.
- **Caché**: `/assets/` lleva `max-age=31536000, immutable`. La página y `modo-inicial.js` llevan
  `no-cache`.
- **Tipografía**: la pila del sistema, sin fuentes externas.

## R-01. Cómo medir cada idea sin agotar la memoria

- **Decisión**:
  - **Medidas completas**: `antes.md` y `despues.md` usan el método de la 013 sin cambios
    (`lighthouse-medida.mjs`, 3 corridas, claro y oscuro, compose aislado recreado desde cero).
  - **Ideas**: para evaluarlas, `lighthouse-medida.mjs` acepta `--pantallas portada,bandeja,...`
    y mide solo esas, una a la vez, con el mismo método. Cada idea se mide en las pantallas a las
    que afecta (por ejemplo, la división del JS: las 6) y se anota en `ideas.md`.
  - **Memoria**: antes de medir se bajan los contenedores que no se usan (el compose de desarrollo
    `licencias-huanta` y el `viejo`).
- **Motivo**: la usuaria tiene poca memoria, y medir las 6 pantallas × 2 modos × 3 corridas por
  cada idea es lento. El filtro no cambia las condiciones de cada medida.
- **Alternativas**:
  - medir solo la portada: no ve el efecto en el área del personal;
  - Lighthouse CI: recarga cada URL y no mantiene la sesión ni abre el chat (ya se descartó en la
    012).

## R-02. División del JS por ruta (pantallas del personal)

- **Decisión**: las pantallas de `/admin/*`, `/personal/*`, `/perfil` y `/cambiar-clave` se cargan
  con `React.lazy`. Las rutas y `RutaProtegida` no cambian, y el `Suspense` ya existe:
  - **área del personal**: dentro del `Suspense` de `DisenoPersonal`;
  - **`/cambiar-clave`**: dentro del `Suspense` del diseño público.

  Las pantallas públicas (portada, asistente, licencia, consulta, verificar, trámite e ingresar)
  siguen en el paquete principal.
- **Motivo**:
  - el portal público no necesita el código del personal (FR-003);
  - hoy lo descarga y lo ejecuta antes del primer contenido, porque lo pinta React;
  - es la idea con más impacto esperado en el JS inicial.
- **Riesgos y cómo se cubren**:
  - **Pruebas que montan pantallas del personal**: esperan con `findBy…`, como en la 013 (R-11). La
    precarga de `jest.setup.ts` se extiende a los módulos diferidos nuevos.
  - **Salto visual al cargar una pantalla del personal**: el contenido ocupa al menos una pantalla
    de alto desde la 013, y el respaldo del `Suspense` reserva ese lugar (SC-004).
- **Alternativas**:
  - un plugin de división manual (`manualChunks`): reparte bibliotecas, no saca pantallas del
    camino inicial;
  - un enrutador con carga por ruta (`lazy` de las rutas de datos de React Router): exige migrar a
    `createBrowserRouter`, que cambia el enrutamiento (FR-010).

## R-03. El chat se carga al abrirlo

- **Decisión**:
  - **Siempre presente**: el botón "Pregúntanos" (y la conversación en memoria de `Diseno`).
  - **Al tocar el botón**: el diálogo (`ChatOrientacion`) y su lógica se cargan con `React.lazy`.
    Mientras llegan, el botón queda en "cargando" (`aria-busy`).
  - **Después**: se abre el `<dialog>` nativo de siempre, con el foco en el campo.
  - **Precarga**: al pasar el puntero o enfocar el botón se precarga el módulo, para que abrir sea
    inmediato.
- **Motivo**: el chat no hace falta para el primer pintado de ninguna página pública, y es una parte
  grande de su JS (conversación, enlaces, revisión de datos personales y formulario).
- **Requisitos que no cambian**: accesibilidad del chat abierto en 1 en los dos modos; las pruebas de
  la 012 (`BotonPreguntanos.test.tsx`, `ChatOrientacion.test.tsx` y `MontajeOrientacion.test.tsx`) en
  verde; el `<dialog>` nativo.
- **Alternativas**: dejarlo en el paquete principal. Se mide primero R-02 y, si el JS inicial ya
  alcanza, esta idea se evalúa igual y se descarta si no mejora (R-10).

## R-04. Recorte del CSS del portal público

- **Decisión**: un inventario de las clases que usa cada diseño. Las que solo usa el área del
  personal pasan de `tema.scss` a `tema-personal.scss`:
  - candidatas: `pagination`, `close` y `transitions` (el fondo del menú lateral) y las tarjetas de
    indicador;
  - se confirman con el inventario: `tables` y `badge` también aparecen en pantallas públicas (la
    consulta y el comprobante), así que se quedan en `tema.scss` si se usan ahí.

  Además:
  - `_utilidades.scss`: solo las utilidades que aparecen en el portal público, y sin las variantes
    por ancho que no se usan;
  - `_modo-oscuro.scss` y `_puente.scss`: no emitir variantes ni extensiones de componentes que ya
    no están en `tema.scss`.
- **Motivo**: el CSS público bloquea el primer pintado (25.4 KB). Lo que no usa el portal público no
  debe estar en su camino crítico (FR-004).
- **CSS crítico y diferido**:
  - **crítico**: `tema.scss`, todo lo que necesita cualquier página pública;
  - **diferido**: `tema-personal.scss` y el CSS de las pantallas del personal, que Vite emite con su
    módulo diferido.

  No hay CSS en línea (CSP).
- **Sin salto al llegar el CSS diferido (FR-007)**: Vite carga el CSS de un módulo diferido
  **antes** de resolverlo, así que el área del personal no se monta sin sus estilos. Lo comprueba un
  E2E: al entrar a una pantalla del personal, el menú lateral ya tiene su ancho final en el primer
  cuadro con contenido.
- **Verificación**: `tema.test.ts` comprueba que `tema.scss` compilado **no** contiene las reglas
  movidas (por ejemplo, `.pagination`) y que `tema-personal.scss` sí. `contraste.test.ts` sigue
  igual.
- **Alternativas**:
  - extraer el CSS crítico por página con una herramienta: agrega una dependencia y deja estilos en
    línea (CSP);
  - purgar clases automáticamente: riesgoso con las clases que arma el código (por ejemplo,
    `text-bg-${grupo}`).

## R-05. `modo-inicial.js` mínimo y temprano

- **Decisión**:
  - **Más chico**: el script queda en menos de 300 bytes, sin comentarios largos. La explicación
    pasa a un comentario en `index.html` y a la documentación.
  - **Más temprano**: va como **primer** elemento del `<head>`, antes de los `<meta>` y del CSS, así
    su petición sale primero y en paralelo con el resto.
  - **Sin cambios de comportamiento**: sigue siendo externo, sin `async` ni `defer` (aclaración de
    la sesión 2026-11-30).

  Se mide el efecto. Si no mejora, se conserva solo lo más chico, que no daña.
- **Motivo**: su costo es la espera de la petición, no el tamaño. Que salga primero acorta la espera
  que se suma al primer pintado.
- **Alternativas**:
  - en línea con su hash en la CSP: fuera de alcance (cambia la CSP);
  - `defer` o `async`: vuelve el destello;
  - quitarlo: vuelve el destello.

## R-06. Compresión y caché

- **Decisión**:
  - **nginx**: `gzip_comp_level 6` (hoy, 1 por defecto) y `gzip_vary on`, con los mismos tipos. Es
    lo que sirve el compose medido y lo que ve Lighthouse.
  - **Caddy** (producción): ya usa `zstd` y `gzip`; sin cambios.
  - **Caché**: sin cambios. `/assets/` (con huella en el nombre) sigue con un año e `immutable`; la
    página y `modo-inicial.js` siguen sin caché larga (FR-009).
- **Verificación**: un E2E de cabeceras (`rendimiento.spec.ts`) comprueba:
  - `Content-Encoding: gzip` y caché larga en el CSS y el JS de `/assets/`;
  - `Cache-Control: no-cache` en la página y en `modo-inicial.js`;
  - la misma `Content-Security-Policy` de siempre.
- **Alternativas**: archivos precomprimidos (`gzip_static` o brotli) generados al compilar. Necesitan
  un complemento nuevo de Vite y el módulo de brotli en nginx: no se agregan dependencias sin
  necesidad. Se reconsidera solo si R-06 no alcanza.

## R-07. Fuentes

- **Decisión**: no aplica. El portal usa la pila tipográfica del sistema y no descarga fuentes (013,
  FR-003). Se anota en `ideas.md` como evaluada y sin efecto.

## R-08. Mismo aspecto: comparación de capturas

- **Decisión**: con `CAPTURAS=comparar`, `capturas.spec.ts` toma las mismas 6 pantallas × 2
  proyectos × 2 modos y las compara con `toHaveScreenshot` contra las de
  `docs/08-sprint-2/evidencias/diseno-013/despues/`:
  - la ruta del archivo de referencia se arma con `snapshotPathTemplate`;
  - umbral: `maxDiffPixelRatio: 0.01`;
  - no se corre en CI.

  Las que superen el 1 % se revisan a ojo; se aceptan solo si la diferencia no se nota y se anotan
  (aclaración de la sesión 2026-11-30). Diferencias esperables: las fechas de los datos de
  demostración, como "25 nov. 2026" en la bandeja.
- **Motivo**: SC-005 pide una comparación verificable, no solo a ojo.
- **Alternativas**:
  - `pixelmatch` en un script propio: es una dependencia nueva;
  - solo a ojo: no es verificable.

## R-09. Pruebas nuevas por cada lógica de carga

- **Decisión**:
  - **Pantallas del personal con `React.lazy`**: las pruebas actuales que las montan siguen en verde
    (con `findBy…` si hace falta, con su justificación). Además, un E2E de red comprueba que en `/`,
    `/asistente`, `/consulta` e `/ingresar` no se pide ningún archivo del área del personal (SC-007).
  - **Chat cargado al abrirlo**: una prueba Jest del botón comprueba que el diálogo aparece al
    tocarlo y que el foco va al campo. El E2E del chat sigue en verde, y el E2E de red comprueba que
    el módulo del chat no se pide hasta tocar el botón.
  - **Estilos**: `tema.test.ts` comprueba el reparto de módulos (R-04).
  - **Cabeceras**: comprobadas en el E2E (R-06).
- **Motivo**: principio V de la constitución; FR-012.

## R-10. Cómo se decide cada idea

- **Decisión**:
  - **Orden de evaluación**: R-02, R-03, R-04, R-06, R-05; cada una sobre la anterior conservada.
  - **Medida de cada idea**: las pantallas afectadas, en claro y en oscuro, con `--pantallas` (R-01).
  - **Cuándo se conserva**:
    - sube la mediana en al menos una pantalla afectada, y ninguna baja más de 1 punto (la variación
      normal entre corridas);
    - la accesibilidad sigue en 100;
    - el CLS sigue en 0.02 o menos;
    - el caso sin destello y la CSP siguen en verde.
  - **Si no se conserva**: se revierte (código y prueba) y se anota en `ideas.md` con su medida y el
    motivo.
  - **Al final**: una medida completa (`despues.md`) y la comparación de capturas.
- **Motivo**: FR-002 (medir por separado y quedarse solo con lo que mejora) y la regla de la
  usuaria (no se pierde accesibilidad, destello, CSP ni aspecto).
- **Si no se llega a la meta**: se documenta cuánto se recuperó y por qué no más (SC-001), sin
  forzar cambios fuera de alcance.
