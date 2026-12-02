import {
  COLORES,
  componer,
  contraste,
  FICHAS,
  FONDO_PEOR_CASO_PORTADA,
  FONDO_SOLO_VELO_PORTADA,
  PAREJAS,
} from './paleta';

// Contraste WCAG de las parejas del tema en modo claro y oscuro (013, FR-024 y SC-004; 018,
// contracts/tema-018.md y FR-022). Texto: 4.5:1; texto grande y componentes de interfaz (foco,
// bordes de control, marcas): 3:1. Los colores de paleta.ts se comparan con el CSS compilado en
// estilos/tema.test.ts, así no hay dos fuentes que se desincronicen.

describe('contraste del tema', () => {
  it.each(PAREJAS.map((pareja) => [pareja.nombre, pareja] as const))('%s', (_nombre, pareja) => {
    expect(contraste(pareja.frente, pareja.fondo)).toBeGreaterThanOrEqual(pareja.minimo);
  });

  it('calcula el contraste con la fórmula de WCAG', () => {
    expect(contraste({ hex: '#000000' }, { hex: '#ffffff' })).toBeCloseTo(21, 1);
    expect(contraste({ hex: '#ffffff' }, { hex: '#ffffff' })).toBeCloseTo(1, 5);
    // Un color con transparencia se mezcla con el fondo antes de medir.
    expect(contraste({ hex: '#000000', alfa: 0 }, { hex: '#ffffff' })).toBeCloseTo(1, 5);
  });

  it('el foco amarillo solo NO llega a 3:1 sobre blanco: por eso en modo claro lleva anillo doble', () => {
    expect(contraste({ hex: '#f2a900' }, { hex: '#ffffff' })).toBeLessThan(3);
  });
});

describe('ajustes de la 018 frente a la maqueta (aceptados por la usuaria)', () => {
  const blanco = COLORES.blanco;

  it('botón principal: la maqueta (#0e8f99) no llega a 4.5 con blanco; #0b7a83 sí', () => {
    expect(contraste(blanco, { hex: '#0e8f99' })).toBeLessThan(4.5);
    expect(contraste(blanco, COLORES.primario)).toBeCloseTo(5.09, 2);
  });

  it('borde de las casillas: la maqueta (#9fd3ea) no llega a 3 sobre blanco; #4a8fac sí', () => {
    expect(contraste({ hex: '#9fd3ea' }, blanco)).toBeLessThan(3);
    expect(contraste({ hex: FICHAS['casilla-borde']?.[0] ?? '' }, blanco)).toBeCloseTo(3.61, 2);
  });

  it('gris de lo pendiente: la maqueta (#8aa3a7) no llega a 3 sobre blanco; #6b8a8f sí', () => {
    expect(contraste({ hex: '#8aa3a7' }, blanco)).toBeLessThan(3);
    expect(contraste({ hex: FICHAS['linea-pendiente-marca']?.[0] ?? '' }, blanco)).toBeCloseTo(
      3.71,
      2,
    );
  });
});

describe('portada: velo suave y recuadro (research R-03)', () => {
  it('el texto blanco en el recuadro da 6.05:1 en el peor caso (foto blanca)', () => {
    expect(contraste(COLORES.blanco, FONDO_PEOR_CASO_PORTADA)).toBeCloseTo(6.05, 1);
  });

  it('solo el velo NO alcanza para texto (1.99:1): por eso el texto va dentro del recuadro', () => {
    expect(contraste(COLORES.blanco, FONDO_SOLO_VELO_PORTADA)).toBeLessThan(3);
  });

  it('con el velo en el tope de la usuaria (40 %) el recuadro sigue cumpliendo', () => {
    const conVeloAlTope = componer([
      COLORES.blanco,
      { hex: '#0a3e36', alfa: 0.4 },
      { hex: '#0a3e36', alfa: 0.65 },
    ]);
    expect(contraste(COLORES.blanco, conVeloAlTope)).toBeGreaterThanOrEqual(4.5);
  });

  it('componer pinta las capas en orden sobre la primera', () => {
    expect(componer([{ hex: '#ffffff' }, { hex: '#000000', alfa: 0.5 }]).hex).toBe('#808080');
    expect(() => componer([])).toThrow();
  });
});
