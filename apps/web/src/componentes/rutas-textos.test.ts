import { textoDe } from './licencias-textos';
import { licenciasDeRuta, plazosDeRuta, RUTAS, rutaPorSlug, tasaMinima } from './rutas-textos';

// 024: textos de las rutas A, B y C y cálculos con el catálogo. Datos FICTICIOS.

describe('rutas del trámite (024)', () => {
  it('hay tres rutas, A, B y C, cada una con riesgo, para quién y cómo es el trámite', () => {
    expect(RUTAS.map((ruta) => ruta.codigo)).toEqual(['A', 'B', 'C']);
    for (const ruta of RUTAS) {
      expect(ruta.riesgo.length).toBeGreaterThan(0);
      expect(ruta.paraQuien.length).toBeGreaterThan(0);
      expect(ruta.como.length).toBeGreaterThan(0);
    }
  });

  it('encuentra la ruta por su dirección, sin importar mayúsculas', () => {
    expect(rutaPorSlug('b')?.codigo).toBe('B');
    expect(rutaPorSlug('C')?.codigo).toBe('C');
    expect(rutaPorSlug('z')).toBeNull();
  });

  it('filtra las licencias de una ruta y calcula la tasa más baja y los plazos', () => {
    const catalogo = [
      { ruta: 'A' as const, tasa: '177.10', plazoDias: 2 },
      { ruta: 'A' as const, tasa: '159.50', plazoDias: 2 },
      { ruta: 'B' as const, tasa: '305.90', plazoDias: 8 },
    ];
    const deA = licenciasDeRuta(catalogo, 'A');

    expect(deA).toHaveLength(2);
    expect(tasaMinima(deA)).toBe('159.50');
    expect(plazosDeRuta(deA)).toBe('2 días hábiles');
    expect(plazosDeRuta([{ plazoDias: 2 }, { plazoDias: 8 }])).toBe('2 a 8 días hábiles');
    expect(plazosDeRuta([{ plazoDias: 1 }])).toBe('1 día hábil');
    expect(plazosDeRuta([{ plazoDias: null }])).toBeNull();
    expect(tasaMinima([])).toBeNull();
  });

  it('cada licencia del TUPA tiene ejemplos cortos de negocios', () => {
    for (const codigo of Array.from({ length: 9 }, (_, i) => `LIC-0${String(i + 1)}`)) {
      const ejemplos = textoDe(codigo)?.ejemplos ?? '';
      expect(ejemplos.length).toBeGreaterThan(0);
      expect(ejemplos.length).toBeLessThanOrEqual(70);
    }
  });

  it('ningún texto de las rutas ni de las licencias usa emojis', () => {
    const textos = [
      ...RUTAS.flatMap((ruta) => [ruta.titulo, ruta.riesgo, ruta.paraQuien, ruta.como]),
      ...Array.from({ length: 9 }, (_, i) => {
        const texto = textoDe(`LIC-0${String(i + 1)}`);
        return `${texto?.titulo ?? ''} ${texto?.descripcion ?? ''} ${texto?.ejemplos ?? ''}`;
      }),
    ];
    for (const texto of textos) {
      expect(texto).not.toMatch(/\p{Extended_Pictographic}/u);
    }
  });
});
