# Plan de implementación: Rediseño visual del portal con la identidad de Huanta

**Rama**: `018-rediseno-portal` | **Fecha**: 2026-12-01 | **Especificación**: [spec.md](spec.md)

**Entrada**: especificación de `specs/018-rediseno-portal/spec.md` (clarificada: P1 A y P2 A), con
`docs/sdd/018-rediseno-portal.md` y la maqueta aprobada `docs/sdd/018-recursos/maqueta-018.html`.

## Resumen

La maqueta aprobada se aplica en todo el portal (público y del personal), en claro y en oscuro:

- la cabecera con el escudo y "HUANTA";
- la portada con la foto de la plaza y "Elige tu licencia";
- el detalle de la licencia con recuadros;
- la presentación con un indicador de 5 pasos, el tipo de persona en tarjetas y el código en casillas;
- la consulta como línea de tiempo;
- el ingreso del personal;
- el área del personal con iniciales, contadores y semáforo;
- el pie nuevo.

**Enfoque técnico** (research.md):

- **Paleta**: la esmeralda de la maqueta se define una sola vez en el tema de CoreUI 5
  (`_variables-municipalidad.scss` y `paleta.ts`) y reemplaza el azul de la 013. Lleva 3 ajustes
  mínimos para AA (botón principal, borde de las casillas y gris de lo pendiente) y un modo oscuro
  propuesto con cada contraste medido.
- **Imágenes**: se convierten a WebP con un contenedor temporal y se versionan con huella. La foto es
  un `<img>` con prioridad, bajo un velo suave del 35 %. Un recuadro oscuro semitransparente, con
  bordes redondeados, va solo detrás del título y el subtítulo. Su contraste AA está medido: 6.05
  en el peor caso (R-03).
- **Íconos**: trazos propios con `CIcon`, como en la 013.
- **Componentes nuevos**, cada uno con su prueba:
  - `IndicadorPasos`;
  - `CampoCodigo`: un solo campo dibujado como 6 casillas, accesible y compatible con las E2E;
  - `VenceCodigo`, `LineaTiempo`, `Semaforo` y `ContadoresBandeja`.
- **Funciones puras**: `etapasDe`, `semaforoDe`, `iniciales` y los textos fijos por licencia.
- **La solicitud** separa datos y documentos en dos pasos de la misma pantalla.
- **Sin cambios** en la API, el contrato, la base de datos, las rutas ni la CSP, y sin dependencias
  nuevas.

## Contexto técnico

**Lenguaje y versión**:
- TypeScript 5 estricto: React 19 y Vite 8 en `apps/web`.
- Sass (Dart Sass 1.107.1) para los estilos.
- Un script de shell para convertir las imágenes.

**Dependencias principales**:
- Las de la 013: `@coreui/react` 5.13.1, `@coreui/coreui` 5.9.1 y `@coreui/icons-react` 2.3.0.
- `react-router` 7.
- **No se agregan dependencias** (research R-20). La conversión de imágenes usa un contenedor
  temporal `alpine` con `imagemagick` y `libwebp-tools` (R-01).

**Almacenamiento**:
- No aplica: no hay datos nuevos.
- Las imágenes optimizadas se versionan en `apps/web/src/assets/018/`.
- La evidencia va en `docs/08-sprint-2/evidencias/rediseno-018/`.

**Pruebas**:
- **Jest y Testing Library** (portal):
  - las 734 actuales siguen en verde, ajustadas donde cambian textos o roles;
  - pruebas nuevas de los 7 componentes nuevos, de las 4 funciones puras y del tamaño de las
    imágenes;
  - `tema.test.ts` y `contraste.test.ts` se amplían con la paleta nueva;
  - una prueba nueva rechaza colores hexadecimales fuera del tema.
- **Playwright (E2E)**:
  - `recorridos.ts` agrega "Continuar" entre los datos y los documentos;
  - pruebas nuevas de desborde a 360 px y de recursos externos;
  - `capturas.spec.ts` con las pantallas nuevas.
- **Lighthouse 12.8.2**: `lighthouse-medida.mjs` con 2 pantallas más (`licencia` e `identidad`).
- **API**: sin cambios. Sus unitarias y su integración se corren al cierre contra PostgreSQL en 5433
  y Redis en 6380.

**Plataforma**:
- Navegadores móviles (desde 360 px) y de escritorio.
- Se sirve con nginx en el compose y con Caddy en producción; la CSP es la misma.

**Tipo de proyecto**: aplicación web (monorepo). Solo cambian `apps/web` y `tests/e2e`, más la
documentación.

**Metas de rendimiento**:

| Medida | Meta |
| --- | --- |
| Accesibilidad (Lighthouse, móvil 360×740) | 100 en claro y oscuro en 7 pantallas: portada, detalle de licencia, identidad, consulta, ingresar, bandeja y tablero |
| Rendimiento de la portada | 95 o más, mediana de 3 corridas, con la foto |
| Escudo | 20 KB o menos |
| Foto | 80 KB o menos por tamaño |
| Desplazamiento acumulado del diseño | 0.02 o menos (lo de la 015) |

**Restricciones**:
- sin cambios en la API, el contrato, los datos, las rutas, la sesión ni los roles (FR-002);
- CSP igual, sin estilos ni scripts en línea;
- sin recursos de otros orígenes;
- sin destello del modo oscuro;
- la PC tiene poca memoria: se mide una pantalla a la vez, como en la 015.

**Escala**:
- unas 30 pantallas del portal (11 públicas o de ingreso; el resto, del personal);
- 7 pantallas medidas en 2 modos;
- 9 licencias en el catálogo vigente.

## Verificación constitucional

*Puerta: antes de la investigación (fase 0) y de nuevo después del diseño (fase 1).*

| Principio o puerta | Cómo se cumple | Estado |
| --- | --- | --- |
| I. Monolito modular con Clean Architecture | Sin cambios en `apps/api`. El portal no tiene módulos de dominio; las reglas de presentación (etapas, semáforo, iniciales) son funciones puras del portal que solo leen datos de la API. | ✅ |
| II. Contrato primero | Sin cambios en `openapi.yaml` ni en el cliente generado. Los contadores usan `GET /expedientes` como está; `vencenAntesDe` sigue sin usarse (responde 422). | ✅ N/A |
| III. Modelo de datos por módulo | Sin cambios de datos ni migraciones. | ✅ N/A |
| IV. TypeScript estricto y lenguaje del dominio | Código nuevo en TS estricto, con nombres en español (`etapasDe`, `semaforoDe`, `CampoCodigo`, `LineaTiempo`). | ✅ |
| V. Toda tarea con su prueba | Cada componente y función nueva lleva su prueba en el mismo commit. Lo que cambia de texto actualiza su prueba. La cobertura de `dominio/` y `aplicacion/` de la API no cambia. | ✅ |
| VI. Escenarios de calidad | **EQ-05** (usabilidad desde el celular, Lighthouse): accesibilidad 100 en 7 pantallas y 2 modos, rendimiento de la portada de 95 o más y 360 px sin desborde. **EQ-01** (rendimiento) no empeora: el backend no cambia; los contadores agregan de 7 a 22 lecturas de la bandeja al abrirla (tope de 4 páginas de 50 por estado), solo para el personal (R-13). **EQ-04** (seguridad): la CSP no cambia y no hay recursos externos. | ✅ |
| VII. Datos personales | No hay datos nuevos. El código, el DNI y el número de expediente siguen en el cuerpo de las peticiones y en el estado de la página, nunca en la URL. Las iniciales salen del nombre del usuario en sesión, que ya se mostraba. Las capturas y mediciones usan datos ficticios. | ✅ |
| VIII. Flujo Git disciplinado | Rama `018-rediseno-portal`, commits convencionales, uno por fase o historia, y sin push hasta que la usuaria lo apruebe. | ✅ |
| Puertas de CI | Compilación estricta, Jest, cobertura (API sin cambios), regla de dependencia y contrato: nada las afecta. Las E2E y Lighthouse se corren en local, como en la 015 y la 016. | ✅ |

**Resultado**: pasa, sin violaciones que justificar.

**Revisión después del diseño**: pasa igual.
- El diseño no agrega dependencias ni toca la API, y cada componente tiene su contrato y su prueba.
- Los 3 ajustes de color frente a la maqueta (botón principal, borde de las casillas y gris de lo
  pendiente) no son violaciones: los exige la condición de AA de la propia descripción, y la usuaria
  los aceptó. El velo suave con el recuadro detrás del texto también lo eligió ella (R-03).

## Estructura del proyecto

### Documentación (esta funcionalidad)

```text
specs/018-rediseno-portal/
├── plan.md              # Este archivo
├── research.md          # Fase 0: decisiones R-01 a R-20
├── data-model.md        # Fase 1: modelos de vista (sin datos persistentes)
├── quickstart.md        # Fase 1: cómo validar
├── contracts/
│   ├── tema-018.md      # Paleta clara y oscura con cada contraste
│   └── portal-018.md    # Pantallas, componentes y garantías
├── checklists/
│   └── requirements.md
└── tasks.md             # Fase 2 (/speckit-tasks)
```

### Código fuente (raíz del repositorio)

```text
apps/web/
├── scripts/imagenes-018.sh               # conversión reproducible a WebP (R-01)
└── src/
    ├── assets/018/                       # escudo-huanta.webp, plaza-huanta-640/960.webp
    ├── estilos/
    │   ├── _variables-municipalidad.scss # paleta esmeralda (tema-018)
    │   ├── _modo-oscuro.scss, _puente.scss, global.css, tema-personal.scss
    │   ├── paleta.ts                     # la misma paleta para las pruebas de contraste
    │   ├── tema.test.ts, contraste.test.ts
    │   └── sin-colores-sueltos.test.ts   # nuevo: sin hexadecimales fuera del tema
    ├── componentes/
    │   ├── diseno/
    │   │   ├── DisenoPublico.tsx          # cabecera con escudo y pie nuevo
    │   │   ├── DisenoPersonal.tsx         # bloque del usuario con iniciales
    │   │   ├── iconos.ts                  # íconos nuevos (R-05)
    │   │   ├── pie.ts                     # textos del pie
    │   │   └── iniciales.ts               # nuevo
    │   ├── licencias-textos.ts            # nuevo: textos fijos por licencia (R-06)
    │   ├── TarjetaLicencia.tsx, FichaLicencia.tsx
    │   ├── IndicadorPasos.tsx             # nuevo
    │   ├── CampoCodigo.tsx, VenceCodigo.tsx   # nuevos
    │   ├── CamposIdentidad.tsx            # tipo de persona en tarjetas
    │   ├── FormularioSolicitud.tsx        # enPasos (R-10)
    │   ├── LineaTiempo.tsx, etapas.ts     # nuevos (R-12)
    │   ├── Semaforo.tsx, semaforo.ts      # nuevos (R-14)
    │   └── ContadoresBandeja.tsx          # nuevo (R-13)
    └── paginas/
        ├── Inicio.tsx, Licencia.tsx, Consulta.tsx, Ingresar.tsx
        ├── tramite/Identidad.tsx, Solicitud.tsx, Comprobante.tsx, Subsanar.tsx
        └── personal/*.tsx, admin/*.tsx    # estilo de tarjetas (FR-021)

tests/e2e/
├── apoyo/recorridos.ts                   # "Continuar" entre los datos y los documentos
├── apoyo/lighthouse-medida.mjs           # pantallas licencia e identidad
├── capturas.spec.ts                      # pantallas nuevas
└── rediseno.spec.ts                      # nuevo: desborde a 360 px y recursos externos

docs/
├── 01-analisis-de-sistema/07-decisiones-arquitectonicas.md  # ADR-013: identidad visual
└── 08-sprint-2/
    ├── README.md                         # sección de la 018 con capturas antes y después
    └── evidencias/rediseno-018/          # Lighthouse y capturas
```

**Decisión de estructura**: el monorepo existente. Solo cambian `apps/web` y `tests/e2e`, más la
documentación. La API, el contrato y el modelo de datos no se tocan, y `git diff` lo comprueba al
cierre (SC-007).

## Orden sugerido de fases (para /speckit-tasks)

1. **Preparación**: capturas de **antes**; conversión de imágenes; paleta, tema y pruebas de
   contraste; íconos.
2. **Base común**: cabecera, pie y diseño del personal. Toca todas las pantallas.
3. **Historia 1**, portada y tarjetas, **y 2**, detalle. Las dos son P1.
4. **Historia 3**: indicador, tipo de persona, `CampoCodigo`, `VenceCodigo` y los dos pasos de la
   solicitud (P1). Incluye los ajustes de las E2E.
5. **Historia 4**: línea de tiempo (P2).
6. **Historia 5**: ingreso del personal con `CampoCodigo` (P2).
7. **Historia 6**: menú, contadores, semáforo y estilo de tarjetas de cada rol (P2).
8. **Historia 7 y cierre**:
   - el ADR-013, el informe y la evidencia (P3);
   - Lighthouse, capturas de **después** y E2E completas;
   - la API en 5433 y 6380 y el `git diff` sin cambios en la API.

## Seguimiento de la complejidad

Sin violaciones de la constitución que justificar.
