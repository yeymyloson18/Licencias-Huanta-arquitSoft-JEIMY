import { ErrorProblema } from '../../../compartido/presentacion/error-problema';
import { ErrorValidacion } from '../../../compartido/presentacion/filtro-problema';
import {
  ErrorArchivoDemasiadoGrande,
  ErrorExpedienteNoEncontrado,
  ErrorIdentidadNoConfirmada,
  ErrorIdentificacionNoDisponible,
  ErrorPermisoNoValido,
  ErrorPermisoUsado,
  ErrorTipoArchivoNoPermitido,
  ErrorVersionCambiada,
  ErrorYaObservado,
} from '../aplicacion/errores';
import { ErrorNoEsTitular } from '../aplicacion/subsanar-observacion';
import { ErrorValidacionSolicitud } from '../dominio/errores';
import { ErrorTransicionInvalida } from '../dominio/maquina-estados';

/** Convierte los errores de Trámites en problemas del contrato (sin datos personales). */
export const traducirErrorTramites = (error: unknown): unknown => {
  if (error instanceof ErrorNoEsTitular) {
    // Sin decir de quién es el expediente (contrato de `POST …/subsanar`).
    return ErrorProblema.sinPermiso();
  }
  if (error instanceof ErrorTransicionInvalida) {
    return ErrorProblema.transicionInvalida(error.estadoActual);
  }
  if (error instanceof ErrorVersionCambiada) {
    return ErrorProblema.versionCambiada();
  }
  if (error instanceof ErrorYaObservado) {
    return ErrorProblema.yaObservado();
  }
  if (error instanceof ErrorValidacionSolicitud) {
    return new ErrorValidacion(error.errores);
  }
  if (error instanceof ErrorIdentidadNoConfirmada) {
    return ErrorProblema.identidadNoConfirmada();
  }
  if (error instanceof ErrorIdentificacionNoDisponible) {
    return ErrorProblema.identificacionNoDisponible();
  }
  if (error instanceof ErrorExpedienteNoEncontrado) {
    return ErrorProblema.noEncontrado();
  }
  if (error instanceof ErrorPermisoNoValido) {
    return ErrorProblema.permisoNoValido();
  }
  if (error instanceof ErrorPermisoUsado) {
    return ErrorProblema.permisoUsado();
  }
  if (error instanceof ErrorArchivoDemasiadoGrande) {
    return ErrorProblema.archivoDemasiadoGrande();
  }
  if (error instanceof ErrorTipoArchivoNoPermitido) {
    return ErrorProblema.tipoArchivoNoPermitido();
  }
  return error;
};
