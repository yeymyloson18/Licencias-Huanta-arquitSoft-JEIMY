import type { Fecha } from '../../../compartido/dominio/fecha-lima';

/** Fila de licencia para el reporte de la jefatura (007): solo el titular público. */
export interface LicenciaParaReporte {
  readonly numero: string;
  readonly codigoReceta: string;
  readonly titularPublico: string;
  readonly giro: string;
  readonly zona: string;
  readonly estado: string;
  /** Emisión (vigentes), vencimiento del certificado ITSE (por vencer) o de la licencia (vencidas). */
  readonly fecha: Fecha;
}

/** Puerto: licencias vigentes y con certificado ITSE por vencer (reporte de la jefatura, 007). */
export interface LectorLicenciasParaReportes {
  /** Vigentes, ordenadas por número. */
  vigentes(codigoReceta: string | undefined): Promise<LicenciaParaReporte[]>;
  /** Vigentes con un certificado que vence entre `desde` y `hasta`, por vencimiento ascendente. */
  itsePorVencer(
    desde: Fecha,
    hasta: Fecha,
    codigoReceta: string | undefined,
  ): Promise<LicenciaParaReporte[]>;
  /**
   * 023: vencidas antes de `hoy`: la vigencia de la licencia (provisional o temporal) o el certificado
   * ITSE de una licencia vigente; una fila por licencia, con su fecha de vencimiento más antigua.
   */
  vencidas(hoy: Fecha, codigoReceta: string | undefined): Promise<LicenciaParaReporte[]>;
}
