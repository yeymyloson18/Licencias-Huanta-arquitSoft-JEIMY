import type { FachadaCatalogo } from '../../catalogo/fachada';
import type { FachadaTramites } from '../../tramites/fachada';
import type {
  ExigenciasParaPresentar,
  ExigenciasParaSubsanar,
  ExigenciasTramite,
} from '../dominio/puertos/exigencias-tramite';

/**
 * Adaptador del puerto `ExigenciasTramite` sobre las fachadas de Catálogo y de Trámites (016,
 * research R-03; principio I: un puerto propio cuyo adaptador llama a la fachada de otro módulo).
 */
export class ExigenciasTramiteFachadas implements ExigenciasTramite {
  constructor(
    private readonly catalogo: FachadaCatalogo,
    private readonly tramites: FachadaTramites,
  ) {}

  paraPresentar(codigoReceta: string): Promise<ExigenciasParaPresentar | null> {
    return this.catalogo.exigenciasDeReceta(codigoReceta);
  }

  /** Del expediente observado, si el documento es el del titular (016, historia 4). */
  paraSubsanar(
    numeroExpediente: string,
    documento: { readonly tipoDocumento: 'DNI' | 'CE'; readonly numeroDocumento: string },
  ): Promise<ExigenciasParaSubsanar | null> {
    return this.tramites.exigenciasParaSubsanar(numeroExpediente, documento);
  }
}
