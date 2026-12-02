/**
 * @jest-environment node
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

// 018 (T006, FR-003): los colores se definen una sola vez. Ningún .scss, .css, .ts ni .tsx del portal
// escribe un hexadecimal de color, salvo las dos fuentes de la paleta. Se exceptúan las pruebas y los
// comentarios (que pueden citar un color para explicar un contraste).

const SRC = join(__dirname, '..');
const FUENTES = new Set([
  join('estilos', '_variables-municipalidad.scss'),
  join('estilos', 'paleta.ts'),
]);

const archivos = (carpeta: string): string[] =>
  readdirSync(carpeta).flatMap((nombre) => {
    const ruta = join(carpeta, nombre);
    return statSync(ruta).isDirectory() ? archivos(ruta) : [ruta];
  });

/** El código sin comentarios de bloque ni de línea. */
const sinComentarios = (texto: string): string =>
  texto.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/.*$/gm, '$1');

const HEXADECIMAL = /#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?\b/g;

describe('sin colores sueltos (018, FR-003)', () => {
  const revisados = archivos(SRC)
    .map((ruta) => relative(SRC, ruta))
    .filter((ruta) => /\.(s?css|tsx?)$/.test(ruta))
    .filter((ruta) => !/\.test\.tsx?$/.test(ruta) && !ruta.includes('__mocks__'))
    .filter((ruta) => !FUENTES.has(ruta));

  it('revisa los estilos y componentes del portal', () => {
    expect(revisados).toContain(join('estilos', 'global.css'));
    expect(revisados).toContain(join('estilos', '_puente.scss'));
    expect(revisados.length).toBeGreaterThan(50);
  });

  it('ningún archivo fuera de la paleta escribe un hexadecimal de color', () => {
    const hallazgos = revisados.flatMap((ruta) =>
      (sinComentarios(readFileSync(join(SRC, ruta), 'utf8')).match(HEXADECIMAL) ?? []).map(
        (color) => `${ruta}: ${color}`,
      ),
    );
    expect(hallazgos).toEqual([]);
  });

  it('quita los comentarios antes de buscar', () => {
    expect(sinComentarios('a { color: red; } /* #0b5394 */\n// #083d6d\nb: 1;')).not.toMatch(
      HEXADECIMAL,
    );
    expect('color: #0b7a83;'.match(HEXADECIMAL)).toEqual(['#0b7a83']);
  });
});
