# Especificación de funcionalidad: Portada por rutas A, B y C, sin emojis

**Rama de la funcionalidad**: `024-portada-rutas`

**Creada**: 2026-12-10

**Estado**: Aprobada

**Entrada**: Pedido de la usuaria (2026-12-09): "3 rutas donde el usuario elige la que le convenga,
con su descripción y su tipo de riesgo; al hacer clic, que le informe qué licencias hay en esa ruta,
cada una con una descripción corta y fácil de entender, con ejemplos (mercado, zapatería,
licorería…); y sácame todos los emojis que están en el sistema".

## Contexto y alcance

Hoy la portada muestra las 9 licencias en una sola lista. El catálogo ya sabe la ruta de cada
licencia (A: aprobación automática con ITSE posterior; B: evaluación previa con ITSE previa; C:
provisional para bodegas). Las pantallas no usan emojis; el único lugar donde podrían aparecer es la
respuesta del chat de orientación, que escribe un modelo de IA.

**Cambia**: la portada muestra las rutas A, B y C; cada una lleva a `/rutas/a|b|c` con sus licencias,
descripción corta y ejemplos. El chat recibe la regla "sin emojis" y un filtro los quita.
**No cambia**: el catálogo y la API (la ruta, la tasa y el plazo salen de la API), la ficha de cada
licencia con "Iniciar trámite", el asistente de 3 preguntas y la consulta del trámite.

## Escenarios de usuario y pruebas *(obligatorio)*

### Historia de usuario 1: Elegir la ruta (Prioridad: P1)

1. **Dado** la portada, **entonces** ve "Elige la ruta de tu trámite" con las rutas A (riesgo bajo y
   medio), B (riesgo alto y muy alto) y C (bodega en tu casa), cada una con para quién es, cómo es el
   trámite, la tasa "desde" (o "Gratis"), el plazo y cuántas licencias tiene.
2. **Y** un enlace "Responde 3 preguntas" al asistente si no sabe cuál le toca.

### Historia de usuario 2: Elegir la licencia dentro de la ruta (Prioridad: P1)

1. **Dado** `/rutas/a`, **entonces** ve qué significa la ruta y solo sus licencias, cada una con su
   descripción corta, ejemplos de negocios, tasa y plazo; al pulsar una, llega a su ficha.
2. **Y** un aviso de que los ejemplos son orientativos (el riesgo final lo confirma la inspección ITSE).
3. **Dado** una ruta que no existe, **entonces** lo dice y ofrece volver.

### Historia de usuario 3: Sin emojis (Prioridad: P2)

1. **Dado** una respuesta del chat con emojis, **entonces** se muestra sin ellos.

## Requisitos *(obligatorio)*

- **FR-001**: Las licencias de cada ruta salen del campo `ruta` del catálogo; la tasa "desde" es la
  menor de la ruta y el plazo, el de sus licencias.
- **FR-002**: Textos cortos y sencillos para las rutas y ejemplos para cada licencia (máximo 70
  caracteres), sin emojis.
- **FR-003**: El chat: regla "No uses emojis" y filtro que los quita de la respuesta.
- **FR-004**: Accesibilidad: títulos en orden, tarjetas que se pulsan enteras, a 360 px sin
  desplazamiento horizontal.

## Criterios de éxito *(obligatorio)*

- **SC-001**: Pruebas del portal: portada con las tres rutas y sus datos; página de cada ruta.
- **SC-002**: Unitarias de los textos (tres rutas, ejemplos, sin emojis) y del filtro del chat.
- **SC-003**: E2E: `/rutas/a` sin desborde y sin recursos externos; los 5 checks obligatorios en verde.
