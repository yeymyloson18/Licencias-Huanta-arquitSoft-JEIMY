# Contrato de carga del portal (015)

Qué descarga cada ruta para su primer pintado, con qué cabeceras, y qué garantías no cambian.
Complementa `specs/013-diseno-coreui/contracts/tema.md` y `contracts/portal-diseno.md`.

## Lo que descarga cada tipo de ruta

| Ruta | Antes del primer pintado (bloquean) | Al cargar (no bloquean el pintado del HTML) | Nunca |
| --- | --- | --- | --- |
| Públicas (`/`, `/asistente`, `/licencias/:codigo`, `/consulta`, `/verificar/:codigo`, `/tramite/*`, `/ingresar`) | `modo-inicial.js`, el CSS del portal (`index-*.css`) | El JS principal (`index-*.js`), con las pantallas públicas | El JS y el CSS del área del personal; el módulo del chat (hasta tocar "Pregúntanos") |
| `/cambiar-clave` | Lo mismo | El JS principal y el módulo de esa pantalla | El área del personal |
| Personal (`/admin/*`, `/personal/*`, `/perfil`) | Lo mismo | El JS principal, el módulo del área del personal (con su CSS) y el de la pantalla | El módulo del chat |
| Chat (al tocar "Pregúntanos") | — | El módulo del chat | — |

- **El CSS de un módulo diferido se aplica antes de que el módulo se monte**, así que nada se ve sin
  estilo (FR-007).
- **El JS principal** contiene solo el diseño público, las pantallas públicas, la sesión y el
  enrutamiento. Comprobado por el E2E de red (SC-007).

## Cabeceras (nginx en el compose; Caddy en producción equivalente)

| Recurso | `Cache-Control` | Compresión | CSP |
| --- | --- | --- | --- |
| `/assets/*` (con huella en el nombre) | `public, max-age=31536000, immutable` | `gzip` (nivel 6 en nginx; `zstd` o `gzip` en Caddy) | la de siempre |
| `/` y las rutas del portal (devuelven `index.html`) | `no-cache` | `gzip` si pasa de 1 KB | la de siempre |
| `/modo-inicial.js` | `no-cache` | no (pesa menos de 1 KB) | la de siempre |

## Garantías que no cambian

- **CSP**: `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; …`, la
  misma de la 013. Sin estilos ni scripts en línea.
- **Destello**: `modo-inicial.js` es externo, sin `async` ni `defer`, y corre antes del primer
  pintado.
- **Rutas, sesión, roles y protección de rutas**: sin cambios. Cambia cuándo se descarga el código de
  una pantalla, no quién puede verla.
- **Aspecto**: el de las capturas "después" de la 013, con menos del 1 % de píxeles distintos.
