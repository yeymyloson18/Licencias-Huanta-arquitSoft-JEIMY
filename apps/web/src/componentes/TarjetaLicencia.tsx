import { CIcon } from '@coreui/icons-react';
import { Link } from 'react-router';
import type { RecetaResumen } from '../servicios/clienteApi';
import { iconoLicenciaGenerica, iconoReloj } from './diseno/iconos';
import { formatearPlazo, formatearTasa } from './formato';
import { textoDe } from './licencias-textos';

interface Propiedades {
  readonly licencia: RecetaResumen;
  /** 024: en la página de una ruta se muestran ejemplos de negocios. */
  readonly conEjemplos?: boolean;
}

/**
 * Una licencia del catálogo con el aspecto de la maqueta (018, FR-009; contracts/portal-018.md):
 * ícono, título corto, descripción, la tasa en una etiqueta ("Gratis" en verde si es gratuita; el
 * monto en ámbar si no) y el plazo. La tasa y el plazo vienen siempre del backend (FR-016 de la 003);
 * el título corto, la descripción y el ícono son los textos fijos de la maqueta (R-06). El nombre
 * accesible del enlace incluye el nombre completo del catálogo. Toda la tarjeta se puede pulsar.
 */
export function TarjetaLicencia({ licencia, conEjemplos = false }: Propiedades) {
  const texto = textoDe(licencia.codigo);
  const gratis = Number(licencia.tasa) === 0;

  return (
    <li className="tarjeta-licencia">
      <CIcon
        icon={texto?.icono ?? iconoLicenciaGenerica}
        className="tarjeta-licencia__icono"
        aria-hidden="true"
      />
      <h2 className="tarjeta-licencia__titulo">
        <Link
          to={`/licencias/${encodeURIComponent(licencia.codigo)}`}
          className="tarjeta-licencia__enlace enlace-estirado"
        >
          {texto?.titulo ?? licencia.nombre}
          {texto !== null && <span className="visually-hidden"> ({licencia.nombre})</span>}
        </Link>
      </h2>
      {texto !== null && <p className="tarjeta-licencia__descripcion">{texto.descripcion}</p>}
      {conEjemplos && texto !== null && (
        <p className="tarjeta-licencia__ejemplos">
          <span className="tarjeta-licencia__ejemplos-etiqueta">Ejemplos: </span>
          {texto.ejemplos}
        </p>
      )}
      <p className="tarjeta-licencia__datos">
        <span className={`etiqueta-tasa etiqueta-tasa--${gratis ? 'gratis' : 'ambar'}`}>
          <span className="visually-hidden">Tasa: </span>
          <span>{gratis ? 'Gratis' : formatearTasa(licencia.tasa)}</span>
        </span>
        <span className="tarjeta-licencia__plazo">
          <CIcon icon={iconoReloj} className="tarjeta-licencia__reloj" aria-hidden="true" />
          <span className="visually-hidden">Plazo: </span>
          <span>{formatearPlazo(licencia.plazoDias)}</span>
        </span>
      </p>
    </li>
  );
}
