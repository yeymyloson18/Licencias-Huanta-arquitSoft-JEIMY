Funcionalidad 015: Recuperar el rendimiento del portal después del diseño con CoreUI (013).

Cierre del Sprint 2, punto 4 de la revisión final. La 013 dejó documentado que no cumplió su SC-003 (rendimiento de Lighthouse ≥ la línea base): la accesibilidad sigue en 100, pero el rendimiento bajó de 1 a 4 puntos (portada 97 → 95, bandeja 98 → 95, tablero 98 → 94; ver docs/08-sprint-2/README.md §10 y docs/08-sprint-2/evidencias/diseno-013/). Causas medidas: el CSS de CoreUI bloquea el primer pintado (25.4 KB transferidos frente a 5.4 KB antes; en las pantallas del personal se suma tema-personal.scss) y public/modo-inicial.js también bloquea el pintado para evitar el destello del modo oscuro (FCP de la portada 1.7 → 1.9 s).

Objetivo: volver a la línea base de rendimiento (o lo más cerca posible) SIN perder nada de lo que la 013 logró: accesibilidad 100 en claro y oscuro, sin destello al cargar (el E2E lo exige), sin desplazamientos del diseño (CLS), misma CSP, mismo aspecto visual (capturas comparables), mismas rutas, sesión, roles, API y backend. Solo cambia la capa de estilos y de carga del portal (apps/web). Respeta la constitución v1.0.0 (toda tarea con prueba, PR con los checks en verde).

## Qué debe cumplir (especificación)

1. Rendimiento de Lighthouse móvil (360×740, mediana de 3 corridas, compose aislado, mismo método que docs/08-sprint-2/evidencias/diseno-013/despues.md): portada ≥ 97, asistente ≥ 98, consulta ≥ 98, ingresar ≥ 99, bandeja ≥ 98, tablero ≥ 98, en claro y en oscuro. Si alguna pantalla no llega, se documenta con honestidad cuánto se recuperó y por qué no más.
2. Accesibilidad 100 en todas esas pantallas, en claro y en oscuro, y con el chat abierto (Lighthouse del chat en e2e.yml sigue en 1).
3. Sin destello: con una elección de modo contraria al dispositivo, el primer cuadro sale ya en el modo elegido (la prueba E2E existente sigue en verde).
4. CLS ≤ 0.02 en todas las pantallas medidas; sin cambios visibles en las capturas de antes (docs/08-sprint-2/evidencias/diseno-013/despues/) más allá de diferencias de píxeles irrelevantes.
5. La CSP no cambia (ningún estilo ni script en línea nuevo).

## Cómo construirlo (guía para el plan)

- Medir primero la línea base actual con el mismo método y guardar el resultado (evidencias/rendimiento-015/antes.md).
- Ideas a evaluar, midiendo cada una por separado y quedándose solo con lo que mejora: recortar del Sass de CoreUI los módulos y utilidades que no se usan (revisar _puente.scss, _utilidades.scss, tema.scss y tema-personal.scss); dividir el CSS en crítico (lo que necesita el primer pintado de la portada) y diferido para el área del personal, cargado solo en sus rutas; que modo-inicial.js sea mínimo (unas pocas líneas, sin dependencias) y lo más temprano posible en el head; precargar o insertar como archivo la fuente si aplica; revisar que el CSS se sirva comprimido y con caché larga; revisar el tamaño del JavaScript inicial por ruta (división de código del área del personal y del chat).
- No usar estilos en línea ni scripts en línea (la CSP no cambia).
- Pruebas: las de estilos existentes (tema.test.ts, contraste.test.ts) y del portal siguen en verde; E2E (incluido el destello) y el Lighthouse del chat en verde; agregar una prueba si se crea una lógica nueva de carga de estilos.
- Mi computadora tiene poca memoria: medir Lighthouse con el compose aislado como en la 013, una pantalla a la vez, y apagar lo que no se use.
- Al terminar: evidencias/rendimiento-015/despues.md con la tabla antes y después (mismo formato que diseno-013), docs/08-sprint-2/README.md §10 actualizado (marcar resuelto o lo que quede del pendiente de rendimiento) y ADR-012 con una nota si cambió cómo se carga CoreUI.
