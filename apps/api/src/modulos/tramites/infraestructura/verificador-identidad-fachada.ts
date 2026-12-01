import type { FachadaSeguridad } from '../../seguridad/fachada';
import type {
  IdentidadSolicitud,
  PermisoConfirmado,
  ResultadoIdentidad,
  ResultadoIdentidadPresencial,
  VerificadorIdentidad,
} from '../dominio/puertos/verificador-identidad';

/** Adaptador del puerto `VerificadorIdentidad` sobre la fachada del módulo Seguridad (principio I). */
export class VerificadorIdentidadFachada implements VerificadorIdentidad {
  constructor(private readonly seguridad: FachadaSeguridad) {}

  confirmarEnLinea(
    verificacionId: string,
    identidad: IdentidadSolicitud,
  ): Promise<ResultadoIdentidad> {
    return this.seguridad.confirmarIdentidadEnLinea(verificacionId, identidad);
  }

  leerPermiso(verificacionId: string): Promise<PermisoConfirmado | null> {
    return this.seguridad.permisoDeVerificacion(verificacionId);
  }

  verificarPresencial(
    identidad: IdentidadSolicitud,
    exigencias: { readonly exigeRuc: boolean },
  ): Promise<ResultadoIdentidadPresencial> {
    // En mesa de partes el tipo de persona siempre llega en el cuerpo (esquema `IdentidadSolicitud`).
    return this.seguridad.verificarIdentidadPresencial(
      { ...identidad, tipoPersona: identidad.tipoPersona ?? '' },
      exigencias,
    );
  }
}
