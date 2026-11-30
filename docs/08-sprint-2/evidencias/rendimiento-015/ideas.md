# Ideas evaluadas para recuperar el rendimiento (015)

Cada idea se mide **por separado**, sobre las conservadas antes, con el método de la 013 (Lighthouse
12.2.1 móvil 360×740, mediana de 3 corridas, compose aislado), solo en las pantallas a las que
afecta (`lighthouse-medida.mjs --pantallas …`). Se anota tal como sale.

**Regla para conservar una idea** (research R-10):

- sube la mediana de rendimiento en al menos una pantalla afectada y ninguna baja más de 1 punto;
- la accesibilidad sigue en 100 y el CLS en 0.02 o menos;
- el caso sin destello y la CSP siguen en verde.

Si no se conserva, se revierten su código y su prueba, y queda anotada aquí.

Punto de partida: [`antes.md`](antes.md).

| Idea | Pantallas medidas | Antes (claro / oscuro) | Después (claro / oscuro) | Decisión | Motivo |
| --- | --- | --- | --- | --- | --- |
| 1. Pantallas del personal fuera del paquete público (R-02, T006–T008) | Portada, asistente, consulta, ingresar | 97/97, 98/97, 98/97, 98/98 | **98/98, 98/98, 98/98, 98/98** | **Conservada** | Sube la portada (+1 en los dos modos) y el asistente y la consulta en oscuro (+1); ingresar queda igual. Accesibilidad 100, CLS 0, FCP de 1.80 a 1.83 s (antes 1.80 a 1.95 s). JS transferido: 158.6 → 131.5 KB; JS principal: 133.15 → 101.44 KB gzip. R1 en verde; `diseno.spec.ts` (destello y CSP) en verde. |
| 2. El chat se descarga al abrirlo (R-03, T009–T011) | Portada, asistente, consulta (ingresar no tiene chat) | 98/98, 98/98, 98/98 (con la idea 1) | 98/98, 98/98, 98/98 | **Descartada** | Ninguna mediana sube (solo una corrida suelta de la consulta en oscuro dio 99). El módulo del chat pesa 1.88 KB con gzip: el JS principal bajaba de 101.44 a 100.27 KB. Accesibilidad del chat abierto: 1 en claro y en oscuro; CLS 0. Se revirtieron el botón, el cargador, su prueba Jest y el caso R2 de `rendimiento.spec.ts`. La prueba nueva sí fallaba con el botón anterior (2 de 3), como pide el orden de pruebas primero. |
| 3. CSS del portal público solo con lo que usa (R-04, T012–T015) | Las 6 | Públicas 98/98 (con la idea 1); bandeja 95/95 y tablero 95/94 (antes.md) | Públicas **98/98**; bandeja **96/95**; tablero **95/95** | **Conservada, con salvedad** | Las públicas no suben (medianas iguales). La bandeja (+1 en claro) y el tablero (+1 en oscuro) suben frente a `antes.md`, pero esa subida **no se puede separar de la idea 1**: no se midieron solo con ella. Se conserva igual porque es lo que cumple **SC-007**: CSS público de 25.4 → 21.2 KB transferidos (19.76 → 16.33 KB gzip al compilar). No empeora nada: accesibilidad 100, CLS ≤ 0.008, capturas iguales (el panel difiere solo por los datos) y E2E de diseño en verde. El área del personal descarga ese CSS: 34.0 → 31.7 KB transferidos (CSS total de esas pantallas). |
| 4. Compresión de nginx (R-06, T016–T017) | Portada, bandeja | Portada 98/98; bandeja 96/95 (idea 3) | **Portada 99/99; bandeja 97/97** | **Conservada** | `gzip_comp_level 6` (antes 1) y `gzip_vary on`; además, sin `expires 1y`, que duplicaba `Cache-Control` en `/assets/` (T004 R3 ahora en verde). Transferido en la portada: CSS 21.2 → 16.7 KB, JS 131.5 → 111.8 KB; FCP 1.81 → 1.66 s, LCP 2.11 → 1.96 s. Bandeja: FCP 2.17 → 1.98 s. Accesibilidad 100, CLS 0. **Salvedad**: el cambio es de nginx (el compose medido y el que usa CI); producción sirve con Caddy (`encode zstd gzip`, con sus propios niveles), donde la ganancia puede ser distinta. |
| 5. `modo-inicial.js` mínimo y temprano (R-05, T018–T019) | Portada, ingresar | Portada 99/99 (idea 4); ingresar 98/98 (idea 3, sin medir tras la idea 4) | **Portada 99/99; ingresar 99/99** | **Conservada, sin efecto medible propio** | La portada no cambia (FCP 1.66 s en las dos medidas). El ingreso llega a 99, pero no se midió después de la idea 4, así que esa subida **no se puede atribuir** a esta idea. Se conserva porque no daña (research R-05): el script baja de 992 a 294 bytes y va justo después de `<meta charset>`. No va antes porque el charset tiene que declararse primero; es una diferencia con T018, que decía "primer hijo". El caso sin destello sigue en verde en los 4 casos; CSP sin violaciones; accesibilidad 100; CLS 0. |
| Fuentes (R-07, T020) | — | — | — | **Sin efecto** | El portal usa la pila tipográfica del sistema: la compilación no descarga fuentes (no hay archivos `.woff`, `.woff2` ni `.ttf` en `dist/`). |
| Fase 4, medida de partida | Bandeja, tablero | — | **Bandeja 96/96; tablero 96/96** | — | Código de la fase 3 (ideas 1, 3, 4 y 5), compose recreado. FCP de 2.12 a 2.14 s y LCP 2.29 s; CLS 0. La bandeja había dado 97/97 al medir la idea 4: variación entre medidas. |
| T021 (R5): el área del personal completa desde el primer cuadro | Tablero (E2E) | — | — | **Prueba agregada** | Ya pasaba antes de cualquier cambio: Vite aplica el CSS de un módulo diferido antes de montarlo, así que el menú lateral nunca se vio sin estilo. Queda como protección contra un retroceso (FR-007). |
| 6. Sin cascada al entrar al área del personal (T022) | Bandeja, tablero | 96/96, 96/96 | **96/96, 95/95** | **Descartada** | El tablero **baja** 1 punto en los dos modos y el LCP empeora (bandeja 2.29 → 2.42 s, tablero 2.29 → 2.52 s). Mi lectura (no se midió aparte): pedir la pantalla en paralelo hace que su descarga compita con la del diseño y el paquete principal en la red lenta simulada. Se revirtieron el código (`precargarPantalla`, `cargadorDe` y `cargarDisenoPersonal`) y sus pruebas (`Aplicacion.cascada.test.tsx`, que fallaba sin el cambio, y `cargadores.test.ts`). |
| 7. Sin el módulo `nav` en `tema-personal.scss` (T023) | Bandeja, tablero | 96/96, 96/96 | **96/97, 96/96** | **Conservada** | Sube la bandeja en oscuro (+1) y nada baja. El portal solo usa `.nav-item` y `.nav-link` dentro del menú lateral, que estiliza el módulo `sidebar`; el `nav` traía pestañas y pills sin uso. CSS del área: 7.50 → 6.61 KB gzip (24.8 → 24.0 KB transferidos). Capturas de la bandeja y el tablero con menos del 1 % (el panel difiere solo por los datos, igual que en la fase 3); E2E de diseño y R5 en verde. |

## Inventario de la idea 3 (T012): qué usa cada diseño

Búsqueda de las clases de cada módulo en `apps/web/src` (sin las pruebas), el 2026-11-30:

| Módulo de CoreUI o regla propia | Dónde se usa | Decisión |
| --- | --- | --- |
| `tables` (`.table`, `.table-responsive`, `.table-hover`) y el `@extend` de `.tabla` del puente | Solo pantallas del personal (bandeja, auditorías, ficha del usuario, tablero, gráficos y reporte) | Pasa a `tema-personal.scss` |
| `pagination` (`Paginacion`), `.paginacion` y `.page-link` del puente | Solo pantallas del personal (bandeja, auditorías, usuarios) | Pasa a `tema-personal.scss` |
| `transitions` (`.fade`) | Solo el fondo del menú lateral del celular | Pasa a `tema-personal.scss` |
| `close` (`.btn-close`) | En ninguna pantalla | Se quita |
| `forms/form-check` | En ninguna pantalla (las casillas usan clases propias) | Se quita |
| `helpers/text-truncation` (`.text-truncate`) | En ninguna pantalla (el nombre del usuario usa su propia regla) | Se quita |
| `badge` y `helpers/color-bg` (`InsigniaEstado`) | También en el comprobante del trámite (público) | Se queda en `tema.scss` |
| `card` (`.tarjeta`) | En todo el portal | Se queda |
| `forms` (etiquetas, controles, select y validación), `buttons`, `alert`, `header` y `footer` | En todo el portal | Se quedan |
| Utilidades | Solo `display` (`d-block`, `d-none`, `d-md-flex`, `d-md-none`) y `margin-bottom` (`mb-0`) | Se quitan las otras 14 de `_utilidades.scss` |

## Por qué la bandeja y el tablero no llegan a 98 (fase 4)

Con todas las ideas conservadas: **bandeja 96/97 y tablero 96/96**, frente a una meta de 98.

- **Una descarga más antes del primer contenido**: las pantallas del personal piden el paquete
  principal, después el módulo del área (`DisenoPersonal`, con su CSS) y después el de la pantalla.
  El FCP queda en 2.11 a 2.13 s, frente a 1.66 s en las públicas.
- **Pedir la pantalla en paralelo empeoró** (idea 6, descartada): en la red simulada, las descargas
  compiten entre sí.
- **Meter el área del personal en el paquete principal** quitaría esa descarga, pero volvería a
  cargar el portal público con el código y los estilos del personal, contra FR-003 y SC-007. No se
  hizo.
- **El CSS del área** ya es solo lo que usa (idea 7): 6.61 KB gzip.

Queda registrado como pendiente.
