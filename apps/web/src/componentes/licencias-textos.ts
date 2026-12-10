import type { RecetaResumen } from '../servicios/clienteApi';
import {
  type Icono,
  iconoBolsa,
  iconoCubiertos,
  iconoEdificio,
  iconoEdificios,
  iconoFabrica,
  iconoGrupo,
  iconoPersonas,
  iconoPersonasMas,
  iconoTienda,
} from './diseno/iconos';

// Textos fijos de la maqueta por código de licencia (018, FR-010, research R-06; respuesta P1: A de
// la usuaria): el catálogo de la API no tiene descripción corta ni aviso de condiciones, y la API no
// cambia. La tasa y el plazo salen SIEMPRE de la API.
//
// RIESGO ANOTADO (R-06 y ADR-013): la descripción incluye el orden del ITSE ("ITSE posterior"). Si el
// administrador cambia el orden del ITSE de una receta en el catálogo, este texto queda
// desactualizado hasta que se edite aquí.

export interface TextoLicencia {
  /** El nombre corto de la maqueta; el nombre completo del catálogo va en el detalle. */
  readonly titulo: string;
  readonly descripcion: string;
  readonly icono: Icono;
  /** Aviso de condiciones del detalle; hoy solo la bodega. */
  readonly aviso?: string;
  /** 024: ejemplos orientativos de negocios (el riesgo final lo confirma la inspección ITSE). */
  readonly ejemplos: string;
  /** Orden en la portada: la bodega primero (0) y luego LIC-01 a LIC-08 (1 a 8). */
  readonly orden: number;
}

export const LICENCIAS_TEXTOS: Readonly<Record<string, TextoLicencia>> = {
  'LIC-09': {
    titulo: 'Provisional para bodegas',
    descripcion: 'Bodega de hasta 50 m² en tu vivienda · sin RUC',
    icono: iconoTienda,
    aviso:
      'Solo bodegas de hasta 50 m², en el 1.er o 2.º piso de tu vivienda, con acceso directo a la calle.',
    ejemplos: 'Bodega, abarrotes del barrio',
    orden: 0,
  },
  'LIC-01': {
    titulo: 'Riesgo bajo',
    descripcion: 'Tiendas, oficinas y servicios pequeños · ITSE posterior',
    icono: iconoBolsa,
    ejemplos: 'Zapatería, tienda de ropa, librería, peluquería',
    orden: 1,
  },
  'LIC-02': {
    titulo: 'Riesgo medio',
    descripcion: 'Restaurantes y talleres · ITSE posterior',
    icono: iconoCubiertos,
    ejemplos: 'Restaurante, taller pequeño, cabina de internet',
    orden: 2,
  },
  'LIC-03': {
    titulo: 'Riesgo alto',
    descripcion: 'Locales de mayor aforo · ITSE previa',
    icono: iconoEdificio,
    ejemplos: 'Hostal, gimnasio, centro de estudios, local de eventos',
    orden: 3,
  },
  'LIC-04': {
    titulo: 'Riesgo muy alto',
    descripcion: 'Discotecas, grifos, industrias · ITSE previa',
    icono: iconoFabrica,
    ejemplos: 'Discoteca, grifo, depósito de gas, fábrica',
    orden: 4,
  },
  'LIC-05': {
    titulo: 'Corporativa',
    descripcion: 'Mercados, galerías y centros comerciales',
    icono: iconoEdificios,
    ejemplos: 'Mercado de abastos, galería, centro comercial',
    orden: 5,
  },
  'LIC-06': {
    titulo: 'Cesionarios · riesgo medio',
    descripcion: 'Puesto dentro de otro local · ITSE posterior',
    icono: iconoPersonas,
    ejemplos: 'Puesto de verduras, stand de celulares',
    orden: 6,
  },
  'LIC-07': {
    titulo: 'Cesionarios · riesgo alto',
    descripcion: 'Puesto dentro de otro local · ITSE previa',
    icono: iconoGrupo,
    ejemplos: 'Stand con cocina o mucho público dentro de una galería',
    orden: 7,
  },
  'LIC-08': {
    titulo: 'Cesionarios · riesgo muy alto',
    descripcion: 'Puesto dentro de otro local · ITSE previa',
    icono: iconoPersonasMas,
    ejemplos: 'Puesto con productos peligrosos dentro de un mercado',
    orden: 8,
  },
};

/** El texto fijo de una licencia, o `null` si no tiene (se muestra su nombre del catálogo). */
export const textoDe = (codigo: string): TextoLicencia | null => LICENCIAS_TEXTOS[codigo] ?? null;

/**
 * Las licencias en el orden de la maqueta: primero las que tienen texto, por su `orden`, y después
 * las demás en el orden en que llegaron de la API. No cambia la lista recibida.
 */
export const ordenarLicencias = <T extends Pick<RecetaResumen, 'codigo'>>(
  lista: readonly T[],
): T[] => {
  const conTexto = lista
    .filter((receta) => textoDe(receta.codigo) !== null)
    .sort((a, b) => (textoDe(a.codigo)?.orden ?? 0) - (textoDe(b.codigo)?.orden ?? 0));
  const sinTexto = lista.filter((receta) => textoDe(receta.codigo) === null);
  return [...conTexto, ...sinTexto];
};
