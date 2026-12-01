import {
  type EntregaCodigo,
  eventoCodigoEnviado,
  eventoLimiteCodigos,
} from '../dominio/evento-auditoria';
import type { RegistroEventosSeguridad } from '../dominio/puertos/registro-eventos-seguridad';
import type { RepositorioAuditoria } from '../dominio/puertos/repositorio-auditoria';
import { huellaOrigen, registrarSinFallar } from './auditoria-comun';
import type { ProtectorDatos } from '../../../compartido/dominio/protector-datos';
import type {
  DatosIdentidadAdministrado,
  ExigenciasIdentidad,
  TipoPersona,
} from '../dominio/identidad-administrado';
import type { ExigenciasTramite } from '../dominio/puertos/exigencias-tramite';
import { ErrorEnvioOtp, type EnviadorOTP } from '../dominio/puertos/enviador-otp';
import type { GeneradorSecretos } from '../dominio/puertos/generador-secretos';
import type { LimitadorIntentosIdentidad } from '../dominio/puertos/limitador-intentos';
import type { Reloj } from '../dominio/puertos/reloj';
import type { RepositorioVerificaciones } from '../dominio/puertos/repositorio-verificaciones';
import type { ServicioIdentificacion } from '../dominio/puertos/servicio-identificacion';
import { type DatosPermiso, VerificacionIdentidad } from '../dominio/verificacion-identidad';
import {
  ErrorDatosInvalidos,
  ErrorDemasiadosIntentos,
  ErrorIdentidadNoCoincide,
  ErrorIdentificacionNoDisponible,
} from './errores';
import {
  aHex,
  calcularHuellas,
  claveDocumento,
  datosParaServicio,
  leerIdentidad,
} from './identidad-comun';

export interface DependenciasVerificarIdentidad {
  readonly servicio: ServicioIdentificacion;
  readonly verificaciones: RepositorioVerificaciones;
  readonly limitador: LimitadorIntentosIdentidad;
  readonly generador: GeneradorSecretos;
  readonly protector: ProtectorDatos;
  readonly enviador: EnviadorOTP;
  readonly reloj: Reloj;
  /** Auditoría de los códigos enviados (010): sin documento, RUC ni celular completo. */
  readonly auditoria: RepositorioAuditoria;
  readonly eventos: RegistroEventosSeguridad;
  /** Lo que exige cada trámite a la identidad (016, research R-03). */
  readonly exigencias: ExigenciasTramite;
}

/**
 * Para qué se verifica la identidad (016): presentar una receta, con el tipo de persona elegido, o
 * subsanar un expediente, cuyo tipo de persona se toma del expediente.
 */
export type PropositoVerificacion =
  | { readonly proposito: 'PRESENTAR'; readonly codigoReceta: string }
  | { readonly proposito: 'SUBSANAR'; readonly numeroExpediente: string };

export type EntradaVerificacionIdentidad = Omit<DatosIdentidadAdministrado, 'tipoPersona'> & {
  /** Obligatorio al presentar; al subsanar se ignora. */
  readonly tipoPersona?: string;
  readonly ip: string;
} & PropositoVerificacion;

export interface DesafioIdentidad {
  readonly desafioId: string;
  readonly venceEn: Date;
  readonly celularEnmascarado: string;
}

/**
 * Paso 1 de la identidad en línea (CU03, FR-001 a FR-007 de la 004): comprueba al titular y, si
 * actúa, al representante con el servicio de identificación, y envía un código de 6 dígitos al
 * celular. Repetirlo con los mismos datos es "otro código": el anterior deja de valer.
 */
export class VerificarIdentidadAdministrado {
  constructor(private readonly d: DependenciasVerificarIdentidad) {}

  async ejecutar(entrada: EntradaVerificacionIdentidad): Promise<DesafioIdentidad> {
    const leidas = await this.leerExigencias(entrada);
    if (leidas === null) {
      return this.rechazarSubsanacion(entrada);
    }
    const { exigencias, permiso } = leidas;
    const identidad = await this.leerSegunProposito(entrada, exigencias, permiso);
    const huellas = calcularHuellas(identidad, this.d.protector);
    const documento = aHex(huellas.documentoHmac);

    // Reserva atómica antes de consultar el servicio (mismo esquema que el inicio de sesión, 002).
    const reserva = await this.d.limitador.reservarIntentoIdentidad(documento, entrada.ip);
    if (!reserva.permitido) {
      throw new ErrorDemasiadosIntentos(reserva.segundosRestantes);
    }

    const ahora = this.d.reloj.ahora();
    const resultado = await this.d.servicio.verificar(datosParaServicio(identidad));
    if (resultado === 'NO_DISPONIBLE') {
      // Una falla del proveedor no castiga a la persona: el intento se devuelve.
      await this.d.limitador.liberarIntentoIdentidad(documento, entrada.ip);
      await this.d.verificaciones.registrarRechazo(
        this.d.generador.generarId(),
        huellas,
        'NO_DISPONIBLE',
        ahora,
        permiso,
      );
      throw new ErrorIdentificacionNoDisponible();
    }
    if (resultado === 'NO_COINCIDE') {
      // El intento queda contado como fallo.
      await this.d.verificaciones.registrarRechazo(
        this.d.generador.generarId(),
        huellas,
        'NO_VALIDO',
        ahora,
        permiso,
      );
      throw new ErrorIdentidadNoCoincide();
    }
    await this.d.limitador.liberarIntentoIdentidad(documento, entrada.ip);

    const celular = aHex(huellas.celularHmac);
    const envio = await this.d.limitador.reservarEnvioIdentidad(celular);
    if (!envio.permitido) {
      await registrarSinFallar(
        this.d.auditoria,
        this.d.eventos,
        eventoLimiteCodigos({
          proposito: 'IDENTIDAD_ADMINISTRADO',
          usuarioId: null,
          segundos: envio.segundosRestantes,
          origenHmac: huellaOrigen(this.d.protector, entrada.ip),
          en: ahora,
        }),
      );
      throw new ErrorDemasiadosIntentos(envio.segundosRestantes);
    }

    await this.d.verificaciones.vencerPendientesDelDocumento(huellas.documentoHmac, ahora);
    const desafioId = this.d.generador.generarId();
    const codigoEnClaro = this.d.generador.codigoOtp();
    const verificacion = VerificacionIdentidad.crear({
      id: desafioId,
      huellas,
      permiso,
      codigoHash: this.d.generador.hmacCodigo(desafioId, codigoEnClaro),
      creadaEn: ahora,
    });
    await this.d.verificaciones.crear(verificacion);
    const auditarEnvio = (entrega: EntregaCodigo) =>
      registrarSinFallar(
        this.d.auditoria,
        this.d.eventos,
        eventoCodigoEnviado({
          proposito: 'IDENTIDAD_ADMINISTRADO',
          canal: this.d.enviador.canal,
          destino: identidad.celular.enmascarado(),
          entrega,
          usuarioId: null,
          intentoId: null,
          origenHmac: huellaOrigen(this.d.protector, entrada.ip),
          en: ahora,
        }),
      );
    try {
      await this.d.enviador.enviar(identidad.celular, codigoEnClaro, desafioId);
    } catch {
      await this.d.limitador.liberarEnvioIdentidad(celular);
      await auditarEnvio('FALLIDO');
      throw new ErrorEnvioOtp();
    }
    await auditarEnvio('ENTREGADO');

    return {
      desafioId,
      venceEn: verificacion.venceEn,
      celularEnmascarado: identidad.celular.enmascarado(),
    };
  }

  /**
   * Lo que exige el trámite y lo que recordará el permiso (016). Al presentar, la receta debe existir
   * y estar activa (si no, 422 en `codigoReceta`). Al subsanar, el expediente fija el tipo de persona
   * y si exige RUC; si no existe, no está observado o el documento no es del titular, se responde lo
   * mismo que si los datos no coincidieran (FR-007), sin decir cuál.
   */
  private async leerExigencias(
    entrada: EntradaVerificacionIdentidad,
  ): Promise<{ exigencias: ExigenciasIdentidad; permiso: DatosPermiso } | null> {
    if (entrada.proposito === 'PRESENTAR') {
      const exigencias = await this.d.exigencias.paraPresentar(entrada.codigoReceta);
      if (exigencias === null) {
        throw new ErrorDatosInvalidos(['codigoReceta']);
      }
      // Un tipo de persona desconocido lo rechaza el dominio en el campo `tipoPersona`.
      const tipoPersona = (entrada.tipoPersona ?? '') as TipoPersona;
      return {
        exigencias,
        permiso: { proposito: 'PRESENTAR', referencia: entrada.codigoReceta, tipoPersona },
      };
    }
    const tipoDocumento = entrada.tipoDocumento === 'CE' ? 'CE' : 'DNI';
    const exigencias = await this.d.exigencias.paraSubsanar(entrada.numeroExpediente, {
      tipoDocumento,
      numeroDocumento: entrada.numeroDocumento.trim().toUpperCase(),
    });
    if (exigencias === null) {
      return null;
    }
    return {
      exigencias,
      permiso: {
        proposito: 'SUBSANAR',
        referencia: entrada.numeroExpediente,
        tipoPersona: exigencias.tipoPersona,
      },
    };
  }

  /**
   * Valida la identidad con el tipo de persona del permiso. Al subsanar, un error en `ruc` diría algo
   * del expediente (que exige RUC o que es de una persona jurídica): se responde como datos que no
   * coinciden y cuenta como intento (016, contracts/portal-identidad.md). Los demás campos no dependen
   * del expediente y se señalan como siempre.
   */
  private async leerSegunProposito(
    entrada: EntradaVerificacionIdentidad,
    exigencias: ExigenciasIdentidad,
    permiso: DatosPermiso,
  ) {
    try {
      return leerIdentidad({ ...entrada, tipoPersona: permiso.tipoPersona }, exigencias);
    } catch (error) {
      if (
        permiso.proposito === 'SUBSANAR' &&
        error instanceof ErrorDatosInvalidos &&
        error.campos.includes('ruc')
      ) {
        return this.rechazarSubsanacion(entrada);
      }
      throw error;
    }
  }

  /**
   * Subsanar un expediente que no existe, no está observado o no es del titular: cuenta como intento
   * fallido del documento y del origen (límite de la 004, principio VII), así no se pueden probar
   * números de expediente sin límite. Responde lo mismo que datos que no coinciden (FR-007).
   */
  private async rechazarSubsanacion(entrada: EntradaVerificacionIdentidad): Promise<never> {
    const documento = aHex(
      this.d.protector.hmac(
        claveDocumento(
          entrada.tipoDocumento === 'CE' ? 'CE' : 'DNI',
          entrada.numeroDocumento.trim().toUpperCase(),
        ),
      ),
    );
    const reserva = await this.d.limitador.reservarIntentoIdentidad(documento, entrada.ip);
    if (!reserva.permitido) {
      throw new ErrorDemasiadosIntentos(reserva.segundosRestantes);
    }
    throw new ErrorIdentidadNoCoincide();
  }
}
