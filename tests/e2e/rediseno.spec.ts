import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { celularNuevo } from './apoyo/recorridos';
import {
  aislarLimitesDePrueba,
  ARCHIVOS,
  ingresar,
  leerOtp,
  type Rol,
  usuario,
} from './apoyo/sistema';

// Rediseño visual con la identidad de Huanta (018, T016; FR-004, FR-005, FR-023, SC-004 y SC-005),
// en celular (360×740) y escritorio y en claro y oscuro:
//   (a) ninguna dirección del portal tiene desplazamiento horizontal;
//   (b) ninguna pide recursos a otro origen (íconos, fuentes, estilos ni imágenes de un CDN);
//   (c) la cabecera pública tiene "Licencias" y "Consultar" (pedido de la usuaria antes de fusionar el
//       PR #50), y "Acceso del personal" se ve entero.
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
    { patron: '/rutas/:ruta', ruta: '/rutas/a' },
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
    // 023: resumen de licencias del administrador.
    { patron: '/admin/licencias', ruta: '/admin/licencias' },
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
    test(`con "Licencias" y "Consultar", y "Acceso del personal" entero (${modo})`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: esquema });
      await page.goto('/');
      const barra = page.locator('.diseno-publico__barra');
      const acceso = barra.getByRole('link', { name: 'Acceso del personal' });
      await expect(acceso).toBeVisible();

      await expect(barra.getByRole('link', { name: 'Licencias', exact: true })).toBeVisible();
      await expect(barra.getByRole('link', { name: 'Consultar', exact: true })).toBeVisible();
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

// 018 (T040, SC-008): presentar la bodega SOLO con el teclado (sin el ratón): Tab y las flechas para
// moverse, escribir los campos, Enter para enviar, y el código pegado con Control+V. El diálogo de
// archivos no se maneja con el teclado en Playwright: los documentos se adjuntan con setInputFiles.
// En escritorio: es donde se usa el teclado sin pantalla táctil.
test.describe('(d) presentar la bodega solo con el teclado (SC-008)', () => {
  /** Tab hasta que el foco llegue al elemento (como mucho 40 veces). */
  const tabularHasta = async (pagina: Page, destino: Locator, nombre: string): Promise<void> => {
    for (let veces = 0; veces < 40; veces += 1) {
      if (await destino.evaluate((elemento) => elemento === document.activeElement)) {
        return;
      }
      await pagina.keyboard.press('Tab');
    }
    throw new Error(`Con Tab no se llegó a ${nombre}`);
  };

  test('de la identidad al comprobante, con el foco en el título de cada paso', async ({
    page,
    context,
  }, info) => {
    test.skip(info.project.name !== 'escritorio', 'Solo en escritorio');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    aislarLimitesDePrueba();
    await page.goto('/tramite/identidad?licencia=LIC-09');
    await expect(
      page.getByRole('heading', { name: 'Paso 1 de 5: Confirma tu identidad' }),
    ).toBeFocused();

    // Paso 1: tipo de persona con el teclado (Tab llega al grupo; Espacio elige la primera opción).
    await tabularHasta(
      page,
      page.getByRole('radio', { name: 'Persona natural' }),
      'el tipo de persona',
    );
    await page.keyboard.press('Space');
    await expect(page.getByRole('radio', { name: 'Persona natural' })).toBeChecked();
    await tabularHasta(page, page.getByLabel('Número de documento'), 'el documento');
    await page.keyboard.type('40000003');
    await tabularHasta(page, page.locator('input[type=date]'), 'la fecha de emisión');
    // El orden de los segmentos del campo de fecha lo pone el sistema operativo, no la página ni el
    // locale: en Windows es día/mes/año y en Chromium de Linux (el CI) mes/día/año, donde escribir
    // "20032021" dejaba "32021-02-01" (CI del PR #50: sin paso 2, el foco del título nunca llegaba).
    // Se llega con Tab y se escribe con fill, que no depende de ese orden y tampoco usa el ratón.
    await page.locator('input[type=date]').fill('2021-03-20');
    await expect(page.locator('input[type=date]')).toHaveValue('2021-03-20');
    await tabularHasta(page, page.getByLabel('Celular'), 'el celular');
    await page.keyboard.type(celularNuevo());
    await tabularHasta(page, page.getByRole('button', { name: 'Enviar código' }), 'Enviar código');
    const verificacion = page.waitForResponse((r) => r.url().endsWith('/identidad/verificar'));
    await page.keyboard.press('Enter');
    const respuesta = await verificacion;
    // Si la identidad no se verifica no hay paso 2: que el fallo lo diga aquí y no como un foco
    // que no llega.
    expect(respuesta.status()).toBe(200);
    const { desafioId } = (await respuesta.json()) as { desafioId: string };

    // Paso 2: el código se pega con Control+V, con un espacio en el medio.
    await expect(
      page.getByRole('heading', { name: 'Paso 2 de 5: Escribe tu código' }),
    ).toBeFocused();
    const codigo = await leerOtp(desafioId);
    await page.evaluate(
      (texto) => navigator.clipboard.writeText(texto),
      `${codigo.slice(0, 3)} ${codigo.slice(3)}`,
    );
    await tabularHasta(page, page.getByLabel('Código de verificación'), 'el código');
    await page.keyboard.press('Control+V');
    await expect(page.getByLabel('Código de verificación')).toHaveValue(codigo);
    await tabularHasta(
      page,
      page.getByRole('button', { name: 'Confirmar código' }),
      'Confirmar código',
    );
    await page.keyboard.press('Enter');

    // Paso 3: los datos; Enter en el último campo es "Continuar".
    await expect(page.getByRole('heading', { name: 'Paso 3 de 5: Datos' })).toBeVisible();
    for (const [etiqueta, texto] of [
      ['Nombre completo del titular', 'Bodeguera de Teclado'],
      ['Giro', 'Bodega'],
      ['Dirección', 'Jr. Ficticio 789, Huanta'],
      ['Zona', 'Centro'],
      ['Área del local en m²', '25'],
    ] as const) {
      await tabularHasta(page, page.getByLabel(etiqueta, { exact: true }), etiqueta);
      await page.keyboard.type(texto);
    }
    await page.keyboard.press('Enter');

    // Paso 4: los documentos.
    await expect(page.getByRole('heading', { name: 'Paso 4 de 5: Documentos' })).toBeFocused();
    const obligatorios = page.locator('li.documento').filter({ hasText: 'Obligatorio' });
    const cantidad = await obligatorios.count();
    for (let i = 0; i < cantidad; i += 1) {
      await obligatorios.nth(i).locator('input[type=file]').setInputFiles(ARCHIVOS.pdf);
      await expect(page.locator('.documento__estado').filter({ hasText: /^Listo/ })).toHaveCount(
        i + 1,
      );
    }
    await tabularHasta(
      page,
      page.getByRole('button', { name: 'Presentar solicitud' }),
      'Presentar solicitud',
    );
    await page.keyboard.press('Enter');

    // Paso 5: el comprobante.
    await expect(
      page.getByRole('heading', { level: 1, name: 'Solicitud presentada' }),
    ).toBeVisible();
    await expect(
      page
        .getByRole('navigation', { name: 'Pasos de la solicitud' })
        .locator('[aria-current="step"]'),
    ).toContainText('Listo');
  });
});

// 018 (T047, SC-008): el ingreso del personal SOLO con el teclado: Tab al correo y a la clave, Enter
// en "Continuar", el código de doble factor pegado con Control+V y Enter.
test('(d) el evaluador ingresa solo con el teclado (SC-008)', async ({ page, context }, info) => {
  test.skip(info.project.name !== 'escritorio', 'Solo en escritorio');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  aislarLimitesDePrueba();
  const persona = usuario('EVALUADOR');
  await page.goto('/ingresar');
  await page.getByRole('heading', { level: 1, name: 'Ingreso del personal' }).waitFor();

  const tabularHasta = async (destino: Locator, nombre: string): Promise<void> => {
    for (let veces = 0; veces < 40; veces += 1) {
      if (await destino.evaluate((elemento) => elemento === document.activeElement)) {
        return;
      }
      await page.keyboard.press('Tab');
    }
    throw new Error(`Con Tab no se llegó a ${nombre}`);
  };

  await tabularHasta(page.getByLabel('Correo institucional'), 'el correo');
  await page.keyboard.type(persona.correo);
  await tabularHasta(page.getByLabel('Clave', { exact: true }), 'la clave');
  await page.keyboard.type(persona.clave);
  await page.keyboard.press('Enter');

  await page.getByRole('heading', { name: 'Doble factor' }).waitFor();
  await page.evaluate((texto) => navigator.clipboard.writeText(texto), await leerOtp(persona.id));
  await tabularHasta(page.getByLabel('Código', { exact: true }), 'el código');
  await page.keyboard.press('Control+V');
  await page.keyboard.press('Enter');

  await expect(page.locator('.desplegable-usuario').getByRole('button')).toBeVisible();
  await expect(page).toHaveURL(/\/personal\/expedientes$/);
});
