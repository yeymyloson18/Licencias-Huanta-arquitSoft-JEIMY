import type {
  DatosIdentidadAdministrado,
  ExigenciasIdentidad,
} from '../dominio/identidad-administrado';
import type { ServicioIdentificacion } from '../dominio/puertos/servicio-identificacion';
import { ErrorIdentidadNoCoincide, ErrorIdentificacionNoDisponible } from './errores';
import { datosParaServicio, leerIdentidad } from './identidad-comun';

/**
 * Identidad en mesa de partes (CU04 presencial de la 004, research §R-06): el personal tiene al
 * titular delante, así que se comprueba con el servicio de identificación pero sin enviar código.
 * Lanza `ErrorDatosInvalidos` (formato), `ErrorIdentidadNoCoincide` (sin decir qué dato) o
 * `ErrorIdentificacionNoDisponible`.
 */
export class VerificarIdentidadPresencial {
  constructor(private readonly servicio: ServicioIdentificacion) {}

  /** `exigencias`: lo que exige la receta elegida (016, R-09); la da Trámites, que la conoce. */
  async ejecutar(
    datos: DatosIdentidadAdministrado,
    exigencias: ExigenciasIdentidad,
  ): Promise<void> {
    const identidad = leerIdentidad(datos, exigencias);
    const resultado = await this.servicio.verificar(datosParaServicio(identidad));
    if (resultado === 'NO_DISPONIBLE') {
      throw new ErrorIdentificacionNoDisponible();
    }
    if (resultado === 'NO_COINCIDE') {
      throw new ErrorIdentidadNoCoincide();
    }
  }
}
