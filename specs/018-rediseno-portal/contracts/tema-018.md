# Contrato del tema: paleta esmeralda de Huanta (018)

Es la única fuente de los colores del portal (FR-003). Los valores viven en
`apps/web/src/estilos/_variables-municipalidad.scss` y se repiten en `apps/web/src/estilos/paleta.ts`.
`tema.test.ts` compara las dos con el CSS compilado y `contraste.test.ts` comprueba cada pareja de
este documento. Reemplaza la paleta azul de la 013 (contracts/tema.md de la 013).

Mínimos:
- **Texto normal**: 4.5:1.
- **Texto grande** (24 px o más, o 19 px o más en negrita): 3:1.
- **Componentes y gráficos** (bordes de campos, marcas, foco): 3:1.

Los contrastes de las tablas se calcularon con la fórmula de WCAG (research.md).

## Modo claro (de la maqueta; con * los que se ajustaron para AA)

| Ficha | Valor | Pareja medida | Contraste |
| --- | --- | --- | --- |
| Fondo de página | `#ffffff` | — | — |
| Texto | `#1f2a2e` | sobre `#ffffff` | 14.7 |
| Texto suave | `#4b6b70` | sobre `#f6fbfc` (tarjeta) | 5.53 |
| Título y texto de énfasis | `#0b4f55` | sobre `#f6fbfc` | 8.89 |
| Fondo de tarjeta | `#f6fbfc`, borde `#cfe6e9` (decorativo) | — | — |
| Ícono de acento | `#17866f` | sobre `#ffffff` | 4.49 (gráfico, 3:1) |
| **Botón principal*** | fondo `#0b7a83`, texto `#ffffff` | — | 5.09 (la maqueta, `#0e8f99`: 3.88) |
| Botón secundario | fondo `#ffffff`, texto `#0b4f55`, borde `#0e8f99` | texto / borde | 9.28 / 3.88 |
| Cabecera: fondo | `#E2F4EF`, línea inferior `#2FA58C` (decorativa) | — | — |
| Cabecera: "MUNICIPALIDAD PROVINCIAL DE" | `#0b4f55` | sobre `#E2F4EF` | 8.14 |
| Cabecera: "HUANTA" (solo texto grande) | `#138A72` | sobre `#E2F4EF` | 3.75 |
| Botón "Acceso del personal" | fondo `#CFEAF7`, texto `#0B4A63` | — | 7.71 |
| Pie | fondo `#0B4F55`, texto `#ffffff` | — | 9.28 |
| Opción elegida (tipo de persona) | fondo `#e6f6f7`, texto `#0b4f55`, borde `#0e8f99` | texto / borde | 8.34 / 3.88 |
| **Casilla del código*** | borde `#4a8fac`; activa, `#0b7a83` | sobre `#ffffff` | 3.61 / 5.09 (la maqueta, `#9fd3ea`: 1.62) |
| Contador | fondo `#eef7f5`, número `#0b4f55`, rótulo `#4b6b70` | — | 8.51 / 5.30 |
| Etiqueta "Gratis" | texto `#1e6b34` sobre `#e3f6e8` | — | 5.80 |
| Etiqueta de monto o "por vencer" (ámbar) | texto `#6b4a00` sobre `#fff2d6` | — | 7.27 |
| Etiqueta "vencido" (rojo) | texto `#8a1f1f` sobre `#fde3e3` | — | 7.52 |
| Línea de tiempo: hecho | marca `#2e9e4f`, texto `#1e6b34` | sobre `#ffffff` | 3.43 / 6.55 |
| Línea de tiempo: actual | `#0b7a83` | sobre `#ffffff` | 5.09 |
| **Línea de tiempo: pendiente*** | marca `#6b8a8f`, texto `#5f7a7e` | sobre `#ffffff` | 3.71 / 4.59 (la maqueta, `#8aa3a7`: 2.67) |
| Foco | `#f2a900` con anillo doble (como en la 013) | sobre `#ffffff` | 2.01, por eso el anillo doble |
| Velo de la portada | `rgb(10, 62, 54)` al 35 % sobre toda la foto | — (no lleva texto encima) | — |
| Recuadro del título y el subtítulo | `rgb(10, 62, 54)` al 65 %, bordes de 12 px | blanco sobre el peor caso (foto blanca, luego el velo y luego el recuadro) | 6.05 |

## Modo oscuro (propuesto: la maqueta no lo trae)

| Ficha | Valor | Pareja medida | Contraste |
| --- | --- | --- | --- |
| Fondo de página | `#0f1d20` | — | — |
| Texto | `#e6f2f0` | sobre `#0f1d20` | 15.06 |
| Superficie (tarjeta) | `#16292d` | — | — |
| Texto suave | `#a9c4c0` | sobre `#16292d` | 8.17 |
| Enlace, ícono y énfasis | `#6fd8bd` | sobre `#16292d` | 8.81 |
| Botón principal | fondo `#4fc3b4`, texto negro (lo elige CoreUI con `color-contrast`) | — | 9.80 |
| Cabecera: fondo | `#10302b`, línea `#2FA58C` | línea / fondo | 4.65 |
| Cabecera: "MUNICIPALIDAD PROVINCIAL DE" | `#cfe6e2` | sobre `#10302b` | 10.86 |
| Cabecera: "HUANTA" | `#6fd8bd` | sobre `#10302b` | 8.27 |
| Botón "Acceso del personal" | fondo `#173f52`, texto `#cfeaf7` | — | 8.97 |
| Pie | fondo `#0a2a2e`, texto `#e6f2f0`, suave `#a9c4c0` | — | 13.24 / 8.20 |
| Opción elegida | fondo `#1d3c3a`, texto `#e6f2f0`, borde `#4fc3b4` | — | 10.41 |
| Casilla del código | borde `#6aa3ad`; activa, `#4fc3b4` | sobre `#16292d` | 5.37 / 7.05 |
| Contador | fondo `#1b3236`, número `#e6f2f0`, rótulo `#a9c4c0` | — | 11.78 / 7.29 |
| Etiqueta "Gratis" | `#9be3ae` sobre `#173322` | — | 9.13 |
| Etiqueta ámbar | `#f5d27a` sobre `#3a2c08` | — | 9.32 |
| Etiqueta roja | `#f5a3a3` sobre `#3d1717` | — | 7.99 |
| Línea de tiempo: hecho / actual / pendiente | `#5fd08a` / `#4fc3b4` / `#7f9a9e` | sobre `#0f1d20` | 8.94 / 8.05 / 5.77 |
| Foco | `#f2a900` | sobre `#0f1d20` | 8.59 |
| Velo y recuadro de la portada | los mismos de claro (la foto es la misma) | — | 6.05 |

## Garantías

- Ningún color se escribe fuera de estas dos fuentes. Las pantallas usan las variables del tema
  (`--cui-*` y las propias `--hu-*`), nunca un hexadecimal suelto. Una prueba busca hexadecimales en
  los `.scss` y `.tsx` fuera de `_variables-municipalidad.scss`.
- El modo oscuro se aplica con el atributo de CoreUI (`data-coreui-theme="dark"`) que ya pone
  `modo-inicial.js`, así que no hay destello (lo que logró la 015).
- La 013 ya prohíbe los estilos en línea, y se mantiene.
