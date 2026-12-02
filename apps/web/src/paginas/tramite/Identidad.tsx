import { CIcon } from '@coreui/icons-react';
import { type SyntheticEvent, useEffect, useId, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { CampoCodigo } from '../../componentes/CampoCodigo';
import {
  aDatosIdentidad,
  aIdentidadSolicitud,
  CamposIdentidad,
  deIdentidadSolicitud,
  IDENTIDAD_VACIA,
  type IdentidadEscrita,
  revisarRuc,
} from '../../componentes/CamposIdentidad';
import { iconoEnviar, iconoFlechaDerecha } from '../../componentes/diseno/iconos';
import { IndicadorPasos } from '../../componentes/IndicadorPasos';
import { VenceCodigo } from '../../componentes/VenceCodigo';
import {
  type DesafioOtp,
  type ErrorCampo,
  listarLicencias,
  type RecetaResumen,
  type ResultadoCodigoIdentidad,
  type ResultadoVerificacionIdentidad,
  type SolicitudVerificacionIdentidad,
  verificarCodigoIdentidad,
  verificarIdentidad,
} from '../../servicios/clienteApi';
import { type IdentidadEnTramite, useTramite } from '../../tramite/ContextoTramite';

// Confirmación de identidad en dos pasos (CU03 de la 004, contracts/portal-tramite.md). Nada de lo
// escrito va a la URL ni al almacenamiento del navegador.

const MENSAJE_NO_COINCIDE =
  'Los datos no coinciden con el servicio de identificación. Revísalos e inténtalo de nuevo.';
const MENSAJE_SERVICIO_CAIDO =
  'No pudimos verificar tu identidad en este momento. Puedes acudir a mesa de partes.';
const MENSAJE_NO_DISPONIBLE =
  'El servicio no está disponible en este momento. Inténtalo en unos minutos.';
const MENSAJE_CODIGO = 'El código es incorrecto o ya venció.';
// 018: con menos de 6 dígitos no se llama a la API.
const MENSAJE_CODIGO_INCOMPLETO = 'Escribe los 6 dígitos del código.';

const dosDigitos = (numero: number) => String(numero).padStart(2, '0');

const mensajeBloqueo = (hasta: Date) =>
  `Demasiados intentos. Puedes volver a intentarlo a las ${dosDigitos(hasta.getHours())}:${dosDigitos(hasta.getMinutes())}.`;

type FallaVerificacion = Exclude<
  ResultadoVerificacionIdentidad,
  { tipo: 'ok' } | { tipo: 'invalido' }
>;

const mensajeVerificacion = (resultado: FallaVerificacion): string => {
  switch (resultado.tipo) {
    case 'no-coincide':
      return MENSAJE_NO_COINCIDE;
    case 'bloqueado':
      return mensajeBloqueo(resultado.reintentarEn);
    case 'servicio-caido':
      return MENSAJE_SERVICIO_CAIDO;
    case 'no-disponible':
      return MENSAJE_NO_DISPONIBLE;
  }
};

const mensajeCodigo = (resultado: Exclude<ResultadoCodigoIdentidad, { tipo: 'ok' }>): string => {
  switch (resultado.tipo) {
    case 'codigo-incorrecto':
      return MENSAJE_CODIGO;
    case 'bloqueado':
      return mensajeBloqueo(resultado.reintentarEn);
    case 'no-disponible':
      return MENSAJE_NO_DISPONIBLE;
  }
};

/**
 * Título de cada paso (018): al presentar, los 5 pasos de la maqueta; al subsanar, los 2 de siempre
 * (subsanar no es la presentación en línea y no lleva el indicador).
 */
const tituloDelPaso = (presentar: boolean, enDatos: boolean): string => {
  if (presentar) {
    return enDatos ? 'Paso 1 de 5: Confirma tu identidad' : 'Paso 2 de 5: Escribe tu código';
  }
  return enDatos ? 'Paso 1 de 2: tus datos' : 'Paso 2 de 2: código de verificación';
};

const porCampo = (errores: readonly ErrorCampo[]): Record<string, string> =>
  Object.fromEntries(errores.map((error) => [error.campo, error.mensaje]));

type EstadoLicencias =
  | { readonly tipo: 'cargando' }
  | { readonly tipo: 'error' }
  | { readonly tipo: 'lista'; readonly licencias: RecetaResumen[] };

/** Página `/tramite/identidad?licencia=<código>`. */
export function Identidad() {
  const navegar = useNavigate();
  const [parametros] = useSearchParams();
  // 005: con `?subsanar=EXP-…` se confirma la identidad para subsanar, sin elegir licencia.
  const subsanarParametro = parametros.get('subsanar') ?? '';
  const paraSubsanar = /^EXP-[0-9]{4}-[0-9]{6}$/.test(subsanarParametro) ? subsanarParametro : null;
  const tramite = useTramite();
  const idSelector = useId();
  const titulo = useRef<HTMLHeadingElement>(null);

  const [escrita, setEscrita] = useState<IdentidadEscrita>(() =>
    tramite.identidad ? deIdentidadSolicitud(tramite.identidad) : IDENTIDAD_VACIA,
  );

  const [licencias, setLicencias] = useState<EstadoLicencias>({ tipo: 'cargando' });
  const [licencia, setLicencia] = useState(parametros.get('licencia') ?? '');
  const [desafio, setDesafio] = useState<DesafioOtp | null>(null);
  const [codigo, setCodigo] = useState('');
  // 018 (R-08): el código venció según el `venceEn` del desafío; se pide otro.
  const [vencido, setVencido] = useState(false);
  const [errorCodigo, setErrorCodigo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  // Lo que se pidió la última vez, para "Enviar otro código" con el mismo propósito (016).
  const [ultimaSolicitud, setUltimaSolicitud] = useState<SolicitudVerificacionIdentidad | null>(
    null,
  );

  useEffect(() => {
    let vigente = true;
    listarLicencias()
      .then((todas) => {
        if (vigente) {
          setLicencias({ tipo: 'lista', licencias: todas.filter((r) => r.tipo === 'LICENCIA') });
        }
      })
      .catch(() => {
        if (vigente) {
          setLicencias({ tipo: 'error' });
        }
      });
    return () => {
      vigente = false;
    };
  }, []);

  // El foco va al título de cada paso, para que el lector de pantalla anuncie el cambio.
  useEffect(() => {
    titulo.current?.focus();
  }, [desafio]);

  const elegida =
    licencias.tipo === 'lista' ? licencias.licencias.find((r) => r.codigo === licencia) : undefined;
  const codigoInicial = parametros.get('licencia');
  const inicialValida =
    licencias.tipo === 'lista' && licencias.licencias.some((r) => r.codigo === codigoInicial);

  /**
   * Lo que se envía para verificar (016): para subsanar, el expediente y la identidad sin tipo de
   * persona; para presentar, la licencia y el tipo de persona. Se guarda la identidad sin el propósito.
   */
  const solicitudEscrita = (): {
    solicitud: SolicitudVerificacionIdentidad;
    identidad: IdentidadEnTramite;
  } => {
    if (paraSubsanar !== null) {
      const identidad = aDatosIdentidad(escrita);
      return {
        solicitud: { ...identidad, proposito: 'SUBSANAR', numeroExpediente: paraSubsanar },
        identidad,
      };
    }
    const identidad = aIdentidadSolicitud(escrita);
    return {
      solicitud: { ...identidad, proposito: 'PRESENTAR', codigoReceta: licencia },
      identidad,
    };
  };

  const pedirCodigo = async (
    solicitud: SolicitudVerificacionIdentidad,
    identidad: IdentidadEnTramite,
    reenvio: boolean,
  ) => {
    setEnviando(true);
    setError(null);
    setAviso(null);
    const resultado = await verificarIdentidad(solicitud);
    setEnviando(false);
    if (resultado.tipo === 'ok') {
      setUltimaSolicitud(solicitud);
      tramite.recordarIdentidad(identidad);
      setDesafio(resultado.datos);
      setCodigo('');
      setVencido(false);
      setErrorCodigo(null);
      setErrores({});
      if (reenvio) {
        setAviso(`Te enviamos otro código al celular ${resultado.datos.celularEnmascarado}.`);
      }
    } else if (resultado.tipo === 'invalido') {
      setErrores(porCampo(resultado.errores));
      setError('Revisa los datos marcados.');
    } else {
      setError(mensajeVerificacion(resultado));
    }
  };

  const alEnviarDatos = (evento: SyntheticEvent) => {
    evento.preventDefault();
    if (paraSubsanar === null && elegida === undefined) {
      setErrores({ licencia: 'Elige la licencia que solicitas' });
      setError('Revisa los datos marcados.');
      return;
    }
    // 016: el RUC según el tipo de persona y la licencia, antes de pedir el código. Al subsanar lo
    // decide el servidor con el expediente.
    const erroresRuc = elegida === undefined ? {} : revisarRuc(escrita, elegida.exigeRuc);
    if (Object.keys(erroresRuc).length > 0) {
      setErrores(erroresRuc);
      setError('Revisa los datos marcados.');
      return;
    }
    const { solicitud, identidad } = solicitudEscrita();
    void pedirCodigo(solicitud, identidad, false);
  };

  const reenviar = () => {
    if (ultimaSolicitud !== null && tramite.identidad !== null) {
      void pedirCodigo(ultimaSolicitud, tramite.identidad, true);
    }
  };

  const alEnviarCodigo = async (evento: SyntheticEvent) => {
    evento.preventDefault();
    if (desafio === null || vencido) {
      return;
    }
    if (codigo.length < 6) {
      setErrorCodigo(MENSAJE_CODIGO_INCOMPLETO);
      return;
    }
    setErrorCodigo(null);
    setEnviando(true);
    setError(null);
    setAviso(null);
    const resultado = await verificarCodigoIdentidad(desafio.desafioId, codigo.trim());
    setEnviando(false);
    if (resultado.tipo === 'ok') {
      setCodigo('');
      tramite.confirmar(resultado.token, resultado.expiraEn);
      void navegar(
        paraSubsanar === null
          ? `/tramite/solicitud?licencia=${encodeURIComponent(licencia)}`
          : `/tramite/subsanar/${paraSubsanar}`,
      );
    } else {
      setError(mensajeCodigo(resultado));
    }
  };

  const volver = () => {
    setDesafio(null);
    setCodigo('');
    setVencido(false);
    setErrorCodigo(null);
    setError(null);
    setAviso(null);
  };

  return (
    <>
      <main className="contenido tramite">
        {/* 018 (historia 3): encabezado claro de la maqueta, sin la banda de la 013. */}
        <header className="encabezado-tramite">
          <h1 className="encabezado-tramite__titulo">
            {paraSubsanar === null ? 'Presentar solicitud de licencia' : 'Subsanar la observación'}
          </h1>
          <p className="encabezado-tramite__descripcion">
            Primero confirmamos tu identidad con un código que enviamos a tu celular.
          </p>
        </header>
        {/* 018 (FR-012, R-09): el indicador de 5 pasos solo al presentar, no al subsanar. */}
        {paraSubsanar === null && <IndicadorPasos actual={desafio === null ? 1 : 2} />}
        <section className="tarjeta formulario">
          <h2 className="tramite__paso" ref={titulo} tabIndex={-1}>
            {tituloDelPaso(paraSubsanar === null, desafio === null)}
          </h2>

          {error && (
            <p className="aviso aviso--error" role="alert">
              {error}
            </p>
          )}
          {aviso && (
            <p className="aviso aviso--info" role="status">
              {aviso}
            </p>
          )}

          {desafio === null ? (
            <form onSubmit={alEnviarDatos} noValidate>
              {paraSubsanar !== null && (
                <p className="tramite__licencia">
                  Expediente: <strong>{paraSubsanar}</strong>
                </p>
              )}
              {paraSubsanar === null && licencias.tipo === 'cargando' && (
                <p className="aviso" role="status">
                  Cargando las licencias…
                </p>
              )}
              {paraSubsanar === null && licencias.tipo === 'error' && (
                <p className="aviso aviso--error" role="alert">
                  {MENSAJE_NO_DISPONIBLE}
                </p>
              )}
              {paraSubsanar === null &&
                licencias.tipo === 'lista' &&
                (inicialValida && elegida ? (
                  <p className="tramite__licencia">
                    Licencia: <strong>{elegida.nombre}</strong>
                  </p>
                ) : (
                  <div className="campo">
                    <label className="campo__etiqueta" htmlFor={idSelector}>
                      Licencia que solicitas
                    </label>
                    <select
                      id={idSelector}
                      className="campo__entrada"
                      value={licencia}
                      aria-invalid={errores.licencia ? true : undefined}
                      aria-describedby={errores.licencia ? `${idSelector}-error` : undefined}
                      onChange={(evento) => {
                        setLicencia(evento.target.value);
                      }}
                    >
                      <option value="">Elige una licencia</option>
                      {licencias.licencias.map((receta) => (
                        <option key={receta.codigo} value={receta.codigo}>
                          {receta.nombre}
                        </option>
                      ))}
                    </select>
                    {errores.licencia && (
                      <p className="campo__error" id={`${idSelector}-error`}>
                        {errores.licencia}
                      </p>
                    )}
                  </div>
                ))}

              <CamposIdentidad
                valor={escrita}
                errores={errores}
                alCambiar={setEscrita}
                ayudaCelular="Te enviaremos aquí el código de verificación."
                conTipoPersona={paraSubsanar === null}
                // Sin licencia elegida, el RUC se muestra obligatorio (lo común); al subsanar, opcional.
                exigeRuc={paraSubsanar === null ? (elegida?.exigeRuc ?? true) : undefined}
                {...(paraSubsanar === null
                  ? {}
                  : { ayudaRucOpcional: 'Si presentaste con RUC, escríbelo.' })}
              />

              <div className="formulario__acciones">
                <button type="submit" className="boton" disabled={enviando}>
                  {enviando ? 'Verificando…' : 'Enviar código'}
                  {!enviando && (
                    <CIcon icon={iconoEnviar} className="boton__icono" aria-hidden="true" />
                  )}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={(evento) => void alEnviarCodigo(evento)} noValidate>
              <p>
                Escribe el código que enviamos a tu celular{' '}
                <strong>{desafio.celularEnmascarado}</strong>.
              </p>
              <CampoCodigo
                etiqueta="Código de verificación"
                valor={codigo}
                alCambiar={(nuevo) => {
                  setCodigo(nuevo);
                  setErrorCodigo(null);
                }}
                {...(errorCodigo === null ? {} : { error: errorCodigo })}
              />
              {/* 018 (FR-015, R-08): cuánto falta, con los tiempos del desafío de la API. */}
              <VenceCodigo
                key={desafio.desafioId}
                venceEn={desafio.venceEn}
                alVencer={() => {
                  setVencido(true);
                }}
              />
              <div className="formulario__acciones">
                <button type="submit" className="boton" disabled={enviando || vencido}>
                  {enviando ? 'Verificando…' : 'Confirmar código'}
                  {!enviando && (
                    <CIcon icon={iconoFlechaDerecha} className="boton__icono" aria-hidden="true" />
                  )}
                </button>
                <button type="button" className="boton boton--claro" onClick={volver}>
                  Corregir mis datos
                </button>
              </div>
              {/* Siempre disponible: la API no tiene una espera fija entre reenvíos; sus límites
                  llegan como 429 con la hora para reintentar (R-08). */}
              <p className="tramite__reenvio">
                ¿No llegó? Pide otro.{' '}
                <button
                  type="button"
                  className="boton boton--secundario"
                  disabled={enviando}
                  onClick={reenviar}
                >
                  Enviar otro código
                </button>
              </p>
            </form>
          )}
        </section>
      </main>
    </>
  );
}
