# Modelo de datos: Tipo de persona y RUC opcional en la licencia para bodegas (016)

Cambios en tres esquemas, uno por módulo (principio III), cada uno con su migración versionada
(`0014_tipo_persona_ruc_opcional`) y reflejados en `docs/05-modelo-de-datos/` (`esquema.sql`,
`modelo-entidad-relacion.md` y `datos-semilla.sql`).

## Valores nuevos

| Valor | Dominio | Regla |
| --- | --- | --- |
| `TipoPersona` | `NATURAL`, `JURIDICA` | La persona lo elige al presentar; al subsanar sale del expediente |
| `PropositoPermiso` | `PRESENTAR`, `SUBSANAR` | Lo fija la verificación; no cambia |

## Reglas de la identidad (dominio de Seguridad, R-02 y R-05)

| Tipo de persona | RUC | Documento de quien presenta | Apoderado |
| --- | --- | --- | --- |
| `JURIDICA` | **obligatorio**, `^20[0-9]{9}$` | **obligatorio**: DNI con fecha de emisión o CE **del representante legal** de ese RUC, comprobado por el servicio (R-10) | opcional |
| `NATURAL`, receta con `exigeRuc = true` | **obligatorio**, `^(10\|15\|17)[0-9]{9}$` | obligatorio: DNI con fecha de emisión o CE | opcional |
| `NATURAL`, receta con `exigeRuc = false` | **opcional**; si se da, `^(10\|15\|17)[0-9]{9}$` | obligatorio: DNI con fecha de emisión o CE | opcional |

- **Errores**: un RUC que no corresponde al tipo de persona se rechaza en el campo `ruc` (FR-006), y
  un RUC que falta, en el campo `ruc`.
- **Razón social**: en la persona jurídica, la razón social es obligatoria al presentar (campo
  `razonSocial`) y es la titular que se muestra. `nombreTitular` lleva el nombre del representante
  legal.
- **Espacios**: se quitan antes de validar, como hoy.

## Catálogo: `catalogo.receta`

| Columna | Tipo | Regla |
| --- | --- | --- |
| `exige_ruc` | `boolean not null default true` | **nueva**. La migración pone `false` solo en `codigo_tupa = 'PE102739212'` (bodega, TUPA pág. 388) |

- **Edición**: `CambiosReceta.exigeRuc?: boolean` (009). El cambio queda en `cambio_receta`, con
  "antes" y "después".
- **Lectura**: `RecetaResumen.exigeRuc` (lista pública de licencias) y `Receta.exigeRuc` (ficha).

## Seguridad: `seguridad.verificacion_identidad` (el permiso)

| Columna | Tipo | Regla |
| --- | --- | --- |
| `proposito` | `varchar(10) null`, `check in ('PRESENTAR','SUBSANAR')` | **nueva**. Nula solo en las filas anteriores a la 016; sus permisos se rechazan (401) |
| `codigo_receta` | `varchar(10) null` | **nueva**. Obligatoria si `proposito = 'PRESENTAR'`; sin FK (MD2) |
| `numero_expediente` | `varchar(20) null` | **nueva**. Obligatoria si `proposito = 'SUBSANAR'`; sin FK (MD2) |
| `tipo_persona` | `varchar(8) null`, `check in ('NATURAL','JURIDICA')` | **nueva**. Obligatoria si hay `proposito` |
| `ruc_hmac` | `bytea` **null** | **cambia**: nula si se verificó sin RUC (FR-018) |

- **Consistencia**: `check ((proposito is null) or (tipo_persona is not null and ((proposito =
  'PRESENTAR' and codigo_receta is not null and numero_expediente is null) or (proposito =
  'SUBSANAR' and numero_expediente is not null and codigo_receta is null))))`.
- **"Se verificó con RUC"**: `ruc_hmac is not null`.

**Ciclo de la verificación** (sin cambios, de la 004): `pendiente → confirmada | vencida`.

**Ciclo del permiso** (el token, 30 minutos):

```text
emitido (prp, ref) ──presentar (prp=PRESENTAR)──► usado (un expediente)
                   └─subsanar  (prp=SUBSANAR, ref=número)──► usado
permiso sin prp/ref (anterior a la 016) ──cualquier uso──► 401
```

## Trámites: `tramites.expediente`

| Columna | Tipo | Regla |
| --- | --- | --- |
| `tipo_persona` | `varchar(8) not null`, `check in ('NATURAL','JURIDICA')` | **nueva**. En los expedientes existentes, el script de migración la deduce del RUC descifrado: `20…` es `JURIDICA`, y el resto, `NATURAL` |
| `documento_de` | `varchar(20) not null`, `check in ('TITULAR','REPRESENTANTE_LEGAL')` | **nueva**. Es `REPRESENTANTE_LEGAL` si y solo si `tipo_persona = 'JURIDICA'`. En los existentes, se deduce igual que `tipo_persona` |
| `ruc_cifrado` | `bytea` **null** | **cambia**: nula si se presentó sin RUC |
| `ruc_hmac` | `bytea` **null** | **cambia**: nula si se presentó sin RUC. El índice `ix_expediente_ruc` se mantiene |
| `receta_al_presentar` | `jsonb` | **suma** `exigeRuc`; los existentes reciben `true` |

- **Checks**:
  - `ruc_hmac is not null or tipo_persona = 'NATURAL'`: la persona jurídica siempre tiene RUC;
  - `(tipo_persona = 'JURIDICA') = (documento_de = 'REPRESENTANTE_LEGAL')`.

  La razón social de la persona jurídica se exige en la aplicación, porque los expedientes existentes
  con RUC 20 podrían no tenerla.
- **Titular mostrado**: `titularPublico` (razón social si existe) en la licencia y en el QR. En la
  bandeja y el detalle del personal se muestra la razón social, con la indicación "Representante
  legal: <nombre>", cuando `documento_de = 'REPRESENTANTE_LEGAL'`.
- **Consulta pública**: busca por `documento_hmac` **o** por `ruc_hmac`, como hoy (FR-022). En la
  persona jurídica coincide con el RUC de la empresa o con el DNI o CE del representante legal.
- **Mesa de partes**: el expediente presencial guarda `tipo_persona` igual.

## Lo que lee cada módulo (sin tablas ajenas)

| Quién | Qué | Por dónde |
| --- | --- | --- |
| Seguridad, al verificar para presentar | `exigeRuc` y si la receta está activa | `FachadaCatalogo.exigenciasDeReceta(codigo)` (nuevo) |
| Seguridad, al verificar para subsanar | tipo de persona del expediente, `exigeRuc` al presentar, si está `OBSERVADO` y si el documento es el del titular | `FachadaTramites.exigenciasParaSubsanar(numero, documento)` (nuevo) |
| Trámites, al presentar, subir documentos y subsanar | propósito, referencia, tipo de persona y si se verificó con RUC | `FachadaSeguridad.confirmarIdentidadEnLinea` (amplía su resultado) |
| Trámites, al presentar | `exigeRuc` vigente de la receta presentada | `CatalogoRecetas` (puerto que ya existe), con el dato nuevo |
