import type { RepositorioSubsanacion } from '../dominio/puertos/repositorio-subsanacion';

/** Lo que exige un expediente a quien lo subsana (016, research R-03). Sin datos personales. */
export interface ExigenciasDeSubsanacion {
  readonly tipoPersona: 'NATURAL' | 'JURIDICA';
  /** `exigeRuc` de la receta guardada al presentar (no la vigente, FR-019). */
  readonly exigeRuc: boolean;
}

/**
 * Para la verificación de identidad al subsanar (016, historia 4): el tipo de persona del expediente
 * y si su receta guardada exigía RUC. Responde `null`, sin decir por qué, si el expediente no existe,
 * no está OBSERVADO o el documento no es el del titular (FR-021, principio VII).
 */
export class ExigenciasParaSubsanar {
  constructor(private readonly repositorio: Pick<RepositorioSubsanacion, 'datosDelTitular'>) {}

  async ejecutar(
    numeroExpediente: string,
    documento: { readonly tipoDocumento: 'DNI' | 'CE'; readonly numeroDocumento: string },
  ): Promise<ExigenciasDeSubsanacion | null> {
    const datos = await this.repositorio.datosDelTitular(numeroExpediente, documento);
    if (datos === null || datos.estado !== 'OBSERVADO') {
      return null;
    }
    return { tipoPersona: datos.tipoPersona, exigeRuc: datos.exigeRuc };
  }
}
