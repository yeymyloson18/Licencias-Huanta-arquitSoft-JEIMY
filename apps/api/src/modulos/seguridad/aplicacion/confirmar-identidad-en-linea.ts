import type { ProtectorDatos } from '../../../compartido/dominio/protector-datos';
import type { DatosIdentidadAdministrado, TipoPersona } from '../dominio/identidad-administrado';
import type { RepositorioVerificaciones } from '../dominio/puertos/repositorio-verificaciones';
import { mismaHuella, type PropositoPermiso } from '../dominio/verificacion-identidad';
import { ErrorIdentidadNoConfirmada } from './errores';
import { calcularHuellas, leerIdentidad } from './identidad-comun';

/** Lo que el permiso confirmado le dice a Trámites (016, research R-06). Sin datos personales. */
export interface PermisoConfirmado {
  readonly proposito: PropositoPermiso;
  /** Código de receta (al presentar) o número de expediente (al subsanar). */
  readonly referencia: string;
  readonly tipoPersona: TipoPersona;
  /** Si se verificó con RUC. */
  readonly conRuc: boolean;
}

/** La identidad que llega con la solicitud; al subsanar no trae el tipo de persona. */
export type IdentidadEnSolicitud = Omit<DatosIdentidadAdministrado, 'tipoPersona'> & {
  readonly tipoPersona?: string;
};

/**
 * Comprueba que la identidad que llega con la solicitud es la que se confirmó con el código
 * (research §R-05 de la 004): compara el tipo de persona y las huellas de documento, RUC, celular y
 * apoderado. Así Seguridad no guarda una copia de los datos personales para entregarlos después.
 * Una verificación anterior a la 016 (sin propósito) ya no se acepta.
 */
export class ConfirmarIdentidadEnLinea {
  constructor(
    private readonly verificaciones: RepositorioVerificaciones,
    private readonly protector: ProtectorDatos,
  ) {}

  async ejecutar(verificacionId: string, datos: IdentidadEnSolicitud): Promise<PermisoConfirmado> {
    const verificacion = await this.verificaciones.obtenerPorId(verificacionId);
    const permiso = verificacion?.permiso ?? null;
    if (verificacion === null || verificacion.confirmadaEn === null || permiso === null) {
      throw new ErrorIdentidadNoConfirmada();
    }
    if (datos.tipoPersona !== undefined && datos.tipoPersona !== permiso.tipoPersona) {
      throw new ErrorIdentidadNoConfirmada();
    }
    // Solo el formato: si el RUC hacía falta, ya lo exigió la verificación, y aquí se compara su huella.
    const identidad = leerIdentidad(
      { ...datos, tipoPersona: permiso.tipoPersona },
      { exigeRuc: false },
    );
    const enviada = calcularHuellas(identidad, this.protector);
    const confirmada = verificacion.huellas;
    const coincide =
      enviada.tipoDocumento === confirmada.tipoDocumento &&
      mismaHuella(enviada.documentoHmac, confirmada.documentoHmac) &&
      mismaHuella(enviada.rucHmac, confirmada.rucHmac) &&
      mismaHuella(enviada.celularHmac, confirmada.celularHmac) &&
      mismaHuella(enviada.representanteHmac, confirmada.representanteHmac);
    if (!coincide) {
      throw new ErrorIdentidadNoConfirmada();
    }
    return {
      proposito: permiso.proposito,
      referencia: permiso.referencia,
      tipoPersona: permiso.tipoPersona,
      conRuc: confirmada.rucHmac !== null,
    };
  }
}
