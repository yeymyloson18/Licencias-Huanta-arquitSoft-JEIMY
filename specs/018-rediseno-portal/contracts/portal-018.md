# Contrato del portal: componentes y pantallas de la 018

Es lo que la 018 garantiza a quien usa el portal y a las pruebas. Las direcciones, la sesión, los
roles y las llamadas a la API **no cambian** (FR-002). El contrato de la API
(`docs/06-contrato-api/openapi.yaml`) tampoco: no hay cambios en él.

## Pantallas (sin cambios de dirección)

| Dirección | Qué cambia | Paso del indicador |
| --- | --- | --- |
| Todas las públicas | La cabecera con el escudo y el pie nuevo | — |
| `/` | Portada con foto, 2 tarjetas y "Elige tu licencia" | — |
| `/licencias/:codigo` | Detalle con 4 recuadros, requisitos, aviso y 2 botones | — |
| `/tramite/identidad?licencia=…` | Tipo de persona como tarjetas; código en casillas | 1 y 2 |
| `/tramite/identidad?subsanar=…` | El mismo estilo, sin el indicador | — |
| `/tramite/solicitud` | Datos y documentos en dos pasos (R-10) | 3 y 4 |
| `/tramite/comprobante/:numero` | El estilo de tarjeta | 5 |
| `/consulta` | La línea de tiempo | — |
| `/ingresar` | Correo y clave; el código de doble factor en casillas | — |
| `/personal/*` y `/admin/*` | Menú con iniciales, contadores y semáforo; tarjetas | — |

## Componentes nuevos o cambiados

Todos son de `apps/web/src/componentes/`. Cada uno tiene su prueba con Testing Library.

### `DisenoPublico` (cambia)

- **Marca**: un enlace a `/` con el escudo (`<img alt="Escudo de la Municipalidad Provincial de
  Huanta" width height>`) y el texto "MUNICIPALIDAD PROVINCIAL DE" / "HUANTA". Su nombre accesible
  incluye "Municipalidad Provincial de Huanta".
- **A la derecha**:
  - el `SelectorModo` de la 013, sin cambios;
  - sin sesión, el enlace "Acceso del personal" a `/ingresar`, con ese texto también en el celular
    (en dos líneas si no cabe); con sesión, "Ir a mi trabajo";
  - en `/ingresar` no se muestra ninguno de los dos, como hoy.
- **Navegación principal** (`<nav aria-label="Navegación principal">`, a la izquierda del selector de
  modo; cambio de la usuaria antes de fusionar el PR #50): "Licencias" a `/#licencias` (la portada
  enfoca "Elige tu licencia", también si ya se estaba en ella) y "Consultar" a `/consulta`, con
  `aria-current="page"` en el de la página actual (subrayado, no solo color). En el celular van en una
  segunda fila.
- **Pie**: "Huanta, Ayacucho · Lun a vie, 8:00 a 16:30" y "TUPA 2024 · Proyecto académico – UNSCH".

### `TarjetaLicencia` (cambia)

- **Entrada**: una `RecetaResumen` y su texto fijo opcional (`TextoLicencia`, data-model).
- **Dibuja**:
  - el ícono;
  - el título corto, dentro de un enlace a `/licencias/:codigo` cuyo nombre accesible incluye el
    nombre completo del catálogo;
  - la descripción, si existe;
  - la etiqueta de la tasa: "Gratis" en verde si la tasa es 0, y si no "S/ 0.00" en ámbar;
  - el plazo con su tipo, como `formatearPlazo` hoy.
- **Toda la tarjeta se puede pulsar**, con un enlace estirado. Sigue siendo un `<li>` de la lista
  "Licencias de funcionamiento".

### `IndicadorPasos` (nuevo)

- **Entrada**: `actual`, del 1 al 5.
- **Salida**: `<nav aria-label="Pasos de la solicitud"><ol>` con 5 `<li>` (Identidad, Código, Datos,
  Documentos, Listo).
  - El actual lleva `aria-current="step"`.
  - Los anteriores, el texto oculto "completado" y una marca.
  - Los siguientes, el texto oculto "pendiente".
- En 360 px los 5 caben, con número y nombre corto o solo el número y el nombre oculto, sin
  desplazamiento horizontal.

### `CampoCodigo` (nuevo)

- **Entrada**: `etiqueta`, `valor`, `alCambiar` y `error` opcional.
- **Salida**: un solo `<input>` con:
  - `inputMode="numeric"`, `autoComplete="one-time-code"`, `maxLength={6}` y
    `pattern="[0-9]{6}"`;
  - la etiqueta visible;
  - `aria-describedby` hacia la ayuda ("6 dígitos") y el error.
- **Casillas**: 6 decorativas `aria-hidden` que muestran los dígitos y la casilla actual.
- **Limpieza**: `alCambiar` recibe solo dígitos, como máximo 6.
- **Uso**: en `Identidad` (etiqueta "Código de verificación"), `Subsanar` si pide código, e
  `Ingresar` (etiqueta "Código"). Las etiquetas no cambian, así que las E2E siguen encontrándolos.

### `VenceCodigo` (nuevo)

- **Entrada**: `venceEn`.
- **Muestra**: "El código vence en m:ss", que se actualiza cada segundo.
- **Anuncia** con `aria-live="polite"` solo al quedar 1 minuto y al vencer.
- **Al vencer**: avisa a la pantalla, que desactiva "Confirmar código".

### `OpcionesTipoPersona` (cambia `CamposIdentidad`)

Los mismos radios de la 016, con las etiquetas "Persona natural" y "Persona jurídica (empresa)",
dibujados como tarjetas grandes con ícono. El grupo conserva su `legend` "Tipo de persona".

### `FormularioSolicitud` (cambia)

- **`enPasos`**, que es opcional y solo usa la presentación en línea:
  - El **paso de datos** muestra "Titular" y "Establecimiento" con "Continuar".
  - El **paso de documentos** muestra "Documentos" con "Volver a los datos" y el botón de envío de
    hoy.
  - "Continuar" valida igual que el envío de hoy, pero solo los campos de datos.
- **Sin `enPasos`**: todo igual que hoy (mesa de partes).

### `LineaTiempo` (nuevo)

- **Entrada**: `etapas` (data-model, de `etapasDe`).
- **Salida**: `<ol>`; cada `<li>` lleva su marca, la descripción, la fecha si la tiene y el texto
  oculto "hecho", "actual" o "pendiente". El actual lleva `aria-current="step"`.

### `Semaforo` (nuevo)

- **Entrada**: `diasHabilesRestantes` (`number | null`).
- **Salida**: si es `null`, nada. Si no, una insignia con su ícono y el texto de `semaforoDe`
  (research R-14). El color no es la única señal.

### `ContadoresBandeja` (nuevo)

- **Entrada**: ninguna; los calcula él (research R-13).
- **Salida**: una lista de tarjetas "Por evaluar", "Por vencer" y "Vencidos", con el número y el
  rótulo.
  - Mientras carga, reserva el espacio, sin saltos de diseño.
  - Si falla un contador, no lo muestra.
  - Si alcanza el tope (4 páginas de 50 por estado), muestra "200+".

### `DisenoPersonal` (cambia)

- **Bloque del usuario** arriba del menú: las iniciales en un círculo `aria-hidden`, el rol y el
  nombre.
- **Marca**: el escudo con "HUANTA".
- **Opción activa**: resaltada.
- **Pie**: el de `DisenoPublico`.
- **Sin** el botón "Acceso del personal": la barra lleva el selector de modo y el desplegable del
  usuario (FR-005).
- Lo demás (opciones por rol, menú del celular y desplegable) queda igual que en la 013.

## Garantías de accesibilidad y carga

- **Lighthouse**: accesibilidad 100 en claro y en oscuro en la portada, el detalle, la identidad, la
  consulta, ingresar, la bandeja y el tablero.
- **Rendimiento**: 95 o más en la portada (móvil).
- **Sin desplazamiento horizontal** a 360 px.
- **Sin peticiones a otros orígenes**: ni íconos, ni fuentes, ni estilos, ni imágenes.
- **Sin estilos ni scripts en línea**; la CSP no cambia.
- **Imágenes**: el escudo, de 20 KB o menos, y la foto, de 80 KB o menos por tamaño. Los dos con
  `width` y `height`. La foto, con `fetchpriority="high"` y `alt=""`.
- **Al cambiar de paso**: el foco va al título del paso nuevo.
