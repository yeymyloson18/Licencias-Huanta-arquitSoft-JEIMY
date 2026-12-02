# Modelo de datos: Rediseño visual del portal (018)

**No hay datos persistentes nuevos.** No cambian la base de datos, las migraciones ni el contrato de
la API (FR-002, SC-007). Lo que sigue son los **modelos de vista del portal**: valores calculados en
el navegador a partir de lo que la API ya devuelve. Todos viven en `apps/web/src/componentes/` y son
funciones o constantes puras, probadas sin pantalla.

## TextoLicencia (constante, `licencias-textos.ts`)

| Campo | Tipo | Regla |
| --- | --- | --- |
| `codigo` | `CodigoReceta` | La clave; los 9 del catálogo vigente (LIC-01 a LIC-09) |
| `titulo` | texto | El nombre corto de la maqueta ("Provisional para bodegas", "Riesgo bajo"…) |
| `descripcion` | texto | La de la maqueta ("Bodega de hasta 50 m² en tu vivienda · sin RUC"…) |
| `icono` | `Icono` | De `diseno/iconos.ts` |
| `aviso` | texto o nada | Solo LIC-09: "Solo bodegas de hasta 50 m², en el 1.er o 2.º piso de tu vivienda, con acceso directo a la calle." |
| `orden` | número | LIC-09 = 0; LIC-01 a LIC-08 = 1 a 8 |

**Funciones**:
- `textoDe(codigo)` devuelve el texto o `null`.
- `ordenarLicencias(lista)` pone primero las que tienen texto, por `orden`, y después las demás, en
  el orden de la API.

Sin texto, la tarjeta usa el ícono genérico, el nombre del catálogo y ninguna descripción.

## PasoTramite

`1 | 2 | 3 | 4 | 5`, con los nombres fijos Identidad, Código, Datos, Documentos y Listo.

| Pantalla y situación | Paso actual |
| --- | --- |
| Identidad sin desafío | 1 |
| Identidad con desafío | 2 |
| Solicitud en datos | 3 |
| Solicitud en documentos | 4 |
| Comprobante | 5 |

Los pasos menores que el actual están completados.

## EtapaLinea (función `etapasDe(estado, ruta, historial)`)

| Campo | Tipo | Regla |
| --- | --- | --- |
| `estado` | `EstadoExpediente` | El del registro o el de la secuencia |
| `descripcion` | texto | La del historial si la hay; si no, la de `estados.ts` |
| `fecha` | fecha o nada | Solo en las cumplidas y en la actual (del historial) |
| `situacion` | `'hecho' \| 'actual' \| 'pendiente'` | Ver abajo |

**Secuencias por ruta**: research R-12, copiadas de la máquina de estados de la API.

**Reglas**:
1. **Hechas**: los registros del historial, en orden, menos el último.
2. **Actual**: el último registro, que coincide con el estado del expediente.
3. **Pendientes**: los estados de la secuencia de la ruta que van después del actual.
   - Si el actual es OBSERVADO, siguen desde EN_EVALUACION.
   - Si el actual es DENEGADO, DERIVADO_A_FISCALIZACION, FINALIZADO o el último de su secuencia, no
     hay pendientes.
4. **Historial con observaciones**: si el historial repite estados (observar y subsanar), se muestran
   todos los registros. Las pendientes no repiten lo que ya se hizo.

## Semaforo (función `semaforoDe(dias)`)

| Entrada | `color` | `icono` | `texto` |
| --- | --- | --- | --- |
| `null` | — | — | (no se dibuja) |
| `< 0` | `rojo` | alerta | "Vencido hace 1 día" / "Vencido hace N días" |
| `0` | `ambar` | reloj | "Vence hoy" |
| `1` | `ambar` | reloj | "Vence mañana" |
| `2` | `ambar` | reloj | "Vence en 2 días hábiles" |
| `> 2` | `verde` | marca | "N días hábiles" |

## ContadoresBandeja

| Campo | Tipo | Cálculo (research R-13) |
| --- | --- | --- |
| `porEvaluar` | número o nada | `total` de REGISTRADO + `total` de EN_EVALUACION |
| `porVencer` | número, "200+" o nada | Expedientes en trámite con `diasHabilesRestantes` entre 0 y 2 |
| `vencidos` | número, "200+" o nada | Expedientes en trámite con `diasHabilesRestantes` < 0 |

"En trámite" significa REGISTRADO, EN_EVALUACION, PAGADO, EN_INSPECCION o APROBADO (FR-028 de la
006). Hay un tope de 4 páginas de 50 por estado (200 expedientes): de 7 a 22 lecturas en total. "Nada" significa que ese contador falló y no se
muestra.

## Iniciales (función `iniciales(nombreCompleto)`)

- Toma la primera letra de las dos primeras palabras, en mayúsculas ("Ana Quispe" da "AQ").
- Con una sola palabra, toma una letra.
- Con un nombre vacío, devuelve "?".
- Respeta las tildes y la ñ.

## Identidad visual (no es un dato guardado)

- **Paleta**: [contracts/tema-018.md](contracts/tema-018.md).
- **Imágenes** en `apps/web/src/assets/018/` (research R-01):

| Archivo | Medida | Tope |
| --- | --- | --- |
| `escudo-huanta.webp` | 128 px de alto | ≤ 20 KB |
| `plaza-huanta-640.webp` | 640 de ancho | ≤ 80 KB |
| `plaza-huanta-960.webp` | 960 de ancho | ≤ 80 KB |
