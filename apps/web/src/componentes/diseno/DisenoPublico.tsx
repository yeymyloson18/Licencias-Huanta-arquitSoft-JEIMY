import { CHeader } from '@coreui/react';
import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { useSesion } from '../../sesion/ProveedorSesion';
import { inicioDe } from '../../sesion/inicio';
import { MarcaHuanta } from './MarcaHuanta';
import { PiePortal } from './PiePortal';
import { SelectorModo } from './SelectorModo';

interface Propiedades {
  /** El contenido de la pantalla. */
  readonly children: ReactNode;
}

/**
 * Portal ligero del ciudadano (013, US2; 018, FR-005 a FR-007 y contracts/portal-018.md): la cabecera
 * de la maqueta con el escudo y "Huanta" (enlace a la portada) y, a la derecha, el selector de modo y
 * el botón celeste "Acceso del personal" (011, FR-021) o, con sesión, "Ir a mi trabajo". A pedido de
 * la usuaria antes de fusionar el PR #50, la cabecera lleva también "Licencias" y "Consultar", a la
 * izquierda del selector de modo (en el celular, en una segunda fila, para no desbordar a 360 px).
 * Mientras se comprueba la sesión no se muestra ninguno de los dos
 * enlaces (evita un parpadeo). Las pantallas traen su propio `<main>` y su cabecera, así que la barra
 * es un `<div>` y el contenido va en un contenedor sin rol.
 */
export function DisenoPublico({ children }: Propiedades) {
  const { estado, sesion } = useSesion();
  const { pathname } = useLocation();

  return (
    <div className="diseno-publico">
      <CHeader className="diseno-publico__barra">
        {/* El nombre accesible es el de la Municipalidad (el texto visible está dentro de él). */}
        <Link
          to="/"
          className="diseno-publico__marca marca-huanta"
          aria-label="Municipalidad Provincial de Huanta"
        >
          <MarcaHuanta />
        </Link>
        <nav className="diseno-publico__navegacion" aria-label="Navegación principal">
          <Link
            to="/#licencias"
            className="diseno-publico__seccion"
            aria-current={pathname === '/' ? 'page' : undefined}
          >
            Licencias
          </Link>
          <Link
            to="/consulta"
            className="diseno-publico__seccion"
            aria-current={pathname === '/consulta' ? 'page' : undefined}
          >
            Consultar
          </Link>
        </nav>
        <div className="diseno-publico__acciones">
          <SelectorModo />
          {/* 013 (T045, CLS): mientras se comprueba la sesión, se reserva el lugar del enlace con un
              texto invisible, así la barra no cambia de alto cuando aparece. */}
          {estado === 'cargando' && pathname !== '/ingresar' && (
            <span
              className="diseno-publico__enlace diseno-publico__acceso diseno-publico__reserva"
              aria-hidden="true"
            >
              Acceso del personal
            </span>
          )}
          {estado === 'sin-sesion' && pathname !== '/ingresar' && (
            <nav aria-label="Acceso del personal">
              <Link to="/ingresar" className="diseno-publico__enlace diseno-publico__acceso">
                Acceso del personal
              </Link>
            </nav>
          )}
          {sesion !== null && (
            <Link
              to={inicioDe(sesion.usuario.roles)}
              className="diseno-publico__enlace diseno-publico__acceso"
            >
              Ir a mi trabajo
            </Link>
          )}
        </div>
      </CHeader>
      <div className="diseno-publico__contenido">{children}</div>
      <PiePortal className="diseno-publico__pie" />
    </div>
  );
}
