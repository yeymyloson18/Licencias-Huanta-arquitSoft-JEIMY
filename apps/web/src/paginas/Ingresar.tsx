import { CIcon } from '@coreui/icons-react';
import { type SyntheticEvent, useState } from 'react';
import { Navigate, useLocation } from 'react-router';
import { CampoCodigo } from '../componentes/CampoCodigo';
import { CampoFormulario } from '../componentes/CampoFormulario';
import { iconoEscudoCandado, iconoFlechaDerecha } from '../componentes/diseno/iconos';
import {
  type DesafioOtp,
  iniciarSesion,
  type ResultadoAuth,
  verificarOtp,
} from '../servicios/clienteApi';
import { destinoDespuesDeIngresar } from '../sesion/inicio';
import { useSesion } from '../sesion/ProveedorSesion';

const MENSAJE_CREDENCIALES = 'Correo, clave o código incorrectos.';
// 018: con menos de 6 dígitos no se llama a la API (como en el código del administrado).
const MENSAJE_CODIGO_INCOMPLETO = 'Escribe los 6 dígitos del código.';
const MENSAJE_NO_DISPONIBLE =
  'El inicio de sesión no está disponible en este momento. Inténtelo en unos minutos.';

const dosDigitos = (numero: number) => String(numero).padStart(2, '0');

/** Mensaje para la persona; nunca dice qué dato falló ni repite el correo (FR-005). */
const mensajeDeError = (resultado: Exclude<ResultadoAuth<unknown>, { tipo: 'ok' }>): string => {
  switch (resultado.tipo) {
    case 'credenciales':
    case 'invalido':
      return MENSAJE_CREDENCIALES;
    case 'bloqueado': {
      const hora = `${dosDigitos(resultado.reintentarEn.getHours())}:${dosDigitos(resultado.reintentarEn.getMinutes())}`;
      return `Demasiados intentos. Puede volver a intentarlo a las ${hora}.`;
    }
    case 'no-disponible':
      return MENSAJE_NO_DISPONIBLE;
  }
};

/** Inicio de sesión del personal en dos pasos (FR-001, FR-025; contracts/portal-seguridad.md). */
export function Ingresar() {
  const { estado, sesion, entrar } = useSesion();
  const ubicacion = useLocation();
  const [desafio, setDesafio] = useState<DesafioOtp | null>(null);
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [codigo, setCodigo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [errorCodigo, setErrorCodigo] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (sesion !== null) {
    if (sesion.debeCambiarClave) {
      return <Navigate to="/cambiar-clave" replace />;
    }
    // Solo rutas internas permitidas para sus roles; si no, su pantalla principal (011, FR-015).
    const volverA = (ubicacion.state as { volverA?: unknown } | null)?.volverA;
    const { roles } = sesion.usuario;
    return (
      <Navigate
        to={destinoDespuesDeIngresar(volverA, roles)}
        replace
        state={roles.length === 0 ? { sinRol: true } : undefined}
      />
    );
  }

  const pedirCodigo = async () => {
    setEnviando(true);
    setError(null);
    const resultado = await iniciarSesion(correo, clave);
    setEnviando(false);
    if (resultado.tipo === 'ok') {
      setDesafio(resultado.datos);
      setCodigo('');
    } else {
      setError(mensajeDeError(resultado));
    }
  };

  const alEnviarCredenciales = (evento: SyntheticEvent) => {
    evento.preventDefault();
    void pedirCodigo();
  };

  const alEnviarCodigo = async (evento: SyntheticEvent) => {
    evento.preventDefault();
    if (desafio === null) {
      return;
    }
    if (codigo.length < 6) {
      setErrorCodigo(MENSAJE_CODIGO_INCOMPLETO);
      return;
    }
    setErrorCodigo(null);
    setEnviando(true);
    setError(null);
    const resultado = await verificarOtp(desafio.desafioId, codigo);
    setEnviando(false);
    if (resultado.tipo === 'ok') {
      // La clave y el código no se conservan en memoria una vez dentro.
      setClave('');
      setCodigo('');
      entrar(resultado.datos);
    } else {
      setError(mensajeDeError(resultado));
    }
  };

  const volver = () => {
    setDesafio(null);
    setClave('');
    setCodigo('');
    setError(null);
    setErrorCodigo(null);
  };

  return (
    <>
      <main className="contenido ingreso">
        {estado === 'cargando' ? (
          <p className="aviso" role="status">
            Cargando…
          </p>
        ) : (
          // 018 (historia 5, FR-017): la tarjeta de la maqueta, sin la banda de la 013.
          <section className="tarjeta formulario ingreso__tarjeta">
            <h1 className="ingreso__titulo">Ingreso del personal</h1>
            <p className="ingreso__descripcion">Solo para trabajadores de la Municipalidad</p>
            {error && (
              <p className="aviso aviso--error" role="alert">
                {error}
              </p>
            )}

            {desafio === null ? (
              <form onSubmit={alEnviarCredenciales} noValidate>
                <CampoFormulario
                  etiqueta="Correo institucional"
                  type="email"
                  autoComplete="username"
                  required
                  value={correo}
                  onChange={(evento) => {
                    setCorreo(evento.target.value);
                  }}
                />
                <CampoFormulario
                  etiqueta="Clave"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={clave}
                  onChange={(evento) => {
                    setClave(evento.target.value);
                  }}
                />
                <button type="submit" className="boton" disabled={enviando}>
                  Continuar
                  <CIcon icon={iconoFlechaDerecha} className="boton__icono" aria-hidden="true" />
                </button>
              </form>
            ) : (
              <form onSubmit={(evento) => void alEnviarCodigo(evento)} noValidate>
                <h2 className="ingreso__subtitulo">
                  <CIcon icon={iconoEscudoCandado} className="ingreso__icono" aria-hidden="true" />
                  Doble factor
                </h2>
                <p>
                  Después de la clave, escribe el código de 6 dígitos que enviamos a tu celular{' '}
                  <strong>{desafio.celularEnmascarado}</strong>.
                </p>
                <CampoCodigo
                  etiqueta="Código"
                  valor={codigo}
                  alCambiar={(nuevo) => {
                    setCodigo(nuevo);
                    setErrorCodigo(null);
                  }}
                  {...(errorCodigo === null ? {} : { error: errorCodigo })}
                />
                <div className="formulario__acciones">
                  <button type="submit" className="boton" disabled={enviando}>
                    Ingresar
                  </button>
                  <button
                    type="button"
                    className="boton boton--secundario"
                    disabled={enviando}
                    onClick={() => void pedirCodigo()}
                  >
                    Enviar otro código
                  </button>
                  <button type="button" className="boton boton--secundario" onClick={volver}>
                    Volver
                  </button>
                </div>
              </form>
            )}
          </section>
        )}
      </main>
    </>
  );
}
