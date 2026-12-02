import { CIcon } from '@coreui/icons-react';
import { iconoMarca } from './diseno/iconos';

export type PasoTramite = 1 | 2 | 3 | 4 | 5;

const PASOS = ['Identidad', 'Código', 'Datos', 'Documentos', 'Listo'] as const;

interface Propiedades {
  /** El paso en que está la persona (data-model "PasoTramite"). */
  readonly actual: PasoTramite;
}

/**
 * Indicador de los 5 pasos de la presentación en línea (018, FR-012, research R-09 y
 * contracts/portal-018.md). El actual lleva aria-current="step"; los anteriores, una marca y el texto
 * oculto "completado"; los siguientes, "pendiente". No se usa al subsanar ni en mesa de partes.
 */
export function IndicadorPasos({ actual }: Propiedades) {
  return (
    <nav className="indicador-pasos" aria-label="Pasos de la solicitud">
      <ol className="indicador-pasos__lista">
        {PASOS.map((nombre, indice) => {
          const numero = indice + 1;
          const situacion =
            numero < actual ? 'completado' : numero === actual ? 'actual' : 'pendiente';
          return (
            <li
              key={nombre}
              className={`indicador-pasos__paso indicador-pasos__paso--${situacion}`}
              aria-current={situacion === 'actual' ? 'step' : undefined}
            >
              <span className="indicador-pasos__numero" aria-hidden="true">
                {situacion === 'completado' ? (
                  <CIcon icon={iconoMarca} className="indicador-pasos__marca" />
                ) : (
                  numero
                )}
              </span>
              <span className="indicador-pasos__nombre">{nombre}</span>
              <span className="visually-hidden">, {situacion}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
