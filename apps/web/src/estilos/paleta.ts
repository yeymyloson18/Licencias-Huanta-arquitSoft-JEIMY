// Colores del tema para medir el contraste: paleta esmeralda de la 018 (contracts/tema-018.md), que
// reemplaza la azul de la 013. MANTENER IGUALES a _variables-municipalidad.scss: estilos/tema.test.ts
// los compara con el CSS compilado (variables de CoreUI y fichas --hu-*). Los valores con alfa se
// mezclan con su fondo.

export interface Color {
  readonly hex: string;
  /** Opacidad (0 a 1); por defecto, 1. */
  readonly alfa?: number;
}

export interface Pareja {
  readonly nombre: string;
  readonly frente: Color;
  readonly fondo: Color;
  /** 4.5 para texto; 3 para texto grande y componentes de interfaz (foco, bordes de control). */
  readonly minimo: number;
}

export const COLORES = {
  // Botón principal: la maqueta usaba #0e8f99 (3.88:1 con blanco); el ajuste lo aceptó la usuaria.
  primario: { hex: '#0b7a83' },
  primarioOscuro: { hex: '#0b4f55' },
  foco: { hex: '#f2a900' },
  blanco: { hex: '#ffffff' },
  negro: { hex: '#000000' },
  claro: {
    fondo: { hex: '#ffffff' },
    fondoTerciario: { hex: '#f6fbfc' },
    texto: { hex: '#1f2a2e' },
    textoSuave: { hex: '#4b6b70' },
    enlace: { hex: '#0b7a83' },
  },
  oscuro: {
    // CoreUI le pone texto negro al botón principal oscuro (color-contrast).
    primario: { hex: '#4fc3b4' },
    fondo: { hex: '#0f1d20' },
    fondoTerciario: { hex: '#16292d' },
    texto: { hex: '#e6f2f0' },
    textoSuave: { hex: '#a9c4c0' },
    enlace: { hex: '#6fd8bd' },
  },
} as const;

/**
 * Fichas propias --hu-*: [claro, oscuro], iguales a $fichas de _variables-municipalidad.scss
 * (tema.test.ts lo comprueba). `transparent` solo en el anillo interior del foco en oscuro.
 */
export const FICHAS: Readonly<Record<string, readonly [string, string]>> = {
  fondo: ['#ffffff', '#0f1d20'],
  texto: ['#1f2a2e', '#e6f2f0'],
  'texto-suave': ['#4b6b70', '#a9c4c0'],
  enfasis: ['#0b4f55', '#6fd8bd'],
  icono: ['#17866f', '#6fd8bd'],
  'tarjeta-fondo': ['#f6fbfc', '#16292d'],
  'tarjeta-borde': ['#cfe6e9', '#24413f'],
  primario: ['#0b7a83', '#4fc3b4'],
  'primario-oscuro': ['#0b4f55', '#6fd8bd'],
  'secundario-texto': ['#0b4f55', '#e6f2f0'],
  'secundario-borde': ['#0e8f99', '#4fc3b4'],
  'cabecera-fondo': ['#e2f4ef', '#10302b'],
  'cabecera-linea': ['#2fa58c', '#2fa58c'],
  'cabecera-entidad': ['#0b4f55', '#cfe6e2'],
  'cabecera-huanta': ['#138a72', '#6fd8bd'],
  'acceso-fondo': ['#cfeaf7', '#173f52'],
  'acceso-texto': ['#0b4a63', '#cfeaf7'],
  'pie-fondo': ['#0b4f55', '#0a2a2e'],
  'pie-texto': ['#ffffff', '#e6f2f0'],
  'pie-suave': ['#ffffff', '#a9c4c0'],
  'banda-fondo': ['#0b4f55', '#10302b'],
  'banda-texto': ['#ffffff', '#ffffff'],
  'opcion-fondo': ['#e6f6f7', '#1d3c3a'],
  'opcion-texto': ['#0b4f55', '#e6f2f0'],
  'opcion-borde': ['#0e8f99', '#4fc3b4'],
  'casilla-borde': ['#4a8fac', '#6aa3ad'],
  'casilla-activa': ['#0b7a83', '#4fc3b4'],
  'contador-fondo': ['#eef7f5', '#1b3236'],
  'contador-numero': ['#0b4f55', '#e6f2f0'],
  'contador-rotulo': ['#4b6b70', '#a9c4c0'],
  'etiqueta-gratis-texto': ['#1e6b34', '#9be3ae'],
  'etiqueta-gratis-fondo': ['#e3f6e8', '#173322'],
  'etiqueta-ambar-texto': ['#6b4a00', '#f5d27a'],
  'etiqueta-ambar-fondo': ['#fff2d6', '#3a2c08'],
  'etiqueta-roja-texto': ['#8a1f1f', '#f5a3a3'],
  'etiqueta-roja-fondo': ['#fde3e3', '#3d1717'],
  'etiqueta-texto': ['#0b4a63', '#0b4a63'],
  'etiqueta-fondo': ['#e3f2fa', '#e3f2fa'],
  'exito-texto': ['#1e6b34', '#5fd08a'],
  'error-fondo': ['#fdecea', '#3d1717'],
  'error-borde': ['#b3261e', '#f5a3a3'],
  'linea-hecho-marca': ['#2e9e4f', '#5fd08a'],
  'linea-hecho-texto': ['#1e6b34', '#5fd08a'],
  'linea-actual': ['#0b7a83', '#4fc3b4'],
  'linea-pendiente-marca': ['#6b8a8f', '#7f9a9e'],
  'linea-pendiente-texto': ['#5f7a7e', '#7f9a9e'],
  foco: ['#f2a900', '#f2a900'],
  'foco-anillo-interior': ['#0b4f55', 'transparent'],
};

/** Portada (research R-03): velo al 35 % sobre la foto y recuadro al 65 % detrás del texto. */
export const PORTADA = {
  color: '#0a3e36',
  veloOpacidad: 0.35,
  recuadroOpacidad: 0.65,
} as const;

const canales = (hex: string): [number, number, number] => {
  const limpio = hex.replace('#', '');
  return [
    parseInt(limpio.slice(0, 2), 16),
    parseInt(limpio.slice(2, 4), 16),
    parseInt(limpio.slice(4, 6), 16),
  ];
};

const aHex = ([r, g, b]: readonly [number, number, number]): string =>
  `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;

/** Un color con alfa pintado sobre un fondo opaco: el color opaco que resulta. */
const mezclar = (frente: Color, fondo: readonly [number, number, number]) => {
  const propio = canales(frente.hex);
  const alfa = frente.alfa ?? 1;
  return [
    propio[0] * alfa + fondo[0] * (1 - alfa),
    propio[1] * alfa + fondo[1] * (1 - alfa),
    propio[2] * alfa + fondo[2] * (1 - alfa),
  ] as [number, number, number];
};

/** Capas pintadas en orden (la primera, opaca, al fondo): el color opaco que se ve. */
export const componer = (capas: readonly Color[]): Color => {
  const [base, ...resto] = capas;
  if (base === undefined) {
    throw new Error('componer necesita al menos una capa');
  }
  return { hex: aHex(resto.reduce((fondo, capa) => mezclar(capa, fondo), canales(base.hex))) };
};

const lineal = (canal: number): number => {
  const c = canal / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

const luminancia = ([r, g, b]: readonly [number, number, number]): number =>
  0.2126 * lineal(r) + 0.7152 * lineal(g) + 0.0722 * lineal(b);

/** Contraste WCAG entre un color (con su alfa mezclado sobre el fondo) y su fondo. */
export const contraste = (frente: Color, fondo: Color): number => {
  const a = luminancia(mezclar(frente, canales(fondo.hex)));
  const b = luminancia(canales(fondo.hex));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

const { claro, oscuro } = COLORES;

/** Una ficha como color: `ficha('pie-fondo', 0)` en claro, `…, 1)` en oscuro. */
const ficha = (nombre: string, modo: 0 | 1): Color => {
  const valor = FICHAS[nombre]?.[modo];
  if (valor === undefined || valor === 'transparent') {
    throw new Error(`Ficha sin color: ${nombre}`);
  }
  return { hex: valor };
};

/** Texto (4.5), texto grande (3) o componente (3) de una ficha sobre otra, en los dos modos. */
const enLosDosModos = (
  nombre: string,
  frente: string,
  fondo: string,
  minimo: number,
): readonly Pareja[] =>
  ([0, 1] as const).map((modo) => ({
    nombre: `${modo === 0 ? 'claro' : 'oscuro'}: ${nombre}`,
    frente: ficha(frente, modo),
    fondo: ficha(fondo, modo),
    minimo,
  }));

/** Peor caso de la portada: foto blanca, luego el velo y luego el recuadro (research R-03). */
export const FONDO_PEOR_CASO_PORTADA = componer([
  COLORES.blanco,
  { hex: PORTADA.color, alfa: PORTADA.veloOpacidad },
  { hex: PORTADA.color, alfa: PORTADA.recuadroOpacidad },
]);

/** Solo el velo sobre la foto blanca: no alcanza para texto (por eso el texto va en el recuadro). */
export const FONDO_SOLO_VELO_PORTADA = componer([
  COLORES.blanco,
  { hex: PORTADA.color, alfa: PORTADA.veloOpacidad },
]);

export const PAREJAS: readonly Pareja[] = [
  // ---- Base del tema (variables de CoreUI) ----
  { nombre: 'claro: texto sobre el fondo', frente: claro.texto, fondo: claro.fondo, minimo: 4.5 },
  {
    nombre: 'claro: texto suave sobre el fondo de tarjeta',
    frente: claro.textoSuave,
    fondo: claro.fondoTerciario,
    minimo: 4.5,
  },
  { nombre: 'claro: enlace sobre el fondo', frente: claro.enlace, fondo: claro.fondo, minimo: 4.5 },
  {
    nombre: 'claro: enlace sobre el fondo de tarjeta',
    frente: claro.enlace,
    fondo: claro.fondoTerciario,
    minimo: 4.5,
  },
  {
    nombre: 'botón principal: blanco sobre #0b7a83 (ajuste aceptado; la maqueta daba 3.88)',
    frente: COLORES.blanco,
    fondo: COLORES.primario,
    minimo: 4.5,
  },
  {
    nombre: 'botón principal al pasar: blanco sobre #0b4f55',
    frente: COLORES.blanco,
    fondo: COLORES.primarioOscuro,
    minimo: 4.5,
  },
  {
    nombre: 'oscuro: botón principal, negro sobre #4fc3b4',
    frente: COLORES.negro,
    fondo: oscuro.primario,
    minimo: 4.5,
  },
  // Foco en modo claro: anillo doble. El anillo interior contrasta con el fondo blanco y el contorno
  // #f2a900 contrasta con ese anillo (el #f2a900 solo, sobre blanco, da 2.0:1).
  {
    nombre: 'claro: anillo interior del foco (#0b4f55) sobre el fondo',
    frente: COLORES.primarioOscuro,
    fondo: claro.fondo,
    minimo: 3,
  },
  {
    nombre: 'claro: contorno del foco (#f2a900) sobre el anillo interior',
    frente: COLORES.foco,
    fondo: COLORES.primarioOscuro,
    minimo: 3,
  },
  {
    nombre: 'oscuro: texto sobre el fondo',
    frente: oscuro.texto,
    fondo: oscuro.fondo,
    minimo: 4.5,
  },
  {
    nombre: 'oscuro: texto sobre el fondo de tarjeta',
    frente: oscuro.texto,
    fondo: oscuro.fondoTerciario,
    minimo: 4.5,
  },
  {
    nombre: 'oscuro: texto suave sobre el fondo de tarjeta',
    frente: oscuro.textoSuave,
    fondo: oscuro.fondoTerciario,
    minimo: 4.5,
  },
  {
    nombre: 'oscuro: enlace sobre el fondo',
    frente: oscuro.enlace,
    fondo: oscuro.fondo,
    minimo: 4.5,
  },
  {
    nombre: 'oscuro: enlace sobre el fondo de tarjeta',
    frente: oscuro.enlace,
    fondo: oscuro.fondoTerciario,
    minimo: 4.5,
  },
  {
    nombre: 'oscuro: foco (#f2a900) sobre el fondo',
    frente: COLORES.foco,
    fondo: oscuro.fondo,
    minimo: 3,
  },
  // ---- Fichas de la maqueta (contracts/tema-018.md) ----
  ...enLosDosModos('texto suave sobre la tarjeta', 'texto-suave', 'tarjeta-fondo', 4.5),
  ...enLosDosModos('énfasis sobre la tarjeta', 'enfasis', 'tarjeta-fondo', 4.5),
  ...enLosDosModos('ícono sobre el fondo (gráfico)', 'icono', 'fondo', 3),
  ...enLosDosModos('texto del botón secundario', 'secundario-texto', 'fondo', 4.5),
  ...enLosDosModos('borde del botón secundario', 'secundario-borde', 'fondo', 3),
  ...enLosDosModos('cabecera: entidad', 'cabecera-entidad', 'cabecera-fondo', 4.5),
  ...enLosDosModos('cabecera: "HUANTA" (texto grande)', 'cabecera-huanta', 'cabecera-fondo', 3),
  ...enLosDosModos('botón "Acceso del personal"', 'acceso-texto', 'acceso-fondo', 4.5),
  ...enLosDosModos('pie', 'pie-texto', 'pie-fondo', 4.5),
  ...enLosDosModos('pie: texto suave', 'pie-suave', 'pie-fondo', 4.5),
  ...enLosDosModos('banda de título', 'banda-texto', 'banda-fondo', 4.5),
  ...enLosDosModos('opción elegida: texto', 'opcion-texto', 'opcion-fondo', 4.5),
  ...enLosDosModos('opción elegida: borde', 'opcion-borde', 'fondo', 3),
  ...enLosDosModos('casilla del código: borde (ajuste aceptado)', 'casilla-borde', 'fondo', 3),
  ...enLosDosModos('casilla del código: borde (tarjeta)', 'casilla-borde', 'tarjeta-fondo', 3),
  ...enLosDosModos('casilla activa', 'casilla-activa', 'tarjeta-fondo', 3),
  ...enLosDosModos('contador: número', 'contador-numero', 'contador-fondo', 4.5),
  ...enLosDosModos('contador: rótulo', 'contador-rotulo', 'contador-fondo', 4.5),
  ...enLosDosModos('etiqueta "Gratis"', 'etiqueta-gratis-texto', 'etiqueta-gratis-fondo', 4.5),
  ...enLosDosModos('etiqueta ámbar', 'etiqueta-ambar-texto', 'etiqueta-ambar-fondo', 4.5),
  ...enLosDosModos('etiqueta roja', 'etiqueta-roja-texto', 'etiqueta-roja-fondo', 4.5),
  ...enLosDosModos('etiqueta neutra', 'etiqueta-texto', 'etiqueta-fondo', 4.5),
  ...enLosDosModos('texto de éxito', 'exito-texto', 'fondo', 4.5),
  // Cierre de la 018 (Lighthouse en la bandeja): la página activa de la paginación.
  ...enLosDosModos('paginación: página activa', 'fondo', 'primario', 4.5),
  ...enLosDosModos('error sobre su fondo', 'error-borde', 'error-fondo', 4.5),
  ...enLosDosModos('línea de tiempo: marca hecha', 'linea-hecho-marca', 'fondo', 3),
  ...enLosDosModos('línea de tiempo: texto hecho', 'linea-hecho-texto', 'fondo', 4.5),
  ...enLosDosModos('línea de tiempo: actual', 'linea-actual', 'fondo', 4.5),
  ...enLosDosModos(
    'línea de tiempo: marca pendiente (ajuste)',
    'linea-pendiente-marca',
    'fondo',
    3,
  ),
  ...enLosDosModos('línea de tiempo: texto pendiente', 'linea-pendiente-texto', 'fondo', 4.5),
  // ---- Portada (research R-03, decisión de la usuaria) ----
  {
    nombre:
      'portada: texto blanco en el recuadro, peor caso (foto blanca + velo 35 % + recuadro 65 %)',
    frente: COLORES.blanco,
    fondo: FONDO_PEOR_CASO_PORTADA,
    minimo: 4.5,
  },
  {
    nombre: 'portada: texto blanco sobre el color sólido mientras carga la foto',
    frente: COLORES.blanco,
    fondo: { hex: PORTADA.color },
    minimo: 4.5,
  },
];
