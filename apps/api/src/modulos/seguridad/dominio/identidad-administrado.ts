import { Celular } from './celular';
import { ErrorDominio } from './error-dominio';

// Identidad del administrado que presenta o subsana una solicitud (RF06, FR-001 de la 004 y 016): el
// tipo de persona, el DNI con su fecha de emisión o el carné de extranjería de quien presenta (el suyo
// si es persona natural; el de su representante legal si es persona jurídica, TUPA pág. 368), el RUC
// según el tipo de persona y la receta, el celular donde recibe el código y, si actúa, el apoderado.
// Solo valida el formato y estas reglas; la coincidencia la decide el servicio de identificación.

export type TipoDocumento = 'DNI' | 'CE';
export type TipoPersona = 'NATURAL' | 'JURIDICA';

export const TIPOS_PERSONA: readonly TipoPersona[] = ['NATURAL', 'JURIDICA'];

export const esTipoPersona = (valor: unknown): valor is TipoPersona =>
  TIPOS_PERSONA.includes(valor as TipoPersona);

/** Lo que exige la receta (o el expediente, al subsanar) a la identidad (016, R-02). */
export interface ExigenciasIdentidad {
  /** Si la persona natural debe dar RUC. La persona jurídica siempre lo da. */
  readonly exigeRuc: boolean;
}

export interface DocumentoIdentidad {
  readonly tipoDocumento: TipoDocumento;
  readonly numeroDocumento: string;
  /** AAAA-MM-DD; solo para DNI. */
  readonly fechaEmision: string | null;
}

export interface IdentidadAdministrado {
  readonly tipoPersona: TipoPersona;
  /** Documento de quien presenta: el de la persona natural o el del representante legal. */
  readonly titular: DocumentoIdentidad;
  /** `null` solo para la persona natural con una receta que no exige RUC (016). */
  readonly ruc: string | null;
  readonly celular: Celular;
  /** El apoderado con carta poder, si actúa (opcional para los dos tipos de persona). */
  readonly representante: DocumentoIdentidad | null;
}

export interface DatosDocumentoIdentidad {
  readonly tipoDocumento: string;
  readonly numeroDocumento: string;
  readonly fechaEmision?: string | null;
}

export interface DatosIdentidadAdministrado extends DatosDocumentoIdentidad {
  readonly tipoPersona: string;
  /** Vacío, `null` o ausente = sin RUC. */
  readonly ruc?: string | null;
  readonly celular: string;
  readonly representante?: DatosDocumentoIdentidad | null;
}

/** Datos con formato inválido: lleva solo los nombres de los campos, nunca los valores (FR-007). */
export class ErrorIdentidadInvalida extends ErrorDominio {
  constructor(readonly campos: readonly string[]) {
    super(`Datos de identidad inválidos: ${campos.join(', ')}`);
    this.name = 'ErrorIdentidadInvalida';
  }
}

const DNI = /^[0-9]{8}$/;
const CARNE_EXTRANJERIA = /^[0-9A-Z]{8,12}$/;
const RUC_PERSONA_NATURAL = /^(10|15|17)[0-9]{9}$/;
const RUC_PERSONA_JURIDICA = /^20[0-9]{9}$/;
const FECHA = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/;

const esFechaReal = (texto: string): boolean => {
  const partes = FECHA.exec(texto);
  if (!partes) {
    return false;
  }
  const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return (
    fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia
  );
};

const leerDocumento = (
  datos: DatosDocumentoIdentidad,
  prefijo: string,
  campos: string[],
): DocumentoIdentidad | null => {
  const numero = datos.numeroDocumento.trim().toUpperCase();
  const fecha = datos.fechaEmision?.trim() ?? null;
  if (datos.tipoDocumento === 'DNI') {
    let valido = true;
    if (!DNI.test(numero)) {
      campos.push(`${prefijo}numeroDocumento`);
      valido = false;
    }
    if (fecha === null || !esFechaReal(fecha)) {
      campos.push(`${prefijo}fechaEmision`);
      valido = false;
    }
    return valido ? { tipoDocumento: 'DNI', numeroDocumento: numero, fechaEmision: fecha } : null;
  }
  if (datos.tipoDocumento === 'CE') {
    if (!CARNE_EXTRANJERIA.test(numero)) {
      campos.push(`${prefijo}numeroDocumento`);
      return null;
    }
    return { tipoDocumento: 'CE', numeroDocumento: numero, fechaEmision: null };
  }
  campos.push(`${prefijo}tipoDocumento`);
  return null;
};

/**
 * El RUC según el tipo de persona (016, FR-003, FR-004 y FR-006): la persona jurídica siempre da un
 * RUC 20; la natural, un RUC 10, 15 o 17, obligatorio solo si la receta lo exige.
 */
const leerRuc = (
  tipoPersona: TipoPersona | null,
  texto: string | null | undefined,
  exigencias: ExigenciasIdentidad,
  campos: string[],
): string | null => {
  const ruc = texto?.trim() ?? '';
  if (ruc === '') {
    if (tipoPersona === 'JURIDICA' || exigencias.exigeRuc) {
      campos.push('ruc');
    }
    return null;
  }
  const formato = tipoPersona === 'JURIDICA' ? RUC_PERSONA_JURIDICA : RUC_PERSONA_NATURAL;
  if (!formato.test(ruc)) {
    campos.push('ruc');
  }
  return ruc;
};

/** Valida y normaliza la identidad; lanza `ErrorIdentidadInvalida` con todos los campos a la vez. */
export const crearIdentidadAdministrado = (
  datos: DatosIdentidadAdministrado,
  exigencias: ExigenciasIdentidad,
): IdentidadAdministrado => {
  const campos: string[] = [];
  const tipoPersona = esTipoPersona(datos.tipoPersona) ? datos.tipoPersona : null;
  if (tipoPersona === null) {
    campos.push('tipoPersona');
  }
  const titular = leerDocumento(datos, '', campos);
  const ruc = leerRuc(tipoPersona, datos.ruc, exigencias, campos);
  let celular: Celular | null = null;
  try {
    celular = Celular.crear(datos.celular.trim());
  } catch {
    campos.push('celular');
  }
  const representante =
    datos.representante === undefined || datos.representante === null
      ? null
      : leerDocumento(datos.representante, 'representante.', campos);

  if (campos.length > 0 || tipoPersona === null || titular === null || celular === null) {
    throw new ErrorIdentidadInvalida(campos);
  }
  return { tipoPersona, titular, ruc, celular, representante };
};
