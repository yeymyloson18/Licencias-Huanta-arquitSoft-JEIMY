# Tareas: Rediseño visual del portal con la identidad de Huanta (018)

**Entrada**: los documentos de diseño de `specs/018-rediseno-portal/`:
- plan.md y spec.md, clarificada con P1: A y P2: A;
- research.md, con las decisiones R-01 a R-20; R-03 es la que eligió la usuaria (velo suave y
  recuadro);
- data-model.md, contracts/tema-018.md, contracts/portal-018.md y quickstart.md.

**Pruebas**: incluidas, porque el principio V de la constitución lo exige y la descripción pide
pruebas de cada componente nuevo. En cada historia, la prueba se escribe primero y debe fallar antes
de implementar.

**Reglas fijas de la usuaria**:
- un commit por fase o historia, sin push hasta que ella lo apruebe;
- la maqueta manda en colores, orden y textos, con los ajustes de AA que ella aceptó (botón principal
  `#0b7a83`, borde de las casillas `#4a8fac` y gris de lo pendiente `#6b8a8f`), y en la portada el
  velo del 35 % con el recuadro del 65 % detrás del título y el subtítulo;
- la API, el contrato, la base de datos, las direcciones de las pantallas y la CSP no cambian;
- nunca se muestra ni se usa la clave de `infra/.env`. Antes de las E2E y de Lighthouse, si tiene
  `IDENTIFICACION_MODO=demostracion`, se comenta solo esa línea, se reconstruye la API en modo
  `tabla` y al terminar se restaura el archivo idéntico;
- la integración de la API, si se corre, va contra PostgreSQL temporal en 5433 y Redis temporal en
  6380.

## Formato: `[ID] [P?] [Historia] Descripción`

- **[P]**: se puede hacer en paralelo (otros archivos y sin depender de tareas pendientes).
- **[US1] a [US7]**: la historia de usuario de spec.md.
- Las rutas son desde la raíz del repositorio.
- Las pruebas del portal van junto a cada componente (`*.test.ts` o `*.test.tsx`, con Jest y Testing
  Library); las E2E, en `tests/e2e/` (Playwright).

---

## Fase 1: Preparación (antes de cambiar el aspecto)

**Propósito**: la evidencia del "antes", las imágenes optimizadas, la paleta única y los íconos. Todo
lo demás depende de esto.

- [X] T001 Tomar las capturas de **antes** con el portal actual, sin ningún cambio de estilo todavía.
  - **Pantallas nuevas en `tests/e2e/capturas.spec.ts`**: `licencia` (`/licencias/LIC-09`),
    `identidad` (`/tramite/identidad?licencia=LIC-09`), `codigo` (la identidad después de "Enviar
    código", con `40000003`, `2021-03-20` y un celular nuevo) y `consulta-resultado` (la consulta de
    un expediente presentado).
  - **Cómo correrlas**: contra el compose de desarrollo en modo `tabla` (con la regla de
    `infra/.env`), con `CAPTURAS=antes`, en celular y escritorio y en claro y oscuro (hay que permitir
    los dos modos en la etapa `antes`).
  - **Dónde quedan**: en `docs/08-sprint-2/evidencias/rediseno-018/antes/`.
- [X] T002 Crear `apps/web/scripts/imagenes-018.sh` (research R-01). En un contenedor temporal
  `alpine` con `imagemagick` y `libwebp-tools`, lee `docs/sdd/018-recursos/` y escribe en
  `apps/web/src/assets/018/`:
  - **`escudo-huanta.webp`**:
    - 128 px de alto (el doble de los 64 px que ocupa en la cabecera; pedido de la usuaria);
    - fondo blanco transparente **solo** donde toca los bordes: relleno desde las 4 esquinas con
      tolerancia del 4 %;
    - calidad para quedar en **20 KB o menos**.
  - **`plaza-huanta-640.webp` y `plaza-huanta-960.webp`**: 640 y 960 de ancho, **80 KB o menos**
    cada una.

  Correrlo, versionar las 3 salidas y revisar el escudo a mano sobre `#E2F4EF` y sobre `#10302b`. Si
  el contorno queda mal, anotarlo en el script y usar la insignia blanca redonda (R-01) en T013.
- [X] T003 [P] Prueba de las imágenes en `apps/web/src/assets/018/imagenes.test.ts`:
  - existen los 3 archivos;
  - pesan como máximo 20 KB (escudo) y 80 KB (cada foto), leyendo su tamaño con `fs`;
  - los originales de `docs/sdd/018-recursos/` no se importan en ningún archivo de `apps/web/src`
    (búsqueda en el código).
- [X] T004 Escribir la paleta de contracts/tema-018.md en
  `apps/web/src/estilos/_variables-municipalidad.scss` y en `apps/web/src/estilos/paleta.ts`:
  - **Fichas de claro y oscuro**: cada ficha con su valor exacto, como variables propias `--hu-*` y
    como primario y colores base del tema de CoreUI.
  - **Fichas de la portada**: el velo `rgb(10, 62, 54)` al 35 % y el recuadro del mismo color al
    65 %.
  - **Lo que se reemplaza**: el azul `#0b5394` y sus derivados.
  - **Dónde se aplica el oscuro**: en `apps/web/src/estilos/_modo-oscuro.scss`, bajo
    `[data-coreui-theme=dark]`.
  - **Puente**: ajustar `_puente.scss`, `_configuracion.scss`, `tema-personal.scss` y `global.css`
    para que tomen las variables y no tengan hexadecimales propios.
- [X] T005 Ampliar `apps/web/src/estilos/contraste.test.ts` con todas las parejas de
  contracts/tema-018.md, en claro y en oscuro. Se agregan:
  - **el compuesto del peor caso de la portada**: texto blanco sobre (blanco, luego el velo del 35 % y
    luego el recuadro del 65 %), con un mínimo de 4.5. Hoy da 6.05;
  - **una prueba de que solo el velo no alcanza** (1.99), que documenta por qué el texto va dentro del
    recuadro;
  - **los 3 ajustes aceptados**:

    | Pareja | Mínimo | Hoy |
    | --- | --- | --- |
    | Blanco sobre `#0b7a83` | 4.5 | 5.09 |
    | `#4a8fac` sobre blanco | 3 | 3.61 |
    | `#6b8a8f` sobre blanco | 3 | 3.71 |

  Actualizar `apps/web/src/estilos/tema.test.ts` para que compare `paleta.ts` con el CSS compilado.
- [X] T006 [P] Prueba nueva `apps/web/src/estilos/sin-colores-sueltos.test.ts`: ningún `.scss`,
  `.css` ni `.tsx` de `apps/web/src`, fuera de `_variables-municipalidad.scss` y `paleta.ts`, contiene
  un hexadecimal de color (`#rgb` o `#rrggbb`). Se exceptúan las pruebas.
- [X] T007 [P] Agregar a `apps/web/src/componentes/diseno/iconos.ts` los íconos de research R-05.
  - **Lista**: `iconoTienda`, `iconoEdificio`, `iconoAyuda`, `iconoLupa`, `iconoLista`,
    `iconoMarcaCirculo`, `iconoInfo`, `iconoFlechaDerecha`, `iconoFlechaIzquierda`, `iconoEnviar`,
    `iconoReloj`, `iconoMarca`, `iconoEscudoCandado`, `iconoOjo`, `iconoBandeja`, `iconoCampana`,
    `iconoPersonaCirculo`, `iconoSalir`, `iconoAlerta`, `iconoEntradaDocumentos`, `iconoCaja`,
    `iconoPortapapeles`, `iconoBarras`, `iconoEngranaje`, `iconoPersonas`, `iconoLibro`,
    `iconoUbicacion`, `iconoPersona` y un ícono por licencia (`iconoLicenciaGenerica` para las que no
    tienen texto).
  - **Cómo se dibujan**: trazos propios con `trazo()` y `currentColor`, sin copiar los de terceros.
  - **Prueba**: en `apps/web/src/componentes/diseno/iconos.test.ts`, cada ícono es un `[lienzo, svg]`
    válido y usa `currentColor`.
- [X] T008 [P] Agregar las pantallas `licencia` (`/licencias/LIC-09`) e `identidad`
  (`/tramite/identidad?licencia=LIC-09`) a `tests/e2e/apoyo/lighthouse-medida.mjs`, con el mismo
  método y la opción `--pantallas`.

**Punto de control**: `npm run test -w @licencias/web` en verde y el portal se ve con la paleta
esmeralda sin otros cambios.

**Estado de la fase 1 (2026-12-01)**, con resultados reales:

- **T001**: 40 capturas de **antes** (10 pantallas × celular y escritorio × claro y oscuro) en
  `docs/08-sprint-2/evidencias/rediseno-018/antes/`, con el portal sin cambios y la API en modo
  `tabla`. `capturas.spec.ts` ganó `CAPTURAS_CARPETA` y las pantallas `licencia`, `identidad`,
  `codigo` y `consulta-resultado`. `infra/.env` tenía `IDENTIFICACION_MODO=demostracion`: se comentó
  solo esa línea, se reconstruyó la API (sin el aviso de demostración en el registro) y al terminar se
  restauró idéntico byte por byte (`cmp`); la API volvió a `demostracion`, con su aviso. El respaldo
  se borró.
- **T002**: `apps/web/scripts/imagenes-018.sh` (contenedor `alpine:3.20` con ImageMagick y
  `cwebp`). Escudo de 106×128 y **7,220 bytes** (primero se exportó a 96 px; la usuaria pidió 128 px, el
  doble de los 64 px que ocupa, para pantallas de alta densidad), con el fondo exterior transparente y el dibujo intacto
  (revisado sobre `#e2f4ef` y `#10302b`: no hace falta la insignia blanca). Fotos de 640 y 960 de
  ancho: **56,148** y **76,968 bytes** (la de 960 bajó a calidad 58; con 72 pesaba 89 KB).
- **T003**: `imagenes.test.ts`, 5 pruebas (topes, medidas y que no se usan los originales). Jest
  mapea las imágenes importadas a `src/__mocks__/imagen.ts`.
- **T004**: paleta esmeralda en `_variables-municipalidad.scss` (base de CoreUI y 48 fichas `--hu-*`
  en claro y oscuro) y `_fichas.scss`, que las emite en `:root` y con el modo oscuro elegido y el del
  sistema. `global.css`, `_puente.scss` y `_configuracion.scss` sin hexadecimales. CoreUI pedía
  `$border-color-translucent-dark` explícito con el fondo oscuro nuevo.
- **T005**: `paleta.ts` con `FICHAS`, `PORTADA` y `componer`; `contraste.test.ts` mide **96 parejas**
  más los 3 ajustes y el peor caso de la portada (**6.05:1**; solo el velo, 1.99); `tema.test.ts`
  compara las 48 fichas en los dos modos con el CSS compilado. En oscuro, el botón principal lleva
  texto negro (lo elige CoreUI, 9.8:1) en lugar del `#062a2c` del contrato.
- **T006**: `sin-colores-sueltos.test.ts` revisa todo `apps/web/src` (sin comentarios ni pruebas).
- **T007**: 37 íconos nuevos con trazos propios, uno por licencia según la maqueta; `iconos.test.ts`,
  42 pruebas (SVG válido, 24×24, `currentColor`, sin recursos externos).
- **T008**: `lighthouse-medida.mjs` mide también `licencia` e `identidad`.
- **Puertas**: portal **903 de 903** pruebas en 66 archivos (antes 734), tipos (portal y E2E), lint
  y formato en verde. `vite build` en verde; CSS público de **17.2 KB** comprimido (tope de la 015:
  25.4 KB). Commit `chore(018): preparación, imágenes, paleta e íconos`.

---

## Fase 2: Base común (bloquea todas las historias)

**Propósito**: la cabecera, el pie y el marco del área del personal aparecen en todas las pantallas.

- [X] T009 [P] Prueba `apps/web/src/componentes/diseno/iniciales.test.ts`, según data-model.md:
  - "Ana Quispe" da "AQ";
  - "Ana" da "A";
  - "  ana   maría quispe " da "AM";
  - "Ñusta Álvarez" da "ÑÁ";
  - "" da "?".
- [X] T010 [P] Implementar `apps/web/src/componentes/diseno/iniciales.ts`: la primera letra de las dos
  primeras palabras, en mayúsculas; una sola si hay una palabra; "?" si está vacío.
- [X] T011 [P] Ampliar `apps/web/src/componentes/diseno/DisenoPublico.test.tsx` (primero, que falle):
  - **Escudo**: `alt="Escudo de la Municipalidad Provincial de Huanta"`, con `width` y `height`.
  - **Enlace a la portada**: su nombre accesible incluye "Municipalidad Provincial de Huanta", con
    los textos "MUNICIPALIDAD PROVINCIAL DE" y "HUANTA".
  - **Lo que no está**: ningún enlace "Licencias" ni "Consultar".
  - **Selector de modo**: presente.
  - **Botón de la derecha**:
    - sin sesión, el enlace "Acceso del personal" a `/ingresar`;
    - con sesión, "Ir a mi trabajo";
    - en `/ingresar`, ninguno de los dos.
  - **Pie**: "Huanta, Ayacucho · Lun a vie, 8:00 a 16:30" y "TUPA 2024 · Proyecto académico – UNSCH".
- [X] T012 Cambiar `apps/web/src/componentes/diseno/pie.ts` a las dos líneas del pie (FR-007).
  Actualizar las pruebas que esperaban el texto anterior: `DisenoPersonal.test.tsx` y
  `ChatOrientacion.test.tsx` si lo usan.
- [X] T013 Rediseñar `apps/web/src/componentes/diseno/DisenoPublico.tsx` según
  contracts/portal-018.md (FR-005 y FR-006).
  - **Escudo**: el de `assets/018/escudo-huanta.webp`, importado, con `width` y `height` y 64 px de
    alto (48 px en el celular).
  - **Texto de la marca**: el texto en dos líneas.
  - **Botón de acceso**: "Acceso del personal" en celeste (`--hu-acceso-*`). En el celular dice lo
    mismo, sin abreviar: si no cabe, pasa a dos líneas con letra de 14 px como mínimo y se oculta el
    ícono (research R-16).
  - **Lo que se conserva**: la reserva de espacio de la 013 mientras se comprueba la sesión.
  - **Pie**: el esmeralda oscuro con el ícono de ubicación.
  - **Estilos**: en `apps/web/src/estilos/_disenos.scss`, con la línea inferior `#2FA58C` y "HUANTA"
    siempre como texto grande (24 px o más, o 19 px o más en negrita).
- [X] T014 [P] Ampliar `apps/web/src/componentes/diseno/DisenoPersonal.test.tsx` (primero, que falle):
  - **Marca**: el escudo con "HUANTA" en el menú.
  - **Sin** el botón "Acceso del personal" en la barra del personal (FR-005).
  - **Nombre largo**: un `nombreCompleto` de 60 caracteres no desborda el bloque del usuario (se corta
    con puntos suspensivos y queda completo en el desplegable).
  - **Bloque del usuario**: las iniciales en un elemento `aria-hidden`, el rol principal y el
    `nombreCompleto`.
  - **Opción activa**: lleva `aria-current="page"` y la clase resaltada.
  - **Pie**: el nuevo.
- [X] T015 Implementar en `apps/web/src/componentes/diseno/DisenoPersonal.tsx` lo de T014 (research
  R-15). Los estilos van en `apps/web/src/estilos/tema-personal.scss`: el círculo `#e2f4ef` con
  `#17866f` y la opción activa con fondo `#e6f6f7`, con sus fichas oscuras. No cambian las opciones
  por rol, el menú del celular ni el desplegable.
- [X] T016 Prueba E2E nueva `tests/e2e/rediseno.spec.ts`, en celular (360×740) y escritorio y en claro
  y oscuro:
  - **(a) Sin desborde** (`document.documentElement.scrollWidth <= clientWidth`) en **todas** las
    direcciones del portal:
    - las públicas: `/`, `/asistente`, `/licencias/LIC-09`, `/tramite/identidad?licencia=LIC-09`,
      `/consulta`, `/ingresar` y `/verificar/<código de prueba>`;
    - las del personal, cada una con un rol que la puede abrir: expedientes, detalle de un
      expediente, mesa de partes, caja, inspecciones, resultado de una inspección, alertas, tablero,
      auditoría, mi perfil y cambiar clave;
    - las del administrador: panel, usuarios, ficha de un usuario, catálogo, edición de una receta,
      feriados y auditoría de seguridad.

    La prueba tiene una lista de direcciones con su rol, y otra prueba comprueba que esa lista cubre
    todas las rutas de `apps/web/src/Aplicacion.tsx`, salvo las de un solo uso (solicitud,
    comprobante y subsanar), que se cubren en las E2E de las historias.
  - **(b) Sin recursos externos**: ninguna petición de esas pantallas sale del origen del portal.
  - **(c) Sin enlaces en la cabecera pública**: no hay "Licencias" ni "Consultar", y "Acceso del
    personal" se ve completo a 360 px.

  Debe fallar en (c) o pasar ya, según lo que hayan hecho T013 y T015; queda como red de seguridad de
  todas las historias.

**Punto de control**: todas las pantallas muestran la cabecera, el pie y el marco del personal nuevos.
Las pruebas del portal en verde. Commit `feat(018): cabecera, pie y marco del personal con la
identidad de Huanta`.

**Estado de la fase 2 (2026-12-01)**, con resultados reales:

- **Cabecera pública**: `MarcaHuanta` (escudo de 64 px, 48 px en el celular, y "Municipalidad
  Provincial de / Huanta" en mayúsculas por CSS) dentro del enlace a la portada, con nombre accesible
  "Municipalidad Provincial de Huanta"; selector de modo y botón celeste "Acceso del personal" (en el
  celular, en dos líneas, sin abreviar). **Pie** `PiePortal`, el mismo en los dos diseños (se llama
  así porque en Windows `Pie.tsx` y `pie.ts` chocan al resolver los módulos).
- **Marco del personal**: el escudo y "Huanta" en el menú (solo el escudo en angosto), bloque con las
  iniciales (`aria-hidden`), el rol y el nombre (cortado con `title`), y la opción activa con fondo
  `--hu-opcion-fondo`.
- **E2E `rediseno.spec.ts`**: 25 direcciones con su rol, en celular y escritorio y en claro y
  oscuro, y una prueba de que la lista cubre todas las rutas de `Aplicacion.tsx`. Encontró dos cosas:
  la ficha de un usuario inexistente no tiene `h1` (la prueba espera el `<main>`), y **la auditoría
  de la jefatura desbordaba a 360 px (495 px)** porque el texto solo para lectores de la columna
  "Acciones" (`position: absolute`) se salía de `.table-responsive`; se corrigió con
  `position: relative` en ese contenedor (no venía de la 018).
- `diseno.spec.ts` espera el fondo oscuro nuevo (`rgb(15, 29, 32)`).

---

## Fase 3: Historia 1 - La portada muestra la identidad de Huanta y las licencias (P1) 🎯 MVP

**Objetivo**:
- la portada de la maqueta: la foto, el velo suave, el recuadro, las 2 tarjetas y "Elige tu
  licencia";
- 9 tarjetas con ícono, título corto, descripción, la etiqueta de la tasa y el plazo.

**Prueba independiente**: escenario 1 del quickstart. Abrir `/` en celular y escritorio, en claro y
en oscuro.

### Pruebas de la historia 1

- [X] T017 [P] [US1] Prueba `apps/web/src/componentes/licencias-textos.test.ts` (data-model
  "TextoLicencia"):
  - **Cobertura**: los 9 códigos LIC-01 a LIC-09 tienen `titulo`, `descripcion` e `icono`.
  - **Aviso**: solo LIC-09 tiene `aviso`, con el texto exacto "Solo bodegas de hasta 50 m², en el
    1.er o 2.º piso de tu vivienda, con acceso directo a la calle."
  - **`ordenarLicencias`**: pone LIC-09 primero y luego LIC-01 a LIC-08. Una licencia sin texto (por
    ejemplo, `LIC-99`) va al final, en el orden de la API.
  - **`textoDe('LIC-99')`**: devuelve `null`.
- [X] T018 [P] [US1] Ampliar `apps/web/src/componentes/TarjetaLicencia.test.tsx` (crearla si no
  existe):
  - **Título**: el corto, dentro de un enlace a `/licencias/LIC-09` cuyo nombre accesible incluye el
    nombre completo del catálogo.
  - **Tasa**: la tasa 0 muestra "Gratis" con la clase verde; la tasa 159.5 muestra "S/ 159.50" con la
    clase ámbar.
  - **Plazo**: el de `formatearPlazo`.
  - **Sin texto fijo**: ícono genérico, el nombre del catálogo y sin descripción ni hueco.
  - **Toda la tarjeta**: se puede pulsar (enlace estirado).
  - **Textos largos**: un título y una descripción de 120 caracteres pasan a otra línea sin
    desbordar la tarjeta.
- [X] T019 [P] [US1] Ampliar `apps/web/src/paginas/Inicio.test.tsx`:
  - **Portada**:
    - el `h1` "Licencias de funcionamiento" y el subtítulo exacto;
    - los dos dentro del recuadro (`.portada__recuadro`);
    - la foto como `<img alt="">` con `fetchpriority="high"`, `srcset` (640w y 960w), `width` y
      `height`.
  - **Tarjetas de acceso**: solo 2, "¿Qué licencia necesito?" (con "3 preguntas") a `/asistente` y
    "Consultar mi trámite" (con "N.º de expediente + DNI") a `/consulta`.
  - **Lista**: el título "Elige tu licencia" y las tarjetas en el orden de `ordenarLicencias`.
  - **Lo que se conserva**: los estados de carga, error con "Reintentar" y lista vacía, y el botón
    "Pregúntanos" (R-17).

### Implementación de la historia 1

- [X] T020 [P] [US1] Crear `apps/web/src/componentes/licencias-textos.ts` con los textos de la
  maqueta. El orden es LIC-09 = 0 y LIC-01 a LIC-08 = 1 a 8.

  | Código | Título | Descripción |
  | --- | --- | --- |
  | LIC-09 | Provisional para bodegas | Bodega de hasta 50 m² en tu vivienda · sin RUC |
  | LIC-01 | Riesgo bajo | Tiendas, oficinas y servicios pequeños · ITSE posterior |
  | LIC-02 | Riesgo medio | Restaurantes y talleres · ITSE posterior |
  | LIC-03 | Riesgo alto | Locales de mayor aforo · ITSE previa |
  | LIC-04 | Riesgo muy alto | Discotecas, grifos, industrias · ITSE previa |
  | LIC-05 | Corporativa | Mercados, galerías y centros comerciales |
  | LIC-06 | Cesionarios · riesgo medio | Puesto dentro de otro local · ITSE posterior |
  | LIC-07 | Cesionarios · riesgo alto | Puesto dentro de otro local · ITSE previa |
  | LIC-08 | Cesionarios · riesgo muy alto | Puesto dentro de otro local · ITSE previa |

  Con `textoDe` y `ordenarLicencias`. Un comentario anota el riesgo de R-06: el orden del ITSE está
  escrito en el texto.
- [X] T021 [US1] Rediseñar `apps/web/src/componentes/TarjetaLicencia.tsx`:
  - **Contenido**: ícono, título corto, descripción, la etiqueta de la tasa ("Gratis" en verde
    `--hu-etiqueta-gratis-*` o el monto en ámbar `--hu-etiqueta-ambar-*`) y el plazo.
  - **Enlace**: un enlace estirado con un nombre accesible que incluye el nombre completo.
  - **Estilos**: en un parcial nuevo `apps/web/src/estilos/_licencias.scss` importado desde
    `tema.scss` (el CSS del portal público), con la rejilla `auto-fill, minmax(230px, 1fr)` y una
    columna a 360 px.
- [X] T022 [US1] Rediseñar `apps/web/src/paginas/Inicio.tsx` (FR-008, FR-009 y research R-02 y
  R-03):
  - **Sección de portada**:
    - el `<img>` de la plaza con `srcset` y `sizes`, `fetchpriority="high"`, `loading="eager"`,
      `decoding="async"`, `alt=""` y `object-fit: cover`;
    - el velo del 35 % encima;
    - el recuadro `.portada__recuadro` del 65 %, con bordes de 12 px, con el `h1` y el subtítulo
      dentro;
    - las 2 tarjetas blancas fuera del recuadro;
    - de fondo, el color del velo sólido mientras carga, con una altura fija por CSS (CLS de 0.02 o
      menos).
  - **Lista**: debajo, "Elige tu licencia" con la lista ordenada.
  - **Lo que se conserva**: el chat.
- [X] T023 [US1] Comprobar a mano la portada en 360 px y en escritorio, en claro y en oscuro (que la
  plaza se vea y el texto se lea) y correr `rediseno.spec.ts`.

**Punto de control**: la historia 1 se puede demostrar sola. Commit `feat(018): historia 1, portada
con la plaza y las licencias`.

**Estado de la historia 1 (2026-12-01)**, con resultados reales:

- `licencias-textos.ts` (14 pruebas), `TarjetaLicencia` (8) e `Inicio` (20, con las 5 nuevas de la
  portada). Estilos en `_portada.scss` (CSS público). Se quitaron los estilos de la tarjeta vieja.
- Revisión a mano en 360 px y 1280 px, en claro y oscuro: la plaza se ve con el velo del 35 %, el
  título y el subtítulo en el recuadro, la bodega primero con "Gratis" y sin desborde.
- **Puertas**: portal **945 de 945** en 69 archivos (3 se cayeron una vez por tiempo con la PC
  cargada por Docker y pasaron al repetirlas), tipos, lint y formato. **E2E completas** (modo
  `tabla`, con la regla de `infra/.env`, restaurado idéntico): 68 aprobadas y 43 omitidas a propósito;
  fallaron las 2 del chat de orientación (la clave del proveedor en `infra/.env`, como en la 016) y 3
  de `rediseno.spec.ts`, ya corregidas: al repetir `rediseno.spec.ts` y `diseno.spec.ts`, 43 de 43.

---

## Fase 4: Historia 2 - El detalle de la licencia se entiende de un vistazo (P1)

**Objetivo**:
- ícono, nombre, código TUPA y página;
- 4 recuadros;
- requisitos con su marca;
- el aviso de la bodega;
- "Presentar solicitud" y "Ver otras licencias".

**Prueba independiente**: escenario 2 del quickstart, con `/licencias/LIC-09` y `/licencias/LIC-03`.

### Pruebas de la historia 2

- [X] T024 [P] [US2] Ampliar `apps/web/src/componentes/FichaLicencia.test.tsx` y
  `apps/web/src/paginas/Licencia.test.tsx`:
  - **Cabecera del detalle**: el ícono de `textoDe`, el nombre completo y "Código TUPA PE102739212 ·
    pág. 388".
  - **Recuadros**: 4 con "Tasa", "Plazo", "Calificación" y "Vigencia", con los valores formateados de
    hoy ("Gratis" si es 0 y "Indeterminada" si la vigencia es `null`).
  - **Requisitos**: cada uno con su marca (ícono `aria-hidden`) y su condición si la tiene.
  - **Aviso**: LIC-09 muestra el aviso de los 50 m²; LIC-03 no muestra ningún aviso.
  - **Botones**: "Presentar solicitud" lleva a `/tramite/identidad?licencia=<código>` y "Ver otras
    licencias", a `/`.

### Implementación de la historia 2

- [X] T025 [US2] Rediseñar `apps/web/src/componentes/FichaLicencia.tsx` y
  `apps/web/src/paginas/Licencia.tsx` (FR-011):
  - la cabecera con el ícono;
  - una rejilla de 4 recuadros que pasa a 2 columnas en el celular;
  - la lista de requisitos con `iconoMarcaCirculo` en verde;
  - el aviso con `iconoInfo` en el estilo `aviso--info`;
  - los botones principal y secundario con `iconoFlechaDerecha` e `iconoFlechaIzquierda`.

  Lo que hoy no muestre alguno de estos datos se toma de `Receta` (`codigoTupa`, `paginaTupa`,
  `calificacion`, `vigenciaMeses` y `tipoPlazo`).

**Punto de control**: las historias 1 y 2 funcionan juntas. Commit `feat(018): historia 2, detalle de
la licencia`.

**Estado de la historia 2 (2026-12-01)**, con resultados reales:

- `FichaLicencia` con el aspecto de la maqueta y el modificador `.ficha--licencia` (la clase `.ficha`
  la usan otras 18 pantallas y no cambia): ícono, nombre, "Código TUPA … · pág. …", 4 recuadros
  (tasa, plazo, calificación y vigencia; "Aprobación" pasó a "Calificación" y la tasa 0 a "Gratis"),
  la inspección ITSE debajo (no es un recuadro de la maqueta, pero no se pierde), requisitos con su
  marca, el aviso de la bodega y "Presentar solicitud" y "Ver otras licencias" (también en la
  propuesta del asistente). `nivelTitulo`: en `/licencias/:codigo` el nombre es el `h1` y ya no está
  la banda "Detalle de la licencia" (queda como `h1` mientras carga, con error o si no está
  disponible).
- Pruebas: `FichaLicencia` y `Licencia` (19 → 26, con 7 nuevas); el asistente sigue en verde.
- Revisión a mano en 360 px y 1280 px, en claro y oscuro (LIC-09 y LIC-03): sin desborde.
- **Puertas**: portal **951 de 952** en la suite completa; la que falló es la de mesa de partes que
  se cae por tiempo con la PC cargada y pasa sola (13 de 13, tres veces). Tipos y lint en verde.

---

## Fase 5: Historia 3 - Presentar la solicitud guía paso a paso (P1)

**Objetivo**:
- el indicador de 5 pasos;
- el tipo de persona en tarjetas;
- el código en casillas, que se puede pegar, con su vencimiento y "pide otro";
- los datos y los documentos en dos pasos de la misma pantalla.

**Prueba independiente**: escenario 3 del quickstart (la bodega con `40000003`), con el teclado y con
lector de pantalla.

### Pruebas de la historia 3

- [X] T026 [P] [US3] Prueba `apps/web/src/componentes/IndicadorPasos.test.tsx`:
  - **Estructura**: un `nav` "Pasos de la solicitud" con una `ol` de 5 elementos: Identidad, Código,
    Datos, Documentos y Listo.
  - **Con `actual=3`**:
    - el tercero tiene `aria-current="step"`;
    - el primero y el segundo, el texto oculto "completado" y la marca;
    - el cuarto y el quinto, "pendiente".
  - **Con `actual=1`**: ninguno está completado.
- [X] T027 [P] [US3] Prueba `apps/web/src/componentes/CampoCodigo.test.tsx`:
  - **Campo**: hay un solo `input` con la etiqueta dada, `inputmode="numeric"`,
    `autocomplete="one-time-code"` y `maxlength=6`.
  - **Al escribir**: "12a3" deja "123".
  - **Al pegar**: "123 456" o "123-456" llama a `alCambiar('123456')`.
  - **Pegado incompleto**: pegar "12 34" deja "1234" a la vista y muestra el aviso "Faltan 2
    dígitos" (asociado con `aria-describedby`), sin llenar casillas de más.
  - **Casillas**: hay 6 decorativas `aria-hidden` que muestran los dígitos; la del cursor tiene la
    clase activa.
  - **Error**: va en `aria-describedby`.
- [X] T028 [P] [US3] Prueba `apps/web/src/componentes/VenceCodigo.test.tsx`, con temporizadores
  falsos:
  - muestra "El código vence en 4:32" y avanza cada segundo;
  - el `aria-live` solo cambia al quedar 1:00 y al llegar a 0;
  - a 0 llama a `alVencer`.
- [X] T029 [P] [US3] Ampliar `apps/web/src/componentes/CamposIdentidad.test.tsx`:
  - **Grupo**: el `fieldset` "Tipo de persona" conserva los 2 radios con las etiquetas "Persona
    natural" y "Persona jurídica (empresa)".
  - **Elección**: cada etiqueta tiene la clase de tarjeta y la elegida, la clase seleccionada; se
    elige con las flechas.
  - **Reglas de la 016**: el resto de las pruebas no cambia.
- [X] T030 [P] [US3] Ampliar `apps/web/src/paginas/tramite/Identidad.test.tsx`:
  - **Indicador**:
    - sin desafío está en el paso 1, con el título "Paso 1 de 5: Identidad" (antes "Paso 1 de 2: tus
      datos");
    - con desafío está en el paso 2, con el título "Paso 2 de 5: Código";
    - al subsanar (`?subsanar=`) **no** se muestra.
  - **Paso del código**:
    - el código usa `CampoCodigo` con la etiqueta "Código de verificación";
    - muestra el celular enmascarado y `VenceCodigo`;
    - el texto "¿No llegó? Pide otro." y el botón "Enviar otro código" siempre disponible;
    - un 429 muestra el mensaje de bloqueo de hoy;
    - al vencer, "Confirmar código" queda desactivado;
    - con menos de 6 dígitos, "Confirmar código" **no** llama a la API y muestra qué falta (el
      mensaje de hoy).
- [X] T031 [P] [US3] Ampliar `apps/web/src/paginas/tramite/Solicitud.test.tsx`. Para eso,
  `FormularioSolicitud` recibe `enPasos`.
  - **Paso de datos**: al empezar se ven "Titular" y "Establecimiento", el indicador en el paso 3,
    "Continuar" y ninguna sección "Documentos".
  - **"Continuar" con un dato obligatorio vacío**: no avanza y muestra el error de hoy en ese campo,
    con el foco en el resumen.
  - **"Continuar" con todo**: muestra "Documentos", el indicador en el paso 4 y "Datos" completado;
    el foco va al título del paso.
  - **"Volver a los datos"**: conserva lo escrito.
  - **Envío**: "Presentar solicitud" envía una sola vez con todos los datos.
  - **Mesa de partes**: sin `enPasos`, en `MesaPartes.test.tsx`, todo sigue en una pantalla.
- [X] T032 [P] [US3] Ampliar `apps/web/src/paginas/tramite/Comprobante.test.tsx`: el indicador en el
  paso 5, con los 4 anteriores completados.

### Implementación de la historia 3

- [X] T033 [P] [US3] Implementar `apps/web/src/componentes/IndicadorPasos.tsx` según
  contracts/portal-018.md (research R-09). Los estilos van en un parcial nuevo
  `apps/web/src/estilos/_tramite.scss` importado desde `tema.scss` (también los de `CampoCodigo`,
  `VenceCodigo` y el tipo de persona), con el
  actual en `#0b7a83`, los completados con la marca y los pendientes en `#6b8a8f`, más sus fichas
  oscuras. En 360 px caben sin desborde.
- [X] T034 [P] [US3] Implementar `apps/web/src/componentes/CampoCodigo.tsx` (research R-07):
  - un solo `input` transparente sobre 6 casillas `aria-hidden`;
  - los bordes de las casillas en `#4a8fac` y la activa en `#0b7a83`, con sus fichas oscuras;
  - en el foco, el anillo de la 013.
- [X] T035 [P] [US3] Implementar `apps/web/src/componentes/VenceCodigo.tsx` (research R-08): calcula
  con `venceEn` y actualiza cada segundo; el `aria-live` es aparte y solo cambia en 1:00 y en 0.
- [X] T036 [US3] Dibujar el tipo de persona como tarjetas en
  `apps/web/src/componentes/CamposIdentidad.tsx` (research R-11):
  - los mismos radios, con etiquetas de tarjeta y los íconos `iconoPersona` e `iconoEdificio`;
  - la elegida con borde `#0e8f99`, fondo `#e6f6f7` y texto `#0b4f55`;
  - el foco con `:has(:focus-visible)`.
- [X] T037 [US3] Rediseñar `apps/web/src/paginas/tramite/Identidad.tsx`:
  - el `IndicadorPasos` en el paso 1 o 2 (no al subsanar), con los títulos "Paso n de 5: …";
  - `CampoCodigo` en lugar de `CampoFormulario` para el código;
  - `VenceCodigo` con el `venceEn` del desafío;
  - el texto "¿No llegó? Pide otro.";
  - el botón "Confirmar código", con `iconoFlechaDerecha` y desactivado al vencer;
  - "Enviar código" con `iconoEnviar`;
  - "Corregir mis datos" queda.
- [X] T038 [US3] Agregar `enPasos` a `apps/web/src/componentes/FormularioSolicitud.tsx` (research
  R-10):
  - un estado interno `paso: 'datos' | 'documentos'`;
  - una función que valida solo los campos de datos (la misma validación de hoy, separada);
  - "Continuar" y "Volver a los datos";
  - el foco al título del paso;
  - sin desmontar el estado.

  Avisa a la página del paso actual con una función opcional `alCambiarPaso`.
- [X] T039 [US3] Rediseñar `apps/web/src/paginas/tramite/Solicitud.tsx` y
  `apps/web/src/paginas/tramite/Comprobante.tsx`: el `IndicadorPasos` (3, 4 o 5), `enPasos` en la
  solicitud y el estilo de tarjeta. El `TiempoRestante` del permiso de 30 minutos queda igual.
- [X] T040 [US3] Actualizar las E2E. En `tests/e2e/apoyo/recorridos.ts`, `presentarSolicitud` pulsa
  "Continuar" después de llenar los datos y antes de adjuntar.
  - **Lo que no cambia**: la etiqueta "Código de verificación" se conserva.
  - **Botón del código**: "Confirmar" pasa a buscarse como `{ name: 'Confirmar código' }`.
  - **Textos de los pasos**: en `tests/e2e/bodega-sin-ruc.spec.ts`, los títulos esperados pasan a
    "Paso 1 de 5: Identidad" y "Paso 2 de 5: Código", y la comprobación de pantallas (SC-001 de la
    016) cuenta el paso de documentos como parte de la misma pantalla.
  - **Otras E2E**: revisar `ruta-a.spec.ts`, `ruta-b.spec.ts` y `diseno.spec.ts`.
  - **Recorrido solo con teclado (SC-008)**: agregar a `tests/e2e/rediseno.spec.ts` la presentación de
    la bodega (`40000003`, sin RUC) **sin usar el ratón**:
    - Tab y las flechas para el tipo de persona, y escribir los campos;
    - Enter en "Enviar código";
    - pegar el código con el portapapeles (`Control+V`) en el campo y Enter en "Confirmar código";
    - Tab hasta "Continuar" y Enter;
    - adjuntar los documentos con `setInputFiles` sobre el campo enfocado (el diálogo de archivos no
      se puede manejar con el teclado en Playwright);
    - Enter en "Presentar solicitud".

    Comprueba que se llega al comprobante y que en cada paso el foco queda en el título del paso.
  - **Cómo se corren**: con la regla de `infra/.env` y en modo `tabla`.

**Punto de control**: las historias 1, 2 y 3 se pueden demostrar, y las rutas A y B y la bodega en
E2E están en verde. Commit `feat(018): historia 3, presentar paso a paso con código en casillas`.

**Estado de la historia 3 (2026-12-01)**, con resultados reales:

- **Componentes nuevos**: `IndicadorPasos` (4 pruebas), `CampoCodigo` (9: un solo campo con 6
  casillas decorativas, pegado con espacios o guiones, aviso "Faltan N dígitos" y la casilla activa)
  y `VenceCodigo` (4: m:ss cada segundo; el anuncio para el lector solo al quedar 1 minuto y al
  vencer). El tipo de persona son tarjetas con los radios nativos (también en mesa de partes).
- **Identidad**: encabezado claro sin la banda, indicador en el paso 1 o 2 (no al subsanar),
  títulos de la maqueta ("Paso 1 de 5: Confirma tu identidad" y "Paso 2 de 5: Escribe tu código";
  al subsanar siguen los de 2 pasos), "Confirmar código" (desactivado al vencer; con menos de 6
  dígitos no llama a la API) y "¿No llegó? Pide otro." con "Enviar otro código" siempre disponible.
- **Solicitud**: `FormularioSolicitud` recibe `paso` y `alCambiarPaso` (la página guarda el paso
  para el indicador, en lugar de que el formulario avise con `alCambiarPaso` opcional);
  "Continuar" revisa solo los datos; si el servidor marca un dato al presentar, vuelve al paso de
  datos. Mesa de partes sigue en una pantalla. El comprobante muestra el paso 5.
- **Ajustes vistos en pantalla**: "Documentos" se partía en el indicador a 360 px (letra de 11 px y
  sin cortes), el encabezado, el indicador y el aviso del permiso se alinean con el formulario en
  escritorio, y la solicitud dice "Tasa: Gratis".
- **Pruebas**: portal **984 de 984**. `DESAFIO_PRUEBA` vence 5 minutos después de cargar las
  pruebas (antes, una fecha pasada).
- **E2E completas** (modo `tabla`, regla de `infra/.env`, restaurado idéntico): **71 aprobadas**, 44
  omitidas a propósito y 3 fallidas: las 2 del chat de orientación (la clave del proveedor) y 1 de
  `rediseno.spec.ts` por `net::ERR_NETWORK_IO_SUSPENDED` (la PC se suspendió: la corrida duró 1.2
  horas). Al repetir `rediseno.spec.ts` completo: **21 de 21**, con el recorrido solo con teclado de
  la bodega (SC-008). Rutas A y B y la bodega, en verde.

---

## Fase 6: Historia 4 - La consulta muestra el trámite como línea de tiempo (P2)

**Objetivo**: lo hecho en verde, lo actual en esmeralda y lo pendiente en gris, con su estado en
texto.

**Prueba independiente**: escenario 4 del quickstart.

### Pruebas de la historia 4

- [X] T041 [P] [US4] Prueba `apps/web/src/componentes/etapas.test.ts` (data-model "EtapaLinea"):
  - **Ruta A recién registrada**: 1 actual (REGISTRADO) y 7 pendientes (de EN_EVALUACION a
    FINALIZADO).
  - **Ruta B en PAGADO**: con un historial de 4 registros, 3 hechas con fecha, PAGADO actual y
    EN_INSPECCION, LICENCIA_EMITIDA y FINALIZADO pendientes.
  - **Ruta C en LICENCIA_PROVISIONAL**: sin pendientes.
  - **Ruta C con el historial real**: antes de fijar la secuencia, leer el historial de un expediente
    de bodega real (la E2E `bodega-sin-ruc.spec.ts` contra el compose, o la integración de la 006).
    Comprobar si pasa por PENDIENTE_PAGO y PAGADO, como dice `maquina-estados.ts`, o va directo a
    LICENCIA_PROVISIONAL, como dice el diagrama de `docs/03-diseno-de-software`. La secuencia de la
    ruta C se fija con lo real, y la diferencia con el documento que no coincida se anota en T064.
  - **OBSERVADO**: es el actual y las pendientes siguen desde EN_EVALUACION.
  - **DENEGADO, DERIVADO_A_FISCALIZACION y FINALIZADO**: sin pendientes.
  - **Historial con observar y subsanar**: muestra todos los registros y no repite pendientes.
  - **Descripciones**: las pendientes usan las de `estados.ts`.
- [X] T042 [P] [US4] Prueba `apps/web/src/componentes/LineaTiempo.test.tsx`:
  - una `ol`;
  - cada etapa con el texto oculto "hecho", "actual" o "pendiente";
  - la actual con `aria-current="step"`;
  - la fecha solo en las hechas y la actual;
  - las clases de color por situación.
- [X] T043 [P] [US4] Ampliar `apps/web/src/paginas/Consulta.test.tsx`: el resultado muestra la
  `LineaTiempo` en lugar de la lista del historial. Lo demás sigue: el siguiente paso, la esquela,
  las observaciones, el enlace para subsanar y la licencia.

### Implementación de la historia 4

- [X] T044 [P] [US4] Implementar `apps/web/src/componentes/etapas.ts`:
  - `etapasDe(estado, ruta, historial)`;
  - las secuencias por ruta de research R-12, copiadas de
    `apps/api/src/modulos/tramites/dominio/maquina-estados.ts`, con un comentario que lo diga.
- [X] T045 [US4] Implementar `apps/web/src/componentes/LineaTiempo.tsx`:
  - las marcas son `#2e9e4f` (hecho), `#0b7a83` (actual) y `#6b8a8f` (pendiente);
  - los textos son `#1e6b34` (hecho) y `#5f7a7e` (pendiente);
  - con sus fichas oscuras.

  Usarla en `apps/web/src/paginas/Consulta.tsx` con el estilo de tarjeta de la maqueta ("Consultar mi
  trámite · EXP-…").

**Punto de control**: commit `feat(018): historia 4, consulta como línea de tiempo`.

**Estado de la historia 4 (2026-12-01)**, con resultados reales:

- **Ruta C real** (T041): con tasa 0, al confirmar el riesgo el expediente pasa de EN_EVALUACION a
  PAGADO sin PENDIENTE_PAGO (`decisiones-evaluador.ts`, `estadoTrasConfirmarRiesgo`). La secuencia
  de la ruta C es REGISTRADO → EN_EVALUACION → PAGADO → APROBADO → LICENCIA_PROVISIONAL; ni la de
  research R-12 ni el diagrama de `docs/03-diseno-de-software` lo reflejaban (se anota en T064).
- `etapas.ts` (12 pruebas) y `LineaTiempo` (5): hechas con fecha, actual con `aria-current="step"` y
  pendientes de la ruta, con el estado en texto oculto ("Hecho:", "Actual:", "Pendiente:").
- La consulta usa el encabezado claro, una columna de 40 rem y la línea de tiempo bajo "Cómo va tu
  trámite"; lo demás (qué sigue, observaciones, subsanar, esquela y licencia) no cambia.
- Portal **1001 de 1001**.

---

## Fase 7: Historia 5 - El acceso del personal usa el mismo estilo (P2)

**Objetivo**:
- "Ingreso del personal" con el correo y la clave (con un botón para mostrarla);
- el doble factor en casillas.

**Prueba independiente**: escenario 5 del quickstart.

- [X] T046 [P] [US5] Ampliar `apps/web/src/paginas/Ingresar.test.tsx`:
  - **Textos**: "Ingreso del personal", "Solo para trabajadores de la Municipalidad", "Correo
    institucional" y "Clave".
  - **Mostrar la clave**: un botón con el nombre accesible "Mostrar la clave" o "Ocultar la clave"
    cambia el `type`.
  - **Doble factor**: `CampoCodigo` con la etiqueta "Código" y `autocomplete="one-time-code"`.
    Pegar "715 204" envía "715204".
  - **Lo que no cambia**: los mensajes de error y los límites.
- [X] T047 [US5] Rediseñar `apps/web/src/paginas/Ingresar.tsx`:
  - la tarjeta de la maqueta;
  - la etiqueta "Correo institucional" (revisar que las E2E y `lighthouse-ingreso.cjs` sigan
    encontrando el campo; si buscan "Correo", basta con que la etiqueta lo contenga);
  - el botón para mostrar la clave con `iconoOjo`;
  - "Continuar" con `iconoFlechaDerecha`;
  - el doble factor con `iconoEscudoCandado`, el texto del celular enmascarado y `CampoCodigo`.

  Actualizar `tests/e2e/apoyo/recorridos.ts` (`comoPersonal`) si cambia algún selector.

  **Recorrido solo con teclado (SC-008)**: agregar a `tests/e2e/rediseno.spec.ts` el ingreso de un
  evaluador sin el ratón: Tab al correo y a la clave, Enter en "Continuar", pegar el código de doble
  factor con `Control+V` y Enter. Comprueba que se llega a la bandeja.

**Punto de control**: commit `feat(018): historia 5, ingreso del personal`.

**Estado de la historia 5 (2026-12-01)**, con resultados reales:

- `Ingresar` sin la banda: tarjeta "Ingreso del personal" / "Solo para trabajadores de la
  Municipalidad", "Correo institucional", la clave con el botón del ojo que ya tenía
  `CampoFormulario` (011) y "Continuar"; el doble factor con su título "Doble factor", el texto de la
  maqueta y `CampoCodigo` (etiqueta "Código"). Con menos de 6 dígitos no se llama a la API.
- Las pruebas que reconocen la pantalla de ingreso buscan ahora "Correo institucional" (8 archivos y
  el reingreso de mesa de partes). `lighthouse-ingreso.cjs` y `lighthouse-medida.mjs` no cambian:
  usan los `autocomplete`.
- E2E: `rediseno.spec.ts` agrega el ingreso del evaluador solo con el teclado (SC-008); se corre al
  cierre de la historia 6.
- Portal **1005 de 1005** (4 pruebas nuevas del ingreso).

---

## Fase 8: Historia 6 - El área del personal muestra lo urgente primero (P2)

**Objetivo**:
- los contadores con los totales reales;
- el semáforo por plazo;
- el estilo de tarjetas en las pantallas de cada rol.

**Prueba independiente**: escenario 6 del quickstart, con cada rol.

### Pruebas de la historia 6

- [X] T048 [P] [US6] Prueba `apps/web/src/componentes/semaforo.test.ts` (data-model "Semaforo"):

  | Entrada | Resultado |
  | --- | --- |
  | `null` | `null` |
  | -1 | rojo, "Vencido hace 1 día" |
  | -3 | "Vencido hace 3 días" |
  | 0 | ámbar, "Vence hoy" |
  | 1 | "Vence mañana" |
  | 2 | "Vence en 2 días hábiles" |
  | 3 | verde, "3 días hábiles" |
- [X] T049 [P] [US6] Prueba `apps/web/src/componentes/Semaforo.test.tsx`: con `null` no dibuja nada;
  con un valor, una insignia con ícono `aria-hidden`, el texto y la clase de color.
- [X] T050 [P] [US6] Prueba `apps/web/src/componentes/ContadoresBandeja.test.tsx`, con
  `listarExpedientes` simulado:
  - **"Por evaluar"**: es la suma de los `total` de REGISTRADO y EN_EVALUACION, pedidos con
    `porPagina: 1`.
  - **"Por vencer" y "Vencidos"**: cuentan `diasHabilesRestantes` entre 0 y 2 y menores que 0,
    leyendo **todas** las páginas de los 5 estados en trámite.
  - **Tope**: con más de 4 páginas de 50 por estado, deja de leer y muestra "200+"; nunca pide más
    de 22 lecturas en total.
  - **Fallo**: si falla un estado, ese contador no se muestra.
  - **Mientras carga**: reserva el espacio.
- [X] T051 [P] [US6] Ampliar `apps/web/src/paginas/personal/Expedientes.test.tsx`: los contadores
  arriba y el `Semaforo` en cada fila y tarjeta, según su `diasHabilesRestantes`.

### Implementación de la historia 6

- [X] T052 [P] [US6] Implementar `apps/web/src/componentes/semaforo.ts` y
  `apps/web/src/componentes/Semaforo.tsx` (research R-14). Los colores salen de las etiquetas de
  contracts/tema-018.md. Los estilos van en `apps/web/src/estilos/tema-personal.scss`: solo los usa el
  área del personal, así el CSS público no crece.
- [X] T053 [P] [US6] Implementar `apps/web/src/componentes/ContadoresBandeja.tsx` (research R-13):
  - las peticiones en paralelo y una sola vez al montar;
  - el estilo de los contadores de la maqueta (fondo `#eef7f5`), en
    `apps/web/src/estilos/tema-personal.scss`.
- [X] T054 [US6] Usar `ContadoresBandeja` y `Semaforo` en
  `apps/web/src/paginas/personal/Expedientes.tsx`, con el estilo de tarjeta de la bandeja. Los
  contadores los ven todos los roles que abren la bandeja (mesa de partes, evaluador y jefatura).
- [X] T055 [US6] Aplicar el estilo de tarjetas de la maqueta (FR-021), sin cambiar el comportamiento,
  en:
  - `apps/web/src/paginas/personal/MesaPartes.tsx` (`iconoEntradaDocumentos`);
  - `Caja.tsx` (`iconoCaja`);
  - `Inspecciones.tsx` (`iconoPortapapeles`);
  - `Tablero.tsx` (`iconoBarras`);
  - `apps/web/src/paginas/admin/Panel.tsx` (`iconoEngranaje`, `iconoPersonas`, `iconoLibro` e
    `iconoEscudoCandado`).

  Los estilos van en `apps/web/src/estilos/tema-personal.scss`. Ajustar las pruebas de esas pantallas
  solo donde cambie un texto o un rol.
- [X] T056 [US6] Pasar el estilo de tarjetas y la paleta al resto de las pantallas del personal y
  del administrador (alertas, auditoría, detalle del expediente, resultado de la inspección,
  usuarios, catálogo, feriados y mi perfil), en `apps/web/src/estilos/tema-personal.scss`. Las prueban
  automáticamente T006 (sin colores sueltos) y T016 (sin desborde a 360 px, en claro y oscuro, en
  todas las direcciones); además se revisan a mano con cada rol.

**Punto de control**: commit `feat(018): historia 6, área del personal con contadores y semáforo`.

**Estado de la historia 6 (2026-12-02)**, con resultados reales:

- `semaforo-plazo.ts` (10 pruebas; se llama así y no `semaforo.ts` porque en Windows choca con
  `Semaforo.tsx` al resolver los módulos) y `Semaforo` (4). `ContadoresBandeja` (5): "Por evaluar"
  con los totales de REGISTRADO y EN_EVALUACION (`porPagina=1`); "Por vencer" y "Vencidos" con todas
  las páginas de los 5 estados en trámite, tope de 4 páginas de 50 ("200+") y como mucho 22 lecturas.
- La bandeja muestra los contadores arriba y el semáforo en cada tarjeta y en la columna nueva
  "Plazo" (3 pruebas nuevas). La prueba de la bandeja ignora las lecturas de los contadores (1 y 50
  por página) al revisar las del listado.
- **T055 y T056 con CSS**: en `tema-personal.scss`, la banda oscura de título de las pantallas del
  personal pasa a un encabezado claro (título esmeralda; el nombre de la Municipalidad ya está en la
  marca del menú) y las tarjetas toman el borde esmeralda claro y las esquinas de la maqueta. Mesa
  de partes, caja, inspecciones, tablero y panel llevan el ícono de su rol en el título. La E2E de
  desborde (25 direcciones, claro y oscuro) cubre el resto de las pantallas.
- Visto en pantalla: el borde de las tarjetas seguía gris porque CoreUI define sus variables en la
  propia tarjeta; se fijaron en `.diseno-personal .card` y `.tarjeta`.
- **Puertas**: portal **1026 de 1026**, tipos, lint y formato. **E2E completas** (modo `tabla`,
  regla de `infra/.env`, restaurado idéntico): **73 aprobadas**, 45 omitidas a propósito y solo las
  2 del chat de orientación fallidas (la clave del proveedor). Pasaron el ingreso del evaluador y la
  presentación de la bodega solo con el teclado (SC-008) y el desborde de todas las direcciones.

---

## Fase 9: Historia 7 - La decisión y la evidencia quedan registradas (P3)

**Objetivo**: el ADR-013, la evidencia y la sección del informe del Sprint 2.

- [X] T057 [P] [US7] Escribir el **ADR-013: Identidad visual del portal** en
  `docs/01-analisis-de-sistema/07-decisiones-arquitectonicas.md`, con:
  - la paleta esmeralda, con un enlace a contracts/tema-018.md;
  - los 3 ajustes aceptados para AA;
  - el velo suave con el recuadro, y su contraste;
  - el escudo y la foto en WebP, con sus tamaños y cómo se regeneran (`imagenes-018.sh`);
  - los íconos propios con `CIcon`;
  - el código como un solo campo;
  - los textos fijos por licencia, con su riesgo;
  - los contadores, y su reemplazo cuando la API habilite `vencenAntesDe`.

  Agregar una línea en la tabla de ADR si la hay.
- [X] T058 [US7] Agregar la sección "12. Rediseño visual del portal (018)" en
  `docs/08-sprint-2/README.md`:
  - las capturas **antes y después**, en celular y escritorio, enlazando a
    `evidencias/rediseno-018/antes/` y `despues/`;
  - los puntajes reales de Lighthouse;
  - las pruebas, tal como salgan en la fase 10;
  - una fila en la tabla de funcionalidades.

  Esta tarea se completa con los números de la fase 10.

**Punto de control**: commit `docs(018): ADR-013 e informe del Sprint 2`. Se hace con el cierre si los
números todavía no están.

---

## Fase 10: Cierre y transversales

- [X] T059 Lighthouse 12.8.2 con `tests/e2e/apoyo/lighthouse-medida.mjs --pantallas
  portada,licencia,identidad,consulta,ingresar,bandeja,tablero`, una pantalla a la vez, contra el
  compose en modo `tabla` (con la regla de `infra/.env`).
  - **Metas**: accesibilidad **100** en las 7 pantallas, en claro y oscuro (SC-001), y rendimiento de
    la portada de **95 o más en claro y en oscuro**, como mediana de 3 corridas (SC-002).
  - **CSS del portal público**: medir los KB transferidos del CSS que bloquea el primer pintado de la
    portada y compararlos con la línea de la 015 (menos de 25.4 KB). Si sube, explicarlo en la
    evidencia; los estilos del personal deben seguir solo en `tema-personal.scss`.
  - **Si la portada no llega a 95**: probar la precarga solo en la portada (research R-02) y anotar el
    resultado.
  - **Evidencia**: `docs/08-sprint-2/evidencias/rediseno-018/lighthouse.md`.
- [X] T060 Tomar las capturas de **después** con `CAPTURAS=despues`, en
  `docs/08-sprint-2/evidencias/rediseno-018/despues/`, con las mismas pantallas, tamaños y modos de
  T001. Mostrar las capturas a la usuaria, antes y después, y anotar su conformidad o sus pedidos
  (SC-009).
- [X] T061 Correr todas las E2E (`npm run e2e`) en celular y escritorio, en modo `tabla` y con la regla
  de `infra/.env`. Deben pasar las rutas A y B, la bodega, `diseno.spec.ts`, `perfil.spec.ts` y
  `rediseno.spec.ts`. Lo que falle por una causa ajena a la 018 (por ejemplo, el chat con la clave del
  proveedor) se anota, sin tocar la clave.
- [X] T062 [P] Puertas del portal:
  - `npm run formato`, `npm run lint` y `npm run typecheck -w @licencias/web`;
  - `npm run test -w @licencias/web` con todas en verde;
  - anotar el número de pruebas, antes 734.
- [X] T063 [P] Comprobar que la API no cambió:
  - `git diff main --stat -- apps/api docs/06-contrato-api docs/05-modelo-de-datos` vacío (SC-007);
  - las unitarias de la API en verde;
  - la integración contra los temporales `pg-pruebas-ci` (5433) y `redis-pruebas-ci` (6380), con
    `prisma migrate deploy`, `--runInBand` y los contenedores borrados al final;
  - la regla de dependencia y el contrato válido.
- [ ] T064 Recorrer el quickstart (escenarios 1 a 7) y anotar el resultado.
  - **Lector de pantalla (SC-008)**: con NVDA y Chrome, recorrer la presentación de la bodega y el
    ingreso del personal, y anotar lo que se anuncia en el tipo de persona, el indicador de pasos, el
    campo del código, el aviso de vencimiento y la línea de tiempo.
  - **En `tasks.md`**: el estado de cada fase con los resultados reales, como en la 016.
  - **En `docs/08-sprint-2/README.md`**: completar T058 con los números.
  - **En `README.md`**: actualizarlo si describe el aspecto del portal.

**Punto de control**: commit `docs(018): cierre, Lighthouse, capturas y evidencia`. Sin push.

**Estado del cierre (2026-12-02)**, con resultados reales:

- **`infra/.env`**: para Lighthouse, las capturas y las E2E se comentó solo la línea
  `IDENTIFICACION_MODO=demostracion` y se reconstruyeron la API y el portal en modo `tabla`; al
  terminar se restauró idéntico (`cmp`), la API volvió a `demostracion` con su aviso y se borró el
  respaldo.
- **T057 y T058**: ADR-013 en `docs/01-analisis-de-sistema/07-decisiones-arquitectonicas.md` (y en la
  tabla de ADR); sección 12 y fila de la 018 en `docs/08-sprint-2/README.md`; el README describe la
  identidad visual y deja de decir que el primario es `#0b5394`.
- **T059 (Lighthouse 12.8.2, mediana de 3, móvil)**: la primera medición dio **94** en la portada en
  claro (bajaba la foto de 960 px), **96 de accesibilidad en la bandeja** (página activa de la
  paginación a 4.26:1) y `label-content-name-mismatch` en las públicas (faltaba un espacio en la
  marca). Corregidos con una foto de 720 px, la página activa con las fichas de la paleta (y su
  pareja en `contraste.test.ts`) y el espacio. Medición final: **accesibilidad 100 en las 7
  pantallas y en los 2 modos, sin auditorías fallidas**; rendimiento: portada **96** (claro y
  oscuro), detalle, identidad, consulta e ingresar 98, bandeja y tablero 96. CSS público de 19.7 KB
  transferidos (menos de 25.4 KB). Evidencia: `docs/08-sprint-2/evidencias/rediseno-018/lighthouse.md`.
- **T060**: 40 capturas de **después** en `docs/08-sprint-2/evidencias/rediseno-018/despues/`.
  **La usuaria revisó las capturas y está conforme (SC-009, 2026-12-02).** A su pedido, las 80
  capturas (antes y después) se pasaron de PNG a WebP (calidad 82, en un contenedor temporal con
  `cwebp`): de 16.6 MB a 8.5 MB, con los enlaces del informe actualizados. `capturas.spec.ts` sigue
  escribiendo PNG (Playwright solo guarda PNG o JPEG): una corrida nueva con `CAPTURAS_CARPETA=
  rediseno-018` se convierte igual.
- **T061 (E2E)**: **73 aprobadas**, 45 omitidas a propósito y 2 fallidas: las del chat de
  orientación (la clave del proveedor en `infra/.env`, no se tocó).
- **T062**: portal **1029 de 1029** en 77 archivos (734 antes de la 018); formato, lint y tipos en
  verde; `vite build` en verde.
- **T063**: `git diff main` vacío en `apps/api`, `docs/06-contrato-api`, `docs/05-modelo-de-datos` y
  `packages/contracts` (SC-007). API: unitarias **1574 de 1574**, integración **789 de 789** contra
  PostgreSQL (5433) y Redis (6380) temporales, ya borrados; regla de dependencia sin violaciones
  (388 módulos); contrato válido (los 6 avisos de siempre).
- **T064 (quickstart)**: los escenarios 1 a 6 los recorren las E2E (`rediseno.spec.ts`, la bodega y
  las rutas A y B) y las pruebas del portal, y el 7 son estas puertas. Diferencia anotada: el diagrama
  de estados de `docs/03-diseno-de-software/diseno-interno/diseno-interno-de-modulos.md` no refleja
  que, con tasa 0, la evaluación pasa a PAGADO sin pendiente de pago, ni que la ruta C pasa por la
  evaluación (la línea de tiempo usa el camino real de la API). La usuaria pidió dejarlo para **un cambio aparte** (no se toca en la 018). **Pendiente**: el recorrido con un
  lector de pantalla (NVDA y Chrome), que no se puede hacer desde esta sesión (la usuaria lo deja para
  después); los recorridos solo
  con teclado sí pasan en las E2E.

---

## Dependencias y orden

### Entre fases

- **Fase 1 (preparación)**: sin dependencias. **T001 va antes que cualquier cambio de estilo**,
  porque son las capturas de antes.
- **Fase 2 (base)**: depende de la fase 1 (paleta, imágenes e íconos) y bloquea todas las historias.
- **Historias 1 y 2 (P1)**: dependen solo de la base. La 2 usa `licencias-textos.ts` (T020) para el
  ícono, así que va después de T020.
- **Historia 3 (P1)**: depende de la base. `CampoCodigo` (T034) también lo usa la historia 5.
- **Historia 4 (P2)**: depende solo de la base.
- **Historia 5 (P2)**: depende de T034.
- **Historia 6 (P2)**: depende de la base (y de T010 para las iniciales, que ya están en la base).
- **Historia 7 (P3)**: el ADR puede ir en cualquier momento después de la fase 1; el informe necesita
  los números de la fase 10.
- **Fase 10**: depende de todas las historias.

### Dentro de cada historia

- La prueba primero, y debe fallar.
- Luego las funciones puras (textos, etapas, semáforo e iniciales), los componentes y por último las
  páginas.
- Las E2E se ajustan al final de la historia que cambia lo que buscan (la 3 y la 5).

### Oportunidades en paralelo

- **Fase 1**: T003, T006, T007 y T008 (otros archivos), después de T002 y T004.
- **Fase 2**: T009 y T010 con T011 y T014.
- **Historia 1**: T017, T018 y T019 juntas, y T020 en paralelo con las pruebas.
- **Historia 3**: las pruebas T026 a T032 juntas, y T033, T034 y T035 juntas.
- **Historia 6**: T048 a T051 juntas, y T052 con T053.
- **Entre historias**: con la base lista, la 1, la 3, la 4 y la 6 tocan archivos distintos y pueden
  avanzar en paralelo. La 2 y la 5 esperan a T020 y a T034.

## Ejemplo en paralelo: historia 3

```text
Pruebas a la vez:   T026 IndicadorPasos.test.tsx · T027 CampoCodigo.test.tsx · T028 VenceCodigo.test.tsx
                    T029 CamposIdentidad.test.tsx · T030 Identidad.test.tsx · T031 Solicitud.test.tsx · T032 Comprobante.test.tsx
Componentes a la vez: T033 IndicadorPasos.tsx · T034 CampoCodigo.tsx · T035 VenceCodigo.tsx
Después, en orden:    T036 CamposIdentidad → T037 Identidad → T038 FormularioSolicitud → T039 Solicitud y Comprobante → T040 E2E
```

## Estrategia

### Primero lo mínimo (MVP)

Fases 1 y 2 y la historia 1. Con eso, la portada y todas las cabeceras ya tienen la identidad de
Huanta, y se puede mostrar a la usuaria antes de seguir.

### Entrega por partes, con un commit por fase y sin push

1. Preparación (incluye las capturas de antes).
2. Base común.
3. La historia 1 (MVP) y, luego, la historia 2.
4. La historia 3, con las E2E de presentar en verde.
5. Las historias 4, 5 y 6.
6. La historia 7 y el cierre: Lighthouse, capturas de después, todas las pruebas y `git diff` de la
   API vacío.

Al terminar cada fase nos detenemos y se le muestran a la usuaria las pruebas, como en la 016.

## Notas

- Los nombres de las pruebas y componentes están en español (principio IV).
- Ninguna tarea toca `apps/api`, `docs/06-contrato-api` ni `docs/05-modelo-de-datos`. Si alguna lo
  necesitara, se detiene y se consulta a la usuaria.
- Ningún dato personal va a la URL ni a los registros. Las capturas y mediciones usan datos ficticios
  (`40000003` y los usuarios de la semilla).

## Cambio posterior al PR #50: enlaces "Licencias" y "Consultar" en la cabecera (2026-12-02)

Pedido de la usuaria antes de fusionar. Antes de la 018 la cabecera no tenía estos enlaces (eran
botones de la portada); la maqueta los excluía.

- `DisenoPublico`: `<nav aria-label="Navegación principal">` con "Licencias" (`/#licencias`) y
  "Consultar" (`/consulta`) a la izquierda del selector de modo, con `aria-current="page"` en el de
  la página actual (subrayado). En el celular, segunda fila: la marca se encoge (base 0) para
  compartir la primera con el modo y el acceso.
- `Inicio`: con `#licencias`, el foco (y el desplazamiento) va a "Elige tu licencia" (`id="licencias"`,
  `tabIndex={-1}`), también si ya se estaba en la portada.
- Pruebas: `DisenoPublico.test.tsx` (3 nuevas en lugar de "no tiene enlaces"), `Inicio.test.tsx` (1
  nueva) y `rediseno.spec.ts` (la cabecera los tiene y "Acceso del personal" sigue entero a 360 px).
- Resultados: portal **1032 de 1032**; E2E `rediseno.spec.ts` y `diseno.spec.ts` **45 aprobadas** (5
  omitidas a propósito), sin desborde en las 25 direcciones; Lighthouse (1 corrida) en portada,
  detalle, identidad, consulta e ingresar: **accesibilidad 100** en claro y oscuro, sin auditorías
  fallidas, portada 96. `infra/.env`: solo la línea del modo, restaurado idéntico.

