# Después: rendimiento del portal recuperado (015)

Medida **final**, con todas las ideas conservadas (ver [`ideas.md`](ideas.md)), con el mismo método
que [`antes.md`](antes.md) y que `diseno-013/despues.md`:

- Lighthouse 12.2.1 en modo móvil 360×740, con red simulada;
- mediana de 3 corridas por pantalla, caché vacía en cada navegación;
- compose aislado `licencias-medida`, recreado desde cero y solo con los usuarios de demostración
  sembrados, sin el proveedor de IA;
- los otros composes, detenidos;
- el modo oscuro emula la preferencia del dispositivo, sin elección guardada.

Resultados **tal como salieron**.

## Antes y después, pantalla por pantalla

| Pantalla | Meta (línea base de la 013) | 013, medida 4 (claro / oscuro) | 015 antes (claro / oscuro) | 015 después (claro / oscuro) | ¿Cumple? |
| --- | --- | --- | --- | --- | --- |
| Portada | ≥ 97 | 95 / 94 | 97 / 97 | **98 / 98** | Sí |
| Asistente | ≥ 98 | 98 / 97 | 98 / 97 | **98 / 99** | Sí |
| Consulta | ≥ 98 | 98 / 98 | 98 / 97 | **99 / 99** | Sí |
| Ingresar | ≥ 99 | 98 / 97 | 98 / 98 | **99 / 99** | Sí |
| Bandeja (EVALUADOR) | ≥ 98 | 95 / 94 | 95 / 95 | **97 / 97** | **No (falta 1)** |
| Tablero (JEFATURA) | ≥ 98 | 94 / 94 | 95 / 94 | **96 / 96** | **No (falta 2)** |
| Chat abierto (snapshot) | accesibilidad 1 | 1 / 1 | 1 / 1 | **1 / 1** | Sí |

- **Accesibilidad**: 100 en las 6 pantallas, en claro y en oscuro.
- **La medida 4 de la 013 y el "antes" de la 015 son la misma compilación**: la diferencia entre
  ellas es variación entre medidas. La comparación de la 015 se hace contra su "antes".
- **Portada en claro**: Lighthouse dio puntaje en 2 de las 3 corridas.

## Criterios de éxito

| Criterio | Meta | Resultado |
| --- | --- | --- |
| SC-001 | Rendimiento por pantalla (tabla de arriba) | **Se cumple en 4 de 6**: portada, asistente, consulta e ingresar, en los dos modos. **No se cumple** en la bandeja (97, falta 1) ni en el tablero (96, faltan 2). Se recuperaron 2 puntos en las dos frente al "antes" de la 015. |
| SC-002 | Accesibilidad 100 y chat abierto en 1 | **Se cumple**. |
| SC-003 | Sin destello con elección contraria al dispositivo | **Se cumple**: `diseno.spec.ts` (d) en verde en los 4 casos (fase 5). |
| SC-004 | CLS ≤ 0.02 en todas las pantallas | **Se cumple**: 0.000 en las 6, en los dos modos (antes, 0.008 en el tablero). |
| SC-005 | Capturas sin cambios visibles | **Se cumple**: 18 de 24 con menos del 1 % de píxeles distintos. Las 6 restantes (bandeja y panel) difieren por los datos que crea el E2E; revisadas a ojo (`ideas.md`, fase 5). |
| SC-006 | Misma CSP, sin contenido en línea nuevo | **Se cumple**: `rendimiento.spec.ts` R3 (cabeceras) y R4 (HTML), y cero violaciones en el E2E. |
| SC-007 | Menos CSS público que 25.4 KB y nada del área del personal | **Se cumple**: **16.7 KB** transferidos; R1 en verde (ni código ni estilos del personal en las públicas). |

## Por qué la bandeja y el tablero no llegan a 98

- **Una descarga más antes del primer contenido**: las pantallas del personal piden en serie el
  paquete principal, el módulo del área (`DisenoPersonal`, con su CSS) y el de la pantalla. Su FCP es
  de 2.10 a 2.14 s, frente a 1.66 a 1.72 s en las públicas.
- **Pedir la pantalla a la vez que el diseño empeoró** (idea 6, descartada): el tablero bajó 1 punto
  y el LCP subió.
- **Meter el área del personal en el paquete principal** quitaría esa descarga, pero el portal
  público volvería a llevar el código y los estilos del personal (contra FR-003 y SC-007). Se
  prefirió el portal público, que usa la mayoría de la gente.
- **El CSS del área ya es solo lo que usa** (ideas 3 y 7): 6.61 KB gzip. El JS del área y de las
  pantallas no se recortó más.

**Queda como pendiente**: buscar otra forma de quitar esa descarga en serie sin cargar el portal
público. Por ejemplo, partir el módulo del área en una parte mínima para el primer pintado y el resto
después.

## Qué cambió (ideas conservadas)

| Idea | Efecto principal |
| --- | --- |
| 1. Pantallas del personal fuera del paquete público | JS principal de 133.15 a 101.45 KB gzip |
| 3. CSS público solo con lo que usa | CSS público de 19.76 a 16.33 KB gzip |
| 4. Compresión de nginx (nivel 6) y un solo `Cache-Control` | La mayor mejora medida: portada 99, bandeja 97 |
| 5. `modo-inicial.js` mínimo y temprano | De 992 a 294 bytes, sin efecto medible propio |
| 7. Sin el módulo `nav` en el CSS del área | CSS del área de 7.50 a 6.61 KB gzip |

Descartadas, con su medida en `ideas.md`: la 2 (el chat al abrirlo) y la 6 (pantalla y diseño a la
vez).

## Compilación (`npm run build -w apps/web`)

| Archivo | Antes (015, T002) | Después |
| --- | --- | --- |
| CSS del portal (`index-*.css`) | 124.98 KB (19.76 KB gzip) | 103.65 KB (16.33 KB gzip) |
| JS del portal (`index-*.js`) | 470.48 KB (133.15 KB gzip) | 330.83 KB (101.45 KB gzip) |
| CSS del área del personal | 38.08 KB (6.11 KB gzip) | 40.60 KB (6.61 KB gzip), ahora con tablas y paginación |
| JS del área del personal | 46.78 KB (15.62 KB gzip) | 46.82 KB (15.63 KB gzip), más un archivo por pantalla |

## Medida completa (2026-11-30 16:28 UTC)

Fecha: 2026-11-30 16:28 UTC. Sistema: http://localhost:8090 (compose
aislado `licencias-medida`, sin el proveedor de IA). Lighthouse en modo móvil 360×740,
`deviceScaleFactor: 2`, con la mediana de 3 corridas por pantalla. Resultados tal
como salieron.

| Pantalla | Modo | Rendimiento (mediana) | Corridas | Accesibilidad (mediana) | Auditorías de accesibilidad fallidas |
| --- | --- | --- | --- | --- | --- |
| Portada | claro | 98 | 98, 98, — | 100 | — |
| Asistente | claro | 98 | 98, 98, 98 | 100 | — |
| Consulta | claro | 99 | 99, 99, 99 | 100 | — |
| Ingresar | claro | 99 | 99, 99, 99 | 100 | — |
| Chat abierto (snapshot) | claro | — | —, —, — | 100 | — |
| Bandeja (EVALUADOR) | claro | 97 | 97, 97, 96 | 100 | — |
| Tablero (JEFATURA) | claro | 96 | 96, 96, 96 | 100 | — |
| Portada | oscuro | 98 | 98, 98, 99 | 100 | — |
| Asistente | oscuro | 99 | 99, 99, 99 | 100 | — |
| Consulta | oscuro | 99 | 99, 99, 99 | 100 | — |
| Ingresar | oscuro | 99 | 99, 99, 99 | 100 | — |
| Chat abierto (snapshot) | oscuro | — | —, —, — | 100 | — |
| Bandeja (EVALUADOR) | oscuro | 97 | 96, 97, 97 | 100 | — |
| Tablero (JEFATURA) | oscuro | 96 | 96, 96, 97 | 100 | — |

El chat abierto se mide en modo snapshot: Lighthouse no da rendimiento en ese modo.

### Métricas de carga (mediana de las corridas)

| Pantalla | Modo | CLS | FCP | LCP |
| --- | --- | --- | --- | --- |
| Portada | claro | 0.000 | 1.72 s | 2.02 s |
| Asistente | claro | 0.000 | 1.70 s | 2.00 s |
| Consulta | claro | 0.000 | 1.70 s | 1.85 s |
| Ingresar | claro | 0.000 | 1.67 s | 1.82 s |
| Bandeja (EVALUADOR) | claro | 0.000 | 2.11 s | 2.26 s |
| Tablero (JEFATURA) | claro | 0.000 | 2.14 s | 2.31 s |
| Portada | oscuro | 0.000 | 1.72 s | 2.02 s |
| Asistente | oscuro | 0.000 | 1.66 s | 1.96 s |
| Consulta | oscuro | 0.000 | 1.66 s | 1.81 s |
| Ingresar | oscuro | 0.000 | 1.66 s | 1.81 s |
| Bandeja (EVALUADOR) | oscuro | 0.000 | 2.10 s | 2.25 s |
| Tablero (JEFATURA) | oscuro | 0.000 | 2.12 s | 2.27 s |

### Peso descargado (primera corrida de cada pantalla, con la caché vacía)

| Pantalla | Modo | CSS transferido | CSS sin comprimir | JS transferido | JS sin comprimir |
| --- | --- | --- | --- | --- | --- |
| Portada | claro | 16.7 KB | 101.2 KB | 111.2 KB | 358.1 KB |
| Asistente | claro | 16.7 KB | 101.2 KB | 111.2 KB | 358.1 KB |
| Consulta | claro | 16.7 KB | 101.2 KB | 111.2 KB | 358.1 KB |
| Ingresar | claro | 16.7 KB | 101.2 KB | 111.2 KB | 358.1 KB |
| Bandeja (EVALUADOR) | claro | 24.0 KB | 140.9 KB | 132.3 KB | 409.7 KB |
| Tablero (JEFATURA) | claro | 24.0 KB | 140.9 KB | 137.8 KB | 420.9 KB |
| Portada | oscuro | 16.7 KB | 101.2 KB | 111.2 KB | 358.1 KB |
| Asistente | oscuro | 16.7 KB | 101.2 KB | 111.2 KB | 358.1 KB |
| Consulta | oscuro | 16.7 KB | 101.2 KB | 111.2 KB | 358.1 KB |
| Ingresar | oscuro | 16.7 KB | 101.2 KB | 111.2 KB | 358.1 KB |
| Bandeja (EVALUADOR) | oscuro | 24.0 KB | 140.9 KB | 132.3 KB | 409.7 KB |
| Tablero (JEFATURA) | oscuro | 24.0 KB | 140.9 KB | 137.8 KB | 420.9 KB |
