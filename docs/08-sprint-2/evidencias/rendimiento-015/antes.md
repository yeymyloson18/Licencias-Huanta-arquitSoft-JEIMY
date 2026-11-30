# Antes: línea base de rendimiento de la 015

Medida **antes de cambiar código del portal** (FR-001, tasks T002), con el mismo método que
`diseno-013/despues.md`:

- Lighthouse 12.2.1 en modo móvil 360×740, con red simulada;
- mediana de 3 corridas por pantalla, caché vacía en cada navegación;
- compose aislado `licencias-medida`, recreado desde cero (`down -v` y `up --build`), sin el
  proveedor de IA;
- el modo oscuro emula la preferencia del dispositivo, sin elección guardada.

Para liberar memoria se detuvieron antes los composes de desarrollo (`licencias-huanta`) y `viejo`,
sin borrar datos. El medidor ahora anota además la mediana de CLS, FCP y LCP (T001). Resultados
**tal como salieron**.

## Resumen frente a las metas (SC-001)

| Pantalla | Meta (línea base de la 013) | Hoy, claro | Hoy, oscuro | Falta |
| --- | --- | --- | --- | --- |
| Portada | ≥ 97 | 97 | 97 | — |
| Asistente | ≥ 98 | 98 | 97 | 1 en oscuro |
| Consulta | ≥ 98 | 98 | 97 | 1 en oscuro |
| Ingresar | ≥ 99 | 98 | 98 | 1 en los dos |
| Bandeja | ≥ 98 | 95 | 95 | 3 en los dos |
| Tablero | ≥ 98 | 95 | 94 | 3 y 4 |

- **Accesibilidad**: 100 en todas las pantallas y en el chat abierto, en los dos modos.
- **CLS**: 0 en todas, salvo el tablero (0.008); todas cumplen la meta de 0.02 o menos.

### Diferencia con la última medida de la 013

La medida 4 de la 013 (2026-11-25) dio la portada en 95/94, la bandeja en 95/94 y el tablero en
94/94. Esta medida usa **la misma compilación** (`index-MWffeliF.js` e `index-BhceVUUV.css`), así que
la diferencia (la portada sube 2 y 3 puntos) es **variación entre medidas**, no un cambio de código.

Cambió el estado de la máquina: esta vez se detuvieron los otros composes antes de medir. Por eso
la comparación de la 015 se hace contra **esta** medida, tomada en las mismas condiciones que las que
vienen.

## Compilación (`npm run build -w apps/web`)

| Archivo | Sin comprimir | Gzip |
| --- | --- | --- |
| CSS del portal (`index-*.css`) | 124.98 KB | 19.76 KB |
| JS del portal (`index-*.js`) | 470.48 KB | 133.15 KB |
| CSS del área del personal (`DisenoPersonal-*.css`) | 38.08 KB | 6.11 KB |
| JS del área del personal (`DisenoPersonal-*.js`) | 46.78 KB | 15.62 KB |

## Medida completa (2026-11-30 14:49 UTC)

Fecha: 2026-11-30 14:49 UTC. Sistema: http://localhost:8090 (compose
aislado `licencias-medida`, sin el proveedor de IA). Lighthouse en modo móvil 360×740,
`deviceScaleFactor: 2`, con la mediana de 3 corridas por pantalla. Resultados tal
como salieron.

| Pantalla | Modo | Rendimiento (mediana) | Corridas | Accesibilidad (mediana) | Auditorías de accesibilidad fallidas |
| --- | --- | --- | --- | --- | --- |
| Portada | claro | 97 | 97, 96, 97 | 100 | — |
| Asistente | claro | 98 | 98, 97, 98 | 100 | — |
| Consulta | claro | 98 | 98, 98, 98 | 100 | — |
| Ingresar | claro | 98 | 98, 97, 98 | 100 | — |
| Chat abierto (snapshot) | claro | — | —, —, — | 100 | — |
| Bandeja (EVALUADOR) | claro | 95 | 95, 95, 95 | 100 | — |
| Tablero (JEFATURA) | claro | 95 | 95, 94, 95 | 100 | — |
| Portada | oscuro | 97 | 97, 97, 97 | 100 | — |
| Asistente | oscuro | 97 | 97, 97, 97 | 100 | — |
| Consulta | oscuro | 97 | 97, 97, 97 | 100 | — |
| Ingresar | oscuro | 98 | 97, 98, 98 | 100 | — |
| Chat abierto (snapshot) | oscuro | — | —, —, — | 100 | — |
| Bandeja (EVALUADOR) | oscuro | 95 | 95, 95, 95 | 100 | — |
| Tablero (JEFATURA) | oscuro | 94 | 94, 94, 94 | 100 | — |

El chat abierto se mide en modo snapshot: Lighthouse no da rendimiento en ese modo.

### Métricas de carga (mediana de las corridas)

| Pantalla | Modo | CLS | FCP | LCP |
| --- | --- | --- | --- | --- |
| Portada | claro | 0.000 | 1.87 s | 2.17 s |
| Asistente | claro | 0.000 | 1.85 s | 2.15 s |
| Consulta | claro | 0.000 | 1.85 s | 1.99 s |
| Ingresar | claro | 0.000 | 1.86 s | 1.99 s |
| Bandeja (EVALUADOR) | claro | 0.000 | 2.32 s | 2.47 s |
| Tablero (JEFATURA) | claro | 0.008 | 2.33 s | 2.53 s |
| Portada | oscuro | 0.000 | 1.86 s | 2.16 s |
| Asistente | oscuro | 0.000 | 1.95 s | 2.11 s |
| Consulta | oscuro | 0.000 | 1.95 s | 2.11 s |
| Ingresar | oscuro | 0.000 | 1.80 s | 2.11 s |
| Bandeja (EVALUADOR) | oscuro | 0.000 | 2.31 s | 2.46 s |
| Tablero (JEFATURA) | oscuro | 0.008 | 2.34 s | 2.56 s |

### Peso descargado (primera corrida de cada pantalla, con la caché vacía)

| Pantalla | Modo | CSS transferido | CSS sin comprimir | JS transferido | JS sin comprimir |
| --- | --- | --- | --- | --- | --- |
| Portada | claro | 25.4 KB | 122.1 KB | 158.6 KB | 460.4 KB |
| Asistente | claro | 25.4 KB | 122.1 KB | 158.6 KB | 460.4 KB |
| Consulta | claro | 25.4 KB | 122.1 KB | 158.6 KB | 460.4 KB |
| Ingresar | claro | 25.4 KB | 122.1 KB | 158.6 KB | 460.4 KB |
| Bandeja (EVALUADOR) | claro | 34.0 KB | 159.2 KB | 176.7 KB | 506.1 KB |
| Tablero (JEFATURA) | claro | 34.0 KB | 159.2 KB | 176.7 KB | 506.1 KB |
| Portada | oscuro | 25.4 KB | 122.1 KB | 158.6 KB | 460.4 KB |
| Asistente | oscuro | 25.4 KB | 122.1 KB | 158.6 KB | 460.4 KB |
| Consulta | oscuro | 25.4 KB | 122.1 KB | 158.6 KB | 460.4 KB |
| Ingresar | oscuro | 25.4 KB | 122.1 KB | 158.6 KB | 460.4 KB |
| Bandeja (EVALUADOR) | oscuro | 34.0 KB | 159.2 KB | 176.7 KB | 506.1 KB |
| Tablero (JEFATURA) | oscuro | 34.0 KB | 159.2 KB | 176.7 KB | 506.1 KB |
