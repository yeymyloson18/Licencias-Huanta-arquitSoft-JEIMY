# Investigación: Rediseño visual del portal con la identidad de Huanta (018)

**Fecha**: 2026-12-01. **Entrada**: [spec.md](spec.md), la maqueta aprobada
`docs/sdd/018-recursos/maqueta-018.html` y el portal actual (`apps/web`, después de la 013, la 015 y
la 016).

No quedaban marcas de clarificación en la especificación (P1: A y P2: A). Lo que sigue resuelve cómo
construirlo. Cada decisión trae lo elegido, por qué y qué más se consideró.

## Hallazgos sobre la maqueta y el portal

Se midieron antes de decidir:

- **Contraste de la maqueta**:
  - El botón principal (texto blanco sobre `#0e8f99`) da **3.88:1**, y el texto normal necesita 4.5.
  - "HUANTA" (`#138A72` sobre `#E2F4EF`) da 3.75:1. Cumple solo como texto grande.
  - El velo de la portada (40 % a 55 %) no garantiza 4.5:1 con el subtítulo blanco sobre una zona
    clara de la foto: en el peor caso da 3.23:1.
  - El resto de la paleta pasa: `#0B4A63` sobre `#CFEAF7`, 7.71; blanco sobre `#0B4F55`, 9.28;
    `#4b6b70` sobre `#f6fbfc`, 5.53.
- **Imágenes**:
  - El escudo es un PNG de 396×480 **sin transparencia** (fondo blanco `#FEFEFE`) y pesa 244 KB.
  - La foto es un JPG de 960×715 que pesa 186 KB.
  - No hay herramientas de imagen instaladas (ni Pillow, ni sharp, ni cwebp); sí hay Docker.
- **Íconos**: la maqueta usa Tabler Icons desde un CDN. La 013 decidió dibujar trazos propios con
  `CIcon` de `@coreui/icons-react` (`componentes/diseno/iconos.ts`), sin el paquete `@coreui/icons`.
- **Catálogo**: `RecetaResumen` trae código, nombre, tipo, ruta, tasa, plazo y "exige RUC". No trae
  descripción corta, aviso de condiciones ni el orden del ITSE. Los nombres son largos ("Licencia de
  funcionamiento – riesgo bajo"); la maqueta usa nombres cortos ("Riesgo bajo") y pone primero la
  bodega.
- **Código de un solo uso**:
  - El desafío trae `venceEn` y `celularEnmascarado`.
  - La API **no** tiene una espera fija entre reenvíos: los límites llegan como 429 con
    `reintentarEn`.
  - Hoy el código se escribe en un campo con la etiqueta "Código de verificación" (administrado) o
    "Código" (personal), con `autocomplete="one-time-code"`.
- **Bandeja**:
  - `GET /expedientes` filtra por estado y ruta, devuelve `total`, `vencePlazoEn` y
    `diasHabilesRestantes`, con `porPagina` de hasta 50.
  - `vencenAntesDe` y `asignadosAMi` responden 422.
  - Las alertas de plazo son solo de la jefatura.
- **Estados por ruta**: salen de `apps/api/src/modulos/tramites/dominio/maquina-estados.ts`.
- **Seguridad del portal**: la CSP permite imágenes propias (`img-src 'self' data:`) y no permite
  estilos en línea. La 015 dejó en cero los estilos y scripts en línea.

## R-01. Imágenes: conversión reproducible a WebP

**Decisión**: un script `apps/web/scripts/imagenes-018.sh` convierte los originales con ImageMagick y
`cwebp` dentro de un contenedor temporal (`alpine` con `imagemagick` y `libwebp-tools`). Sus salidas
se versionan en `apps/web/src/assets/018/` y se importan desde el código, así Vite les pone una huella
en el nombre y nginx o Caddy las sirven con la caché larga de `/assets/`.

| Archivo | Tamaño | Meta |
| --- | --- | --- |
| `escudo-huanta.webp` | 128 px de alto (el doble de los 64 px que ocupa en la cabecera, para pantallas de alta densidad; pedido de la usuaria) | ≤ 20 KB |
| `plaza-huanta-640.webp` y `plaza-huanta-960.webp` | 640 y 960 de ancho, con `srcset` y `sizes` | ≤ 80 KB cada una (SC-003) |

Una prueba Jest del portal comprueba los tamaños en bytes de los archivos versionados.

El fondo blanco del escudo se vuelve transparente **solo donde toca los bordes**: un relleno desde
las 4 esquinas con poca tolerancia, para no borrar los blancos internos del escudo. Si el contorno
queda mal en la revisión visual, el escudo va sobre una insignia blanca redonda y conserva su fondo.
En los dos casos no se altera el dibujo del escudo.

**Por qué**:
- Es reproducible sin agregar dependencias al proyecto.
- Docker ya está.
- Con la huella en el nombre, la caché inmutable vale sin riesgo.
- Los originales se quedan en `docs/` y no se sirven (FR-024).

**Alternativas**:
- `sharp` como dependencia de desarrollo: agrega un binario nativo para una tarea de una sola vez.
- Convertir con el canvas de Chrome: no es reproducible desde la línea de comandos.
- `public/` sin huella: obliga a caché corta o a cambiar el nombre a mano.

## R-02. La foto de la portada: `<img>` con prioridad, no fondo CSS

**Decisión**: la foto es un `<img>` dentro de la portada, con estas propiedades:
- `alt=""` y `aria-hidden`, porque es decorativa;
- `width` y `height`, `srcset` y `sizes`;
- `fetchpriority="high"`, `loading="eager"` y `decoding="async"`;
- `object-fit: cover`, con el velo y el texto encima.

El contenedor tiene de fondo el color del velo, así el texto se lee antes de que llegue la foto, y no
hay salto de diseño (la altura la fija el CSS).

No se agrega un `preload` en `index.html`: cargaría la foto en todas las rutas, también en el área
del personal. Si la portada no llega a 95, la siguiente medida es un `<link rel="preload">` que se
inserte solo en la portada, y se anota en la evidencia.

**Por qué**:
- Un fondo CSS no admite `fetchpriority` ni `srcset` sin `image-set` y se descubre tarde.
- El `<img>` lo encuentra el navegador en cuanto React pinta la portada.

**Alternativas**:
- Fondo CSS con `image-set()`: se descubre tarde y no tiene prioridad.
- Precarga global: penaliza las demás rutas.

## R-03. Velo suave sobre la foto y recuadro detrás del texto (decisión de la usuaria)

**Decisión**: la usuaria la eligió al revisar el plan, en lugar del velo del 70 %.

- **Velo**: el color de la maqueta (`rgb(10, 62, 54)`) al **35 %** sobre toda la foto, así la plaza
  se ve. Queda por debajo del tope de 40 % que pidió la usuaria.
- **Recuadro**: solo detrás del título y el subtítulo hay un recuadro del mismo color al **65 %**.
  - Tiene bordes redondeados (12 px, como las tarjetas) y un relleno interior.
  - Su ancho se ajusta al texto, hasta unos 560 px como en la maqueta.
  - Las 2 tarjetas blancas quedan fuera del recuadro, porque ya tienen su propio fondo.
- **Texto**: blanco y sin sombra, porque no la necesita.

**Contraste medido** con la fórmula de WCAG, en el peor caso (una zona de la foto completamente
blanca):

| Capas debajo del texto blanco | Contraste |
| --- | --- |
| Solo el velo del 35 %, sin recuadro | 1.99 (por eso no puede haber texto fuera del recuadro) |
| Velo del 35 % y recuadro del 65 % | **6.05** (el texto normal necesita 4.5 y el título grande, 3) |
| Mientras la foto no carga (fondo sólido del color del velo) | 11.96 |

Con un velo del 40 %, el mismo recuadro da 6.38, así que el margen es amplio. `contraste.test.ts`
agrega esta pareja como el compuesto del peor caso (blanco, luego el velo y luego el recuadro). Si un
cambio en las opacidades la baja de 4.5, la prueba falla.

**Por qué**:
- La plaza se ve casi como en la maqueta, y el texto cumple AA en cualquier zona de la foto.
- Lighthouse no puede medir el contraste sobre imágenes (lo marca como "incompleto"), así que la
  garantía tiene que salir del cálculo y de la prueba.

**Alternativas**:
- Un velo del 70 % en toda la foto: cumplía AA pero oscurecía la plaza. La usuaria lo descartó.
- Dejar la maqueta tal cual (40–55 % sin recuadro): falla AA en las zonas claras de la foto, con 3.23
  en el peor caso.

## R-04. Paleta: una sola fuente, con el botón principal oscurecido para AA

**Decisión**:
- **Dónde viven los colores**: en `estilos/_variables-municipalidad.scss`, y se reflejan en
  `estilos/paleta.ts`, como en la 013. `tema.test.ts` compara las dos con el CSS compilado y
  `contraste.test.ts` comprueba cada pareja.
- **Primario**: el azul `#0b5394` deja de ser el primario. El tema de CoreUI pasa a la paleta
  esmeralda, en claro y en oscuro.
- **Ajustes frente a la maqueta**, que son los mínimos para AA:
  - El botón principal usa **`#0b7a83`** (blanco encima: 5.09:1) en lugar de `#0e8f99` (3.88:1). El
    borde del botón secundario puede seguir en `#0e8f99`, porque es un componente y le basta 3:1.
  - "HUANTA" queda en `#138A72` y **siempre como texto grande**: 24 px o más, o 19 px o más en
    negrita, también en el celular.
- **Modo oscuro**: lo proponemos nosotros, porque la maqueta no lo trae. La tabla completa con cada
  contraste medido está en [contracts/tema-018.md](contracts/tema-018.md).

**Por qué**:
- La usuaria exige AA en claro y en oscuro.
- Cambiar el tono rompería "respétala en colores"; oscurecerlo un poco lo conserva.

**Alternativas**:
- Texto oscuro sobre `#0e8f99`: cambia más el aspecto.
- Dejar 3.88:1: incumple AA y la condición de calidad.

## R-05. Íconos: trazos propios con CIcon, como en la 013

**Decisión**:
- Se amplía `componentes/diseno/iconos.ts` con los íconos de la maqueta, dibujados con trazos
  propios simples en `currentColor`:
  - de la portada y las licencias: tienda, edificio, ayuda, lupa, lista, marca, información,
    flechas, enviar, reloj;
  - del ingreso y el personal: escudo con candado, ojo, bandeja, campana, persona, salir, alerta,
    entrada de documentos, caja, portapapeles, barras, engranaje, personas, libro, ubicación.
- Cada licencia tiene su ícono (R-06).
- No se instala `@coreui/icons` ni se carga Tabler.

**Por qué**:
- Es la librería que ya usa el proyecto (`@coreui/icons-react`, FR-004).
- No depende de ningún CDN.
- Siguen el color del texto en los dos modos.
- Es la misma decisión de la 013 (R-01), que no copia los dibujos de terceros.

**Alternativas**:
- Paquete `@coreui/icons`: unos 1,500 íconos para usar unos 30.
- Tabler desde un CDN: prohibido por FR-004 y por la CSP.

## R-06. Textos fijos por licencia (P1: A)

**Decisión**: un módulo `componentes/licencias-textos.ts` asocia cada código del catálogo con su
texto de la maqueta.

| Campo | Contenido |
| --- | --- |
| `icono` | El ícono de la licencia |
| `titulo` | El nombre corto de la maqueta |
| `descripcion` | La descripción de la maqueta |
| `aviso` | Opcional; hoy solo lo tiene la bodega |
| `orden` | La bodega primero y luego del LIC-01 al LIC-08, como en la maqueta |

Reglas:
- La tarjeta muestra el título corto y el **nombre completo del catálogo** queda en el detalle y en el
  nombre accesible del enlace. Así el lector de pantalla dice el nombre oficial.
- La tasa y el plazo salen **siempre** de la API.
- Una licencia que no está en el módulo usa el ícono genérico, su nombre del catálogo y ninguna
  descripción ni aviso, y va al final en el orden de la API.

**Riesgo anotado**: la descripción de la maqueta incluye el orden del ITSE ("ITSE posterior"). Si el
administrador cambia el orden del ITSE de una receta, la descripción queda desactualizada hasta que
se edite el módulo. Se acepta porque la usuaria eligió textos fijos; el ADR lo deja escrito.

**Alternativas**: las de la pregunta 1 (omitir los textos o agregarlos al catálogo), descartadas por la
usuaria.

## R-07. Código de 6 dígitos: un solo campo dibujado como 6 casillas

**Decisión**: un componente `CampoCodigo` con **un solo `<input>`**:
- **Atributos**: `inputMode="numeric"`, `autoComplete="one-time-code"`, `maxLength={6}` y
  `pattern="[0-9]{6}"`, con la misma etiqueta de hoy ("Código de verificación" o "Código").
- **Dibujo**: encima van 6 casillas decorativas (`aria-hidden`) que muestran cada dígito y resaltan la
  casilla donde está el cursor. El texto del campo es transparente.
- **Al pegar o escribir**: se quitan los caracteres que no son dígitos, así "123 456" o "123-456"
  llenan las 6 casillas. Si lo pegado no tiene 6 dígitos, se ve lo que entró y el aviso de que faltan
  dígitos.

**Por qué**:
- **Lector de pantalla**: anuncia un solo campo y lee lo escrito.
- **Comportamiento nativo**: pegar el código completo y la sugerencia del celular funcionan sin
  código extra; con 6 campos, iOS pega todo en el primero.
- **Teclado**: borrar y avanzar son los del navegador.
- **E2E**: las pruebas actuales (`getByLabel('Código de verificación').fill(...)`) siguen sirviendo.
- **En la especificación**: se ajustó la historia 3 y FR-014. Ahora dicen "un solo campo de 6 dígitos;
  las casillas son su dibujo".

**Alternativas**:
- **6 campos separados** con foco automático:
  - el lector de pantalla anuncia 6 campos;
  - pegar y la sugerencia del celular necesitan código especial y fallan en iOS;
  - habría que reescribir las E2E.
- **Una librería** (`input-otp`): agrega una dependencia para algo que caben en unas 80 líneas.

## R-08. Vencimiento del código y "pedir otro"

**Decisión**:
- **Vencimiento**: el aviso "El código vence en m:ss" se calcula con el `venceEn` del desafío y se
  actualiza cada segundo en pantalla. Para el lector de pantalla, solo se anuncia (`aria-live`) al
  quedar 1 minuto y al vencer, así no habla cada segundo. Al vencer, el botón de confirmar se
  desactiva y se invita a pedir otro.
- **Pedir otro**: el botón está siempre disponible, porque la API no tiene una espera fija entre
  reenvíos. Si la API responde 429, se muestra el mensaje de bloqueo de hoy con su `reintentarEn`.
- **Texto**: el de la maqueta, sin inventar la espera: "¿No llegó? Pide otro."
- **Permiso de 30 minutos**: el `TiempoRestante` de la solicitud no cambia.

**Por qué**: FR-015 pide los mismos tiempos y límites de hoy. Una espera inventada en el portal
mentiría o se desincronizaría de la API.

**Alternativa**: una espera de 1 minuto solo en el portal. Es una regla nueva sin respaldo en la API,
y se descartó.

## R-09. Indicador de 5 pasos

**Decisión**: un componente `IndicadorPasos` que recibe el paso actual, del 1 al 5, y dibuja una
`<ol>`:
- El paso actual lleva `aria-current="step"`.
- Los completados llevan una marca y el texto oculto "completado".
- Los pendientes, el texto oculto "pendiente".
- El título del paso dice "Paso n de 5: …".

**Dónde se usa**:

| Paso | Pantalla |
| --- | --- |
| 1 Identidad y 2 Código | `/tramite/identidad`, según haya desafío o no |
| 3 Datos y 4 Documentos | `/tramite/solicitud` (R-10) |
| 5 Listo | `/tramite/comprobante/:numero` |

**Dónde no se usa**: al subsanar (`?subsanar=`) ni en la mesa de partes, que no son la presentación
en línea.

**Por qué**: con `aria-current="step"` el lector de pantalla anuncia el paso actual. No se toca la
navegación.

**Alternativa**: el componente de pasos de CoreUI Pro. Es de pago y no está en el proyecto.

## R-10. Datos y documentos en dos pasos dentro de la misma pantalla (P2: A)

**Decisión**: `FormularioSolicitud` recibe una propiedad `enPasos`, que solo usa la presentación en
línea.

1. **Paso 3** muestra las secciones "Titular" y "Establecimiento" y el botón **"Continuar"**. Al
   pulsarlo, se validan esos campos con la validación de hoy. Si falta algo, no se avanza y el foco
   va al resumen de errores.
2. **Paso 4** muestra "Documentos", el botón **"Volver a los datos"** y el botón de envío de hoy.
3. Al cambiar de paso, el foco va al título del paso.
4. Lo escrito vive en el estado del formulario, que no se desmonta, así que ir y volver no pierde
   nada.
5. El envío sigue siendo uno solo y la dirección no cambia.

La mesa de partes sigue con todo en una pantalla, sin `enPasos`.

**Por qué**: el indicador queda exacto sin tocar rutas ni la API. Es el mínimo cambio de flujo.

**Alternativa**: dos rutas nuevas. Cambia las direcciones, lo que prohíbe FR-002.

## R-11. Tipo de persona como tarjetas seleccionables

**Decisión**: se conservan los `<input type="radio">` del grupo "Tipo de persona" de la 016, con sus
etiquetas "Persona natural" y "Persona jurídica (empresa)". Cada etiqueta se dibuja como una tarjeta
grande con su ícono:
- la elegida tiene el borde y el fondo esmeralda;
- el foco se ve en la tarjeta (`:has(:focus-visible)`).

**Por qué**:
- Las flechas, el anuncio de "1 de 2" y la validación son los nativos.
- Las E2E (`getByLabel('Persona natural')`) no cambian.

**Alternativa**: botones con `aria-pressed`. Pierden la semántica de grupo y el manejo con flechas.

## R-12. Línea de tiempo de la consulta

**Decisión**: un componente `LineaTiempo` y una función pura `etapasDe(estado, ruta, historial)`.

- **Cumplidas**: los registros del historial, en orden y con su fecha, en verde con una marca.
- **Actual**: el estado del expediente, en esmeralda.
- **Pendientes**: los estados que siguen en la secuencia de su ruta, en gris y sin fecha:

| Ruta | Secuencia |
| --- | --- |
| A | REGISTRADO → EN_EVALUACION → PENDIENTE_PAGO → PAGADO → APROBADO → LICENCIA_EMITIDA → ITSE_POSTERIOR_PENDIENTE → FINALIZADO |
| B | REGISTRADO → EN_EVALUACION → PENDIENTE_PAGO → PAGADO → EN_INSPECCION → LICENCIA_EMITIDA → FINALIZADO |
| C | REGISTRADO → EN_EVALUACION → PENDIENTE_PAGO → PAGADO → APROBADO → LICENCIA_PROVISIONAL |

  Las secuencias se copian de la máquina de estados de la API.
- **Estados especiales**:
  - DENEGADO, DERIVADO_A_FISCALIZACION y FINALIZADO no tienen pendientes.
  - Si el estado es OBSERVADO, es el actual y los pendientes siguen desde EN_EVALUACION, porque
    subsanar vuelve ahí.
- **Textos**: las descripciones de `componentes/estados.ts`, las mismas de la insignia.
- **Lector de pantalla**: cada etapa dice "hecho", "actual" o "pendiente" en texto oculto, no solo con
  el color.

**Por qué**: usa solo lo que ya devuelve la consulta (el historial y la ruta). Es una función pura y
se prueba sin pantalla.

**Alternativas**:
- Mostrar solo el historial: no hay "pendiente", y la maqueta lo pide.
- Pedir las etapas a la API: cambia la API.

## R-13. Contadores de la bandeja con totales reales

**Decisión**:

- **"Por evaluar"**: la suma de los `total` de `estado=REGISTRADO` y `estado=EN_EVALUACION`, con
  `porPagina=1`. Son 2 peticiones baratas.
- **"Por vencer" y "Vencidos"**:
  - Se cuentan leyendo las páginas (`porPagina=50`) de los 5 estados en trámite que vigila la 006:
    REGISTRADO, EN_EVALUACION, PAGADO, EN_INSPECCION y APROBADO.
  - Se usa `diasHabilesRestantes`: vencidos si es menor que 0, por vencer si va de 0 a 2.
  - Se piden en paralelo con un tope de **4 páginas por estado** (200 expedientes).
  - Si se alcanza el tope, el contador muestra "200+" y no un número inexacto.
- **Cuántas lecturas**: como mínimo 7 (los 2 totales y la primera página de los 5 estados) y como
  máximo 22 (los 2 totales y 4 páginas de los 5 estados), al abrir la bandeja.
- **Cuándo se calculan**: una vez al abrir la bandeja, no en cada cambio de página.
- **Si falla una petición**: ese contador no se muestra, en lugar de mostrar un número falso.

**Por qué**:
- FR-019 prohíbe contar con una sola página.
- El filtro `vencenAntesDe` existe en el contrato pero responde 422, y la API no se cambia.
- En Huanta los expedientes en trámite son decenas o pocos cientos (de 1 a 4 páginas por estado).
- Cuando la API habilite `vencenAntesDe`, se reemplaza por 2 peticiones. Queda anotado en el ADR.

**Alternativas**:
- Contar la página visible: lo prohíbe FR-019.
- Las alertas de plazo: solo son de la jefatura.
- No mostrar "por vencer" ni "vencidos": se aparta de la maqueta sin necesidad.

## R-14. Semáforo del plazo

**Decisión**: una función pura `semaforoDe(diasHabilesRestantes)` y un componente `Semaforo`, con ícono
y texto además del color:

| Días hábiles restantes | Color e ícono | Texto |
| --- | --- | --- |
| Menos de 0 | Rojo, alerta | "Vencido hace N día(s)" |
| 0 | Ámbar, reloj | "Vence hoy" |
| 1 | Ámbar, reloj | "Vence mañana" |
| 2 | Ámbar, reloj | "Vence en 2 días hábiles" |
| Más de 2 | Verde, marca | "N días hábiles" |
| Sin plazo | Sin semáforo | — |

Los colores de las insignias pasan AA en los dos modos (contracts/tema-018.md).

**Por qué**: es el mismo umbral de la 006 (FR-020). En la maqueta, "2 días hábiles" aparece en verde,
pero sus números son de ejemplo.

## R-15. Menú lateral, iniciales y cabecera del área del personal

**Decisión**:
- **Menú lateral**: se conserva el de la 013 (`CSidebar` y opciones por rol en `opcionesMenu.ts`). La
  opción activa ya viene de la ruta y se resalta con el estilo de la maqueta.
- **Bloque del usuario**, arriba del menú:
  - un círculo con las **iniciales** (primera letra de las dos primeras palabras de `nombreCompleto`;
    una sola si tiene una sola palabra);
  - el rol principal en texto pequeño y el nombre.
  - El círculo es `aria-hidden`, porque el nombre ya está escrito.
- **Marca**: la del menú lateral pasa a ser el escudo con "HUANTA". En el área del personal no aparece
  "Acceso del personal": ya está el desplegable del usuario. El selector de modo sigue en la barra.

**Por qué**: reutiliza lo que ya funciona y está probado (la 013), y solo cambia el aspecto.

## R-16. Cabecera pública y pie

**Decisión**:
- **Cabecera pública** (`DisenoPublico`): el escudo y el texto en dos líneas, dentro de un enlace a la
  portada con el nombre accesible "Municipalidad Provincial de Huanta, ir a la portada".
- **Botón de la derecha**:
  - sin sesión, "Acceso del personal" en celeste;
  - con sesión, "Ir a mi trabajo", como hoy (supuesto de la especificación);
  - mientras se comprueba la sesión, se mantiene la reserva de espacio de la 013 contra el salto de
    diseño.
- **En el celular**: el escudo baja a 48 px y "HUANTA" queda como texto grande. El botón sigue
  diciendo **"Acceso del personal"** (decisión de la usuaria en el análisis): si no cabe en una línea,
  pasa a dos líneas con letra más pequeña (14 px como mínimo), y el ícono del botón se oculta. La
  prueba de desborde a 360 px (T016) lo comprueba.
- **Pie**: `pie.ts` pasa a las dos líneas de la maqueta, con el ícono de ubicación. Es el mismo pie en
  los dos diseños.

**Por qué**: es la maqueta, con lo que ya existía de la 011 y la 013.

## R-17. El botón del chat "Pregúntanos" se queda

**Decisión**: la maqueta no muestra el botón flotante del chat de orientación (012), pero se conserva
con los colores nuevos.

**Por qué**:
- FR-002 no permite quitar funcionalidad.
- El chat es parte de la Fase 1 (enmienda 1.1.0 de la constitución).
- La maqueta es de pantallas, no un inventario de funciones.

## R-18. Medir y dejar evidencia

**Decisión**:
- **Lighthouse 12.8.2** con `tests/e2e/apoyo/lighthouse-medida.mjs`, ampliado con el detalle de
  licencia (`/licencias/LIC-09`) y la identidad (`/tramite/identidad?licencia=LIC-09`):
  - 7 pantallas por 2 modos, en móvil a 360×740 y con la mediana de 3 corridas para el rendimiento;
  - accesibilidad 100 en las 7 pantallas (SC-001) y rendimiento de la portada de 95 o más (SC-002).
- **Capturas**:
  - Con `tests/e2e/capturas.spec.ts`, en celular y escritorio y en claro y oscuro, en
    `docs/08-sprint-2/evidencias/rediseno-018/`.
  - Las de **antes** se toman al empezar la implementación, antes de cambiar el aspecto.
  - Se agregan a la lista las pantallas de detalle de licencia, identidad, código y consulta.
- **Desborde a 360 px**: una prueba E2E nueva comprueba que no hay desplazamiento horizontal
  (`scrollWidth ≤ clientWidth`) en cada pantalla medida (SC-004).
- **Recursos externos**: otra prueba E2E comprueba que ninguna petición sale del origen (SC-005).

**Por qué**: son las mismas herramientas de la 013, la 015 y la 016. La evidencia queda comparable.

## R-19. Pruebas que cambian

**Decisión**:
- **Pruebas Jest nuevas**, una por componente nuevo:
  - `CabeceraPublica` (o `DisenoPublico` ampliado), `TarjetaLicencia`, `IndicadorPasos`,
    `CampoCodigo`, `LineaTiempo` y `Semaforo`;
  - las funciones puras `etapasDe`, `semaforoDe` e `iniciales`;
  - una prueba de tamaño de las imágenes.
- **Pruebas Jest que se ajustan**: las que buscan textos o roles que cambian. Por ejemplo, el pie, el
  enlace "Municipalidad Provincial de Huanta" de la cabecera y el "Paso 1 de 2" de la identidad, que
  pasa a "Paso 1 de 5".
- **E2E**: `apoyo/recorridos.ts` agrega "Continuar" entre los datos y los documentos. Los campos del
  código conservan su etiqueta. Se revisan `diseno.spec.ts`, `ruta-a`, `ruta-b`, `bodega-sin-ruc` y
  `perfil` con lo que encuentren.
- **API**: no cambia. Igual se corren sus unitarias y su integración, contra PostgreSQL en 5433 y
  Redis en 6380, al cierre, para dejar constancia de FR-025.

## R-20. Sin dependencias nuevas

**Decisión**: no se agrega ningún paquete. Se usan CoreUI 5, `@coreui/icons-react`, React Router,
Testing Library y Playwright, que ya están. La conversión de imágenes corre en un contenedor temporal.

**Por qué**: menos superficie y el mismo presupuesto de JS que dejó la 015. La 018 no debe bajar el
rendimiento de las demás pantallas.
