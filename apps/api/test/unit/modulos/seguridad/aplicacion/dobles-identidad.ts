// Dobles en memoria de los puertos de la identidad del administrado (004).
import type {
  EmisorTokensIdentidad,
  ReclamosPermiso,
} from '../../../../../src/modulos/seguridad/dominio/puertos/emisor-tokens';
import {
  ErrorLimitadorNoDisponible,
  type LimitadorIntentosIdentidad,
  type ResultadoReserva,
} from '../../../../../src/modulos/seguridad/dominio/puertos/limitador-intentos';
import type {
  ExigenciasParaPresentar,
  ExigenciasParaSubsanar,
  ExigenciasTramite,
} from '../../../../../src/modulos/seguridad/dominio/puertos/exigencias-tramite';
import type { RepositorioVerificaciones } from '../../../../../src/modulos/seguridad/dominio/puertos/repositorio-verificaciones';
import type {
  DatosIdentificacion,
  ResultadoIdentificacion,
  ServicioIdentificacion,
} from '../../../../../src/modulos/seguridad/dominio/puertos/servicio-identificacion';
import {
  type DatosPermiso,
  type HuellasIdentidad,
  type ResultadoServicioRegistrado,
  VerificacionIdentidad,
} from '../../../../../src/modulos/seguridad/dominio/verificacion-identidad';

/** Exigencias por receta y por expediente (016): la bodega LIC-09 no exige RUC. */
export class ExigenciasTramiteFalsas implements ExigenciasTramite {
  readonly recetas = new Map<string, ExigenciasParaPresentar>([
    ['LIC-01', { exigeRuc: true }],
    ['LIC-09', { exigeRuc: false }],
  ]);
  /** Clave `<numero>|<tipo>:<documento>` del titular de un expediente observado. */
  readonly expedientes = new Map<string, ExigenciasParaSubsanar>();
  readonly consultasSubsanar: string[] = [];

  paraPresentar(codigoReceta: string): Promise<ExigenciasParaPresentar | null> {
    return Promise.resolve(this.recetas.get(codigoReceta) ?? null);
  }
  paraSubsanar(
    numero: string,
    documento: { tipoDocumento: string; numeroDocumento: string },
  ): Promise<ExigenciasParaSubsanar | null> {
    const clave = `${numero}|${documento.tipoDocumento}:${documento.numeroDocumento}`;
    this.consultasSubsanar.push(clave);
    return Promise.resolve(this.expedientes.get(clave) ?? null);
  }
}

export class ServicioIdentificacionFalso implements ServicioIdentificacion {
  resultado: ResultadoIdentificacion = 'COINCIDE';
  readonly consultas: DatosIdentificacion[] = [];
  verificar(datos: DatosIdentificacion): Promise<ResultadoIdentificacion> {
    this.consultas.push(datos);
    return Promise.resolve(this.resultado);
  }
}

/** Copia la verificación (como haría la base) para que el caso de uso no comparta el objeto. */
const copiar = (v: VerificacionIdentidad): VerificacionIdentidad =>
  VerificacionIdentidad.reconstruir({
    id: v.id,
    ...v.huellas,
    permiso: v.permiso,
    codigoHash: v.codigoHash,
    intentos: v.intentos,
    venceEn: v.venceEn,
    confirmadaEn: v.confirmadaEn,
  });

export class RepositorioVerificacionesEnMemoria implements RepositorioVerificaciones {
  readonly verificaciones = new Map<string, VerificacionIdentidad>();
  readonly rechazos: {
    id: string;
    huellas: HuellasIdentidad;
    resultado: string;
    permiso: DatosPermiso;
  }[] = [];

  crear(verificacion: VerificacionIdentidad): Promise<void> {
    this.verificaciones.set(verificacion.id, copiar(verificacion));
    return Promise.resolve();
  }
  registrarRechazo(
    id: string,
    huellas: HuellasIdentidad,
    resultado: Exclude<ResultadoServicioRegistrado, 'VALIDO'>,
    _en: Date,
    permiso: DatosPermiso,
  ): Promise<void> {
    this.rechazos.push({ id, huellas, resultado, permiso });
    return Promise.resolve();
  }
  obtenerPorId(id: string): Promise<VerificacionIdentidad | null> {
    const verificacion = this.verificaciones.get(id);
    return Promise.resolve(verificacion ? copiar(verificacion) : null);
  }
  guardar(verificacion: VerificacionIdentidad): Promise<void> {
    this.verificaciones.set(verificacion.id, copiar(verificacion));
    return Promise.resolve();
  }
  vencerPendientesDelDocumento(documentoHmac: Uint8Array, ahora: Date): Promise<void> {
    const clave = new TextDecoder().decode(documentoHmac);
    for (const verificacion of this.verificaciones.values()) {
      if (new TextDecoder().decode(verificacion.huellas.documentoHmac) === clave) {
        verificacion.vencer(ahora);
      }
    }
    return Promise.resolve();
  }
}

export class LimitadorIdentidadFalso implements LimitadorIntentosIdentidad {
  readonly fallos = new Map<string, number>();
  readonly envios = new Map<string, number>();
  noDisponible = false;

  private claves(documento: string | null, ip: string): string[] {
    return [...(documento === null ? [] : [`doc:${documento}`]), `ip:${ip}`];
  }
  private comprobar(): void {
    if (this.noDisponible) {
      throw new ErrorLimitadorNoDisponible();
    }
  }
  private reservar(
    mapa: Map<string, number>,
    claves: string[],
    maximo: number,
  ): Promise<ResultadoReserva> {
    this.comprobar();
    let permitido = true;
    for (const clave of claves) {
      const cuenta = (mapa.get(clave) ?? 0) + 1;
      mapa.set(clave, cuenta);
      permitido &&= cuenta <= maximo;
    }
    return Promise.resolve({ permitido, segundosRestantes: permitido ? 0 : 600 });
  }
  private liberar(mapa: Map<string, number>, claves: string[]): Promise<void> {
    this.comprobar();
    for (const clave of claves) {
      mapa.set(clave, Math.max(0, (mapa.get(clave) ?? 0) - 1));
    }
    return Promise.resolve();
  }
  reservarIntentoIdentidad(documento: string | null, ip: string): Promise<ResultadoReserva> {
    return this.reservar(this.fallos, this.claves(documento, ip), 5);
  }
  liberarIntentoIdentidad(documento: string | null, ip: string): Promise<void> {
    return this.liberar(this.fallos, this.claves(documento, ip));
  }
  reservarEnvioIdentidad(celular: string): Promise<ResultadoReserva> {
    return this.reservar(this.envios, [`cel:${celular}`], 3);
  }
  liberarEnvioIdentidad(celular: string): Promise<void> {
    return this.liberar(this.envios, [`cel:${celular}`]);
  }
}

/** Token `identidad:<verificacionId>:<prp>:<ref>` (016: con el propósito del permiso). */
export class EmisorIdentidadFalso implements EmisorTokensIdentidad {
  readonly segundosDeVidaIdentidad = 1800;
  readonly firmados: { verificacionId: string; permiso: ReclamosPermiso }[] = [];
  firmarIdentidad(verificacionId: string, permiso: ReclamosPermiso): Promise<string> {
    this.firmados.push({ verificacionId, permiso });
    return Promise.resolve(
      `identidad:${verificacionId}:${permiso.proposito}:${permiso.referencia}`,
    );
  }
  verificarIdentidad(token: string): Promise<string | null> {
    const [prefijo, verificacionId, proposito, referencia] = token.split(':');
    const valido =
      prefijo === 'identidad' && verificacionId !== undefined && proposito && referencia;
    return Promise.resolve(valido ? verificacionId : null);
  }
}
