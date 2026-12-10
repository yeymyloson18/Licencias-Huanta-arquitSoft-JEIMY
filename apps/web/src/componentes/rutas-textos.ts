import type { RecetaResumen } from '../servicios/clienteApi';

// Las 3 rutas del trámite en la portada (024, pedido de la usuaria): cada una con su descripción
// corta, su nivel de riesgo y cómo es el trámite. Qué licencias van en cada ruta lo dice SIEMPRE el
// catálogo de la API (campo `ruta`); la tasa y el plazo también. Estos textos solo explican.

export type CodigoRuta = 'A' | 'B' | 'C';

export interface TextoRuta {
  readonly codigo: CodigoRuta;
  /** Para la dirección: /rutas/a, /rutas/b, /rutas/c. */
  readonly slug: string;
  readonly titulo: string;
  /** El nivel de riesgo o el tipo de negocio, en pocas palabras. */
  readonly riesgo: string;
  /** Para quién es, con ejemplos. */
  readonly paraQuien: string;
  /** Cómo es el trámite en esta ruta. */
  readonly como: string;
}

export const RUTAS: readonly TextoRuta[] = [
  {
    codigo: 'A',
    slug: 'a',
    titulo: 'Ruta A',
    riesgo: 'Riesgo bajo y medio',
    paraQuien: 'Tiendas, oficinas, restaurantes y puestos de mercado.',
    como: 'Aprobación automática. La inspección ITSE se hace después de entregar la licencia.',
  },
  {
    codigo: 'B',
    slug: 'b',
    titulo: 'Ruta B',
    riesgo: 'Riesgo alto y muy alto',
    paraQuien: 'Negocios grandes o con más peligro: discotecas, grifos, mercados enteros.',
    como: 'La municipalidad evalúa tu solicitud y hace la inspección ITSE antes de entregar la licencia.',
  },
  {
    codigo: 'C',
    slug: 'c',
    titulo: 'Ruta C',
    riesgo: 'Bodega en tu casa',
    paraQuien: 'Una bodega de hasta 50 m² dentro de tu vivienda, sin RUC.',
    como: 'Licencia provisional por 12 meses. Es gratis.',
  },
];

/** La ruta de una dirección (/rutas/a), o `null` si no existe. */
export const rutaPorSlug = (slug: string): TextoRuta | null =>
  RUTAS.find((ruta) => ruta.slug === slug.toLowerCase()) ?? null;

/** Las licencias del catálogo que van por esa ruta. */
export const licenciasDeRuta = <T extends Pick<RecetaResumen, 'ruta'>>(
  licencias: readonly T[],
  codigo: CodigoRuta,
): T[] => licencias.filter((licencia) => licencia.ruta === codigo);

/** La tasa más baja de la ruta (para "Desde S/ …"), o `null` si no hay licencias. */
export const tasaMinima = (licencias: readonly Pick<RecetaResumen, 'tasa'>[]): string | null => {
  const tasas = licencias.map((licencia) => Number(licencia.tasa)).filter(Number.isFinite);
  return tasas.length === 0 ? null : Math.min(...tasas).toFixed(2);
};

/** "2 días hábiles" o "2 a 8 días hábiles", o `null` si ninguna tiene plazo. */
export const plazosDeRuta = (
  licencias: readonly Pick<RecetaResumen, 'plazoDias'>[],
): string | null => {
  const plazos = licencias
    .map((licencia) => licencia.plazoDias)
    .filter((dias): dias is number => typeof dias === 'number');
  if (plazos.length === 0) {
    return null;
  }
  const menor = Math.min(...plazos);
  const mayor = Math.max(...plazos);
  const unidad = mayor === 1 ? 'día hábil' : 'días hábiles';
  return menor === mayor
    ? `${String(menor)} ${unidad}`
    : `${String(menor)} a ${String(mayor)} ${unidad}`;
};
