import { expect, type Page, test } from '@playwright/test';

// Carga del portal (015, contracts/carga-portal.md; tasks T004). Casos R1 a R4 (R5 llega con la
// historia 2). Los nombres R1… no se mezclan con las letras (a) a (g) de diseno.spec.ts (013).

/** Textos que solo existen en pantallas del personal (comprobados en el código, análisis A1). */
const MARCADORES_PERSONAL = [
  'Corregir recibo', // paginas/personal/Auditoria.tsx
  'Asignar clave temporal', // paginas/admin/FichaUsuario.tsx y FormularioUsuario.tsx
  'Registra el pago de una esquela', // paginas/personal/Caja.tsx
  'Expedientes por estado', // paginas/personal/Tablero.tsx
];

/** Texto que solo existe en el diálogo del chat (componentes/orientacion/ChatOrientacion.tsx). */
const MARCADOR_CHAT = 'Escriba su pregunta';

/** Reglas propias del área del personal (tema-personal.scss), que el portal público no descarga. */
const REGLAS_PERSONAL = ['.sidebar', '.breadcrumb', '.diseno-personal'];

/** La CSP de la 013 (apps/web/cabeceras-seguridad.conf), que la 015 no cambia (FR-008). */
const CSP_013 =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; " +
  "connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

const RUTAS_PUBLICAS = ['/', '/asistente', '/consulta', '/ingresar'];

interface Descargas {
  readonly js: Map<string, string>;
  readonly css: Map<string, string>;
}

/** Junta el texto de cada JS y CSS que descarga la página (desde antes de navegar). */
const registrarDescargas = (pagina: Page): Descargas => {
  const descargas: Descargas = { js: new Map(), css: new Map() };
  pagina.on('response', (respuesta) => {
    const url = respuesta.url();
    const tipo = respuesta.request().resourceType();
    if (tipo !== 'script' && tipo !== 'stylesheet') {
      return;
    }
    void respuesta
      .text()
      .then((texto) => {
        (tipo === 'script' ? descargas.js : descargas.css).set(url, texto);
      })
      .catch(() => undefined);
  });
  return descargas;
};

const contienen = (archivos: Map<string, string>, texto: string): string[] =>
  [...archivos.entries()].filter(([, contenido]) => contenido.includes(texto)).map(([url]) => url);

test.describe('R1. El portal público no descarga el área del personal (FR-003, SC-007)', () => {
  for (const ruta of RUTAS_PUBLICAS) {
    test(`${ruta}: ni el código ni los estilos del personal`, async ({ page }) => {
      const descargas = registrarDescargas(page);
      await page.goto(ruta);
      await page.getByRole('heading', { level: 1 }).waitFor();
      await page.waitForLoadState('networkidle');

      for (const marcador of MARCADORES_PERSONAL) {
        expect([marcador, contienen(descargas.js, marcador)]).toEqual([marcador, []]);
      }
      // Análisis C2: ningún CSS aparte del principal, y ninguna regla del área del personal.
      const hojas = [...descargas.css.keys()].map((url) => new URL(url).pathname);
      expect(hojas.every((hoja) => /^\/assets\/index-[\w-]+\.css$/.test(hoja))).toBe(true);
      for (const regla of REGLAS_PERSONAL) {
        expect([regla, contienen(descargas.css, regla)]).toEqual([regla, []]);
      }
    });
  }
});

test('R2. El chat se descarga al tocar "Pregúntanos" y se abre con el foco en el campo', async ({
  page,
}) => {
  const descargas = registrarDescargas(page);
  await page.goto('/');
  await page.getByRole('heading', { level: 1 }).waitFor();
  await page.waitForLoadState('networkidle');

  expect(contienen(descargas.js, MARCADOR_CHAT)).toEqual([]);

  await page.getByRole('button', { name: 'Pregúntanos' }).click();
  await expect(page.getByRole('dialog', { name: 'Pregúntanos sobre licencias' })).toBeVisible();
  await expect(page.getByLabel(MARCADOR_CHAT)).toBeFocused();
});

test.describe('R3. Cabeceras: compresión, caché y la CSP de siempre (FR-008, FR-009)', () => {
  test('CSS y JS con huella: gzip y caché de un año', async ({ page, request }) => {
    const descargas = registrarDescargas(page);
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const recursos = [...descargas.js.keys(), ...descargas.css.keys()]
      .map((url) => new URL(url).pathname)
      .filter((ruta) => ruta.startsWith('/assets/'));
    expect(recursos.length).toBeGreaterThan(1);

    for (const ruta of recursos) {
      const respuesta = await request.get(ruta, { headers: { 'Accept-Encoding': 'gzip' } });
      const cabeceras = respuesta.headers();
      expect([ruta, cabeceras['content-encoding']]).toEqual([ruta, 'gzip']);
      expect([ruta, cabeceras['cache-control']]).toEqual([
        ruta,
        'public, max-age=31536000, immutable',
      ]);
      expect([ruta, cabeceras['content-security-policy']]).toEqual([ruta, CSP_013]);
    }
  });

  for (const ruta of ['/', '/modo-inicial.js']) {
    test(`${ruta}: sin caché larga y con la CSP de siempre`, async ({ request }) => {
      const cabeceras = (await request.get(ruta)).headers();

      expect(cabeceras['cache-control']).toBe('no-cache');
      expect(cabeceras['content-security-policy']).toBe(CSP_013);
    });
  }
});

test('R4. La página no trae estilos ni scripts en línea (FR-008)', async ({ request }) => {
  const html = await (await request.get('/')).text();

  expect(html).not.toMatch(/<style[\s>]/i);
  expect(html).not.toMatch(/<script(?![^>]*\ssrc=)[^>]*>/i);
  expect(html).not.toMatch(/\sstyle\s*=/i);
  // Los dos scripts que sí tiene son externos: el de modo inicial y el del portal.
  expect(html.match(/<script[^>]*\ssrc=/gi)?.length).toBe(2);
});
