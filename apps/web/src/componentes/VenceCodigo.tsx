import { CIcon } from '@coreui/icons-react';
import { useEffect, useRef, useState } from 'react';
import { iconoReloj } from './diseno/iconos';

interface Propiedades {
  /** El `venceEn` del desafío del código. */
  readonly venceEn: Date | string;
  /** Se llama una vez cuando el código vence (la pantalla desactiva "Confirmar código"). */
  readonly alVencer?: () => void;
}

const segundosRestantes = (venceEn: number, ahora: number): number =>
  Math.max(0, Math.ceil((venceEn - ahora) / 1000));

const reloj = (segundos: number): string =>
  `${String(Math.floor(segundos / 60))}:${String(segundos % 60).padStart(2, '0')}`;

const VENCIDO = 'El código venció. Pide otro.';
const UN_MINUTO = 'Queda 1 minuto para que venza el código.';

/**
 * Cuánto falta para que venza el código de un solo uso (018, FR-015 y research R-08). En pantalla se
 * actualiza cada segundo; para el lector de pantalla hay un anuncio aparte (aria-live) que solo cambia
 * al quedar 1 minuto y al vencer, así no habla cada segundo. Los tiempos son los del desafío de la API.
 */
export function VenceCodigo({ venceEn, alVencer }: Propiedades) {
  const limite = new Date(venceEn).getTime();
  const [ahora, setAhora] = useState(() => Date.now());
  const avisado = useRef(false);
  const restantes = segundosRestantes(limite, ahora);

  useEffect(() => {
    const temporizador = setInterval(() => {
      setAhora(Date.now());
    }, 1000);
    return () => {
      clearInterval(temporizador);
    };
  }, []);

  useEffect(() => {
    if (restantes === 0 && !avisado.current) {
      avisado.current = true;
      alVencer?.();
    }
  }, [restantes, alVencer]);

  const anuncio = restantes === 0 ? VENCIDO : restantes <= 60 ? UN_MINUTO : '';

  return (
    <>
      <p className={`vence-codigo${restantes === 0 ? ' vence-codigo--vencido' : ''}`}>
        <CIcon icon={iconoReloj} className="vence-codigo__icono" aria-hidden="true" />
        {/* Lo visible no se anuncia cada segundo: el anuncio va aparte. */}
        <span aria-hidden="true">
          {restantes === 0 ? VENCIDO : `El código vence en ${reloj(restantes)}.`}
        </span>
      </p>
      <p className="visually-hidden vence-codigo__anuncio" aria-live="polite">
        {anuncio}
      </p>
    </>
  );
}
