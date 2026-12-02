/**
 * @jest-environment node
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

// 018 (T003, FR-024 y SC-003): las imágenes del portal están optimizadas y los originales de
// docs/sdd/018-recursos/ no se cargan en el portal. Se regeneran con apps/web/scripts/imagenes-018.sh.

const CARPETA = __dirname;
const SRC = join(__dirname, '..', '..');

// Topes en bytes (20 KB y 80 KB, contados en miles para no quedar al borde).
const TOPES: Readonly<Record<string, number>> = {
  'escudo-huanta.webp': 20_000,
  'plaza-huanta-640.webp': 80_000,
  'plaza-huanta-720.webp': 80_000,
  'plaza-huanta-960.webp': 80_000,
};

/** Ancho y alto de un WebP (VP8, VP8L o VP8X), leídos de su cabecera. */
const medidas = (archivo: string): { ancho: number; alto: number } => {
  const datos = readFileSync(join(CARPETA, archivo));
  expect(datos.toString('ascii', 0, 4)).toBe('RIFF');
  expect(datos.toString('ascii', 8, 12)).toBe('WEBP');
  const tipo = datos.toString('ascii', 12, 16);
  if (tipo === 'VP8X') {
    return {
      ancho: 1 + datos.readUIntLE(24, 3),
      alto: 1 + datos.readUIntLE(27, 3),
    };
  }
  if (tipo === 'VP8L') {
    const bits = datos.readUInt32LE(21);
    return { ancho: 1 + (bits & 0x3fff), alto: 1 + ((bits >> 14) & 0x3fff) };
  }
  // VP8 con pérdida: el marco empieza 10 bytes después del inicio del bloque.
  return {
    ancho: datos.readUInt16LE(26) & 0x3fff,
    alto: datos.readUInt16LE(28) & 0x3fff,
  };
};

const archivosDe = (carpeta: string): string[] =>
  readdirSync(carpeta).flatMap((nombre) => {
    const ruta = join(carpeta, nombre);
    return statSync(ruta).isDirectory() ? archivosDe(ruta) : [ruta];
  });

describe('imágenes de la 018', () => {
  it.each(Object.entries(TOPES))('%s existe y pesa como máximo %d bytes', (archivo, tope) => {
    const bytes = statSync(join(CARPETA, archivo)).size;
    expect(bytes).toBeGreaterThan(0);
    expect(bytes).toBeLessThanOrEqual(tope);
  });

  it('el escudo mide 128 px de alto y las fotos 640, 720 y 960 px de ancho', () => {
    expect(medidas('escudo-huanta.webp').alto).toBe(128);
    expect(medidas('plaza-huanta-640.webp').ancho).toBe(640);
    expect(medidas('plaza-huanta-720.webp').ancho).toBe(720);
    expect(medidas('plaza-huanta-960.webp').ancho).toBe(960);
  });

  it('ningún archivo del portal usa los originales de docs/sdd/018-recursos', () => {
    const usos = archivosDe(SRC)
      .filter((ruta) => /\.(tsx?|s?css|html)$/.test(ruta) && !ruta.endsWith('imagenes.test.ts'))
      .filter((ruta) =>
        /018-recursos|escudo-huanta\.png|plaza-huanta\.jpg/.test(readFileSync(ruta, 'utf8')),
      )
      .map((ruta) => relative(SRC, ruta));
    expect(usos).toEqual([]);
  });
});
