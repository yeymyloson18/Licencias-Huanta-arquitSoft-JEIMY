// Fachada pública del módulo Seguridad: la ÚNICA entrada que otros módulos pueden importar
// (constitución, principio I; regla de dependencia "aislamiento-entre-modulos").
// Contrato: specs/002-seguridad-usuarios/contracts/control-permisos.md. `PermitirConClaveTemporal`
// es interno del módulo y no se exporta.

import type {
  ConfirmarIdentidadEnLinea,
  IdentidadEnSolicitud,
  PermisoConfirmado,
} from './aplicacion/confirmar-identidad-en-linea';
import {
  ErrorDatosInvalidos,
  ErrorIdentidadNoCoincide,
  ErrorIdentidadNoConfirmada,
  ErrorIdentificacionNoDisponible,
} from './aplicacion/errores';
import type { VerificarIdentidadPresencial } from './aplicacion/verificar-identidad-presencial';
import type { EmisorTokensConsulta } from './dominio/puertos/emisor-tokens';
import type { LectorNombresUsuarios } from './dominio/puertos/lector-nombres-usuarios';
import type { Rol } from './dominio/rol';
import type {
  DatosIdentidadAdministrado,
  ExigenciasIdentidad,
} from './dominio/identidad-administrado';

export type { Rol } from './dominio/rol';
export type {
  DatosIdentidadAdministrado,
  ExigenciasIdentidad,
  TipoPersona,
} from './dominio/identidad-administrado';
export type {
  IdentidadEnSolicitud,
  PermisoConfirmado,
} from './aplicacion/confirmar-identidad-en-linea';
export { Roles } from './presentacion/decoradores';
export { JwtAuthGuard } from './presentacion/jwt-auth.guard';
export { RolesGuard } from './presentacion/roles.guard';
export {
  RequiereRoles,
  UsuarioActual,
  type UsuarioAutenticado,
} from './presentacion/control-permisos';
export {
  IdentidadActual,
  type IdentidadConfirmada,
  TokenIdentidadGuard,
} from './presentacion/token-identidad.guard';
export {
  type Solicitante,
  SolicitanteActual,
  SolicitanteGuard,
} from './presentacion/solicitante.guard';
export {
  ConsultaOPersonalGuard,
  LectorActual,
  type LectorConsulta,
} from './presentacion/consulta-o-personal.guard';

/**
 * Resultado de comparar la identidad de una solicitud con la confirmada (004, research §R-05). Desde
 * la 016, la confirmada trae lo que recuerda el permiso: propósito, referencia, tipo de persona y si
 * se verificó con RUC.
 */
export type ResultadoIdentidadEnLinea =
  | ({ readonly tipo: 'CONFIRMADA' } & PermisoConfirmado)
  | { readonly tipo: 'NO_CONFIRMADA' }
  | { readonly tipo: 'DATOS_INVALIDOS'; readonly campos: readonly string[] };

/** Resultado de comprobar en mesa de partes la identidad del titular, sin código (004). */
export type ResultadoIdentidadPresencial =
  | { readonly tipo: 'VALIDA' }
  | { readonly tipo: 'NO_COINCIDE' }
  | { readonly tipo: 'NO_DISPONIBLE' }
  | { readonly tipo: 'DATOS_INVALIDOS'; readonly campos: readonly string[] };

/** Operaciones de Seguridad que usan otros módulos (por ahora, Trámites). */
export class FachadaSeguridad {
  constructor(
    private readonly confirmarIdentidad: ConfirmarIdentidadEnLinea,
    private readonly identidadPresencial: VerificarIdentidadPresencial,
    private readonly emisorConsulta?: EmisorTokensConsulta,
    private readonly lectorNombres?: LectorNombresUsuarios,
  ) {}

  /** Nombre de cada usuario del personal, por id (auditoría de la 005). Los ids desconocidos se omiten. */
  /** Usuarios activos con un rol vigente: id y nombre (lista de inspectores, 006). */
  usuariosConRol(rol: Rol): Promise<readonly { readonly id: string; readonly nombre: string }[]> {
    return this.lectorNombres === undefined
      ? Promise.resolve([])
      : this.lectorNombres.activosConRol(rol);
  }

  nombresDeUsuarios(ids: readonly string[]): Promise<ReadonlyMap<string, string>> {
    return this.lectorNombres === undefined
      ? Promise.resolve(new Map())
      : this.lectorNombres.nombres(ids);
  }

  /**
   * `tokenConsulta` de 15 minutos para leer un solo expediente después de la consulta pública
   * (research §R-08 de la 005). Lo pide Trámites cuando el expediente está PENDIENTE_PAGO.
   */
  async emitirTokenConsulta(
    numeroExpediente: string,
  ): Promise<{ readonly token: string; readonly expiraEn: number }> {
    if (this.emisorConsulta === undefined) {
      throw new Error('La fachada de seguridad no tiene emisor de tokens de consulta');
    }
    return {
      token: await this.emisorConsulta.firmarConsulta(numeroExpediente),
      expiraEn: this.emisorConsulta.segundosDeVidaConsulta,
    };
  }

  /** ¿La identidad que llega con la solicitud es la que se confirmó con el código? */
  async confirmarIdentidadEnLinea(
    verificacionId: string,
    identidad: IdentidadEnSolicitud,
  ): Promise<ResultadoIdentidadEnLinea> {
    try {
      const permiso = await this.confirmarIdentidad.ejecutar(verificacionId, identidad);
      return { tipo: 'CONFIRMADA', ...permiso };
    } catch (error) {
      if (error instanceof ErrorDatosInvalidos) {
        return { tipo: 'DATOS_INVALIDOS', campos: error.campos };
      }
      if (error instanceof ErrorIdentidadNoConfirmada) {
        return { tipo: 'NO_CONFIRMADA' };
      }
      throw error;
    }
  }

  /** Lo que recuerda el permiso de una verificación confirmada (016, R-07); `null` si no lo está. */
  permisoDeVerificacion(verificacionId: string): Promise<PermisoConfirmado | null> {
    return this.confirmarIdentidad.permisoDe(verificacionId);
  }

  /** Mesa de partes: ¿el titular (y su representante) coinciden con el servicio de identificación? */
  async verificarIdentidadPresencial(
    identidad: DatosIdentidadAdministrado,
    exigencias: ExigenciasIdentidad,
  ): Promise<ResultadoIdentidadPresencial> {
    try {
      await this.identidadPresencial.ejecutar(identidad, exigencias);
      return { tipo: 'VALIDA' };
    } catch (error) {
      if (error instanceof ErrorDatosInvalidos) {
        return { tipo: 'DATOS_INVALIDOS', campos: error.campos };
      }
      if (error instanceof ErrorIdentidadNoCoincide) {
        return { tipo: 'NO_COINCIDE' };
      }
      if (error instanceof ErrorIdentificacionNoDisponible) {
        return { tipo: 'NO_DISPONIBLE' };
      }
      throw error;
    }
  }
}
