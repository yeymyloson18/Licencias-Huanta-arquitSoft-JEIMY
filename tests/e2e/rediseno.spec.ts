import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { ingresar, type Rol } from './apoyo/sistema';

// Rediseño visual con la identidad de Huanta (018, T016; FR-004, FR-005, FR-023, SC-004 y SC-005),
// en celular (360×740) y escritorio y en claro y oscuro:
//   (a) ninguna dirección del portal tiene desplazamiento horizontal;
//   (b) ninguna pide recursos a otro origen (íconos, fuentes, estilos ni imágenes de un CDN);
//   (c) la cabecera pública no tiene "Licencias" ni "Consultar", y "Acceso del personal" se ve entero.
// Datos FICTICIOS. Las direcciones con un número de expediente o un id inventados muestran su aviso
// de "no encontrado": igual sirven para medir el diseño.

interface Direccion {
  /** El patrón de la ruta tal como está en apps/web/src/Aplicacion.tsx. */
  readonly patron: string;
  /** La dirección que se abre. */
  readonly ruta: string;
}

const ID_FICTICIO = '00000000-0000-4000-8000-000000000018';

const POR_ROL: Readonly<Record<'PUBLICO' | Rol, readonly Direccion[]>> = {
  PUBLICO: [
    { patron: '/', ruta: '/' },
    { patron: '/asistente', ruta: '/asistente' },
    { patron: '/licencias/:codigo', ruta: '/licencias/LIC-09' },
    { patron: '/ingresar', ruta: '/ingresar' },
    { patron: '/consulta', ruta: '/consulta' },
    { patron: '/verificar/:codigo', ruta: '/verificar/LF-2026-999999' },
    { patron: '/tramite/identidad', ruta: '/tramite/identidad?licencia=LIC-09' },
  ],
  EVALUADOR: [
    { patron: '/personal/expedientes', ruta: '/personal/expedientes' },
    { patron: '/personal/expedientes/:numero', ruta: '/personal/expedientes/EXP-2026-999999' },
  ],
  MESA_PARTES: [{ patron: '/personal/mesa-partes/nueva', ruta: '/personal/mesa-partes/nueva' }],
  CAJA: [
    { patron: '/personal/caja', ruta: '/personal/caja' },
    { patron: '/perfil', ruta: '/perfil' },
    { patron: '/cambiar-clave', ruta: '/cambiar-clave' },
  ],
  INSPECTOR: [
    { patron: '/personal/inspecciones', ruta: '/personal/inspecciones' },
    {
      patron: '/personal/inspecciones/:id/resultado',
      ruta: `/personal/inspecciones/${ID_FICTICIO}/resultado`,
    },
  ],
  JEFATURA: [
    { patron: '/personal/tablero', ruta: '/personal/tablero' },
    { patron: '/personal/alertas', ruta: '/personal/alertas' },
    { patron: '/personal/auditoria', ruta: '/personal/auditoria' },
  ],
  ADMINISTRADOR: [
    { patron: '/admin', ruta: '/admin' },
    { patron: '/admin/usuarios', ruta: '/admin/usuarios' },
    { patron: '/admin/usuarios/:id', ruta: `/admin/usuarios/${ID_FICTICIO}` },
    { patron: '/admin/catalogo', ruta: '/admin/catalogo' },
    { patron: '/admin/catalogo/:codigo', ruta: '/admin/catalogo/LIC-09' },
    { patron: '/admin/feriados', ruta: '/admin/feriados' },
    { patron: '/admin/auditoria', ruta: '/admin/auditoria' },
  ],
};

// De un solo uso: se recorren en las E2E de las historias (presentar, comprobante y subsanar).
const DE_UN_SOLO_USO = [
  '/tramite/solicitud',
  '/tramite/comprobante/:numero',
  '/tramite/subsanar/:numero',
];

const MODOS = [
  ['claro', 'light'],
  ['oscuro', 'dark'],
] as const;

const sinDesplazamientoHorizontal = (pagina: Page): Promise<boolean> =>
  pagina.evaluate(
    () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
  );

/** Las peticiones de la página a otro origen (data: y blob: no cuentan). */
const vigilarOrigen = (pagina: Page): string[] => {
  const externas: string[] = [];
  pagina.on('request', (peticion) => {
    const url = new URL(peticion.url());
    if (url.protocol === 'data:' || url.protocol === 'blob:') {
      return;
    }
    const propio = new URL(pagina.url() === 'about:blank' ? peticion.url() : pagina.url()).origin;
    if (url.origin !== propio) {
      externas.push(peticion.url());
    }
  });
  return externas;
};

const recorrer = async (pagina: Page, direcciones: readonly Direccion[]): Promise<void> => {
  for (const [modo, esquema] of MODOS) {
    await pagina.emulateMedia({ colorScheme: esquema });
    for (const { ruta } of direcciones) {
      await pagina.goto(ruta);
      // El <main> y no el h1: las pantallas de "no encontrado" (un id inventado) no tienen h1.
      await pagina.locator('main').first().waitFor();
      await pagina.waitForLoadState('networkidle');
      expect(await sinDesplazamientoHorizontal(pagina), `${ruta} en ${modo}`).toBe(true);
    }
  }
};

test.describe('(a) y (b) sin desborde y sin recursos externos (SC-004 y SC-005)', () => {
  test('la lista cubre todas las rutas de Aplicacion.tsx', () => {
    const fuente = readFileSync(
      join(__dirname, '..', '..', 'apps', 'web', 'src', 'Aplicacion.tsx'),
      'utf8',
    );
    const rutas = [...fuente.matchAll(/path="([^"]+)"/g)].map(([, ruta]) => ruta ?? '');
    const cubiertas = [
      ...Object.values(POR_ROL).flatMap((lista) => lista.map((d) => d.patron)),
      ...DE_UN_SOLO_USO,
    ];
    expect(rutas.length).toBeGreaterThan(25);
    expect(rutas.filter((ruta) => !cubiertas.includes(ruta))).toEqual([]);
  });

  for (const [rol, direcciones] of Object.entries(POR_ROL)) {
    test(`${rol}: ${String(direcciones.length)} direcciones en claro y oscuro`, async ({
      page,
    }) => {
      const externas = vigilarOrigen(page);
      if (rol !== 'PUBLICO') {
        await ingresar(page, rol as Rol);
      }
      await recorrer(page, direcciones);
      expect(externas).toEqual([]);
    });
  }
});

test.describe('(c) cabecera pública de la maqueta (FR-005)', () => {
  for (const [modo, esquema] of MODOS) {
    test(`sin "Licencias" ni "Consultar", con "Acceso del personal" entero (${modo})`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: esquema });
      await page.goto('/');
      const barra = page.locator('.diseno-publico__barra');
      const acceso = barra.getByRole('link', { name: 'Acceso del personal' });
      await expect(acceso).toBeVisible();

      await expect(barra.getByRole('link', { name: /^licencias$/i })).toHaveCount(0);
      await expect(barra.getByRole('link', { name: /consultar/i })).toHaveCount(0);
      await expect(
        barra.getByRole('img', { name: 'Escudo de la Municipalidad Provincial de Huanta' }),
      ).toBeVisible();
      // El texto no se corta: cabe en su caja y la caja entra en la pantalla.
      const entero = await acceso.evaluate((enlace) => {
        const caja = enlace.getBoundingClientRect();
        return (
          enlace.scrollWidth <= enlace.clientWidth &&
          caja.left >= 0 &&
          caja.right <= document.documentElement.clientWidth
        );
      });
      expect(entero).toBe(true);
      expect(await sinDesplazamientoHorizontal(page)).toBe(true);
    });
  }
});
