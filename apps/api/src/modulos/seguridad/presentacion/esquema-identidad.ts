import { z } from 'zod';

// Forma de `SolicitudVerificacionIdentidad` del contrato (docs/06-contrato-api/openapi.yaml). Las
// reglas finas (DNI de 8 dígitos, fecha de emisión real, celular que empieza con 9) las valida el
// dominio con `crearIdentidadAdministrado`.

const documento = {
  tipoDocumento: z.enum(['DNI', 'CE']),
  numeroDocumento: z.string().regex(/^[0-9A-Z]{8,12}$/),
  fechaEmision: z.iso.date().optional(),
};

const datosIdentidad = {
  ...documento,
  // Opcional según el tipo de persona y la receta (016): esas reglas las aplica el dominio.
  ruc: z
    .string()
    .regex(/^(10|15|17|20)[0-9]{9}$/)
    .optional(),
  celular: z.string(),
  representante: z.object(documento).optional(),
};

/** Para presentar lleva la receta y el tipo de persona; para subsanar, el expediente (016). */
export const esquemaIdentidad = z.discriminatedUnion('proposito', [
  z.object({
    ...datosIdentidad,
    proposito: z.literal('PRESENTAR'),
    codigoReceta: z.string().regex(/^[A-Z]{3}-[0-9]{2}$/),
    tipoPersona: z.enum(['NATURAL', 'JURIDICA']),
  }),
  z.object({
    ...datosIdentidad,
    proposito: z.literal('SUBSANAR'),
    numeroExpediente: z.string().regex(/^EXP-[0-9]{4}-[0-9]{6}$/),
  }),
]);

export type CuerpoIdentidad = z.infer<typeof esquemaIdentidad>;

export const MENSAJES_IDENTIDAD: Readonly<Record<string, string>> = {
  tipoDocumento: 'Debe ser DNI o CE',
  numeroDocumento: 'El número de documento no es válido',
  fechaEmision: 'La fecha de emisión es obligatoria para el DNI',
  ruc: 'El RUC no es válido',
  proposito: 'Debe ser PRESENTAR o SUBSANAR',
  codigoReceta: 'No es una licencia del catálogo que se pueda presentar',
  tipoPersona: 'Debe ser NATURAL o JURIDICA',
  numeroExpediente: 'No es un número de expediente válido',
  celular: 'El celular debe tener 9 dígitos y empezar con 9',
  representante: 'Los datos del representante no son válidos',
  'representante.tipoDocumento': 'Debe ser DNI o CE',
  'representante.numeroDocumento': 'El número de documento del representante no es válido',
  'representante.fechaEmision': 'La fecha de emisión del representante es obligatoria para el DNI',
};
