import { useEffect, useState } from 'react';
import { type EstadoExpediente, listarExpedientes } from '../servicios/clienteApi';
import { DIAS_POR_VENCER } from './semaforo-plazo';

/** Los estados en trámite que vigilan las alertas de plazo (FR-028 de la 006). */
const EN_TRAMITE: readonly EstadoExpediente[] = [
  'REGISTRADO',
  'EN_EVALUACION',
  'PAGADO',
  'EN_INSPECCION',
  'APROBADO',
];

const POR_PAGINA = 50;
/** Tope de páginas por estado (200 expedientes): de 7 a 22 lecturas en total (research R-13). */
const TOPE_PAGINAS = 4;

/** Un número, "200+" si se alcanzó el tope, o `null` si no se pudo calcular (no se muestra). */
type Valor = number | 'tope' | null;

interface Conteo {
  readonly porEvaluar: Valor;
  readonly porVencer: Valor;
  readonly vencidos: Valor;
}

class LecturaFallida extends Error {}

const totalDe = async (estado: EstadoExpediente): Promise<number> => {
  const resultado = await listarExpedientes({ estado, pagina: 1, porPagina: 1 });
  if (resultado.tipo !== 'ok') {
    throw new LecturaFallida(estado);
  }
  return resultado.datos.total;
};

/** Los días hábiles restantes de un estado, leyendo sus páginas hasta el tope. */
const diasDe = async (
  estado: EstadoExpediente,
): Promise<{ dias: (number | null)[]; tope: boolean }> => {
  const dias: (number | null)[] = [];
  for (let pagina = 1; pagina <= TOPE_PAGINAS; pagina += 1) {
    const resultado = await listarExpedientes({ estado, pagina, porPagina: POR_PAGINA });
    if (resultado.tipo !== 'ok') {
      throw new LecturaFallida(estado);
    }
    dias.push(...resultado.datos.datos.map((fila) => fila.diasHabilesRestantes ?? null));
    if (pagina * POR_PAGINA >= resultado.datos.total) {
      return { dias, tope: false };
    }
  }
  return { dias, tope: true };
};

const porEvaluar = async (): Promise<Valor> => {
  try {
    const [registrados, enEvaluacion] = await Promise.all([
      totalDe('REGISTRADO'),
      totalDe('EN_EVALUACION'),
    ]);
    return registrados + enEvaluacion;
  } catch {
    return null;
  }
};

const plazos = async (): Promise<Pick<Conteo, 'porVencer' | 'vencidos'>> => {
  try {
    const leidos = await Promise.all(EN_TRAMITE.map(diasDe));
    if (leidos.some((leido) => leido.tope)) {
      return { porVencer: 'tope', vencidos: 'tope' };
    }
    const dias = leidos.flatMap((leido) => leido.dias).filter((d): d is number => d !== null);
    return {
      porVencer: dias.filter((d) => d >= 0 && d <= DIAS_POR_VENCER).length,
      vencidos: dias.filter((d) => d < 0).length,
    };
  } catch {
    return { porVencer: null, vencidos: null };
  }
};

const ROTULOS: readonly [keyof Conteo, string][] = [
  ['porEvaluar', 'Por evaluar'],
  ['porVencer', 'Por vencer'],
  ['vencidos', 'Vencidos'],
];

const mostrar = (valor: number | 'tope'): string =>
  valor === 'tope' ? `${String(TOPE_PAGINAS * POR_PAGINA)}+` : String(valor);

/**
 * Contadores de la bandeja (018, FR-019, research R-13 y contracts/portal-018.md): "Por evaluar" con
 * los totales de REGISTRADO y EN_EVALUACION, y "Por vencer" y "Vencidos" contando los días hábiles
 * restantes de TODAS las páginas de los 5 estados en trámite (el filtro `vencenAntesDe` del contrato
 * responde 422 y la API no cambia). Se calculan una vez al abrir la bandeja. Un contador que falla no
 * se muestra; con más de 200 expedientes en un estado se muestra "200+".
 */
export function ContadoresBandeja() {
  const [conteo, setConteo] = useState<Conteo | null>(null);

  useEffect(() => {
    let vigente = true;
    void Promise.all([porEvaluar(), plazos()]).then(([evaluar, plazo]) => {
      if (vigente) {
        setConteo({ porEvaluar: evaluar, ...plazo });
      }
    });
    return () => {
      vigente = false;
    };
  }, []);

  return (
    <ul
      className="contadores"
      aria-label="Resumen de la bandeja"
      aria-busy={conteo === null ? true : undefined}
    >
      {ROTULOS.map(([clave, rotulo]) => {
        if (conteo === null) {
          // Mientras carga se reserva el lugar (sin saltos de diseño).
          return (
            <li key={clave} className="contador contador--cargando" aria-hidden="true">
              <span className="contador__rotulo">{rotulo}</span>
              <span className="contador__numero">…</span>
            </li>
          );
        }
        const valor = conteo[clave];
        if (valor === null) {
          return null;
        }
        return (
          <li key={clave} className="contador">
            <span className="contador__rotulo">{rotulo}</span>{' '}
            <span className="contador__numero">{mostrar(valor)}</span>
          </li>
        );
      })}
    </ul>
  );
}
