# Funcionalidad 018: rediseño visual del portal con la identidad de Huanta

Usa como referencia visual la maqueta aprobada por la usuaria: `docs/sdd/018-recursos/maqueta-018.html` (ábrela en el navegador). Los recursos están en `docs/sdd/018-recursos/`: `escudo-huanta.png` (escudo oficial de la Municipalidad) y `plaza-huanta.jpg` (foto de la plaza de Huanta). La usuaria aprobó la maqueta tal como está: respétala en colores, orden y textos.

## Alcance

- Solo el portal (`apps/web`). No cambia la API, el contrato OpenAPI, la base de datos ni las reglas de negocio.
- Los números de la maqueta (tasas, contadores, expedientes, nombres) son ejemplos: el portal muestra siempre los datos reales de la API.
- Se sigue usando CoreUI 5 (ADR-012) y su tema; los colores nuevos se definen una sola vez como variables del tema, para claro y oscuro.

## Lo que pide la maqueta

1. **Cabecera (todas las páginas):** fondo celeste esmeralda claro (#E2F4EF) con una línea inferior esmeralda (#2FA58C); a la izquierda el escudo y el texto "MUNICIPALIDAD PROVINCIAL DE" (pequeño) sobre "HUANTA" (grande, esmeralda #138A72). A la derecha, el selector de modo claro y modo oscuro con los íconos de sol y luna (el que ya existe desde la 013, sin modo sistema), y a su derecha el botón "Acceso del personal" en celeste claro (#CFEAF7, texto #0B4A63), que lleva a ingresar. NO hay enlaces "Licencias" ni "Consultar" en la cabecera.
2. **Portada:** foto de la plaza de fondo con un velo esmeralda oscuro para que el texto blanco se lea; título "Licencias de funcionamiento" y subtítulo "Conozca la tasa y el plazo de cada licencia según el TUPA 2024."; solo DOS tarjetas blancas: "¿Qué licencia necesito?" (3 preguntas, lleva al asistente) y "Consultar mi trámite" (N.º de expediente + DNI, lleva a la consulta).
3. **Las 9 licencias** debajo de la portada, con el título "Elige tu licencia": una tarjeta por licencia del catálogo vigente, con ícono propio, nombre, descripción corta, la tasa en una etiqueta (verde "Gratis" si es gratuita; ámbar con el monto si no) y el plazo. Al hacer clic se abre su detalle.
4. **Detalle de la licencia:** ícono, nombre, código TUPA y página; cuatro recuadros (tasa, plazo, calificación, vigencia); requisitos con marcas de verificación; aviso de condiciones cuando exista; botones "Presentar solicitud" (principal) y "Ver otras licencias".
5. **Presentar solicitud:** indicador de 5 pasos (Identidad, Código, Datos, Documentos, Listo) que marca el paso actual y los completados; tipo de persona como dos opciones grandes seleccionables (natural / jurídica); campos claros. En el paso del código: 6 casillas para los dígitos (que acepten pegar el código completo y funcionen con lector de pantalla), el aviso de cuánto falta para que venza y el botón para pedir otro.
6. **Consultar mi trámite:** el estado del expediente como línea de tiempo (verde lo hecho, esmeralda lo actual, gris lo pendiente).
7. **Acceso del personal:** formulario de correo y clave, y luego el código de doble factor con el mismo estilo de casillas.
8. **Personal:** menú lateral según el rol, con las iniciales y el nombre del usuario, y la opción activa resaltada; contadores arriba (por ejemplo, por evaluar, por vencer y vencidos); bandeja con semáforo según el plazo (rojo vencido, ámbar por vencer, verde en plazo); pantallas de mesa de partes, caja, inspecciones, tablero de jefatura y panel del administrador con el estilo de tarjetas de la maqueta.
9. **Pie de página:** esmeralda oscuro (#0B4F55) con "Huanta, Ayacucho · Lun a vie, 8:00 a 16:30" y "TUPA 2024 · Proyecto académico – UNSCH".

## Condiciones de calidad (obligatorias)

- **Modo oscuro** completo con la misma estructura y la paleta esmeralda adaptada; contraste AA en claro y en oscuro.
- **Responsivo:** desde 360 px de ancho; en celular las tarjetas pasan a una columna y la cabecera no se desborda.
- **Imágenes optimizadas:** convertir el escudo y la foto a WebP (escudo de 20 KB o menos, foto de 80 KB o menos), con `width` y `height`, textos alternativos ("Escudo de la Municipalidad Provincial de Huanta"; la foto es decorativa), y la foto de la portada cargada con prioridad. Los originales de `docs/sdd/018-recursos/` no se cargan en el portal.
- **Íconos:** de la librería que el proyecto ya usa (`@coreui/icons-react`); nada desde un CDN.
- **Lighthouse:** accesibilidad 100 en claro y en oscuro en la portada, el detalle de licencia, identidad, consulta, ingresar, bandeja y tablero; rendimiento de 95 o más en la portada (móvil). Guarda la evidencia en `docs/08-sprint-2/evidencias/`.
- **Pruebas:** todas las pruebas existentes siguen pasando (portal, API y E2E); ajusta los selectores de las E2E que cambien y agrega pruebas de los componentes nuevos (cabecera, tarjetas de licencias, indicador de pasos, casillas del código, línea de tiempo, semáforo).
- **Documentación:** un ADR nuevo (identidad visual del portal: paleta, escudo, imágenes y decisiones de accesibilidad), y una sección en el informe del Sprint 2 con capturas antes y después.

## Forma de trabajo

Spec Kit como en las funcionalidades anteriores: specify, clarify, plan, tasks, analyze e implement por fases, con un commit por fase o historia y sin push hasta que la usuaria lo apruebe. Las pruebas de integración de la API, si hacen falta, contra PostgreSQL temporal en 5433 y Redis temporal en 6380.
