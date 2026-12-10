import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { cerrarSesion } from '../servicios/clienteApi';
import {
  fijarSesion,
  momentoEmision,
  obtenerSesion,
  type SesionPersonal,
  suscribirSesion,
} from './almacen-sesion';
import { renovarSesion } from './renovacion';

const MINUTO = 60_000;
const RENOVAR_DESPUES_DE = 13 * MINUTO;
const REVISAR_CADA = 30_000;
/** Aviso cuando el servidor ya no renueva la sesión: terminó la jornada laboral (022). */
export const AVISO_FIN_JORNADA = 'Su jornada terminó. Vuelva a ingresar con su clave y su código.';

export type EstadoSesion = 'cargando' | 'sin-sesion' | 'con-sesion';

export interface ContextoSesion {
  readonly estado: EstadoSesion;
  readonly sesion: SesionPersonal | null;
  /** Aviso para mostrar en la siguiente pantalla (por ejemplo, fin de la jornada). */
  readonly aviso: string | null;
  readonly entrar: (sesion: SesionPersonal) => void;
  readonly salir: (aviso?: string) => Promise<void>;
  readonly limpiarAviso: () => void;
}

const Contexto = createContext<ContextoSesion | null>(null);

/**
 * Sesión del personal en el portal (contracts/portal-seguridad.md): recupera la sesión desde la
 * cookie al abrir y renueva el token cada 13 minutos. Desde la 022 no se cierra por inactividad:
 * la sesión dura hasta el fin de la jornada laboral (lo decide el servidor) o hasta que la persona
 * sale; cuando el servidor ya no la renueva, avisa que la jornada terminó.
 */
export function ProveedorSesion({ children }: { readonly children: ReactNode }) {
  const sesion = useSyncExternalStore(suscribirSesion, obtenerSesion);
  const [cargando, setCargando] = useState(true);
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    void renovarSesion().finally(() => {
      if (vigente) {
        setCargando(false);
      }
    });
    return () => {
      vigente = false;
    };
  }, []);

  const salir = useCallback(async (mensaje?: string) => {
    try {
      await cerrarSesion();
    } finally {
      fijarSesion(null);
      setAviso(mensaje ?? null);
    }
  }, []);

  useEffect(() => {
    if (sesion === null) {
      return;
    }
    const intervalo = setInterval(() => {
      if (Date.now() - momentoEmision() >= RENOVAR_DESPUES_DE) {
        void renovarSesion().then((renovada) => {
          // Sin red se conserva la sesión; si el servidor la rechazó, terminó la jornada.
          if (!renovada && obtenerSesion() === null) {
            setAviso(AVISO_FIN_JORNADA);
          }
        });
      }
    }, REVISAR_CADA);
    return () => {
      clearInterval(intervalo);
    };
  }, [sesion]);

  const valor = useMemo<ContextoSesion>(
    () => ({
      estado: cargando ? 'cargando' : sesion === null ? 'sin-sesion' : 'con-sesion',
      sesion,
      aviso,
      entrar: (nueva) => {
        setAviso(null);
        fijarSesion(nueva);
      },
      salir,
      limpiarAviso: () => {
        setAviso(null);
      },
    }),
    [cargando, sesion, aviso, salir],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export const useSesion = (): ContextoSesion => {
  const contexto = useContext(Contexto);
  if (contexto === null) {
    throw new Error('useSesion debe usarse dentro de ProveedorSesion');
  }
  return contexto;
};
