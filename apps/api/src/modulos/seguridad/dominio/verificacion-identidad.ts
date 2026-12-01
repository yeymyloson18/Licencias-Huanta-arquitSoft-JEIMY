import type { TipoDocumento, TipoPersona } from './identidad-administrado';

// Verificación de identidad del administrado en línea (CU03, research §R-03 de la 004). Solo guarda
// huellas HMAC: nunca el documento, el RUC ni el celular (principio VII). Si el servicio confirmó la
// identidad, lleva un código de 6 dígitos con las mismas reglas que el del personal (002): vence a
// los 5 minutos, admite 5 intentos y sirve una sola vez. Estados: pendiente → confirmada | vencida.

export type ResultadoServicioRegistrado = 'VALIDO' | 'NO_VALIDO' | 'NO_DISPONIBLE';

/** Para qué sirve el permiso que se obtiene con esta verificación (016, research R-06). */
export type PropositoPermiso = 'PRESENTAR' | 'SUBSANAR';

/**
 * Lo que recuerda el permiso: el propósito, su referencia (código de receta al presentar, número de
 * expediente al subsanar) y el tipo de persona. Si se verificó con RUC se deduce de `rucHmac`.
 */
export interface DatosPermiso {
  readonly proposito: PropositoPermiso;
  readonly referencia: string;
  readonly tipoPersona: TipoPersona;
}
export type ResultadoVerificacionCodigo = 'CORRECTO' | 'INCORRECTO' | 'VENCIDO' | 'AGOTADO';

const VIDA_MS = 5 * 60 * 1000;
const MAXIMO_INTENTOS = 5;

export interface HuellasIdentidad {
  readonly tipoDocumento: TipoDocumento;
  readonly documentoHmac: Uint8Array;
  /** `null` si se verificó sin RUC (016, FR-018). */
  readonly rucHmac: Uint8Array | null;
  readonly celularHmac: Uint8Array;
  readonly representanteHmac: Uint8Array | null;
}

export interface DatosVerificacionIdentidad extends HuellasIdentidad {
  readonly id: string;
  /** `null` solo en las verificaciones anteriores a la 016: su permiso ya no sirve. */
  readonly permiso: DatosPermiso | null;
  readonly codigoHash: string;
  readonly intentos: number;
  readonly venceEn: Date;
  readonly confirmadaEn: Date | null;
}

export class VerificacionIdentidad {
  private constructor(
    readonly id: string,
    readonly huellas: HuellasIdentidad,
    readonly permiso: DatosPermiso | null,
    readonly codigoHash: string,
    private numeroIntentos: number,
    private vencimiento: Date,
    private confirmacion: Date | null,
  ) {}

  static crear(datos: {
    id: string;
    huellas: HuellasIdentidad;
    permiso: DatosPermiso;
    codigoHash: string;
    creadaEn: Date;
  }): VerificacionIdentidad {
    return new VerificacionIdentidad(
      datos.id,
      datos.huellas,
      datos.permiso,
      datos.codigoHash,
      0,
      new Date(datos.creadaEn.getTime() + VIDA_MS),
      null,
    );
  }

  static reconstruir(datos: DatosVerificacionIdentidad): VerificacionIdentidad {
    const { id, permiso, codigoHash, intentos, venceEn, confirmadaEn, ...huellas } = datos;
    return new VerificacionIdentidad(
      id,
      huellas,
      permiso,
      codigoHash,
      intentos,
      venceEn,
      confirmadaEn,
    );
  }

  get intentos(): number {
    return this.numeroIntentos;
  }
  get venceEn(): Date {
    return this.vencimiento;
  }
  get confirmadaEn(): Date | null {
    return this.confirmacion;
  }

  /** `esCorrecto`: si la huella del código presentado coincide con `codigoHash`. */
  verificar(esCorrecto: boolean, ahora: Date): ResultadoVerificacionCodigo {
    if (this.confirmacion !== null || ahora.getTime() >= this.vencimiento.getTime()) {
      return 'VENCIDO';
    }
    if (this.numeroIntentos >= MAXIMO_INTENTOS) {
      return 'AGOTADO';
    }
    if (esCorrecto) {
      this.confirmacion = ahora;
      return 'CORRECTO';
    }
    this.numeroIntentos += 1;
    return 'INCORRECTO';
  }

  /** Al pedir otro código, el anterior deja de valer (contracts/identidad-y-solicitud.md). */
  vencer(ahora: Date): void {
    if (this.confirmacion === null && ahora.getTime() < this.vencimiento.getTime()) {
      this.vencimiento = ahora;
    }
  }
}

/** Compara dos huellas byte a byte (no es secreta: es la huella de un dato ya enviado). */
export const mismaHuella = (a: Uint8Array | null, b: Uint8Array | null): boolean => {
  if (a === null || b === null) {
    return a === b;
  }
  return a.length === b.length && a.every((byte, indice) => byte === b[indice]);
};
