import { CIcon } from '@coreui/icons-react';
import { iconoMarca } from './diseno/iconos';
import type { EtapaLinea, Situacion } from './etapas';

interface Propiedades {
  readonly etapas: readonly EtapaLinea[];
}

const fecha = new Intl.DateTimeFormat('es-PE', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'America/Lima',
});

/** El estado de cada etapa en texto (oculto a la vista: lo dicen la marca y el color). */
const TEXTO: Readonly<Record<Situacion, string>> = {
  hecho: 'Hecho: ',
  actual: 'Actual: ',
  pendiente: 'Pendiente: ',
};

/**
 * Línea de tiempo de la consulta (018, FR-016, research R-12 y contracts/portal-018.md): lo hecho en
 * verde con su fecha, lo actual en esmeralda y lo pendiente en gris. Cada etapa dice su estado en texto
 * para el lector de pantalla (no solo con el color) y la actual lleva aria-current="step".
 */
export function LineaTiempo({ etapas }: Propiedades) {
  return (
    <ol className="linea-tiempo" aria-label="Línea de tiempo del trámite">
      {etapas.map((etapa, indice) => (
        <li
          key={`${etapa.estado}-${String(indice)}`}
          className={`linea-tiempo__etapa linea-tiempo__etapa--${etapa.situacion}`}
          aria-current={etapa.situacion === 'actual' ? 'step' : undefined}
        >
          <span className="linea-tiempo__marca" aria-hidden="true">
            {etapa.situacion === 'hecho' && (
              <CIcon icon={iconoMarca} className="linea-tiempo__icono" />
            )}
          </span>
          <span className="linea-tiempo__texto">
            <span className="visually-hidden">{TEXTO[etapa.situacion]}</span>
            <span className="linea-tiempo__descripcion">{etapa.descripcion}</span>
            {etapa.fecha !== null && (
              <time className="linea-tiempo__fecha" dateTime={etapa.fecha}>
                {fecha.format(new Date(etapa.fecha))}
              </time>
            )}
          </span>
        </li>
      ))}
    </ol>
  );
}
