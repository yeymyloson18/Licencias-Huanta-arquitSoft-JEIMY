import { CIcon } from '@coreui/icons-react';
import { iconoUbicacion } from './iconos';
import { PIE_LUGAR, PIE_PROYECTO } from './pie';

interface Propiedades {
  /** La clase del diseño que lo usa (público o del personal). */
  readonly className: string;
}

/**
 * Pie esmeralda oscuro de la maqueta (018, FR-007), igual en los dos diseños. Es un `<footer>` (y no
 * CFooter, que es un `<div>`) para que sea el punto de referencia del pie.
 */
export function PiePortal({ className }: Propiedades) {
  return (
    <footer className={`footer pie ${className}`}>
      <p className="mb-0 pie__lugar">
        <CIcon icon={iconoUbicacion} className="pie__icono" aria-hidden="true" />
        {PIE_LUGAR}
      </p>
      <p className="mb-0 pie__proyecto">{PIE_PROYECTO}</p>
    </footer>
  );
}
