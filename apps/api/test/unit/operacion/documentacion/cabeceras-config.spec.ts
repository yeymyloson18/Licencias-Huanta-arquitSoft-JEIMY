import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CSP_DOCUMENTACION } from '../../../../src/operacion/documentacion/documentacion';

// SC-003 de la 008: solo /api/docs tiene la CSP ajustada; el portal (nginx) y producción (Caddy)
// conservan la estricta en todas las demás rutas. Se comprueba la configuración sin levantar nada.

const RAIZ = join(__dirname, '..', '..', '..', '..', '..', '..');
const leer = (...ruta: string[]) => readFileSync(join(RAIZ, ...ruta), 'utf8');
const CSP_ESTRICTA =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; " +
  "connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

// 019: la interfaz del buzón de demostración (Mailpit) en /buzon/ (research R-06 de la 019).
const CSP_BUZON =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
  "img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-src 'self'; " +
  "media-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'";

const cspDe = (texto: string): string[] =>
  [...texto.matchAll(/Content-Security-Policy "([^"]+)"/g)].map(
    (coincidencia) => coincidencia[1] ?? '',
  );

const ordenada = (csp: string) => csp.split('; ').sort().join('; ');

describe('Cabeceras de la documentación en nginx y Caddy (008)', () => {
  it('la CSP estricta del portal no cambió', () => {
    expect(cspDe(leer('apps', 'web', 'cabeceras-seguridad.conf')).map(ordenada)).toEqual([
      ordenada(CSP_ESTRICTA),
    ]);
  });

  it('nginx: solo location /api/docs usa cabeceras-docs.conf; las demás, la estricta', () => {
    const nginx = leer('apps', 'web', 'nginx.conf');
    const bloques = [...nginx.matchAll(/location (\S+) \{([^}]*)\}/g)].map((bloque) => ({
      ruta: bloque[1],
      cuerpo: bloque[2] ?? '',
    }));

    expect(bloques.map((b) => b.ruta)).toEqual(['/api/docs', '/api/', '/assets/', '/']);
    for (const bloque of bloques) {
      const esDocs = bloque.ruta === '/api/docs';
      expect(bloque.cuerpo.includes('cabeceras-docs.conf')).toBe(esDocs);
      expect(bloque.cuerpo.includes('cabeceras-seguridad.conf')).toBe(!esDocs);
    }
    expect(cspDe(leer('apps', 'web', 'cabeceras-docs.conf'))).toEqual([CSP_DOCUMENTACION]);
  });

  it('Caddy: la CSP general sigue estricta; solo /api/docs* y el buzón (019) tienen la suya', () => {
    const caddy = leer('infra', 'produccion', 'Caddyfile');

    expect(cspDe(caddy).map(ordenada)).toEqual([
      ordenada(CSP_ESTRICTA),
      ordenada(CSP_BUZON),
      ordenada(CSP_DOCUMENTACION),
    ]);
    const bloqueDocs = caddy.slice(
      caddy.indexOf('handle /api/docs*'),
      caddy.indexOf('handle /api/*'),
    );
    expect(bloqueDocs).toContain(CSP_DOCUMENTACION);
    const bloqueBuzon = caddy.slice(
      caddy.indexOf('handle @buzon'),
      caddy.indexOf('handle /api/docs*'),
    );
    expect(bloqueBuzon).toContain(CSP_BUZON);
    expect(bloqueBuzon).toContain('basic_auth');
  });

  it('Caddy: la estricta se aplica a todas las rutas salvo /buzon y /api/docs, al escribir (019)', () => {
    const caddy = leer('infra', 'produccion', 'Caddyfile');
    // Caddy aplica al final los bloques `header` que borran cabeceras: todos llevan `defer` para que
    // ninguno pise al otro ni a la CSP de cada ruta (research R-05 de la 019).
    expect(caddy).toContain('@estricto not path /buzon /buzon/* /api/docs*');
    const bloqueEstricto = caddy.slice(caddy.indexOf('header @estricto {'));
    expect(bloqueEstricto.slice(0, bloqueEstricto.indexOf('}'))).toContain(CSP_ESTRICTA);
    expect([...caddy.matchAll(/\bheader(?: @\w+)? \{\s*\n\s*defer\b/g)]).toHaveLength(4);
  });

  it('la imagen de la API incluye el contrato para /api/docs', () => {
    expect(leer('apps', 'api', 'Dockerfile')).toContain(
      'COPY --chown=node:node docs/06-contrato-api/openapi.yaml ./contrato/openapi.yaml',
    );
  });
});
