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
    // Lo usa `paraSubsanar` desde la historia 4 (T038 y T040).
    private readonly _tramites: FachadaTramites,
  ) {}

  paraPresentar(codigoReceta: string): Promise<ExigenciasParaPresentar | null> {
    return this.catalogo.exigenciasDeReceta(codigoReceta);
  }

  /**
   * Hasta la historia 4 (T038 y T040) no hay exigencias para subsanar: la verificación responde como
   * si los datos no coincidieran.
   */
  paraSubsanar(): Promise<ExigenciasParaSubsanar | null> {
    return Promise.resolve(null);
  }
}
