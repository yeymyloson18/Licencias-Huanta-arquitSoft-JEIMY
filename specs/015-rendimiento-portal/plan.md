# Plan de implementación: Recuperar el rendimiento del portal después del diseño con CoreUI

**Rama**: `015-rendimiento-portal` | **Fecha**: 2026-11-30 | **Especificación**: [spec.md](spec.md)

**Entrada**: especificación de `specs/015-rendimiento-portal/spec.md`, con la guía "Cómo construirlo"
de `docs/sdd/015-rendimiento-portal.md`.

## Resumen

La 013 bajó el rendimiento móvil del portal de 1 a 4 puntos. La accesibilidad sigue en 100 y no hay
destello. Las causas medidas:

- el CSS que bloquea el primer pintado (25.4 KB transferidos frente a 5.4 KB);
- el script `modo-inicial.js`, que también lo bloquea a propósito;
- un JavaScript inicial más grande (158.6 frente a 151.0 KB transferidos).

El contenido del portal lo pinta React, así que el primer pintado con contenido espera también al JS
principal. Ese paquete hoy incluye **todas** las pantallas del personal y el chat; solo el diseño
del área del personal se carga aparte.

**Enfoque**: medir primero (línea base de la 015) y evaluar cada idea **por separado** con el
mismo método de la 013, conservando solo lo que mejora sin romper la accesibilidad, el destello, la
CSP ni el aspecto. Ideas, en orden de impacto esperado (research.md):

1. **División del JS por ruta**: las pantallas del personal se cargan con su diseño, no en el
   paquete del portal público.
2. **El chat se carga al abrirlo**: el botón "Pregúntanos" sigue en la página; su diálogo y su
   lógica llegan al tocarlo.
3. **Recorte del CSS del portal público**: los módulos de CoreUI que solo usa el área del personal
   pasan a `tema-personal.scss`, y se quita lo que no usa nadie.
4. **Compresión**: nivel de gzip de nginx; la caché larga ya existe para `/assets/`.
5. **`modo-inicial.js`**: mínimo y primero en el `<head>`.

Sin estilos ni scripts en línea: la CSP no cambia.

## Contexto técnico

**Lenguaje y versión**: TypeScript 5 estricto (React 19 + Vite 6 en `apps/web`); Sass (Dart Sass
1.107.1) para los estilos; JavaScript clásico para `public/modo-inicial.js`.

**Dependencias principales**: las de la 013 (`@coreui/react` 5.13.1, `@coreui/coreui` 5.9.1,
`@coreui/icons-react` 2.3.0) y `react-router` 7. **No se agregan dependencias**: la división de
código usa `React.lazy`, que ya se usa para `DisenoPersonal`, y la comparación de capturas usa
`toHaveScreenshot` de Playwright 1.49.1, que ya está.

**Almacenamiento**: N/A (sin cambios de datos). Las medidas se guardan como Markdown en
`docs/08-sprint-2/evidencias/rendimiento-015/`.

**Pruebas**:

- Jest + Testing Library (portal): las 668 actuales en verde. Se agregan pruebas de la carga diferida
  por ruta y del chat.
- `tema.test.ts` y `contraste.test.ts` siguen en verde y se amplían si cambia el reparto de módulos
  Sass.
- Playwright (E2E):
  - `diseno.spec.ts`, incluido el caso sin destello y el de la CSP;
  - un caso nuevo de red: el portal público no pide los archivos del área del personal;
  - uno de cabeceras: compresión y caché;
  - una comparación de capturas con las de la 013.
- Lighthouse 12.2.1: `lighthouse-medida.mjs`, con un filtro de pantallas para medir una a la vez, y
  `lighthouse-chat.mjs` en los dos modos.

**Plataforma**: navegadores móviles y de escritorio. Se sirve con nginx en el compose y con Caddy
(HTTP/2, `encode zstd gzip`) en producción.

**Tipo de proyecto**: aplicación web (monorepo: `apps/api` sin cambios y `apps/web`).

**Metas de rendimiento** (SC-001): Lighthouse móvil 360×740, mediana de 3 corridas, en claro y en
oscuro:

| Pantalla | Meta |
| --- | --- |
| Portada | ≥ 97 |
| Asistente | ≥ 98 |
| Consulta | ≥ 98 |
| Ingresar | ≥ 99 |
| Bandeja | ≥ 98 |
| Tablero | ≥ 98 |

Además: accesibilidad 100, CLS ≤ 0.02 y menos de 25.4 KB de CSS transferido en el portal público.

**Restricciones**:

- la CSP no cambia (sin contenido en línea);
- el aspecto no cambia (capturas con menos del 1 % de píxeles distintos);
- sin destello;
- rutas, sesión, roles, API y backend sin cambios;
- la computadora tiene poca memoria: se mide una pantalla a la vez en el compose aislado y se apaga
  lo que no se usa.

**Escala**: 6 pantallas medidas × 2 modos; unas 30 pantallas en el portal (11 públicas o de ingreso y
el resto del personal).

## Verificación constitucional

*Puerta: antes de la investigación (fase 0) y de nuevo después del diseño (fase 1).*

| Principio o puerta | Cómo se cumple | Estado |
| --- | --- | --- |
| I. Monolito modular con Clean Architecture | Sin cambios en `apps/api`. En el portal solo cambian la carga de pantallas y los estilos. | ✅ |
| II. Contrato primero | Sin cambios en `openapi.yaml` ni en `clienteApi`. | ✅ N/A |
| III. Modelo de datos por módulo | Sin cambios de datos. | ✅ N/A |
| IV. TypeScript estricto | El código nuevo del portal en TS estricto; `modo-inicial.js` sigue en JS clásico (no pasa por Vite, research R-05). | ✅ |
| V. Toda tarea con su prueba | Cada cambio de carga lleva su prueba (Jest o E2E). Si un cambio se descarta, se revierte con su prueba. | ✅ |
| VI. Escenarios de calidad | **EQ-05** (usabilidad desde el celular, con Lighthouse): accesibilidad 100 en ambos modos y rendimiento hacia la línea base. **EQ-01** (rendimiento de las consultas) no empeora: el backend no cambia. | ✅ |
| VII. Datos personales | Sin cambios: no hay datos nuevos ni registros nuevos. Las medidas usan datos ficticios del compose aislado. | ✅ |
| VIII. Flujo Git | Rama `015-rendimiento-portal`, commits convencionales y PR con CI en verde. Sin push sin pedido. | ✅ |
| Puertas de CI | Compilación estricta, Jest, cobertura (API sin cambios), regla de dependencia y contrato: sin cambios que las afecten. | ✅ |

**Resultado**: pasa, sin violaciones que justificar. **Revisión después del diseño**: pasa igual.
El diseño no agrega dependencias, no cambia la CSP ni el backend, y cada cambio tiene su prueba.

## Estructura del proyecto

### Documentación (esta funcionalidad)

```text
specs/015-rendimiento-portal/
├── plan.md              # Este archivo
├── research.md          # Fase 0: decisiones R-01 a R-10
├── data-model.md        # Fase 1: medida, cambio evaluado y pantalla medida
├── quickstart.md        # Fase 1: cómo medir y validar
├── contracts/
│   └── carga-portal.md  # Qué descarga cada ruta, cabeceras y garantías que no cambian
├── checklists/
│   └── requirements.md
└── tasks.md             # Fase 2 (/speckit-tasks)
```

### Código fuente (raíz del repositorio)

```text
apps/web/
├── index.html                          # modo-inicial.js primero en el <head> (R-05)
├── nginx.conf                          # nivel de gzip (R-06); caché sin cambios
├── public/modo-inicial.js              # mínimo (R-05)
└── src/
    ├── Aplicacion.tsx                  # pantallas del personal con React.lazy (R-02)
    ├── componentes/orientacion/        # diálogo del chat cargado al abrirlo (R-03)
    └── estilos/
        ├── tema.scss                   # solo lo que usa el portal público (R-04)
        ├── tema-personal.scss          # lo que usa solo el área del personal (R-04)
        ├── _utilidades.scss, _puente.scss, _modo-oscuro.scss
        └── tema.test.ts                # comprueba el reparto (R-04)

tests/e2e/
├── apoyo/lighthouse-medida.mjs         # --pantallas para medir una a la vez (R-01)
├── rendimiento.spec.ts                 # red por ruta y cabeceras (R-02, R-06)
└── capturas.spec.ts                    # CAPTURAS=comparar contra las de la 013 (R-08)

docs/08-sprint-2/evidencias/rendimiento-015/
├── antes.md, despues.md                # medidas completas (FR-001, FR-013)
└── ideas.md                            # cada cambio evaluado, conservado o descartado (FR-002)
```

**Decisión de estructura**: monorepo existente; solo cambian `apps/web` y `tests/e2e`, más la
documentación. La API no se toca.

## Seguimiento de la complejidad

Sin violaciones de la constitución que justificar.
