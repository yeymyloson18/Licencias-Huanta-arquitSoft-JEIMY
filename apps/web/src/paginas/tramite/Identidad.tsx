import { type SyntheticEvent, useEffect, useId, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { CampoFormulario } from '../../componentes/CampoFormulario';
import {
  aDatosIdentidad,
  aIdentidadSolicitud,
  CamposIdentidad,
  deIdentidadSolicitud,
  IDENTIDAD_VACIA,
  type IdentidadEscrita,
  revisarRuc,
} from '../../componentes/CamposIdentidad';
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
    if (desafio === null) {
      return;
    }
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
    setError(null);
    setAviso(null);
  };

  return (
    <>
      <header className="cabecera">
        <p className="cabecera__entidad">Municipalidad Provincial de Huanta</p>
        <h1 className="cabecera__titulo">
          {paraSubsanar === null ? 'Presentar solicitud de licencia' : 'Subsanar la observación'}
        </h1>
        <p className="cabecera__descripcion">
          Primero confirmamos tu identidad con un código que enviamos a tu celular.
        </p>
      </header>

      <main className="contenido tramite">
        <section className="tarjeta formulario">
          <h2 className="tramite__paso" ref={titulo} tabIndex={-1}>
            {desafio === null ? 'Paso 1 de 2: tus datos' : 'Paso 2 de 2: código de verificación'}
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
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={(evento) => void alEnviarCodigo(evento)} noValidate>
              <p>
                Escribe el código de 6 dígitos que enviamos al celular {desafio.celularEnmascarado}.
              </p>
              <CampoFormulario
                etiqueta="Código de verificación"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                value={codigo}
                onChange={(evento) => {
                  setCodigo(evento.target.value);
                }}
              />
              <div className="formulario__acciones">
                <button type="submit" className="boton" disabled={enviando}>
                  {enviando ? 'Verificando…' : 'Confirmar'}
                </button>
                <button
                  type="button"
                  className="boton boton--secundario"
                  disabled={enviando}
                  onClick={reenviar}
                >
                  Enviar otro código
                </button>
                <button type="button" className="boton boton--claro" onClick={volver}>
                  Corregir mis datos
                </button>
              </div>
            </form>
          )}
        </section>
      </main>
    </>
  );
}
