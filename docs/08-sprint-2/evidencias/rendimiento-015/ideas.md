# Ideas evaluadas para recuperar el rendimiento (015)

Cada idea se mide **por separado**, sobre las conservadas antes, con el método de la 013 (Lighthouse
12.2.1 móvil 360×740, mediana de 3 corridas, compose aislado), solo en las pantallas a las que
afecta (`lighthouse-medida.mjs --pantallas …`). Se anota tal como sale.

**Regla para conservar una idea** (research R-10):

- sube la mediana de rendimiento en al menos una pantalla afectada y ninguna baja más de 1 punto;
- la accesibilidad sigue en 100 y el CLS en 0.02 o menos;
- el caso sin destello y la CSP siguen en verde.

Si no se conserva, se revierten su código y su prueba, y queda anotada aquí.

Punto de partida: [`antes.md`](antes.md).

| Idea | Pantallas medidas | Antes (claro / oscuro) | Después (claro / oscuro) | Decisión | Motivo |
| --- | --- | --- | --- | --- | --- |
