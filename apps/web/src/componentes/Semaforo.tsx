import { CIcon } from '@coreui/icons-react';
import { iconoAlerta, iconoMarca, iconoReloj } from './diseno/iconos';
import { semaforoDe, type SemaforoPlazo } from './semaforo-plazo';

const ICONOS = { alerta: iconoAlerta, reloj: iconoReloj, marca: iconoMarca } as const;

const CLASES: Readonly<Record<SemaforoPlazo['color'], string>> = {
  rojo: 'semaforo--rojo',
  ambar: 'semaforo--ambar',
  verde: 'semaforo--verde',
};

/**
 * Semáforo del plazo (018, FR-020 y research R-14): rojo vencido, ámbar por vencer y verde en plazo,
 * con ícono y texto, así el color no es la única señal. Sin plazo no se dibuja.
 */
export function Semaforo({
  diasHabilesRestantes,
}: {
  readonly diasHabilesRestantes: number | null;
}) {
  const semaforo = semaforoDe(diasHabilesRestantes);
  if (semaforo === null) {
    return null;
  }
  return (
    <span className={`semaforo ${CLASES[semaforo.color]}`}>
      <CIcon icon={ICONOS[semaforo.icono]} className="semaforo__icono" aria-hidden="true" />
      <span>{semaforo.texto}</span>
    </span>
  );
}
