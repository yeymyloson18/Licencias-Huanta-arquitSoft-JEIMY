# Cambios del contrato OpenAPI (016)

Se aplican **primero** en `docs/06-contrato-api/openapi.yaml` (principio II) y después en el código.
No se agregan rutas: cambian cuerpos, esquemas y respuestas.

## `SolicitudVerificacionIdentidad` (`POST /identidad/verificar`)

Se vuelve un `oneOf` según `proposito`:

```yaml
SolicitudVerificacionIdentidad:
  oneOf:
    - $ref: '#/components/schemas/VerificacionParaPresentar'
    - $ref: '#/components/schemas/VerificacionParaSubsanar'
  discriminator: { propertyName: proposito }

DatosDocumentoTitular:            # lo común
  type: object
  required: [tipoDocumento, numeroDocumento, celular]
  properties:
    tipoDocumento: { type: string, enum: [DNI, CE] }
    numeroDocumento: { type: string, pattern: '^[0-9A-Z]{8,12}$' }
    fechaEmision: { type: string, format: date, description: Obligatoria para DNI. }
    ruc:
      type: string
      pattern: '^(10|15|17|20)[0-9]{9}$'
      description: >-
        Obligatorio para la persona jurídica (empieza con 20) y para la persona natural si la receta
        exige RUC (10, 15 o 17). Opcional para la persona natural si la receta no lo exige (016).
    celular: { $ref: '#/components/schemas/Celular' }
    representante: { ... igual que hoy: el apoderado, opcional ... }

VerificacionParaPresentar:
  allOf:
    - $ref: '#/components/schemas/DatosDocumentoTitular'
    - type: object
      required: [proposito, codigoReceta, tipoPersona]
      properties:
        proposito: { type: string, const: PRESENTAR }
        codigoReceta: { $ref: '#/components/schemas/CodigoReceta' }
        tipoPersona: { $ref: '#/components/schemas/TipoPersona' }

VerificacionParaSubsanar:
  allOf:
    - $ref: '#/components/schemas/DatosDocumentoTitular'
    - type: object
      required: [proposito, numeroExpediente]
      properties:
        proposito: { type: string, const: SUBSANAR }
        numeroExpediente: { type: string, pattern: '^EXP-[0-9]{4}-[0-9]{6}$' }
      # Sin codigoReceta ni tipoPersona: salen del expediente.

TipoPersona: { type: string, enum: [NATURAL, JURIDICA] }
```

**Respuestas** de `POST /identidad/verificar` (los códigos no cambian; cambian los motivos):

| Respuesta | Cuándo |
| --- | --- |
| 422 con `errores[].campo` | Formato o reglas del tipo de persona: `ruc` (falta, o no corresponde al tipo), `tipoPersona`, `codigoReceta` (no existe o no está activa) |
| 422 "los datos no coinciden" | El servicio no confirma la identidad (incluido un documento que no es representante legal de ese RUC 20) **o**, al subsanar, el expediente no existe, no está observado o el documento no es del titular. Es el mismo mensaje para todos (FR-007) |
| 200, 429 y 503 | Como hoy |

## `SolicitudExpediente.identidad` (`POST /expedientes`)

- **`tipoPersona`**: obligatorio en línea y en mesa de partes.
- **`ruc`**: opcional, con las mismas reglas que arriba según la receta **vigente** presentada.
- **`razonSocial`**: obligatoria si `tipoPersona = JURIDICA` (422 en `razonSocial`). Es la titular que
  se muestra.
- **`nombreTitular`**: en la persona jurídica, es el nombre del representante legal.
- **`DetalleExpediente`** y la fila de la bandeja: suman `tipoPersona` y `documentoDe` (`TITULAR` o
  `REPRESENTANTE_LEGAL`), sin el documento. La fila de la bandeja (`ExpedienteResumen`) suma también
  `razonSocial`, para mostrar a la empresa como titular; el detalle la hereda de ella.
- **Nueva respuesta 403** (`permiso-no-valido`): el permiso es de subsanar, o se obtuvo sin RUC y la
  receta presentada exige RUC. No se registra nada.

## `POST /expedientes/{numeroExpediente}/subsanar`

- **`identidad`** (en línea): `ruc` opcional si el expediente se presentó sin RUC. Sin `tipoPersona`:
  sale del expediente.
- **403**: además de "no es el titular", el permiso no es de subsanar o es de otro expediente. Es el
  mismo cuerpo, sin revelar nada del expediente.

## `POST /documentos`

- **Nueva respuesta 403** (`permiso-no-valido`): permiso de presentar obtenido sin RUC cuya receta
  ahora exige RUC.

## Permiso (`tokenIdentidad`)

Descripción del esquema de seguridad:

> JWT de 30 minutos con los reclamos `prp` (PRESENTAR o SUBSANAR) y `ref` (código de receta o número
> de expediente), sin datos personales. Un token sin esos reclamos (emitido antes de la 016) responde
> **401** en cualquier ruta, y la persona vuelve a verificar su identidad.

## Catálogo

- **`RecetaResumen`**: suma `exigeRuc: boolean` (obligatorio).
- **`Receta`**: suma `exigeRuc: boolean`, por la herencia de `RecetaResumen`.
- **Cambios de receta (009)**: el cuerpo de edición suma `exigeRuc?: boolean`, y el historial lo
  muestra.

## Consulta pública

**Sin cambios** (`POST /expedientes/consultar`): número de expediente y `documento`, que es el DNI, el
carné de extranjería o el RUC. Para un expediente sin RUC, solo coincide con el documento (FR-022).
Para una persona jurídica, coincide con el RUC de la empresa o con el DNI o CE del representante
legal.
