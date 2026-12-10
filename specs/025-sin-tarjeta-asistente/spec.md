# Especificación: Quitar la tarjeta repetida del asistente en la portada (025)

**Rama**: `025-sin-tarjeta-asistente` | **Creada**: 2026-12-10 | **Estado**: Aprobada

**Entrada**: Pedido de la usuaria (2026-12-10), con captura de la tarjeta "¿Qué licencia necesito? ·
3 preguntas": "retira o elimina este botón porque abajo ya tienes ese mismo botón que responde a 3
preguntas".

## Alcance

Desde la 024, debajo de la foto, "Elige la ruta de tu trámite" ofrece "Responde 3 preguntas" (lleva a
`/asistente`). La tarjeta de la foto llevaba al mismo lugar.

- **FR-001**: La portada deja solo la tarjeta "Consultar mi trámite" sobre la foto; el asistente se
  ofrece una sola vez, con "Responde 3 preguntas".
- **FR-002**: El asistente (`/asistente`) y el enlace del chat de orientación no cambian.

## Criterios de éxito

- **SC-001**: Prueba del portal: un solo enlace a `/asistente` en la portada, llamado "Responde 3
  preguntas"; una sola tarjeta de acceso fuera del recuadro.
- **SC-002**: Los 8 checks del PR en verde.
