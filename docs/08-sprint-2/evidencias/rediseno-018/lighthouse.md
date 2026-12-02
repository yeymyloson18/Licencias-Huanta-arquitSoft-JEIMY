# Lighthouse del rediseño del portal (018, T059, SC-001 y SC-002)

**Fecha**: 2026-12-02. **Herramienta**: Lighthouse 12.8.2 con `tests/e2e/apoyo/lighthouse-medida.mjs`
(flujos de puppeteer, Chrome instalado en la PC), modo móvil 360×740 con `deviceScaleFactor: 2`,
**mediana de 3 corridas** por pantalla y modo, una pantalla a la vez. **Sistema**: el compose de
desarrollo (`infra/docker-compose.yml`, proyecto `licencias-huanta`) reconstruido con el código de la
018 y el servicio de identificación en modo `tabla` (en `infra/.env` se comentó solo la línea
`IDENTIFICACION_MODO=demostracion` y al terminar se restauró idéntica, sin tocar nada más).

## Resultado

- **SC-001 (accesibilidad 100 en 7 pantallas, claro y oscuro)**: se cumple. 100 en las 7 pantallas
  y en los 2 modos, sin ninguna auditoría de accesibilidad fallida.
- **SC-002 (rendimiento de la portada ≥ 95, claro y oscuro, con la foto)**: se cumple. **96** en claro
  y en oscuro.
- **CSS público**: 19.7 KB transferidos (por debajo de la línea de la 015, 25.4 KB). El JS público
  transferido es de 116.9 KB.

## Lo que se corrigió en el camino (primera medición, mismo método)

| Medición | Hallazgo | Corrección |
| --- | --- | --- |
| Portada, claro | Rendimiento **94** (94, 93, 95; LCP 2.64 s): un celular de 360 px con pantalla doble necesita 720 px de foto y bajaba la de 960 (77 KB) | Foto de **720 px** (60 KB) en el `srcset` (`imagenes-018.sh`): **96** (LCP 2.46 s) |
| Bandeja, claro y oscuro | Accesibilidad **96**: la página activa de la paginación tenía texto `#dfeeef` sobre `#0b7a83`, **4.26:1** | La página activa con las fichas de la paleta (5.09:1 en claro y 8.05:1 en oscuro), en `tema-personal.scss` y en `contraste.test.ts`: **100** |
| Páginas públicas | `label-content-name-mismatch` (sin puntaje): el texto visible de la marca era "…deHuanta", sin espacio | Un espacio entre "Municipalidad Provincial de" y "Huanta": sin hallazgos |

## Comparación con la 015 (antes de la 018)

Mismo script y método; la 015 midió en el compose aislado de medición
(`docs/08-sprint-2/evidencias/rendimiento-015/despues.md`) y la 018 en el de desarrollo.

| Pantalla | 015 (después) | 018 |
| --- | --- | --- |
| Portada | 98 | 96 (la foto de la plaza; meta de la 018: ≥ 95) |
| Consulta | 99 | 98 |
| Ingresar | 99 | 98 |
| Bandeja | 97 | 96 |
| Tablero | 96 | 96 |

El detalle de licencia y la identidad no se medían antes de la 018: dan 98.

## Medición final, tal como salió

| Pantalla | Modo | Rendimiento (mediana) | Corridas | Accesibilidad (mediana) | Auditorías de accesibilidad fallidas |
| --- | --- | --- | --- | --- | --- |
| Portada | claro | 96 | 96, 95, 96 | 100 | — |
| Detalle de licencia | claro | 98 | 98, 98, 98 | 100 | — |
| Identidad | claro | 98 | 98, 98, 98 | 100 | — |
| Consulta | claro | 98 | 98, 98, 98 | 100 | — |
| Ingresar | claro | 98 | 98, 98, 98 | 100 | — |
| Bandeja (EVALUADOR) | claro | 96 | 95, 96, 96 | 100 | — |
| Tablero (JEFATURA) | claro | 96 | 95, 96, 96 | 100 | — |
| Portada | oscuro | 96 | 96, 96, 96 | 100 | — |
| Detalle de licencia | oscuro | 98 | 99, 98, 98 | 100 | — |
| Identidad | oscuro | 98 | 98, 98, 98 | 100 | — |
| Consulta | oscuro | 98 | 98, 98, 98 | 100 | — |
| Ingresar | oscuro | 98 | 98, 98, 98 | 100 | — |
| Bandeja (EVALUADOR) | oscuro | 96 | 95, 96, 96 | 100 | — |
| Tablero (JEFATURA) | oscuro | 96 | 96, 96, 96 | 100 | — |

El chat abierto se mide en modo snapshot: Lighthouse no da rendimiento en ese modo.

## Métricas de carga (mediana de las corridas)

| Pantalla | Modo | CLS | FCP | LCP |
| --- | --- | --- | --- | --- |
| Portada | claro | 0.000 | 1.72 s | 2.47 s |
| Detalle de licencia | claro | 0.000 | 1.70 s | 2.01 s |
| Identidad | claro | 0.004 | 1.70 s | 1.99 s |
| Consulta | claro | 0.000 | 1.72 s | 2.00 s |
| Ingresar | claro | 0.000 | 1.70 s | 1.99 s |
| Bandeja (EVALUADOR) | claro | 0.000 | 2.13 s | 2.43 s |
| Tablero (JEFATURA) | claro | 0.000 | 2.11 s | 2.41 s |
| Portada | oscuro | 0.000 | 1.71 s | 2.47 s |
| Detalle de licencia | oscuro | 0.000 | 1.68 s | 1.98 s |
| Identidad | oscuro | 0.004 | 1.81 s | 2.01 s |
| Consulta | oscuro | 0.000 | 1.80 s | 2.11 s |
| Ingresar | oscuro | 0.000 | 1.80 s | 2.11 s |
| Bandeja (EVALUADOR) | oscuro | 0.000 | 2.13 s | 2.43 s |
| Tablero (JEFATURA) | oscuro | 0.000 | 2.11 s | 2.41 s |

## Peso descargado (primera corrida de cada pantalla, con la caché vacía)

| Pantalla | Modo | CSS transferido | CSS sin comprimir | JS transferido | JS sin comprimir |
| --- | --- | --- | --- | --- | --- |
| Portada | claro | 19.7 KB | 118.6 KB | 117.0 KB | 375.6 KB |
| Detalle de licencia | claro | 19.7 KB | 118.6 KB | 117.0 KB | 375.6 KB |
| Identidad | claro | 19.7 KB | 118.6 KB | 117.0 KB | 375.6 KB |
| Consulta | claro | 19.7 KB | 118.6 KB | 117.0 KB | 375.6 KB |
| Ingresar | claro | 19.7 KB | 118.6 KB | 117.0 KB | 375.6 KB |
| Bandeja (EVALUADOR) | claro | 27.5 KB | 161.3 KB | 140.5 KB | 431.2 KB |
| Tablero (JEFATURA) | claro | 27.5 KB | 161.3 KB | 146.0 KB | 442.5 KB |
| Portada | oscuro | 19.7 KB | 118.6 KB | 117.0 KB | 375.6 KB |
| Detalle de licencia | oscuro | 19.7 KB | 118.6 KB | 117.0 KB | 375.6 KB |
| Identidad | oscuro | 19.7 KB | 118.6 KB | 117.0 KB | 375.6 KB |
| Consulta | oscuro | 19.7 KB | 118.6 KB | 117.0 KB | 375.6 KB |
| Ingresar | oscuro | 19.7 KB | 118.6 KB | 117.0 KB | 375.6 KB |
| Bandeja (EVALUADOR) | oscuro | 27.5 KB | 161.3 KB | 140.5 KB | 431.2 KB |
| Tablero (JEFATURA) | oscuro | 27.5 KB | 161.3 KB | 146.0 KB | 442.5 KB |
