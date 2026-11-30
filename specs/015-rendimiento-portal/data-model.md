# Modelo de datos: Recuperar el rendimiento del portal (015)

**Sin cambios en el backend, en la base de datos, en el contrato ni en el navegador** (no se
guarda nada nuevo). Las "entidades" de esta funcionalidad son registros de medida en Markdown,
dentro de `docs/08-sprint-2/evidencias/rendimiento-015/`.

## Medida de rendimiento

Una fila por pantalla y modo, con el formato de la 013 (`lighthouse-medida.mjs`):

| Campo | Tipo | Regla |
| --- | --- | --- |
| Pantalla | una de las 6 de **Pantalla medida** | obligatorio |
| Modo | `claro` u `oscuro` | el oscuro emula la preferencia del dispositivo, sin elección guardada |
| Corridas | lista de 3 puntajes (0 a 100) o `—` | `—` si Lighthouse no dio puntaje en esa corrida |
| Rendimiento | mediana de las corridas con puntaje | `—` en el chat (modo snapshot) |
| Accesibilidad | mediana | meta: 100 |
| Auditorías fallidas | lista | meta: ninguna (`color-contrast` en particular) |
| Peso descargado | CSS y JS, transferido y sin comprimir | primera corrida, con la caché vacía |

Se agrupan en una **medida completa** (las 6 pantallas × 2 modos: `antes.md` y `despues.md`) o en
una **medida parcial** (solo las pantallas que afecta una idea: `ideas.md`).

## Pantalla medida

| Pantalla | Ruta | Sesión | Diseño |
| --- | --- | --- | --- |
| Portada | `/` | sin sesión | público |
| Asistente | `/asistente` | sin sesión | público |
| Consulta | `/consulta` | sin sesión | público |
| Ingresar | `/ingresar` | sin sesión | público |
| Bandeja | `/personal/expedientes` | EVALUADOR | personal |
| Tablero | `/personal/tablero` | JEFATURA | personal |

El **chat abierto** se mide aparte, solo en accesibilidad (modo snapshot), en los dos modos.

## Cambio evaluado

Una entrada por idea, en `ideas.md`:

| Campo | Regla |
| --- | --- |
| Idea | una de research R-02 a R-07 |
| Pantallas afectadas | las que se midieron |
| Medida antes y después | parciales, con el mismo método |
| Decisión | `conservado` o `descartado` |
| Motivo | según research R-10 (sube sin bajar otra, accesibilidad 100, CLS ≤ 0.02, sin destello, CSP igual) |

**Ciclo**:

```text
propuesto ──medido──► conservado (queda en el código, con su prueba)
                  └─► descartado (se revierte código y prueba; queda anotado con su medida)
```

## Comparación de capturas

| Campo | Regla |
| --- | --- |
| Captura | pantalla × proyecto (`celular` o `escritorio`) × modo |
| Referencia | `docs/08-sprint-2/evidencias/diseno-013/despues/<modo>/<proyecto>-<pantalla>.png` |
| Píxeles distintos | proporción; pasa si es menor que 0.01 |
| Revisión a ojo | solo si es 0.01 o más: se acepta si la diferencia no se nota, y se anota el motivo |
